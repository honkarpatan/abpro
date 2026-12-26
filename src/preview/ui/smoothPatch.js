/**
 * smoothPatch.js
 * Eliminates the blank-screen blink on preview edits by:
 *  1. Keeping existing DOM visible until the new HTML is ready (offscreen parse).
 *  2. Capturing previous rects/visibility of [data-xhlp-path] nodes and running FLIP
 *     translate transitions when constraints/margins/bias move views.
 *  3. Cross-fading newly shown views (.xhlp-view-enter) and smoothly fading out
 *     hidden/removed views via short-lived visual ghosts.
 *  4. Preserving scroll positions across re-renders.
 */

const FLIP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const FLIP_DURATION_MS = 200;
const FADE_DURATION_MS = 160;

function isEffectivelyVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = el.style;
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.opacity === '0') {
        return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
}

export function captureSnapshot(root) {
    const rects = new Map();
    const scrolls = new Map();
    if (!root || typeof root.querySelectorAll !== 'function') {
        return { rects, scrolls, hasContent: false };
    }
    const rootRect = root.getBoundingClientRect();
    const nodes = root.querySelectorAll('[data-xhlp-path]');
    for (const el of nodes) {
        const key = el.getAttribute('data-xhlp-path');
        if (!key) continue;
        const vis = isEffectivelyVisible(el);
        const r = el.getBoundingClientRect();
        rects.set(key, {
            left: r.left - rootRect.left,
            top: r.top - rootRect.top,
            width: r.width,
            height: r.height,
            absLeft: r.left,
            absTop: r.top,
            visible: vis,
            el: vis ? el : null,
        });
        if (el.scrollTop > 0 || el.scrollLeft > 0) {
            scrolls.set(key, { top: el.scrollTop, left: el.scrollLeft });
        }
    }
    return { rects, scrolls, hasContent: nodes.length > 0 };
}

function spawnFadeGhost(prevEntry, overlayHost) {
    if (!prevEntry?.el || !overlayHost) return;
    try {
        const ghost = prevEntry.el.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.removeAttribute('data-xhlp-path');
        ghost.classList.add('xhlp-view-exit');
        ghost.style.position = 'fixed';
        ghost.style.left = `${prevEntry.absLeft}px`;
        ghost.style.top = `${prevEntry.absTop}px`;
        ghost.style.width = `${prevEntry.width}px`;
        ghost.style.height = `${prevEntry.height}px`;
        ghost.style.margin = '0';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '950';
        ghost.style.opacity = '1';
        overlayHost.appendChild(ghost);
        // Trigger transition on next frame
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
        raf(() => {
            ghost.style.transition = `opacity ${FADE_DURATION_MS}ms ease, transform ${FADE_DURATION_MS}ms ease`;
            ghost.style.opacity = '0';
            ghost.style.transform = 'scale(0.95)';
        });
        setTimeout(() => ghost.remove(), FADE_DURATION_MS + 40);
    } catch (_) {
        /* ignore ghost clone failures */
    }
}

export function applyHtmlSmoothly(root, html, options = {}) {
    if (!root) return;
    const animate = options.animate !== false;
    const prev = animate ? captureSnapshot(root) : { rects: new Map(), scrolls: new Map(), hasContent: false };

    // Swap DOM in a single synchronous step (zero empty flash)
    const staging = document.createElement('div');
    staging.innerHTML = html;
    const nextNodes = Array.from(staging.childNodes);
    root.replaceChildren(...nextNodes);

    if (!animate || !prev.hasContent || typeof requestAnimationFrame !== 'function') {
        return;
    }

    const rootRect = root.getBoundingClientRect();
    const seen = new Set();
    const flipItems = [];
    const currentNodes = root.querySelectorAll('[data-xhlp-path]');

    for (const el of currentNodes) {
        const key = el.getAttribute('data-xhlp-path');
        if (!key) continue;
        seen.add(key);

        // Restore scroll offsets if matching container existed before
        const sc = prev.scrolls.get(key);
        if (sc) {
            el.scrollTop = sc.top;
            el.scrollLeft = sc.left;
        }

        const old = prev.rects.get(key);
        const nowVis = isEffectivelyVisible(el);

        if (!old || (!old.visible && nowVis)) {
            if (nowVis) {
                el.classList.add('xhlp-view-enter');
                setTimeout(() => el.classList.remove('xhlp-view-enter'), FLIP_DURATION_MS + 40);
            }
            continue;
        }

        if (old.visible && !nowVis) {
            spawnFadeGhost(old, options.overlayHost || root.closest?.('.xml-preview-container') || root);
            continue;
        }

        if (old.visible && nowVis) {
            const nr = el.getBoundingClientRect();
            const dx = old.left - (nr.left - rootRect.left);
            const dy = old.top - (nr.top - rootRect.top);
            if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) {
                flipItems.push({ el, dx, dy });
            }
        }
    }

    // Fade out nodes removed completely from XML
    const overlayHost = options.overlayHost || root.closest?.('.xml-preview-container') || root;
    let removedCount = 0;
    for (const [key, old] of prev.rects.entries()) {
        if (!seen.has(key) && old.visible && removedCount < 8) {
            // Skip fading huge container wrappers when editing root-level swaps
            if (old.width < rootRect.width * 0.95 || old.height < rootRect.height * 0.95) {
                spawnFadeGhost(old, overlayHost);
                removedCount++;
            }
        }
    }

    if (flipItems.length === 0) return;

    // FLIP First -> Invert
    for (const item of flipItems) {
        item.prevTransform = item.el.style.transform || '';
        item.prevTransition = item.el.style.transition || '';
        item.el.style.transition = 'none';
        item.el.style.transform = `${item.prevTransform ? `${item.prevTransform} ` : ''}translate3d(${item.dx}px, ${item.dy}px, 0)`;
    }

    // Force style flush once for all moved elements
    void root.offsetWidth;

    // FLIP Play
    requestAnimationFrame(() => {
        for (const item of flipItems) {
            item.el.style.transition = `transform ${FLIP_DURATION_MS}ms ${FLIP_EASING}, opacity ${FADE_DURATION_MS}ms ease`;
            item.el.style.transform = item.prevTransform;
            setTimeout(() => {
                if (item.el.isConnected) {
                    item.el.style.transition = item.prevTransition;
                }
            }, FLIP_DURATION_MS + 40);
        }
    });
}
