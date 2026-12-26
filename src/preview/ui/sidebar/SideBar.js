// SideBar.js - Existing #attributes-sidebar upgraded into a LIVE Android Studio Attributes Panel
// Reuses the exact original DOM & CSS classes (zero duplicate sidebar).
// Stays above Logcat via --xhlp-logcat-height and supports inline attribute editing + interactive Constraint Widget.

import { ConstraintWidgetRenderer } from './ConstraintWidgetRenderer.js';

export class SideBar {
    constructor() {
        this.isOpen = false;
        this.selectedViewData = null;
        this.sidebarElement = null;
        this.editorCallbacks = null;
        this.constraintRenderer = new ConstraintWidgetRenderer();
        this.suppressAutoOpen = false;

        this.expandedSections = {
            id: true,
            layout: true,
            common: true,
            transform: false,
            text: true,
            image: true,
            custom: false,
        };

        this.isResizingWidth = false;
        this.isResizingHeight = false;
        this._dragMoved = false;
        this._pressedToggleBtn = false;
        this._parentObserver = null;
        this.startX = 0;
        this.startY = 0;
        this.startWidth = 0;
        this.startTop = 0;

        const savedWidth = parseInt(localStorage.getItem('aid_sidebar_width'), 10);
        this.currentWidth = Number.isFinite(savedWidth) ? Math.max(220, savedWidth) : 280;
        this.isCollapsed = localStorage.getItem('aid_sidebar_collapsed') === 'true';
        const savedCustomTop = parseInt(localStorage.getItem('aid_sidebar_custom_top'), 10);
        this.customTop = Number.isFinite(savedCustomTop) ? savedCustomTop : null;

        this.init();
    }

    init() {
        this.createSidebarDOM();
        this.attachEventListeners();
        this.updateVerticalPosition(false);
    }

    setEditorCallbacks(callbacks) {
        this.editorCallbacks = callbacks || null;
        if (this.isOpen) this.render();
    }

    createSidebarDOM() {
        this.sidebarElement = document.createElement('div');
        this.sidebarElement.id = 'attributes-sidebar';
        this.sidebarElement.className = 'attributes-sidebar hidden';
        this.sidebarElement.style.width = `${this.currentWidth}px`;
        this.sidebarElement.style.minWidth = '220px';
        this.sidebarElement.style.maxWidth = '85vw';

        this.sidebarElement.innerHTML = `
            <div class="resize-handle-left" title="Drag to resize width"></div>
            <div style="height:4px !important;" class="resize-handle-top" title="Drag to resize height">
                <div class="resize-handle-visual"></div>
            </div>

            <div class="sidebar-header">
                <button type="button" class="sidebar-toggle-btn" title="Toggle Height">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                </button>
                <div class="sidebar-title">Attributes</div>
                <div style="display:flex; align-items:center; gap:2px; flex-shrink:0;">
                    <button type="button" class="sidebar-undo-btn xhlp-ed-icon-btn" title="Undo" style="display:none;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a5 5 0 0 1 0 10h-3"/></svg>
                    </button>
                    <button type="button" class="sidebar-delete-btn xhlp-ed-icon-btn" title="Delete view" style="display:none; color:#f87171;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>
                    </button>
                    <button type="button" class="sidebar-close" title="Close">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>
            </div>

            <div class="sidebar-content">
                <div class="empty-state" style="padding: 20px; color: var(--secondary-text-color); text-align: center; display: none;">
                    Select a view to inspect or edit properties
                </div>
                <div class="sidebar-data-container"></div>
            </div>
        `;
    }

    attachTo(parentElement) {
        if (parentElement && this.sidebarElement) {
            parentElement.appendChild(this.sidebarElement);
        } else {
            document.body.appendChild(this.sidebarElement);
        }
        this._observeParent();
        this.updateVerticalPosition(false);
    }

    _observeParent() {
        if (this._parentObserver) {
            this._parentObserver.disconnect();
            this._parentObserver = null;
        }
        const parent = this.sidebarElement?.parentElement;
        if (parent && typeof MutationObserver !== 'undefined') {
            this._parentObserver = new MutationObserver(() => {
                if (!this.isResizingHeight) this.updateVerticalPosition(false);
            });
            this._parentObserver.observe(parent, { attributes: true, attributeFilter: ['style'] });
        }
    }

