/**
 * ConstraintWidgetRenderer.js
 * Interactive Android Studio-style 4-sided Constraint Widget preserving exact existing DOM classes:
 *   .constraint-widget-container, .cw-grid-bg, .cw-view-box, .cw-dim-icon,
 *   .cw-anchor, .cw-kill-btn, .cw-margin, .cw-bias-thumb, .cw-bias-label
 * All styles live in src/styles/preview/constraintWidget.js and are injected via Acode EditorFile `stylesheets`
 * (Shadow-DOM safe — NO document.head injection!).
 */

const SIDE_LABELS = {
    top: 'Top',
    bottom: 'Bottom',
    start: 'Start',
    end: 'End',
};

export class ConstraintWidgetRenderer {
    constructor() {
        this.svgNS = 'http://www.w3.org/2000/svg';
        this._activeCleanup = null;
    }

    _getPortalHost(container) {
        return container.closest?.('.xml-preview-container') || container.closest?.('.attributes-sidebar') || container;
    }

    _closePopovers(container) {
        if (this._activeCleanup) {
            this._activeCleanup();
            this._activeCleanup = null;
        }
        const host = this._getPortalHost(container);
        host.querySelectorAll('.cw-target-popover').forEach((p) => p.remove());
        const root = container.getRootNode?.();
        if (root && root !== document && typeof root.querySelectorAll === 'function') {
            root.querySelectorAll('.cw-target-popover').forEach((p) => p.remove());
        }
    }

    _positionPopover(pop, anchorEl, host) {
        host.appendChild(pop);
        const ar = anchorEl.getBoundingClientRect();
        const pr = pop.getBoundingClientRect();
        const vw = window.innerWidth || 360;
        const vh = window.innerHeight || 640;
        const pw = pr.width || 180;
        const ph = pr.height || 160;
        let left = ar.left + ar.width / 2 - pw / 2;
        left = Math.max(8, Math.min(vw - pw - 8, left));
        let top = ar.bottom + 6;
        if (top + ph > vh - 12) {
            top = Math.max(8, ar.top - ph - 6);
        }
        pop.style.left = `${Math.round(left)}px`;
        pop.style.top = `${Math.round(top)}px`;
    }

    _bindPopoverDismiss(container, pop, anchorEl) {
        const onPointerDown = (e) => {
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
            if (path.includes(pop) || path.includes(anchorEl)) return;
            this._closePopovers(container);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') this._closePopovers(container);
        };
        const scrollArea = container.closest?.('.sidebar-content');
        const onScroll = () => this._closePopovers(container);

        document.addEventListener('pointerdown', onPointerDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        scrollArea?.addEventListener('scroll', onScroll, { passive: true });

        this._activeCleanup = () => {
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
            scrollArea?.removeEventListener('scroll', onScroll);
        };
    }

    createConstraintWidget(data, callbacks = {}) {
        const wrapper = document.createElement('div');
        wrapper.className = 'cw-interactive-root';

        const container = document.createElement('div');
        container.className = 'constraint-widget-container active';

        container.appendChild(this.createGridBackground());
        const svg = this.createSVGLayer();
        container.appendChild(svg);

        const dim = data.dimensions || { layout_width: 'wrap_content', layout_height: 'wrap_content' };
        const cons = data.constraints || {};
        const spacing = data.spacing || {};
        const targets = Array.isArray(callbacks.targets) && callbacks.targets.length > 0 ? callbacks.targets : ['parent'];

        const viewBox = this.createViewBox(dim, callbacks);
        container.appendChild(viewBox);

        const state = this.analyzeState(cons, dim);
        this.drawConnectors(svg, container, state, callbacks);
        this.drawAnchors(container, state, targets, callbacks);
        this.drawMargins(container, state, spacing, callbacks);
        this.drawBiasSliders(container, state, callbacks);

        wrapper.appendChild(container);

        if (callbacks.onCenter || callbacks.onClearAll) {
            const bar = document.createElement('div');
            bar.className = 'cw-quick-actions';
            const mkBtn = (label, title, onClick) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'xhlp-ed-chip';
                b.textContent = label;
                b.title = title;
                b.onclick = (e) => { e.stopPropagation(); onClick(); };
                return b;
            };
            if (callbacks.onCenter) {
                bar.appendChild(mkBtn('Center H', 'Anchor Start & End to parent', () => callbacks.onCenter('horizontal')));
                bar.appendChild(mkBtn('Center V', 'Anchor Top & Bottom to parent', () => callbacks.onCenter('vertical')));
            }
            if (callbacks.onClearAll) {
                const clr = mkBtn('Clear ×', 'Clear all constraints', () => callbacks.onClearAll());
                clr.style.color = '#f87171';
                bar.appendChild(clr);
            }
            wrapper.appendChild(bar);
        }

        return wrapper;
    }

