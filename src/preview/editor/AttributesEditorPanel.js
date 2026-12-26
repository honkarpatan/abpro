/**
 * Upgraded live Attributes Editor panel with an interactive 4-sided Constraint Box.
 * Uses custom chips and inputs instead of native select/radio controls.
 */

const ESC = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class AttributesEditorPanel {
    constructor({ onChangeAttr, onUndo, onDelete }) {
        this.onChangeAttr = onChangeAttr;
        this.onUndo = onUndo;
        this.onDelete = onDelete;
        this.el = document.createElement('div');
    }

    render(node, { canUndo = false, parentTag = '' } = {}) {
        if (!node) {
            this.el.innerHTML = `<div style="padding:12px 4px;color:var(--secondary-text-color);">Select a view from the tree or preview to edit its attributes.</div>`;
            return this.el;
        }

        const a = node.attrs || {};
        const get = (k) => a[`android:${k}`] ?? a[`app:${k}`] ?? a[k] ?? '';
        const isInConstraint = String(parentTag).includes('ConstraintLayout') ||
            Object.keys(a).some((k) => k.includes('layout_constraint'));

        const sizeChips = (attrName, cur) => {
            const opts = ['match_parent', 'wrap_content', '0dp'];
            return `<div class="xhlp-ed-chips">${opts.map((o) =>
                `<button type="button" class="xhlp-ed-chip ${cur === o ? 'active' : ''}" data-chip-attr="${attrName}" data-chip-val="${o}">${o}</button>`
            ).join('')}</div>`;
        };

        const constraintEdge = (label, sideAttr, marginAttr) => {
            const active = Boolean(a[sideAttr]);
            const mVal = get(marginAttr.replace(/^android:/, ''));
            return `
                <div class="xhlp-cbox-edge">
                    <button type="button" class="xhlp-cbox-toggle ${active ? 'on' : ''}" data-c-toggle="${sideAttr}" title="${label} to parent">${label}</button>
                    <input type="text" class="xhlp-cbox-num" data-attr="${marginAttr}" value="${ESC(mVal)}" placeholder="0dp" aria-label="${label} margin" />
                </div>
            `;
        };

        const cboxHtml = isInConstraint ? `
            <div class="xhlp-ed-cat">Constraints (4-sided)</div>
            <div class="xhlp-cbox-wrap">
                <div></div>
                ${constraintEdge('Top', 'app:layout_constraintTop_toTopOf', 'android:layout_marginTop')}
                <div></div>
                ${constraintEdge('Start', 'app:layout_constraintStart_toStartOf', 'android:layout_marginStart')}
                <div class="xhlp-cbox-core">${ESC(node.shortTag.slice(0, 8))}</div>
                ${constraintEdge('End', 'app:layout_constraintEnd_toEndOf', 'android:layout_marginEnd')}
                <div></div>
                ${constraintEdge('Bottom', 'app:layout_constraintBottom_toBottomOf', 'android:layout_marginBottom')}
                <div></div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
                <label class="xhlp-ed-label">H Bias
                    <input type="range" min="0" max="1" step="0.05" value="${parseFloat(get('layout_constraintHorizontal_bias') || '0.5')}" data-attr="app:layout_constraintHorizontal_bias" style="width:100%;" />
                </label>
                <label class="xhlp-ed-label">V Bias
                    <input type="range" min="0" max="1" step="0.05" value="${parseFloat(get('layout_constraintVertical_bias') || '0.5')}" data-attr="app:layout_constraintVertical_bias" style="width:100%;" />
                </label>
            </div>
        ` : '';

        const field = (label, attrName, val, placeholder = '') => `
            <div class="xhlp-ed-field">
                <label class="xhlp-ed-label">${label}</label>
                <input type="text" class="xhlp-ed-input" data-attr="${attrName}" value="${ESC(val)}" placeholder="${ESC(placeholder)}" />
            </div>
        `;

        const visCur = get('visibility') || 'visible';
        const orientCur = get('orientation') || '';

        this.el.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;">
                <strong style="font-size:12px;">${ESC(node.shortTag)}</strong>
                <div style="display:flex;gap:4px;">
                    ${canUndo ? `<button type="button" class="xhlp-ed-btn" data-ed-undo>Undo</button>` : ''}
                    ${node.path !== '0' ? `<button type="button" class="xhlp-ed-btn danger" data-ed-delete>Delete</button>` : ''}
                </div>
            </div>
            ${field('android:id', 'android:id', a['android:id'] || '', '@+id/view_id')}
            <div class="xhlp-ed-field">
                <label class="xhlp-ed-label">layout_width</label>
                ${sizeChips('android:layout_width', get('layout_width'))}
                <input type="text" class="xhlp-ed-input" data-attr="android:layout_width" value="${ESC(get('layout_width'))}" placeholder="e.g. 120dp" />
            </div>
            <div class="xhlp-ed-field">
                <label class="xhlp-ed-label">layout_height</label>
                ${sizeChips('android:layout_height', get('layout_height'))}
                <input type="text" class="xhlp-ed-input" data-attr="android:layout_height" value="${ESC(get('layout_height'))}" placeholder="e.g. 48dp" />
            </div>
            ${cboxHtml}
            ${node.shortTag === 'LinearLayout' ? `
                <div class="xhlp-ed-field">
                    <label class="xhlp-ed-label">orientation</label>
                    <div class="xhlp-ed-chips">
                        <button type="button" class="xhlp-ed-chip ${orientCur === 'vertical' ? 'active' : ''}" data-chip-attr="android:orientation" data-chip-val="vertical">vertical</button>
                        <button type="button" class="xhlp-ed-chip ${orientCur === 'horizontal' ? 'active' : ''}" data-chip-attr="android:orientation" data-chip-val="horizontal">horizontal</button>
                    </div>
                </div>
            ` : ''}
            ${field('text', 'android:text', get('text'), 'Label text')}
            ${field('textSize', 'android:textSize', get('textSize'), '14sp')}
            ${field('textColor', 'android:textColor', get('textColor'), '#FFFFFF')}
            ${field('background', 'android:background', get('background'), '#222222')}
            ${field('padding', 'android:padding', get('padding'), '8dp')}
            ${field('margin', 'android:layout_margin', get('layout_margin'), '8dp')}
            ${field('gravity', 'android:gravity', get('gravity'), 'center')}
            <div class="xhlp-ed-field">
                <label class="xhlp-ed-label">visibility</label>
                <div class="xhlp-ed-chips">
                    ${['visible', 'invisible', 'gone'].map((v) =>
                        `<button type="button" class="xhlp-ed-chip ${visCur === v ? 'active' : ''}" data-chip-attr="android:visibility" data-chip-val="${v}">${v}</button>`
                    ).join('')}
                </div>
            </div>
            <div class="xhlp-ed-cat">Add / Set Attribute</div>
            <form data-custom-attr style="display:flex;gap:4px;">
                <input type="text" class="xhlp-ed-input" name="k" placeholder="android:alpha" style="flex:1.1;" />
                <input type="text" class="xhlp-ed-input" name="v" placeholder="0.5" style="flex:0.8;" />
                <button type="submit" class="xhlp-ed-btn primary">Set</button>
            </form>
        `;

        this.el.querySelectorAll('[data-attr]').forEach((input) => {
            input.onchange = () => this.onChangeAttr?.(node.path, input.dataset.attr, input.value.trim());
        });

        this.el.querySelectorAll('[data-chip-attr]').forEach((btn) => {
            btn.onclick = () => this.onChangeAttr?.(node.path, btn.dataset.chipAttr, btn.dataset.chipVal);
        });

        this.el.querySelectorAll('[data-c-toggle]').forEach((btn) => {
            btn.onclick = () => {
                const attrName = btn.dataset.cToggle;
                const next = a[attrName] ? '' : 'parent';
                this.onChangeAttr?.(node.path, attrName, next);
            };
        });

        const undoBtn = this.el.querySelector('[data-ed-undo]');
        if (undoBtn) undoBtn.onclick = () => this.onUndo?.();

        const delBtn = this.el.querySelector('[data-ed-delete]');
        if (delBtn) delBtn.onclick = () => this.onDelete?.(node.path);

        const form = this.el.querySelector('[data-custom-attr]');
        if (form) {
            form.onsubmit = (e) => {
                e.preventDefault();
                const k = form.elements.k.value.trim();
                const v = form.elements.v.value.trim();
                if (!k) return;
                this.onChangeAttr?.(node.path, k.includes(':') ? k : `android:${k}`, v);
            };
        }

        return this.el;
    }
}
