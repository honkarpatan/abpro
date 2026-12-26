/**
 * `+` Widget Palette panel powered by `xhlp/editor` widgetCatalog:
 *  - Category chips + synonym search ("list" -> RecyclerView, "toggle" -> Switch)
 *  - Scroll-safe touch behavior: moving > 8px while holding CANCELS drag so scrolling
 *    never closes the sidebar; drag starts via 320ms stationary long-press OR the ⋮⋮ handle.
 *  - Insert-validity rules (ScrollView max 1 child -> wrap offer, TableRow/helpers guards).
 */
import {
    WIDGET_CATALOG,
    searchWidgetCatalog,
    validateInsertTarget,
    buildCatalogSnippet,
} from 'xhlp/editor';

export class WidgetPalettePanel {
    constructor({ onInsertWidget, onStartDragWidget, onWrapInsert }) {
        this.onInsertWidget = onInsertWidget;
        this.onStartDragWidget = onStartDragWidget;
        this.onWrapInsert = onWrapInsert;
        this.searchQuery = '';
        this.activeCat = 'all';
        this.el = document.createElement('div');
    }

    _triggerInsert(item, currentXml, parentNode) {
        const built = buildCatalogSnippet(item, currentXml);
        const check = validateInsertTarget(item, parentNode);
        if (!check.ok) {
            if (check.action === 'wrap' && this.onWrapInsert) {
                this.onWrapInsert(built, parentNode);
                return;
            }
            window.toast?.(check.reason, 2200);
            return;
        }
        this.onInsertWidget?.(built);
    }

    render(currentXml, targetLabel, parentNode = null) {
        const searched = searchWidgetCatalog(this.searchQuery);
        const visibleCats = this.activeCat === 'all' || this.searchQuery.trim()
            ? searched
            : searched.filter((c) => c.id === this.activeCat);

        const chipsHtml = [
            `<button type="button" class="xhlp-ed-chip ${this.activeCat === 'all' ? 'active' : ''}" data-cat="all">All</button>`,
            ...WIDGET_CATALOG.map((c) => `<button type="button" class="xhlp-ed-chip ${this.activeCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.name.split(' ')[0]}</button>`),
        ].join('');

        const categoriesHtml = visibleCats.map((cat) => {
            const rows = cat.items.map((item) => {
                const depBadge = item.requires ? '<span class="xhlp-ed-dep">dep</span>' : '';
                return `
                    <div class="xhlp-ed-widget-item" data-label="${item.label.replace(/"/g, '&quot;')}">
                        <button type="button" class="xhlp-ed-widget-tap" data-tap-label="${item.label.replace(/"/g, '&quot;')}" title="Tap to add into ${targetLabel || 'root'}">
                            <span>${item.label}</span>${depBadge}
                        </button>
                        <button type="button" class="xhlp-ed-handle" data-drag-label="${item.label.replace(/"/g, '&quot;')}" aria-label="Drag ${item.label.replace(/"/g, '&quot;')}" title="Drag onto canvas">⋮⋮</button>
                    </div>
                `;
            }).join('');
            return `<div class="xhlp-ed-cat">${cat.name}</div>${rows}`;
        }).join('');

        this.el.innerHTML = `
            <div style="font-size:10px;color:var(--secondary-text-color);margin-bottom:6px;line-height:1.35;">
                Into: <strong style="color:var(--primary-text-color);">${targetLabel || 'root'}</strong> · Tap to add · Drag <strong>⋮⋮</strong>
            </div>
            <input type="search" class="xhlp-ed-input" data-palette-search placeholder="Search (list, toggle, include…)" value="${this.searchQuery.replace(/"/g, '&quot;')}" aria-label="Filter widgets" />
            <div class="xhlp-ed-chips">${chipsHtml}</div>
            <div class="xhlp-ed-widget-list">${categoriesHtml || '<div style="padding:12px 4px;color:var(--secondary-text-color);">No matching items</div>'}</div>
        `;

        const searchEl = this.el.querySelector('[data-palette-search]');
        if (searchEl) {
            searchEl.oninput = (e) => {
                this.searchQuery = e.target.value;
                this.render(currentXml, targetLabel, parentNode);
                const nextSearch = this.el.querySelector('[data-palette-search]');
                if (nextSearch) {
                    nextSearch.focus();
                    const len = nextSearch.value.length;
                    nextSearch.setSelectionRange(len, len);
                }
            };
        }

        this.el.querySelectorAll('[data-cat]').forEach((chip) => {
            chip.onclick = () => {
                this.activeCat = chip.dataset.cat;
                this.render(currentXml, targetLabel, parentNode);
            };
        });

        const allItems = WIDGET_CATALOG.flatMap((c) => c.items);
        const byLabel = (lbl) => allItems.find((i) => i.label === lbl);

        // Tap-to-insert with scroll-safe 320ms stationary long-press (moving > 8px CANCELS hold!)
        this.el.querySelectorAll('[data-tap-label]').forEach((btn) => {
            const item = byLabel(btn.dataset.tapLabel);
            if (!item) return;

            let holdTimer = null;
            let dragged = false;
            let startX = 0;
            let startY = 0;
            const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };

            btn.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                dragged = false;
                startX = e.clientX;
                startY = e.clientY;
                cancelHold();
                holdTimer = setTimeout(() => {
                    holdTimer = null;
                    dragged = true;
                    const built = buildCatalogSnippet(item, currentXml);
                    this.onStartDragWidget?.(item.label, built, startX, startY);
                }, 320);
            });
            btn.addEventListener('pointermove', (e) => {
                if (holdTimer && Math.hypot(e.clientX - startX, e.clientY - startY) > 8) cancelHold();
            });
            btn.addEventListener('pointerup', cancelHold);
            btn.addEventListener('pointercancel', cancelHold);
            btn.addEventListener('touchmove', cancelHold, { passive: true });
            btn.onclick = (e) => {
                if (dragged) { e.preventDefault(); dragged = false; return; }
                this._triggerInsert(item, currentXml, parentNode);
            };
        });

        // Dedicated drag handle: immediate drag with touch-action: none (never interferes with list scroll!)
        this.el.querySelectorAll('[data-drag-label]').forEach((handle) => {
            const item = byLabel(handle.dataset.dragLabel);
            if (!item) return;
            handle.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                e.preventDefault();
                e.stopPropagation();
                const built = buildCatalogSnippet(item, currentXml);
                this.onStartDragWidget?.(item.label, built, e.clientX, e.clientY);
            });
        });

        return this.el;
    }
}