    createSVGLayer() {
        const svg = document.createElementNS(this.svgNS, 'svg');
        svg.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:1;';
        return svg;
    }

    createGridBackground() {
        const grid = document.createElement('div');
        grid.className = 'cw-grid-bg';
        return grid;
    }

    createViewBox(dim, callbacks = {}) {
        const box = document.createElement('div');
        box.className = 'cw-view-box';

        const cycleMode = (current) => {
            if (current === 'wrap_content') return '0dp';
            if (current === '0dp' || current === 'match_constraint') return 'match_parent';
            return 'wrap_content';
        };

        const hDiv = document.createElement('button');
        hDiv.type = 'button';
        hDiv.className = 'cw-dim-icon h';
        hDiv.title = `Height: ${dim.layout_height} (tap to cycle)`;
        hDiv.setAttribute('aria-label', hDiv.title);
        hDiv.innerHTML = `<span class="cw-dim-label">H</span>${this.getDimensionSVG(dim.layout_height, 'vertical')}`;
        hDiv.onclick = (e) => {
            e.stopPropagation();
            callbacks.onChangeDim?.('android:layout_height', cycleMode(dim.layout_height));
        };

        const wDiv = document.createElement('button');
        wDiv.type = 'button';
        wDiv.className = 'cw-dim-icon w';
        wDiv.title = `Width: ${dim.layout_width} (tap to cycle)`;
        wDiv.setAttribute('aria-label', wDiv.title);
        wDiv.innerHTML = `<span class="cw-dim-label">W</span>${this.getDimensionSVG(dim.layout_width, 'horizontal')}`;
        wDiv.onclick = (e) => {
            e.stopPropagation();
            callbacks.onChangeDim?.('android:layout_width', cycleMode(dim.layout_width));
        };

        box.appendChild(hDiv);
        box.appendChild(wDiv);
        return box;
    }

    analyzeState(c, d) {
        const startToStart = c.startToStart || c.leftToLeft;
        const startToEnd = c.startToEnd || c.leftToRight;
        const endToStart = c.endToStart || c.rightToLeft;
        const endToEnd = c.endToEnd || c.rightToRight;

        const hasStart = !!(startToStart || startToEnd);
        const hasEnd = !!(endToEnd || endToStart);
        const wMode = d.layout_width;
        const hasBiasH = hasStart && hasEnd && wMode !== '0dp' && wMode !== 'match_constraint' && wMode !== 'match_parent' && !c.inHorizontalChain;

        const hasTop = !!(c.topToTop || c.topToBottom);
        const hasBottom = !!(c.bottomToBottom || c.bottomToTop);
        const hMode = d.layout_height;
        const hasBiasV = hasTop && hasBottom && hMode !== '0dp' && hMode !== 'match_constraint' && hMode !== 'match_parent' && !c.inVerticalChain;

        return {
            hasStart, hasEnd, hasTop, hasBottom,
            hasBiasH, hasBiasV,
            showSpringH: hasBiasH,
            showSpringV: hasBiasV,
            chainH: c.inHorizontalChain,
            chainV: c.inVerticalChain,
            biasH: Number.isFinite(parseFloat(c.horizontalBias)) ? parseFloat(c.horizontalBias) : 0.5,
            biasV: Number.isFinite(parseFloat(c.verticalBias)) ? parseFloat(c.verticalBias) : 0.5,
        };
    }

