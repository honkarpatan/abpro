/**
 * Android Studio-style long-press drag & drop controller:
 *  1. Long-press/drag a widget from the Palette -> auto-closes sidepanel -> drops onto exact container/index.
 *  2. Long-press/drag an existing view on the Preview Canvas -> smoothly moves the real view under the
 *     finger (live ConstraintLayout springs update in sync!) and commits bias/margin or reorder on drop.
 *  3. Shadow-DOM-safe hit testing via root.getRootNode().elementsFromPoint().
 */
import { buildSourceMap, findNodeByPath } from 'xhlp/editor';
import { isContainerTag } from './XmlAstMutator.js';
import { computeLiveConstraintBias } from './constraintDragHelper.js';

function getElementsAtPoint(root, clientX, clientY) {
    const rn = root?.getRootNode?.();
    if (rn && typeof rn.elementsFromPoint === 'function') {
        const hits = rn.elementsFromPoint(clientX, clientY);
        if (hits && hits.length > 0) return hits;
    }
    return typeof document.elementsFromPoint === 'function' ? document.elementsFromPoint(clientX, clientY) : [];
}

function measureAnchorSpan(node, parentEl, parentRect, scaleX, scaleY) {
    if (!node || !parentEl) return null;
    const a = node.attrs || {};
    const resolveEdge = (val, edge) => {
        if (!val) return null;
        if (val === 'parent') {
            if (edge === 'left') return 0;
            if (edge === 'right') return parentRect.width / scaleX;
            if (edge === 'top') return 0;
            if (edge === 'bottom') return parentRect.height / scaleY;
        }
        const id = String(val).replace(/^@\+?id\//, '').trim();
        const targetEl = parentEl.querySelector?.(`[id="${id}"]`);
        if (!targetEl) return null;
        const r = targetEl.getBoundingClientRect();
        if (edge === 'left') return (r.left - parentRect.left) / scaleX;
        if (edge === 'right') return (r.right - parentRect.left) / scaleX;
        if (edge === 'top') return (r.top - parentRect.top) / scaleY;
        if (edge === 'bottom') return (r.bottom - parentRect.top) / scaleY;
        return null;
    };

    const left = resolveEdge(a['app:layout_constraintStart_toStartOf'] || a['app:layout_constraintLeft_toLeftOf'], 'left')
        ?? resolveEdge(a['app:layout_constraintStart_toEndOf'] || a['app:layout_constraintLeft_toRightOf'], 'right');
    const right = resolveEdge(a['app:layout_constraintEnd_toEndOf'] || a['app:layout_constraintRight_toRightOf'], 'right')
        ?? resolveEdge(a['app:layout_constraintEnd_toStartOf'] || a['app:layout_constraintRight_toLeftOf'], 'left');
    const top = resolveEdge(a['app:layout_constraintTop_toTopOf'], 'top')
        ?? resolveEdge(a['app:layout_constraintTop_toBottomOf'], 'bottom');
    const bottom = resolveEdge(a['app:layout_constraintBottom_toBottomOf'], 'bottom')
        ?? resolveEdge(a['app:layout_constraintBottom_toTopOf'], 'top');

    return {
        width: (left !== null && right !== null && right > left) ? right - left : undefined,
        height: (top !== null && bottom !== null && bottom > top) ? bottom - top : undefined,
    };
}

export class CanvasDragController {
    constructor({ getPreviewRoot, getXml, onClosePanels, onDropNewWidget, onMoveExisting, onConstraintDrag, onLiveDrag, isBlocked }) {
        this.getPreviewRoot = getPreviewRoot;
        this.getXml = getXml;
        this.onClosePanels = onClosePanels;
        this.onDropNewWidget = onDropNewWidget;
        this.onMoveExisting = onMoveExisting;
        this.onConstraintDrag = onConstraintDrag;
        this.onLiveDrag = onLiveDrag;
        this.isBlocked = isBlocked;

        this._state = null;
        this._ghost = null;
        this._indicator = null;
        this._hoveredBox = null;
        this._holdTimer = null;
        this._onMove = (e) => this._handleMove(e);
        this._onUp = (e) => this._handleUp(e);
        this._onCancel = () => this._handleCancel();
        this._onTouchBlock = (e) => { if (this._state && e.cancelable) e.preventDefault(); };
        this._onContextBlock = (e) => { if (this._state || this._holdTimer) e.preventDefault(); };
        this._lockedEls = [];
    }

    cancelHold() {
        if (this._holdTimer) { clearTimeout(this._holdTimer); this._holdTimer = null; }
    }

    _lockScroll() {
        this._unlockScroll();
        const root = this.getPreviewRoot?.();
        const wrapper = root?.closest?.('.frame-wrapper');
        [root, wrapper].filter(Boolean).forEach((el) => {
            el.classList.add('xhlp-dragging-lock');
            this._lockedEls.push(el);
        });
    }

    _unlockScroll() {
        this._lockedEls.forEach((el) => el.classList.remove('xhlp-dragging-lock'));
        this._lockedEls = [];
    }

    attachToCanvas(root) {
        if (!root) return;
        let startPt = null;
        let targetPath = null;
        let targetEl = null;
        let activePointerId = null;

        const clearHold = () => {
            this.cancelHold();
            startPt = null;
            targetPath = null;
            targetEl = null;
            activePointerId = null;
        };

        root.addEventListener('pointerdown', (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            if (this.isBlocked?.() || e.target?.closest?.('.xhlp-resize-overlay')) return;
            const el = e.target.closest?.('[data-xhlp-path]');
            const path = el?.getAttribute?.('data-xhlp-path');
            if (!path || path === '0') return;

            startPt = { x: e.clientX, y: e.clientY, isTouch: e.pointerType === 'touch' };
            targetPath = path;
            targetEl = el;
            activePointerId = e.pointerId;
            this.cancelHold();
            this._holdTimer = setTimeout(() => {
                this._holdTimer = null;
                if (!startPt || !targetPath || !targetEl || this.isBlocked?.()) return;
                this.startExistingDrag(targetPath, targetEl, startPt.x, startPt.y, activePointerId);
            }, 240);
        });

        root.addEventListener('pointermove', (e) => {
            if (!startPt || !this._holdTimer) return;
            const tol = startPt.isTouch ? 14 : 8;
            if (Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y) > tol) {
                clearHold();
            }
        });
        root.addEventListener('pointerup', clearHold);
        root.addEventListener('pointercancel', clearHold);
        root.addEventListener('contextmenu', this._onContextBlock);
    }

    _bindWindowListeners() {
        window.addEventListener('pointermove', this._onMove, { passive: false });
        window.addEventListener('touchmove', this._onTouchBlock, { passive: false });
        window.addEventListener('pointerup', this._onUp);
        // CRITICAL: abort on pointercancel (never commit a drop using bogus 0,0 coordinates from Android WebView!)
        window.addEventListener('pointercancel', this._onCancel);
    }

    startPaletteDrag(label, built, clientX, clientY) {
        this._cleanup();
        this.onClosePanels?.();
        this._lockScroll();
        this._state = { kind: 'palette', label, built, startX: clientX, startY: clientY, lastX: clientX, lastY: clientY, drop: null };
        this._createGhost(`+ ${label}`, clientX, clientY);
        this._createIndicator();
        this._bindWindowListeners();
    }

    startExistingDrag(path, el, clientX, clientY, pointerId = null) {
        const xml = this.getXml?.() || '';
        const map = buildSourceMap(xml);
        const node = findNodeByPath(map, path);
        if (!node || !node.parentPath) return;
        const parentNode = findNodeByPath(map, node.parentPath);
        const parentEl = el.parentElement;
        const origRect = el.getBoundingClientRect();
        const initParentRect = parentEl?.getBoundingClientRect?.() || origRect;
        const scaleX = (parentEl?.offsetWidth > 0 && initParentRect.width > 0) ? initParentRect.width / parentEl.offsetWidth : 1;
        const scaleY = (parentEl?.offsetHeight > 0 && initParentRect.height > 0) ? initParentRect.height / parentEl.offsetHeight : 1;
        const isConstraintParent = parentNode?.shortTag === 'ConstraintLayout' || parentNode?.shortTag === 'MotionLayout';
        const anchorBounds = isConstraintParent ? measureAnchorSpan(node, parentEl, initParentRect, scaleX, scaleY) : null;

        this._cleanup();
        this.onClosePanels?.();
        this._lockScroll();
        el.classList.add('xhlp-drag-active');
        if (pointerId !== null && typeof el.setPointerCapture === 'function') {
            try { el.setPointerCapture(pointerId); } catch (_) {}
        }
        this._state = {
            kind: 'move',
            path,
            parentPath: node.parentPath,
            node,
            el,
            pointerId,
            isConstraintParent,
            origTransform: el.style.transform || '',
            origTransition: el.style.transition || '',
            initParentRect,
            scaleX,
            scaleY,
            anchorBounds,
            startX: clientX,
            startY: clientY,
            lastX: clientX,
            lastY: clientY,
            hasMoved: false,
            origRect,
            drop: null,
        };
        const label = node.id ? `${node.shortTag} (${node.id})` : node.shortTag;
        this._createGhost(label, clientX, clientY);
        this._createIndicator();
        this._bindWindowListeners();
        if (navigator.vibrate) try { navigator.vibrate(25); } catch (_) {}
    }

    _createGhost(text, x, y) {
        const g = document.createElement('div');
        g.className = 'xhlp-drag-ghost';
        g.textContent = text;
        g.style.left = `${x}px`;
        g.style.top = `${y}px`;
        document.body.appendChild(g);
        this._ghost = g;
    }

    _createIndicator() {
        const ind = document.createElement('div');
        ind.className = 'xhlp-drop-indicator';
        ind.style.display = 'none';
        document.body.appendChild(ind);
        this._indicator = ind;
    }

    _clearHoverHighlight() {
        if (this._hoveredBox) {
            this._hoveredBox.classList.remove('xhlp-drop-target');
            this._hoveredBox = null;
        }
    }

    _resolveDrop(clientX, clientY) {
        const root = this.getPreviewRoot?.();
        if (!root) return null;
        const rect = root.getBoundingClientRect();
        if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
            return null;
        }

        const xml = this.getXml?.() || '';
        const map = buildSourceMap(xml);
        const els = getElementsAtPoint(root, clientX, clientY);

        let containerEl = null;
        let containerNode = null;
        for (const el of els) {
            if (!root.contains(el)) continue;
            const p = el.getAttribute?.('data-xhlp-path');
            if (!p) continue;
            if (this._state?.kind === 'move' && (p === this._state.path || p.startsWith(`${this._state.path}.`))) continue;
            const n = findNodeByPath(map, p);
            if (n && isContainerTag(n.tag)) {
                containerEl = el;
                containerNode = n;
                break;
            }
        }

        if (!containerEl || !containerNode) {
            containerEl = root.querySelector('[data-xhlp-path="0"]') || root;
            containerNode = map.root;
        }
        if (!containerNode) return null;

        const isHorz = containerNode.attrs['android:orientation'] === 'horizontal';
        const childEls = Array.from(containerEl.children).filter((c) => {
            const p = c.getAttribute?.('data-xhlp-path');
            return p && p.startsWith(`${containerNode.path}.`);
        });

        let insertIndex = childEls.length;
        let lineRect = null;
        const cRect = containerEl.getBoundingClientRect();
        for (let i = 0; i < childEls.length; i++) {
            const r = childEls[i].getBoundingClientRect();
            const mid = isHorz ? r.left + r.width / 2 : r.top + r.height / 2;
            const pt = isHorz ? clientX : clientY;
            if (pt < mid) {
                insertIndex = i;
                lineRect = isHorz
                    ? { left: r.left - 1, top: r.top, width: 3, height: Math.max(16, r.height) }
                    : { left: r.left, top: r.top - 1, width: Math.max(24, r.width), height: 3 };
                break;
            }
        }
        if (!lineRect) {
            const last = childEls[childEls.length - 1];
            if (last) {
                const r = last.getBoundingClientRect();
                lineRect = isHorz
                    ? { left: r.right + 1, top: r.top, width: 3, height: Math.max(16, r.height) }
                    : { left: r.left, top: r.bottom + 1, width: Math.max(24, r.width), height: 3 };
            } else {
                lineRect = { left: cRect.left + 8, top: cRect.top + 8, width: Math.max(24, cRect.width - 16), height: 3 };
            }
        }

        return { parentPath: containerNode.path, parentTag: containerNode.shortTag, parentEl: containerEl, index: insertIndex, lineRect };
    }

    _handleMove(e) {
        if (!this._state) return;
        if (e.cancelable) e.preventDefault();
        const st = this._state;
        if (st.pointerId !== null && e.pointerId !== undefined && e.pointerId !== st.pointerId) return;
        if (!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY)) return;
        st.lastX = e.clientX;
        st.lastY = e.clientY;
        const dx = e.clientX - st.startX;
        const dy = e.clientY - st.startY;
        if (Math.hypot(dx, dy) >= 4) st.hasMoved = true;
        if (this._ghost) {
            this._ghost.style.left = `${e.clientX}px`;
            this._ghost.style.top = `${e.clientY}px`;
            if (st.kind === 'move' && st.isConstraintParent) {
                const uDx = Math.round(dx / st.scaleX);
                const uDy = Math.round(dy / st.scaleY);
                this._ghost.textContent = `${uDx >= 0 ? '+' : ''}${uDx}, ${uDy >= 0 ? '+' : ''}${uDy} dp`;
            }
        }
        const drop = this._resolveDrop(e.clientX, e.clientY);
        st.drop = drop;
        this._clearHoverHighlight();

        const isConstraintSameParent = st.kind === 'move'
            && st.isConstraintParent
            && (!drop || drop.parentPath === st.parentPath);

        if (isConstraintSameParent && st.el) {
            const pr = st.initParentRect;
            const minX = (pr.left - st.origRect.left) / st.scaleX;
            const maxX = (pr.right - st.origRect.right) / st.scaleX;
            const minY = (pr.top - st.origRect.top) / st.scaleY;
            const maxY = (pr.bottom - st.origRect.bottom) / st.scaleY;
            const clampedDx = Math.max(minX, Math.min(maxX, dx / st.scaleX));
            const clampedDy = Math.max(minY, Math.min(maxY, dy / st.scaleY));
            st.el.style.transition = 'none';
            st.el.style.transform = `translate3d(${clampedDx}px, ${clampedDy}px, 0)`;
            const live = computeLiveConstraintBias(st.node, clampedDx * st.scaleX, clampedDy * st.scaleY, pr, st.origRect, st.scaleX, st.scaleY, st.anchorBounds);
            if (this._ghost) {
                const parts = [];
                if (live.hBias !== null) parts.push(`H ${Math.round(live.hBias * 100)}%`);
                if (live.vBias !== null) parts.push(`V ${Math.round(live.vBias * 100)}%`);
                if (parts.length > 0) this._ghost.textContent = parts.join(' · ');
            }
            if (this._indicator) this._indicator.style.display = 'none';
            const livePayload = (st.node?.id && (live.hBias !== null || live.vBias !== null))
                ? { id: st.node.id, hBias: live.hBias, vBias: live.vBias } : null;
            this.onLiveDrag?.(livePayload);
            return;
        }

        if (st.el) {
            st.el.style.transform = st.origTransform || '';
        }

        if (drop && this._indicator) {
            drop.parentEl.classList.add('xhlp-drop-target');
            this._hoveredBox = drop.parentEl;
            const lr = drop.lineRect;
            this._indicator.style.display = 'block';
            this._indicator.style.left = `${lr.left}px`;
            this._indicator.style.top = `${lr.top}px`;
            this._indicator.style.width = `${lr.width}px`;
            this._indicator.style.height = `${lr.height}px`;
        } else if (this._indicator) {
            this._indicator.style.display = 'none';
        }
    }

    _handleCancel() {
        if (!this._state) return;
        this._cleanup();
        this.onLiveDrag?.(null);
    }

    _handleUp(e) {
        if (!this._state) return;
        const st = this._state;
        const drop = st.drop;
        const endX = (Number.isFinite(e?.clientX) && (e.clientX !== 0 || e.clientY !== 0)) ? e.clientX : st.lastX;
        const endY = (Number.isFinite(e?.clientY) && (e.clientX !== 0 || e.clientY !== 0)) ? e.clientY : st.lastY;
        const dx = endX - st.startX;
        const dy = endY - st.startY;
        const isConstraintDrop = st.kind === 'move' && st.isConstraintParent && (!drop || drop.parentPath === st.parentPath);
        const willCommitConstraint = isConstraintDrop && Boolean(this.onConstraintDrag) && Math.hypot(dx, dy) >= 4;

        // Keep dragged transform on DOM until async render replaces the node -> ZERO snap-back flash!
        this._cleanup({ preserveTransform: willCommitConstraint });

        if (st.kind === 'palette') {
            if (drop) this.onDropNewWidget?.(st.built, drop.parentPath, drop.index);
            return;
        }

        if (willCommitConstraint) {
            const parentEl = drop?.parentEl || st.el?.parentElement;
            const committed = this.onConstraintDrag(st.path, dx, dy, drop?.parentEl?.getBoundingClientRect?.() || st.initParentRect, st.origRect, parentEl, st.anchorBounds);
            if (committed === false && st.el) {
                st.el.style.transform = st.origTransform || '';
                st.el.style.transition = st.origTransition || '';
                this.onLiveDrag?.(null);
            } else if (st.el) {
                setTimeout(() => {
                    if (st.el.isConnected) {
                        st.el.style.transform = st.origTransform || '';
                        st.el.style.transition = st.origTransition || '';
                    }
                }, 600);
            }
        } else if (drop && st.hasMoved) {
            this.onLiveDrag?.(null);
            this.onMoveExisting?.(st.path, drop.parentPath, drop.index);
        } else {
            this.onLiveDrag?.(null);
        }
    }

    _cleanup(opts = {}) {
        this.cancelHold();
        this._clearHoverHighlight();
        this._unlockScroll();
        if (this._state?.el) {
            if (this._state.pointerId !== null && typeof this._state.el.releasePointerCapture === 'function') {
                try { this._state.el.releasePointerCapture(this._state.pointerId); } catch (_) {}
            }
            this._state.el.classList.remove('xhlp-drag-active');
            if (!opts.preserveTransform) {
                this._state.el.style.transform = this._state.origTransform || '';
                this._state.el.style.transition = this._state.origTransition || '';
            }
        }
        this._ghost?.remove();
        this._indicator?.remove();
        this._ghost = null;
        this._indicator = null;
        this._state = null;
        window.removeEventListener('pointermove', this._onMove);
        window.removeEventListener('touchmove', this._onTouchBlock);
        window.removeEventListener('pointerup', this._onUp);
        window.removeEventListener('pointercancel', this._onCancel);
    }

    destroy() {
        this._cleanup();
    }
}
