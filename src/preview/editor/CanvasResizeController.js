/**
 * Android Studio-style double-tap resize controller:
 *  - Double-tap any non-root [data-xhlp-path] view -> enters resize mode with 4 corner drag dots (NW/NE/SW/SE).
 *  - Dragging any corner smoothly resizes the live element (zoom-aware, min 16dp) with a W × H dp badge.
 *  - Commits android:layout_width / android:layout_height on release (single undo step).
 *  - Tap outside the element/handles (or Escape) cleanly cancels resize mode.
 */
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_DIST_PX = 20;
const MIN_SIZE_DP = 16;

export class CanvasResizeController {
    constructor({ getPreviewRoot, getOverlayHost, onCommitResize, onLiveResize, onCancelDrag, onSelectPath }) {
        this.getPreviewRoot = getPreviewRoot;
        this.getOverlayHost = getOverlayHost;
        this.onCommitResize = onCommitResize;
        this.onLiveResize = onLiveResize;
        this.onCancelDrag = onCancelDrag;
        this.onSelectPath = onSelectPath;

        this.activePath = null;
        this._overlay = null;
        this._badge = null;
        this._drag = null;
        this._lastTap = { time: 0, path: null, x: 0, y: 0 };
        this._root = null;
        this._host = null;
        this._rafPending = false;
        this._motionRaf = null;
        this._motionUntil = 0;

        this._onRootPointerUp = (e) => this._handleRootPointerUp(e);
        this._onDocPointerDown = (e) => this._handleOutsidePointerDown(e);
        this._onMove = (e) => this._handleDragMove(e);
        this._onUp = () => this._handleDragUp();
        this._onCancel = () => this._handleDragCancel();
        this._onTouchBlock = (e) => { if (this._drag && e.cancelable) e.preventDefault(); };
        this._onKeyDown = (e) => { if (e.key === 'Escape' && this.activePath) this.exit(); };
        this._onSync = () => this.scheduleSync();
    }

    isActive() {
        return Boolean(this.activePath);
    }

    isDragging() {
        return Boolean(this._drag);
    }

    attach(root, host) {
        this.detach();
        this._root = root || null;
        this._host = host || null;
        if (!this._root) return;

        this._root.addEventListener('pointerup', this._onRootPointerUp);
        if (this._host) {
            this._host.addEventListener('scroll', this._onSync, { capture: true, passive: true });
            this._host.addEventListener('pointerdown', this._onDocPointerDown, true);
        }
        window.addEventListener('resize', this._onSync, { passive: true });
        window.addEventListener('keydown', this._onKeyDown);
    }

    detach() {
        this.exit();
        if (this._root) this._root.removeEventListener('pointerup', this._onRootPointerUp);
        if (this._host) {
            this._host.removeEventListener('scroll', this._onSync, { capture: true });
            this._host.removeEventListener('pointerdown', this._onDocPointerDown, true);
        }
        window.removeEventListener('resize', this._onSync);
        window.removeEventListener('keydown', this._onKeyDown);
        this._root = null;
        this._host = null;
    }