    drawConnectors(svg, container, s, callbacks) {
        const cx = 100, cy = 90, half = 40;
        if (s.hasTop) {
            s.showSpringV ? this.drawSpring(svg, cx, cy - half, cx, 15, 'vertical') : this.drawLine(svg, cx, cy - half, cx, 15);
            this.drawKillButton(container, cx, (cy - half + 15) / 2, 'top', callbacks);
        }
        if (s.hasBottom) {
            s.showSpringV ? this.drawSpring(svg, cx, cy + half, cx, 165, 'vertical') : this.drawLine(svg, cx, cy + half, cx, 165);
            this.drawKillButton(container, cx, (cy + half + 165) / 2, 'bottom', callbacks);
        }
        if (s.hasStart) {
            s.showSpringH ? this.drawSpring(svg, cx - half, cy, 15, cy, 'horizontal') : this.drawLine(svg, cx - half, cy, 15, cy);
            this.drawKillButton(container, (cx - half + 15) / 2, cy, 'start', callbacks);
        }
        if (s.hasEnd) {
            s.showSpringH ? this.drawSpring(svg, cx + half, cy, 185, cy, 'horizontal') : this.drawLine(svg, cx + half, cy, 185, cy);
            this.drawKillButton(container, (cx + half + 185) / 2, cy, 'end', callbacks);
        }
    }

    drawSpring(svg, x1, y1, x2, y2, orient) {
        const path = document.createElementNS(this.svgNS, 'path');
        let d = `M ${x1} ${y1}`;
        const segments = 14, amp = 3;
        for (let i = 1; i <= segments; i++) {
            const t = i / segments;
            const px = x1 + (x2 - x1) * t;
            const py = y1 + (y2 - y1) * t;
            const off = i % 2 === 0 ? amp : -amp;
            d += ` L ${px + (orient === 'vertical' ? off : 0)} ${py + (orient === 'horizontal' ? off : 0)}`;
        }
        path.setAttribute('d', d);
        path.setAttribute('stroke', '#546E7A');
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('fill', 'none');
        svg.appendChild(path);
    }

    drawLine(svg, x1, y1, x2, y2) {
        const line = document.createElementNS(this.svgNS, 'line');
        line.setAttribute('x1', x1); line.setAttribute('y1', y1);
        line.setAttribute('x2', x2); line.setAttribute('y2', y2);
        line.setAttribute('stroke', '#507399');
        line.setAttribute('stroke-width', '2');
        svg.appendChild(line);
    }