    attachEventListeners() {
        const widthHandle = this.sidebarElement.querySelector('.resize-handle-left');
        const startW = (e) => { e.preventDefault(); e.stopPropagation(); this.startResizeWidth(e); };
        widthHandle.addEventListener('mousedown', startW);
        widthHandle.addEventListener('touchstart', startW, { passive: false });

        // Drag ANYWHERE on the header (or top resize edge) to resize/expand — even when fully collapsed
        const heightHandle = this.sidebarElement.querySelector('.resize-handle-top');
        const header = this.sidebarElement.querySelector('.sidebar-header');
        const startH = (e) => {
            const actionBtn = e.target.closest?.('.sidebar-close, .sidebar-undo-btn, .sidebar-delete-btn');
            if (actionBtn) return;
            this._pressedToggleBtn = Boolean(e.target.closest?.('.sidebar-toggle-btn'));
            this._dragMoved = false;
            if (!this._pressedToggleBtn) {
                e.preventDefault();
            }
            e.stopPropagation();
            this.startResizeHeight(e);
        };
        heightHandle.addEventListener('mousedown', startH);
        heightHandle.addEventListener('touchstart', startH, { passive: false });
        if (header) {
            header.addEventListener('mousedown', startH);
            header.addEventListener('touchstart', startH, { passive: false });
        }

        this._moveHandler = (e) => this.resize(e);
        this._upHandler = () => this.stopResize();
        this._winResizeHandler = () => { if (!this.isResizingHeight) this.updateVerticalPosition(false); };
        document.addEventListener('mousemove', this._moveHandler);
        document.addEventListener('mouseup', this._upHandler);
        document.addEventListener('touchmove', this._moveHandler, { passive: false });
        document.addEventListener('touchend', this._upHandler);
        window.addEventListener('resize', this._winResizeHandler, { passive: true });

        const closeBtn = this.sidebarElement.querySelector('.sidebar-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.suppressAutoOpen = true;
                this.close();
            });
        }

        const undoBtn = this.sidebarElement.querySelector('.sidebar-undo-btn');
        if (undoBtn) undoBtn.onclick = (e) => { e.stopPropagation(); this.editorCallbacks?.onUndo?.(); };

        const delBtn = this.sidebarElement.querySelector('.sidebar-delete-btn');
        if (delBtn) delBtn.onclick = (e) => { e.stopPropagation(); this.editorCallbacks?.onDelete?.(); };

        const toggleBtn = this.sidebarElement.querySelector('.sidebar-toggle-btn');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._dragMoved) {
                    this._dragMoved = false;
                    return;
                }
                this.isCollapsed = !this.isCollapsed;
                if (!this.isCollapsed) this.customTop = null;
                localStorage.setItem('aid_sidebar_collapsed', String(this.isCollapsed));
                localStorage.removeItem('aid_sidebar_custom_top');
                this.updateVerticalPosition(true);
            });
        }
    }

    resetAutoOpen() {
        this.suppressAutoOpen = false;
    }

    _getTopOffset() {
        const parent = this.sidebarElement?.parentElement;
        const toolbar = parent?.querySelector?.('.preview-toolbar');
        if (toolbar && toolbar.offsetHeight > 0) return toolbar.offsetHeight;
        return 42;
    }

    _getLogcatHeight() {
        const parent = this.sidebarElement?.parentElement;
        if (!parent) return 0;
        const inlineRaw = parseInt(parent.style?.getPropertyValue?.('--xhlp-logcat-height') || '', 10);
        if (Number.isFinite(inlineRaw) && inlineRaw >= 0) return inlineRaw;
        if (typeof getComputedStyle === 'function') {
            const compRaw = parseInt(getComputedStyle(parent).getPropertyValue('--xhlp-logcat-height') || '', 10);
            if (Number.isFinite(compRaw) && compRaw >= 0) return compRaw;
        }
        return 0;
    }

    _getHeaderHeight() {
        const header = this.sidebarElement?.querySelector?.('.sidebar-header');
        return Math.max(36, header?.offsetHeight || 38);
    }

    _getVerticalBounds() {
        const parentH = this.sidebarElement?.parentElement?.clientHeight || window.innerHeight;
        const minTop = this._getTopOffset();
        const logcatH = this._getLogcatHeight();
        const headerH = this._getHeaderHeight();
        const maxTop = Math.max(minTop, parentH - logcatH - headerH);
        return { minTop, maxTop, parentH, logcatH, headerH };
    }

    updateVerticalPosition() {
        if (!this.sidebarElement) return;
        const toggleBtn = this.sidebarElement.querySelector('.sidebar-toggle-btn');
        const { minTop, maxTop } = this._getVerticalBounds();

        let nextTop;
        if (this.isCollapsed) {
            nextTop = maxTop;
        } else if (this.customTop !== null) {
            nextTop = Math.max(minTop, Math.min(maxTop, this.customTop));
        } else {
            nextTop = minTop;
        }

        this.sidebarElement.style.top = `${nextTop}px`;
        this.sidebarElement.classList.toggle('collapsed', this.isCollapsed);
        if (toggleBtn) toggleBtn.classList.toggle('collapsed', this.isCollapsed);
    }

    getClientX(e) { return e.touches ? e.touches[0].clientX : e.clientX; }
    getClientY(e) { return e.touches ? e.touches[0].clientY : e.clientY; }

    startResizeWidth(e) {
        this.isResizingWidth = true;
        this.startX = this.getClientX(e);
        this.startWidth = this.sidebarElement.getBoundingClientRect().width;
        document.body.style.cursor = 'col-resize';
        this.sidebarElement.classList.add('resizing');
    }

    startResizeHeight(e) {
        this.isResizingHeight = true;
        this.startY = this.getClientY(e);
        this.startTop = this.sidebarElement.offsetTop;
        document.body.style.cursor = 'ns-resize';
        this.sidebarElement.classList.add('resizing');
    }

    resize(e) {
        if (!this.isResizingWidth && !this.isResizingHeight) return;

        if (this.isResizingWidth) {
            if (e.type === 'touchmove') e.preventDefault();
            const newWidth = this.startWidth + (this.startX - this.getClientX(e));
            if (newWidth >= 220 && newWidth <= window.innerWidth * 0.9) {
                this.sidebarElement.style.width = `${newWidth}px`;
                this.currentWidth = newWidth;
            }
        }
        if (this.isResizingHeight) {
            const dy = this.getClientY(e) - this.startY;
            if (!this._dragMoved && Math.abs(dy) < 5) return;
            this._dragMoved = true;
            if (e.type === 'touchmove') e.preventDefault();

            const { minTop, maxTop } = this._getVerticalBounds();
            const nextTop = Math.max(minTop, Math.min(maxTop, this.startTop + dy));
            this.sidebarElement.style.top = `${nextTop}px`;
            const collapsedNow = nextTop >= maxTop - 16;
            this.isCollapsed = collapsedNow;
            this.customTop = collapsedNow ? null : nextTop;
            this.sidebarElement.classList.toggle('collapsed', collapsedNow);
            this.sidebarElement.querySelector('.sidebar-toggle-btn')?.classList.toggle('collapsed', collapsedNow);
        }
    }

    stopResize() {
        if (!this.isResizingWidth && !this.isResizingHeight) return;
        const wasHeight = this.isResizingHeight;
        const didMove = this._dragMoved;
        this.isResizingWidth = false;
        this.isResizingHeight = false;
        this._pressedToggleBtn = false;
        document.body.style.cursor = '';
        this.sidebarElement.classList.remove('resizing');

        if (wasHeight && didMove) {
            const { maxTop } = this._getVerticalBounds();
            const currentTop = this.sidebarElement.offsetTop;
            if (currentTop >= maxTop - 16) {
                this.isCollapsed = true;
                this.customTop = null;
                this.sidebarElement.style.top = `${maxTop}px`;
            } else {
                this.isCollapsed = false;
                this.customTop = currentTop;
            }
            this.sidebarElement.classList.toggle('collapsed', this.isCollapsed);
            this.sidebarElement.querySelector('.sidebar-toggle-btn')?.classList.toggle('collapsed', this.isCollapsed);
            // Keep click suppression only for the toggle button's synthetic click after drag
            setTimeout(() => { this._dragMoved = false; }, 0);
        }

        localStorage.setItem('aid_sidebar_width', String(Math.round(this.currentWidth)));
        localStorage.setItem('aid_sidebar_collapsed', String(this.isCollapsed));
        if (!this.isCollapsed && this.customTop !== null) {
            localStorage.setItem('aid_sidebar_custom_top', String(Math.round(this.customTop)));
        } else {
            localStorage.removeItem('aid_sidebar_custom_top');
        }
    }

    open(inspectorData) {
        this.selectedViewData = inspectorData;
        this.isOpen = true;
        this.render();
        this.sidebarElement.classList.remove('hidden');
        this.sidebarElement.classList.add('open');
        this.updateVerticalPosition(false);
        const sidebarBtn = document.getElementById('btn-sidebar');
        if (sidebarBtn) sidebarBtn.style.color = '#64C8FF';
    }

    close() {
        this.isOpen = false;
        if (this.sidebarElement) {
            this.sidebarElement.classList.remove('open');
            this.sidebarElement.classList.add('hidden');
        }
        const sidebarBtn = document.getElementById('btn-sidebar');
        if (sidebarBtn) sidebarBtn.style.color = '';
    }

    _canEdit() {
        return Boolean(this.editorCallbacks?.onChangeAttr);
    }

    render() {
        const scrollArea = this.sidebarElement.querySelector('.sidebar-content');
        const prevScrollTop = scrollArea ? scrollArea.scrollTop : 0;
        const data = this.selectedViewData;
        const titleEl = this.sidebarElement.querySelector('.sidebar-title');
        const emptyState = this.sidebarElement.querySelector('.empty-state');
        const dataContainer = this.sidebarElement.querySelector('.sidebar-data-container');
        const undoBtn = this.sidebarElement.querySelector('.sidebar-undo-btn');
        const delBtn = this.sidebarElement.querySelector('.sidebar-delete-btn');

        if (undoBtn) undoBtn.style.display = this.editorCallbacks?.canUndo?.() ? 'inline-flex' : 'none';
        if (delBtn) delBtn.style.display = (this._canEdit() && data?.meta?.path && data.meta.path !== '0') ? 'inline-flex' : 'none';

        if (!data || !data.meta) {
            titleEl.textContent = 'Attributes';
            emptyState.style.display = 'block';
            dataContainer.innerHTML = '';
            return;
        }

        data.dimensions = data.dimensions || { layout_width: 'wrap_content', layout_height: 'wrap_content' };
        data.constraints = data.constraints || {};
        data.spacing = data.spacing || {};
        data.appearance = data.appearance || {};
        data.bounds = data.bounds || { x: 0, y: 0, width: 0, height: 0 };
        data.attributes = data.attributes || {};
        const raw = data.rawAttrs || {};

        emptyState.style.display = 'none';
        titleEl.textContent = data.meta.id ? `${data.meta.type} (${data.meta.id})` : `${data.meta.type}`;
        dataContainer.innerHTML = '';

        // 1. Declared Attributes (editable!)
        dataContainer.appendChild(this.createSection('Declared Attributes', 'id', () => {
            const box = document.createElement('div');
            box.className = 'section-body';
            box.appendChild(this.createEditableRow('id', 'android:id', raw['android:id'] || (data.meta.id ? `@+id/${data.meta.id}` : ''), 'text'));
            box.appendChild(this.createSizeRow('layout_width', 'android:layout_width', data.dimensions.layout_width));
            box.appendChild(this.createSizeRow('layout_height', 'android:layout_height', data.dimensions.layout_height));
            return box;
        }));

        // 2. Layout & Interactive 4-sided Constraint Widget
        dataContainer.appendChild(this.createSection('Layout', 'layout', () => {
            const box = document.createElement('div');
            box.className = 'section-body';

            const cwCallbacks = this._canEdit() ? {
                targets: this.editorCallbacks.getConstraintTargets?.() || ['parent'],
                onAddConstraint: (side, target, relation, margin) => this.editorCallbacks.onAddConstraint?.(side, target, relation, margin),
                onRemoveConstraint: (side) => this.editorCallbacks.onRemoveConstraint?.(side),
                onChangeMargin: (side, val) => this.editorCallbacks.onChangeMargin?.(side, val),
                onChangeBias: (axis, val) => this.editorCallbacks.onChangeBias?.(axis, val),
                onChangeDim: (attr, val) => this.editorCallbacks.onChangeAttr?.(attr, val),
                onCenter: (axis) => this.editorCallbacks.onCenter?.(axis),
                onClearAll: () => this.editorCallbacks.onClearAllConstraints?.(),
            } : {};

            box.appendChild(this.constraintRenderer.createConstraintWidget(data, cwCallbacks));

            if (/LinearLayout/.test(data.meta.type)) {
                box.appendChild(this.createChipRow('orientation', 'android:orientation', raw['android:orientation'] || 'horizontal', ['horizontal', 'vertical']));
            }

            const cDiv = document.createElement('div');
            cDiv.style.marginTop = '12px';
            cDiv.innerHTML = `<div class="section-subheader">Constraints</div>`;
            const c = data.constraints;
            const s = data.spacing;
            const rows = [
                ['start', 'Start → Start', c.startToStart, s.marginStart],
                ['start', 'Start → End', c.startToEnd, s.marginStart],
                ['end', 'End → End', c.endToEnd, s.marginEnd],
                ['end', 'End → Start', c.endToStart, s.marginEnd],
                ['top', 'Top → Top', c.topToTop, s.marginTop],
                ['top', 'Top → Bottom', c.topToBottom, s.marginTop],
                ['bottom', 'Bottom → Top', c.bottomToTop, s.marginBottom],
                ['bottom', 'Bottom → Bottom', c.bottomToBottom, s.marginBottom],
            ];
            let hasAny = false;
            rows.forEach(([side, label, target, margin]) => {
                if (!target) return;
                hasAny = true;
                cDiv.appendChild(this.createConstraintRow(side, label, target, margin));
            });
            if (!hasAny) {
                const hint = document.createElement('div');
                hint.style.cssText = 'font-size:10px; color:var(--secondary-text-color); padding:4px 0;';
                hint.textContent = 'Tap a + circle above to add constraints';
                cDiv.appendChild(hint);
            }
            box.appendChild(cDiv);
            return box;
        }));

        // 3. Common Attributes (editable!)
        dataContainer.appendChild(this.createSection('Common Attributes', 'common', () => {
            const box = document.createElement('div');
            box.className = 'section-body';
            const a = data.appearance;
            const b = data.bounds;
            const s = data.spacing;

            box.appendChild(this.createChipRow('visibility', 'android:visibility', a.visibility || 'visible', ['visible', 'invisible', 'gone']));
            box.appendChild(this.createEditableRow('background', 'android:background', a.background || '', 'color'));
            box.appendChild(this.createEditableRow('alpha', 'android:alpha', raw['android:alpha'] || a.alpha || '', 'text'));
            box.appendChild(this.createEditableRow('elevation', 'android:elevation', raw['android:elevation'] || a.elevation || '', 'text'));
            box.appendChild(this.createEditableRow('padding', 'android:padding', s.padding || '', 'text'));
            box.appendChild(this.createEditableRow('gravity', 'android:gravity', raw['android:gravity'] || '', 'text'));

            const coordHeader = document.createElement('div');
            coordHeader.className = 'section-subheader';
            coordHeader.style.marginTop = '10px';
            coordHeader.textContent = 'Computed (Px)';
            box.appendChild(coordHeader);
            box.appendChild(this.createAttributeRow('x / y', `${b.x}, ${b.y}`));
            box.appendChild(this.createAttributeRow('w × h', `${b.width} × ${b.height}`));
            return box;
        }));

        // 4. Text Appearance
        if (data.attributes?.text || /TextView|Button|EditText|CheckBox|RadioButton|Switch|Chip/.test(data.meta.type)) {
            dataContainer.appendChild(this.createSection('Text Appearance', 'text', () => {
                const box = document.createElement('div');
                box.className = 'section-body';
                const t = data.attributes?.text || {};
                box.appendChild(this.createEditableRow('text', 'android:text', t.text || raw['android:text'] || '', 'text'));
                box.appendChild(this.createEditableRow('textSize', 'android:textSize', t.textSize || raw['android:textSize'] || '', 'text'));
                box.appendChild(this.createEditableRow('textColor', 'android:textColor', t.textColor || raw['android:textColor'] || '', 'color'));
                box.appendChild(this.createChipRow('textStyle', 'android:textStyle', t.textStyle || raw['android:textStyle'] || 'normal', ['normal', 'bold', 'italic']));
                return box;
            }));
        }

        // 5. Image Properties
        if (data.attributes?.image || /ImageView|ImageButton/.test(data.meta.type)) {
            dataContainer.appendChild(this.createSection('Image Properties', 'image', () => {
                const box = document.createElement('div');
                box.className = 'section-body';
                const img = data.attributes?.image || {};
                box.appendChild(this.createEditableRow('src', 'android:src', img.src || raw['android:src'] || '', 'text'));
                box.appendChild(this.createEditableRow('scaleType', 'android:scaleType', img.scaleType || raw['android:scaleType'] || '', 'text'));
                box.appendChild(this.createEditableRow('tint', 'app:tint', img.tint || raw['app:tint'] || '', 'color'));
                return box;
            }));
        }

        // 6. Add Custom Attribute
        if (this._canEdit()) {
            dataContainer.appendChild(this.createSection('Add / Edit Custom', 'custom', () => {
                const box = document.createElement('div');
                box.className = 'section-body';
                const nameInp = document.createElement('input');
                nameInp.className = 'xhlp-ed-input';
                nameInp.placeholder = 'e.g. android:layout_weight';
                const valInp = document.createElement('input');
                valInp.className = 'xhlp-ed-input';
                valInp.placeholder = 'value';
                valInp.style.marginTop = '4px';
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'xhlp-ed-btn primary';
                btn.textContent = 'Apply Attribute';
                btn.style.marginTop = '6px';
                btn.onclick = () => {
                    const k = nameInp.value.trim();
                    if (!k) return;
                    this.editorCallbacks.onChangeAttr(k, valInp.value.trim());
                };
                box.appendChild(nameInp);
                box.appendChild(valInp);
                box.appendChild(btn);
                return box;
            }));
        }

        if (scrollArea && prevScrollTop > 0) {
            scrollArea.scrollTop = prevScrollTop;
        }
    }

    createSection(title, key, contentBuilder) {
        const section = document.createElement('div');
        section.className = 'sidebar-section';
        const header = document.createElement('div');
        header.className = 'section-header';
        header.innerHTML = `
            <svg class="chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="${this.expandedSections[key] ? '6 9 12 15 18 9' : '9 18 15 12 9 6'}"></polyline>
            </svg>
            <span class="section-title">${title}</span>
        `;
        header.addEventListener('click', () => {
            this.expandedSections[key] = !this.expandedSections[key];
            this.render();
        });
        section.appendChild(header);
        if (this.expandedSections[key]) section.appendChild(contentBuilder());
        return section;
    }

    createEditableRow(label, attrName, value, type = 'text') {
        if (!this._canEdit()) return type === 'color' ? this.createColorRow(label, value || '—') : this.createAttributeRow(label, value || '—');
        const row = document.createElement('div');
        row.className = 'attr-row';
        row.style.alignItems = 'center';
        row.style.gap = '6px';

        const lbl = document.createElement('span');
        lbl.className = 'attr-label';
        lbl.textContent = label;
        lbl.style.flexShrink = '0';

        const right = document.createElement('div');
        right.style.cssText = 'display:flex; align-items:center; gap:4px; flex:1; min-width:0; justify-content:flex-end;';

        if (type === 'color' && value && /^#[0-9a-fA-F]{3,8}$/.test(value)) {
            const swatch = document.createElement('span');
            swatch.style.cssText = `width:12px; height:12px; border-radius:3px; border:1px solid var(--border-color); background:${value}; flex-shrink:0;`;
            right.appendChild(swatch);
        }

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'xhlp-ed-input';
        inp.value = value || '';
        inp.placeholder = 'unset';
        inp.style.cssText = 'max-width:130px; padding:3px 6px; text-align:right; font-family:monospace;';
        const commit = () => {
            const next = inp.value.trim();
            if (next !== (value || '')) this.editorCallbacks.onChangeAttr(attrName, next);
        };
        inp.onchange = commit;
        inp.onkeydown = (e) => { if (e.key === 'Enter') { commit(); inp.blur(); } };
        right.appendChild(inp);

        row.appendChild(lbl);
        row.appendChild(right);
        return row;
    }

    createSizeRow(label, attrName, value) {
        if (!this._canEdit()) return this.createAttributeRow(label, value || 'wrap_content');
        const wrap = document.createElement('div');
        wrap.style.cssText = 'padding:5px 0; border-bottom:1px solid var(--border-color);';
        const top = this.createEditableRow(label, attrName, value, 'text');
        top.style.borderBottom = 'none';
        top.style.padding = '0 0 4px 0';
        wrap.appendChild(top);
        const chips = document.createElement('div');
        chips.className = 'xhlp-ed-chips';
        ['wrap_content', 'match_parent', '0dp'].forEach((opt) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `xhlp-ed-chip ${value === opt ? 'active' : ''}`;
            b.textContent = opt;
            b.onclick = () => this.editorCallbacks.onChangeAttr(attrName, opt);
            chips.appendChild(b);
        });
        wrap.appendChild(chips);
        return wrap;
    }

    createChipRow(label, attrName, value, options) {
        if (!this._canEdit()) return this.createAttributeRow(label, value);
        const wrap = document.createElement('div');
        wrap.style.cssText = 'padding:5px 0; border-bottom:1px solid var(--border-color); display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;';
        const lbl = document.createElement('span');
        lbl.className = 'attr-label';
        lbl.textContent = label;
        const chips = document.createElement('div');
        chips.className = 'xhlp-ed-chips';
        chips.style.marginBottom = '0';
        options.forEach((opt) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `xhlp-ed-chip ${value === opt ? 'active' : ''}`;
            b.textContent = opt;
            b.onclick = () => this.editorCallbacks.onChangeAttr(attrName, opt);
            chips.appendChild(b);
        });
        wrap.appendChild(lbl);
        wrap.appendChild(chips);
        return wrap;
    }

    createAttributeRow(label, value) {
        const row = document.createElement('div');
        row.className = 'attr-row';
        row.innerHTML = `<span class="attr-label">${label}</span><span class="attr-value">${value}</span>`;
        return row;
    }

    createColorRow(label, value) {
        const row = document.createElement('div');
        row.className = 'attr-row';
        const preview = value && (value.startsWith('#') || value.startsWith('rgb'))
            ? `<span style="display:inline-block;width:12px;height:12px;background:${value};border-radius:50%;border:1px solid #555;margin-right:6px;"></span>`
            : '';
        row.innerHTML = `<span class="attr-label">${label}</span><span class="attr-value" style="display:flex;align-items:center;">${preview}${value}</span>`;
        return row;
    }

    createConstraintRow(side, label, target, margin) {
        const row = document.createElement('div');
        row.className = 'constraint-row';
        const cleanTarget = target ? target.replace(/^@\+?id\//, '') : 'null';
        const marginText = (margin !== undefined && margin !== 0 && margin !== '0dp') ? `<span class="margin-badge">${margin}</span>` : '';
        row.innerHTML = `<span>${label}</span><div style="display:flex;gap:6px;align-items:center"><span class="constraint-target">${cleanTarget}</span>${marginText}</div>`;
        if (this._canEdit()) {
            const del = document.createElement('button');
            del.type = 'button';
            del.textContent = '×';
            del.title = `Remove ${side} constraint`;
            del.style.cssText = 'border:1px solid var(--border-color); background:transparent; color:#f87171; border-radius:3px; width:18px; height:18px; cursor:pointer; line-height:1; padding:0;';
            del.onclick = () => this.editorCallbacks.onRemoveConstraint?.(side);
            row.lastElementChild.appendChild(del);
        }
        return row;
    }
}

export function openInspectorSidebar(viewId, inspectorData = null) {
    const toolbar = window.__toolbarControls;
    if (!toolbar || !toolbar.sidebar) return;
    window.__selectedViewId = viewId;
    if (inspectorData) {
        toolbar.sidebar.open(inspectorData);
    } else if (viewId && toolbar.ui?.editorDock) {
        toolbar.ui.editorDock.selectById(viewId, true);
    } else if (viewId) {
        const data = toolbar.buildInspectorData(viewId) || {
            meta: { id: viewId, type: 'View' },
            dimensions: { layout_width: 'wrap_content', layout_height: 'wrap_content' },
            constraints: {},
            spacing: {},
            appearance: {},
            bounds: { x: 0, y: 0, width: 0, height: 0 },
            attributes: {},
        };
        toolbar.sidebar.open(data);
    } else {
        toolbar.sidebar.close();
    }
}