    _handleRootPointerUp(e) {
        if (this._drag) return;
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target?.closest?.('.xhlp-resize-overlay')) return;
        const el = e.target?.closest?.('[data-xhlp-path]');
        const path = el?.getAttribute?.('data-xhlp-path');
        if (!path || path === '0') {
            this._lastTap = { time: 0, path: null, x: 0, y: 0 };
            return;
        }
        const now = Date.now();
        const dt = now - this._lastTap.time;
        const dist = Math.hypot(e.clientX - this._lastTap.x, e.clientY - this._lastTap.y);
        if (this._lastTap.path === path && dt > 0 && dt <= DOUBLE_TAP_MS && dist <= DOUBLE_TAP_DIST_PX) {
            this._lastTap = { time: 0, path: null, x: 0, y: 0 };
            this.onCancelDrag?.();
            this.enter(path);
            this.onSelectPath?.(path);
            return;
        }
        this._lastTap = { time: now, path, x: e.clientX, y: e.clientY };
    }

    _handleOutsidePointerDown(e) {
        if (!this.activePath || this._drag) return;
        if (e.target?.closest?.('.xhlp-resize-overlay')) return;
        const el = this._getActiveElement();
        if (el && (e.target === el || el.contains(e.target))) return;
        // Let double-tap on another view cleanly switch resize mode instead of eating its first tap
        const nextView = e.target?.closest?.('[data-xhlp-path]');
        if (nextView && nextView.getAttribute('data-xhlp-path') !== this.activePath) {
            this.exit();
            return;
        }
        if (!e.target?.closest?.('#attributes-sidebar, .xhlp-ed-dock')) {
            this.exit();
        }
    }

    _getActiveElement() {
        if (!this.activePath) return null;
        const root = this.getPreviewRoot?.() || this._root;
        return root?.querySelector?.(`[data-xhlp-path="${this.activePath}"]`) || null;
    }

    _getScaleFactors() {
        const root = this.getPreviewRoot?.() || this._root;
        if (!root) return { scaleX: 1, scaleY: 1 };
        const rect = root.getBoundingClientRect();
        return {
            scaleX: (root.offsetWidth > 0 && rect.width > 0) ? rect.width / root.offsetWidth : 1,
            scaleY: (root.offsetHeight > 0 && rect.height > 0) ? rect.height / root.offsetHeight : 1,
        };
    }

    enter(path) {
        if (!path || path === '0') return;
        this.activePath = path;
        this._ensureOverlay();
        this.sync();
    }

    exit() {
        this._stopMotion();
        this._cleanupDrag();
        this.activePath = null;
        if (this._overlay) {
            this._overlay.remove();
            this._overlay = null;
            this._badge = null;
        }
    }

    _ensureOverlay() {
        const host = this.getOverlayHost?.() || this._host;
        if (!host) return;
        if (this._overlay && this._overlay.parentElement === host) return;
        this._overlay?.remove();

        const box = document.createElement('div');
        box.className = 'xhlp-resize-overlay';
        const badge = document.createElement('div');
        badge.className = 'xhlp-resize-badge';
        box.appendChild(badge);

        ['nw', 'ne', 'sw', 'se'].forEach((handle) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'xhlp-resize-dot';
            dot.dataset.handle = handle;
            dot.setAttribute('aria-label', `Resize ${handle.toUpperCase()}`);
            dot.addEventListener('pointerdown', (e) => this._startDrag(handle, e));
            box.appendChild(dot);
        });

        host.appendChild(box);
        this._overlay = box;
        this._badge = badge;
    }

    scheduleSync() {
        if (!this.activePath || this._rafPending) return;
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
        this._rafPending = true;
        raf(() => {
            this._rafPending = false;
            this.sync();
        });
    }

    trackMotion(durationMs = 280) {
        if (!this.activePath) return;
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
        if (!raf) {
            this.sync();
            return;
        }
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        this._motionUntil = Math.max(this._motionUntil, now + durationMs);
        if (this._motionRaf !== null) return;
        const tick = () => {
            if (!this.activePath) { this._motionRaf = null; return; }
            this.sync();
            const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (t < this._motionUntil) this._motionRaf = raf(tick);
            else this._motionRaf = null;
        };
        this._motionRaf = raf(tick);
    }

    _stopMotion() {
        if (this._motionRaf !== null && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(this._motionRaf);
        }
        this._motionRaf = null;
        this._motionUntil = 0;
    }

    sync() {
        if (!this.activePath) return;
        const el = this._getActiveElement();
        const host = this.getOverlayHost?.() || this._host;
        if (!el || !host) {
            this.exit();
            return;
        }
        this._ensureOverlay();
        if (!this._overlay) return;

        const r = el.getBoundingClientRect();
        const hr = host.getBoundingClientRect();
        const { scaleX, scaleY } = this._getScaleFactors();
        const left = r.left - hr.left;
        const top = r.top - hr.top;

        this._overlay.style.left = `${left}px`;
        this._overlay.style.top = `${top}px`;
        this._overlay.style.width = `${Math.max(4, r.width)}px`;
        this._overlay.style.height = `${Math.max(4, r.height)}px`;

        if (this._badge) {
            const wDp = Math.max(1, Math.round(r.width / scaleX));
            const hDp = Math.max(1, Math.round(r.height / scaleY));
            this._badge.textContent = `${wDp} × ${hDp} dp`;
            this._badge.classList.toggle('below', top < 44);
        }
    }

    _startDrag(handle, e) {
        const el = this._getActiveElement();
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        this.onCancelDrag?.();

        const rect = el.getBoundingClientRect();
        const { scaleX, scaleY } = this._getScaleFactors();
        const pRect = el.parentElement?.getBoundingClientRect?.() || rect;
        const maxW = Math.max(MIN_SIZE_DP, Math.round((pRect.width / scaleX) * 1.15));
        const maxH = Math.max(MIN_SIZE_DP, Math.round((pRect.height / scaleY) * 1.15));

        this._drag = {
            handle,
            el,
            path: this.activePath,
            startX: e.clientX,
            startY: e.clientY,
            scaleX,
            scaleY,
            startW: Math.max(MIN_SIZE_DP, rect.width / scaleX),
            startH: Math.max(MIN_SIZE_DP, rect.height / scaleY),
            maxW,
            maxH,
            nextW: Math.round(rect.width / scaleX),
            nextH: Math.round(rect.height / scaleY),
            origLeft: parseFloat(el.style.left),
            origTop: parseFloat(el.style.top),
            prevStyle: {
                width: el.style.width,
                height: el.style.height,
                minWidth: el.style.minWidth,
                maxWidth: el.style.maxWidth,
                minHeight: el.style.minHeight,
                maxHeight: el.style.maxHeight,
                left: el.style.left,
                top: el.style.top,
            },
        };
        this._root?.classList.add('xhlp-dragging-lock');
        this._root?.closest?.('.frame-wrapper')?.classList.add('xhlp-dragging-lock');
        window.addEventListener('pointermove', this._onMove, { passive: false });
        window.addEventListener('touchmove', this._onTouchBlock, { passive: false });
        window.addEventListener('pointerup', this._onUp);
        window.addEventListener('pointercancel', this._onCancel);
    }

    _handleDragMove(e) {
        const d = this._drag;
        if (!d) return;
        if (e.cancelable) e.preventDefault();
        const uDx = (e.clientX - d.startX) / d.scaleX;
        const uDy = (e.clientY - d.startY) / d.scaleY;

        let w = d.startW + (d.handle.includes('e') ? uDx : -uDx);
        let h = d.startH + (d.handle.includes('s') ? uDy : -uDy);
        w = Math.max(MIN_SIZE_DP, Math.min(d.maxW, Math.round(w)));
        h = Math.max(MIN_SIZE_DP, Math.min(d.maxH, Math.round(h)));
        d.nextW = w;
        d.nextH = h;

        d.el.style.setProperty('width', `${w}px`, 'important');
        d.el.style.setProperty('height', `${h}px`, 'important');
        d.el.style.setProperty('min-width', '0', 'important');
        d.el.style.setProperty('max-width', 'none', 'important');
        d.el.style.setProperty('min-height', '0', 'important');
        d.el.style.setProperty('max-height', 'none', 'important');

        if (d.handle.includes('w') && Number.isFinite(d.origLeft)) {
            d.el.style.setProperty('left', `${Math.round(d.origLeft + (d.startW - w))}px`, 'important');
        }
        if (d.handle.includes('n') && Number.isFinite(d.origTop)) {
            d.el.style.setProperty('top', `${Math.round(d.origTop + (d.startH - h))}px`, 'important');
        }

        this.sync();
        this.onLiveResize?.();
    }

    _restoreStyles(d) {
        Object.entries(d.prevStyle).forEach(([k, v]) => {
            if (v) d.el.style[k] = v;
            else d.el.style.removeProperty(k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`));
        });
    }

    _handleDragCancel() {
        const d = this._drag;
        if (!d) return;
        this._cleanupDrag();
        this._restoreStyles(d);
        this.scheduleSync();
        this.onLiveResize?.();
    }

    _handleDragUp() {
        const d = this._drag;
        if (!d) return;
        this._cleanupDrag();
        // Keep resized inline styles until async render swaps DOM, then track FLIP to final ConstraintLayout spot
        const committed = this.onCommitResize?.(d.path, d.nextW, d.nextH);
        if (committed === false) {
            this._restoreStyles(d);
        } else {
            setTimeout(() => { if (d.el.isConnected) this._restoreStyles(d); }, 600);
        }
        this.trackMotion(360);
    }

    _cleanupDrag() {
        if (!this._drag) return;
        this._root?.classList.remove('xhlp-dragging-lock');
        this._root?.closest?.('.frame-wrapper')?.classList.remove('xhlp-dragging-lock');
        window.removeEventListener('pointermove', this._onMove);
        window.removeEventListener('touchmove', this._onTouchBlock);
        window.removeEventListener('pointerup', this._onUp);
        window.removeEventListener('pointercancel', this._onCancel);
        this._drag = null;
    }

    destroy() {
        this.detach();
    }
}