    drawKillButton(container, x, y, side, callbacks) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cw-kill-btn';
        btn.title = `Remove ${SIDE_LABELS[side]} constraint`;
        btn.setAttribute('aria-label', `Remove ${SIDE_LABELS[side]} constraint`);
        btn.dataset.side = side;
        btn.innerHTML = `<svg width="8" height="8" viewBox="0 0 24 24" stroke="currentColor" stroke-width="4"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
        btn.style.left = `${x}px`;
        btn.style.top = `${y}px`;
        btn.onclick = (e) => {
            e.stopPropagation();
            this._closePopovers(container);
            callbacks.onRemoveConstraint?.(side);
        };
        container.appendChild(btn);
    }

    getDimensionSVG(mode, orient) {
        const isHorz = orient === 'horizontal';
        let d;
        if (mode === 'wrap_content') {
            d = isHorz ? 'M4 5 L10 10 L4 15 M10 5 L16 10 L10 15' : 'M5 4 L10 10 L15 4 M5 10 L10 16 L15 10';
        } else if (mode === '0dp' || mode === 'match_constraint') {
            d = isHorz ? 'M2 10 Q6 4 10 10 T18 10' : 'M10 2 Q16 6 10 10 T10 18';
        } else if (mode === 'match_parent') {
            d = isHorz ? 'M2 10 L18 10 M6 6 L2 10 L6 14 M14 6 L18 10 L14 14' : 'M10 2 L10 18 M6 6 L10 2 L14 6 M6 14 L10 18 L14 14';
        } else {
            d = isHorz ? 'M2 10 L18 10 M2 5 L2 15 M18 5 L18 15' : 'M10 2 L10 18 M5 2 L15 2 M5 18 L15 18';
        }
        return `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
    }

    drawAnchors(container, s, targets, callbacks) {
        const anchors = [
            { x: 100, y: 50, connected: s.hasTop, side: 'top' },
            { x: 100, y: 130, connected: s.hasBottom, side: 'bottom' },
            { x: 60, y: 90, connected: s.hasStart, side: 'start' },
            { x: 140, y: 90, connected: s.hasEnd, side: 'end' },
        ];

        anchors.forEach((a) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `cw-anchor ${a.connected ? 'connected' : ''}`;
            btn.dataset.side = a.side;
            btn.title = a.connected ? `Change or remove ${SIDE_LABELS[a.side]} constraint` : `Add ${SIDE_LABELS[a.side]} constraint (+)`;
            btn.setAttribute('aria-label', btn.title);
            btn.innerHTML = a.connected ? '' : `<svg width="9" height="9" viewBox="0 0 10 10"><path d="M5 1 L5 9 M1 5 L9 5" stroke="currentColor" stroke-width="2"/></svg>`;
            btn.style.left = `${a.x}px`;
            btn.style.top = `${a.y}px`;
            btn.onclick = (e) => {
                e.stopPropagation();
                this._openTargetPopover(container, btn, a.side, targets, callbacks, a.connected);
            };
            container.appendChild(btn);
        });
    }

    _openTargetPopover(container, anchorEl, side, targets, callbacks, hasExisting) {
        this._closePopovers(container);
        const host = this._getPortalHost(container);
        const pop = document.createElement('div');
        pop.className = 'cw-target-popover';
        pop.setAttribute('role', 'menu');
        pop.setAttribute('aria-label', `${SIDE_LABELS[side]} constraint target`);

        const head = document.createElement('div');
        head.className = 'cw-popover-head';
        const title = document.createElement('span');
        title.textContent = `${SIDE_LABELS[side]} → Target`;
        const closeX = document.createElement('button');
        closeX.type = 'button';
        closeX.className = 'cw-popover-close';
        closeX.setAttribute('aria-label', 'Close menu');
        closeX.textContent = '×';
        closeX.onclick = (e) => { e.stopPropagation(); this._closePopovers(container); };
        head.appendChild(title);
        head.appendChild(closeX);
        pop.appendChild(head);

        targets.forEach((t) => {
            const isParent = t === 'parent';
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'cw-target-item';
            row.innerHTML = `<span>${isParent ? 'parent' : `@id/${t}`}</span><span class="cw-target-meta">${isParent ? side : 'edge'}</span>`;
            row.onclick = (e) => {
                e.stopPropagation();
                this._closePopovers(container);
                callbacks.onAddConstraint?.(side, t, isParent ? 'same' : 'opposite', '8dp');
            };
            pop.appendChild(row);
            if (!isParent) {
                const sameRow = document.createElement('button');
                sameRow.type = 'button';
                sameRow.className = 'cw-target-item';
                sameRow.innerHTML = `<span class="cw-target-sub">align @id/${t}</span><span class="cw-target-meta">same</span>`;
                sameRow.onclick = (e) => {
                    e.stopPropagation();
                    this._closePopovers(container);
                    callbacks.onAddConstraint?.(side, t, 'same', '0dp');
                };
                pop.appendChild(sameRow);
            }
        });

        if (hasExisting && callbacks.onRemoveConstraint) {
            const del = document.createElement('button');
            del.type = 'button';
            del.className = 'cw-target-item danger';
            del.textContent = `Delete ${SIDE_LABELS[side]} constraint`;
            del.onclick = (e) => {
                e.stopPropagation();
                this._closePopovers(container);
                callbacks.onRemoveConstraint(side);
            };
            pop.appendChild(del);
        }

        this._positionPopover(pop, anchorEl, host);
        this._bindPopoverDismiss(container, pop, anchorEl);
    }

    drawMargins(container, s, spacing, callbacks) {
        const mData = [
            { side: 'top', x: 122, y: 31, val: spacing.marginTop, show: s.hasTop },
            { side: 'bottom', x: 122, y: 149, val: spacing.marginBottom, show: s.hasBottom },
            { side: 'start', x: 38, y: 74, val: spacing.marginStart, show: s.hasStart },
            { side: 'end', x: 162, y: 74, val: spacing.marginEnd, show: s.hasEnd },
        ];

        mData.forEach((m) => {
            if (!m.show) return;
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'cw-margin';
            el.textContent = m.val || '0dp';
            el.title = `Edit ${SIDE_LABELS[m.side]} margin`;
            el.style.left = `${m.x}px`;
            el.style.top = `${m.y}px`;
            el.onclick = (e) => {
                e.stopPropagation();
                this._openMarginEditor(container, el, m, callbacks);
            };
            container.appendChild(el);
        });
    }

    _openMarginEditor(container, anchorEl, m, callbacks) {
        this._closePopovers(container);
        const host = this._getPortalHost(container);
        const pop = document.createElement('div');
        pop.className = 'cw-target-popover';

        const head = document.createElement('div');
        head.className = 'cw-popover-head';
        head.textContent = `${SIDE_LABELS[m.side]} Margin`;
        pop.appendChild(head);

        const chips = document.createElement('div');
        chips.className = 'cw-popover-chips';
        ['0dp', '8dp', '16dp', '24dp'].forEach((v) => {
            const c = document.createElement('button');
            c.type = 'button';
            c.className = 'xhlp-ed-chip';
            c.textContent = v;
            c.onclick = (e) => {
                e.stopPropagation();
                this._closePopovers(container);
                callbacks.onChangeMargin?.(m.side, v);
            };
            chips.appendChild(c);
        });
        pop.appendChild(chips);

        const row = document.createElement('div');
        row.className = 'cw-popover-row';
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'xhlp-ed-input';
        inp.value = m.val || '0dp';
        inp.style.flex = '1';
        const ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'xhlp-ed-btn primary';
        ok.textContent = 'Set';
        const apply = () => {
            this._closePopovers(container);
            callbacks.onChangeMargin?.(m.side, inp.value.trim());
        };
        ok.onclick = (e) => { e.stopPropagation(); apply(); };
        inp.onkeydown = (e) => {
            if (e.key === 'Enter') apply();
            if (e.key === 'Escape') this._closePopovers(container);
        };
        row.appendChild(inp);
        row.appendChild(ok);
        pop.appendChild(row);

        this._positionPopover(pop, anchorEl, host);
        this._bindPopoverDismiss(container, pop, anchorEl);
        inp.focus();
    }

    drawBiasSliders(container, s, callbacks) {
        if (s.hasBiasH) this.createBiasElement(container, 60, 162, 80, 3, s.biasH, 'horizontal', callbacks);
        if (s.hasBiasV) this.createBiasElement(container, 18, 50, 3, 80, s.biasV, 'vertical', callbacks);
    }

    createBiasElement(container, x, y, w, h, bias, orient, callbacks) {
        const isHorz = orient === 'horizontal';
        const track = document.createElement('div');
        track.className = 'cw-bias-track';
        track.style.cssText = `left:${x}px; top:${y}px; width:${w}px; height:${h}px;`;
        container.appendChild(track);

        const thumb = document.createElement('div');
        thumb.className = 'cw-bias-thumb';
        thumb.style.cursor = isHorz ? 'ew-resize' : 'ns-resize';

        const label = document.createElement('div');
        label.className = 'cw-bias-label';

        const place = (val) => {
            const c = Math.max(0, Math.min(1, val));
            const px = isHorz ? x + w * c : x + 1.5;
            const py = isHorz ? y + 1.5 : y + h * c;
            thumb.style.left = `${px}px`;
            thumb.style.top = `${py}px`;
            thumb.title = `${orient} bias: ${Math.round(c * 100)}%`;
            label.textContent = `${Math.round(c * 100)}%`;
            label.style.left = `${px + (isHorz ? -12 : 10)}px`;
            label.style.top = `${py + (isHorz ? -20 : -8)}px`;
        };
        place(bias);

        let dragging = false;
        let current = bias;
        const updateFromEvent = (ev) => {
            const rect = container.getBoundingClientRect();
            const ptX = ev.clientX - rect.left;
            const ptY = ev.clientY - rect.top;
            current = isHorz ? (ptX - x) / w : (ptY - y) / h;
            current = Math.max(0, Math.min(1, Math.round(current * 20) / 20));
            place(current);
        };

        thumb.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dragging = true;
            thumb.setPointerCapture?.(e.pointerId);
        });
        thumb.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            e.stopPropagation();
            updateFromEvent(e);
        });
        const finish = (e) => {
            if (!dragging) return;
            dragging = false;
            e.stopPropagation();
            callbacks.onChangeBias?.(orient, current);
        };
        thumb.addEventListener('pointerup', finish);
        thumb.addEventListener('pointercancel', finish);

        container.appendChild(thumb);
        container.appendChild(label);
    }
}