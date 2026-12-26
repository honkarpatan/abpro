import { CustomSelect } from '../../../reusable/CustomSelect.js';
import { CustomRadioGroup } from '../../../reusable/CustomRadio.js';

function createOverlay(title) {
    const overlay = document.createElement('div');
    overlay.className = 'xhlp-modal-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:20000;background:rgba(0,0,0,0.58);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';

    const card = document.createElement('div');
    card.style.cssText = 'width:100%;max-width:400px;max-height:85vh;overflow:auto;background:var(--popup-background-color,#1e2128);color:var(--popup-text-color,#f3f4f6);border:1px solid var(--border-color,rgba(255,255,255,0.14));border-radius:10px;box-shadow:0 16px 40px rgba(0,0,0,0.45);padding:16px;font-family:sans-serif;box-sizing:border-box;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid var(--border-color,rgba(255,255,255,0.12));';

    const h = document.createElement('h3');
    h.textContent = title;
    h.style.cssText = 'margin:0;font-size:15px;font-weight:600;';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.style.cssText = 'border:0;background:transparent;color:inherit;font-size:16px;cursor:pointer;padding:4px 8px;border-radius:4px;opacity:0.8;';

    const close = () => {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    closeBtn.onclick = close;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);

    header.appendChild(h);
    header.appendChild(closeBtn);
    card.appendChild(header);
    overlay.appendChild(card);

    return { overlay, card, close };
}

function makeField(labelText, childEl) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:12px;';
    const lbl = document.createElement('div');
    lbl.textContent = labelText;
    lbl.style.cssText = 'font-size:12px;font-weight:600;margin-bottom:6px;opacity:0.82;';
    wrap.appendChild(lbl);
    wrap.appendChild(childEl);
    return wrap;
}

/**
 * In-preview Settings modal using reusable CustomSelect + CustomRadioGroup
 * (zero native <select>, zero native <input type="radio">, zero alert()).
 */
export function openPreviewSettingsModal(controls) {
    const { overlay, card, close } = createOverlay('Preview Settings');

    const interactiveGroup = new CustomRadioGroup({
        variant: 'card',
        value: controls.interactiveEnabled !== false ? 'on' : 'off',
        options: [
            { value: 'on', label: 'Interactive', desc: 'Scroll, swipe, tabs & drawers' },
            { value: 'off', label: 'Static', desc: 'Layout inspection only' },
        ],
    });
    card.appendChild(makeField('Interaction Mode', interactiveGroup.el));

    const statusBarGroup = new CustomRadioGroup({
        variant: 'card',
        value: controls.showStatusBar !== false ? 'show' : 'hide',
        options: [
            { value: 'show', label: 'Show', desc: '24dp system status bar' },
            { value: 'hide', label: 'Hide', desc: 'Full-height canvas' },
        ],
    });
    card.appendChild(makeField('Status Bar', statusBarGroup.el));

    const fontScaleSelect = new CustomSelect({
        value: String(controls.fontScale || 1),
        options: [
            { value: '0.85', label: 'Small (0.85×)' },
            { value: '1', label: 'Default (1.0×)', badge: 'Android' },
            { value: '1.15', label: 'Large (1.15×)' },
            { value: '1.3', label: 'Largest (1.3×)' },
        ],
    });
    card.appendChild(makeField('Font Scale', fontScaleSelect.el));

    const gridSelect = new CustomSelect({
        value: String(controls.gridSize || 16),
        options: [
            { value: '8', label: '8dp (Fine Material Grid)' },
            { value: '16', label: '16dp (Standard Keylines)', badge: 'Recommended' },
            { value: '20', label: '20dp (Compact)' },
            { value: '24', label: '24dp (Loose)' },
        ],
    });
    card.appendChild(makeField('Grid Spacing', gridSelect.el));

    const autoRefreshGroup = new CustomRadioGroup({
        variant: 'card',
        value: controls.autoRefreshOnSave !== false ? 'on' : 'off',
        options: [
            { value: 'on', label: 'Auto-refresh', desc: 'Reload on file save' },
            { value: 'off', label: 'Manual', desc: 'Refresh button only' },
        ],
    });
    card.appendChild(makeField('Refresh Behavior', autoRefreshGroup.el));

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:16px;padding-top:12px;border-top:1px solid var(--border-color,rgba(255,255,255,0.12));';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.textContent = 'Reset';
    resetBtn.style.cssText = 'padding:8px 12px;border-radius:6px;border:1px solid var(--border-color,rgba(255,255,255,0.2));background:transparent;color:inherit;cursor:pointer;font-size:12px;';
    resetBtn.onclick = () => {
        controls.applyPreviewSettings({
            interactiveEnabled: true,
            showStatusBar: true,
            fontScale: 1,
            gridSize: 16,
            autoRefreshOnSave: true,
        });
        close();
        window.toast?.('Preview settings reset', 1800);
    };

    const actionsRight = document.createElement('div');
    actionsRight.style.cssText = 'display:flex;gap:8px;';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.style.cssText = 'padding:8px 12px;border-radius:6px;border:1px solid var(--border-color,rgba(255,255,255,0.2));background:transparent;color:inherit;cursor:pointer;font-size:12px;';
    cancelBtn.onclick = close;

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = 'Apply';
    saveBtn.style.cssText = 'padding:8px 16px;border-radius:6px;border:0;background:var(--link-color,#4CAF50);color:#fff;cursor:pointer;font-size:12px;font-weight:600;';
    saveBtn.onclick = () => {
        controls.applyPreviewSettings({
            interactiveEnabled: interactiveGroup.getValue() === 'on',
            showStatusBar: statusBarGroup.getValue() === 'show',
            fontScale: parseFloat(fontScaleSelect.getValue()) || 1,
            gridSize: parseInt(gridSelect.getValue(), 10) || 16,
            autoRefreshOnSave: autoRefreshGroup.getValue() === 'on',
        });
        close();
        window.toast?.('Preview settings saved', 1800);
    };

    actionsRight.appendChild(cancelBtn);
    actionsRight.appendChild(saveBtn);
    footer.appendChild(resetBtn);
    footer.appendChild(actionsRight);
    card.appendChild(footer);

    // Mount inside preview container shadow root when present so customSelectStyles apply
    const mountTarget = controls.ui?.$content?.getRootNode?.();
    if (mountTarget && mountTarget !== document && typeof mountTarget.appendChild === 'function') {
        mountTarget.appendChild(overlay);
    } else {
        document.body.appendChild(overlay);
    }
}

export function openPreviewHelpModal(controls) {
    const { overlay, card, close } = createOverlay('Preview Shortcuts & Gestures');
    const items = [
        ['Scroll / Drag Header', 'Smoothly collapses CollapsingToolbarLayout & tracks FAB'],
        ['Tab Click / Swipe', 'Switches TabLayout & linked ViewPager2 fragment pages'],
        ['Edge Swipe / Menu Icon', 'Opens or closes Navigation Drawer sidebar'],
        ['Overflow (⋮)', 'Opens Toolbar popup menu actions'],
        ['Ctrl + R', 'Rotate device portrait / landscape'],
        ['Ctrl + T', 'Toggle light / dark theme (values-night)'],
        ['Ctrl + + / -', 'Zoom preview frame in / out'],
        ['F5', 'Refresh layout & reset navigation stack'],
        ['Escape', 'Close open popup menus or drawer'],
    ];
    const list = document.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:8px;font-size:12px;';
    for (const [key, desc] of items) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.08);';
        const k = document.createElement('span');
        k.textContent = key;
        k.style.cssText = 'font-family:ui-monospace,monospace;font-weight:600;color:var(--link-color,#4CAF50);white-space:nowrap;';
        const d = document.createElement('span');
        d.textContent = desc;
        d.style.cssText = 'text-align:right;opacity:0.86;';
        row.appendChild(k);
        row.appendChild(d);
        list.appendChild(row);
    }
    card.appendChild(list);

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.textContent = 'Close';
    okBtn.style.cssText = 'margin-top:14px;width:100%;padding:9px;border-radius:6px;border:0;background:var(--link-color,#4CAF50);color:#fff;cursor:pointer;font-size:13px;font-weight:600;';
    okBtn.onclick = close;
    card.appendChild(okBtn);

    const mountTarget = controls.ui?.$content?.getRootNode?.();
    if (mountTarget && mountTarget !== document && typeof mountTarget.appendChild === 'function') {
        mountTarget.appendChild(overlay);
    } else {
        document.body.appendChild(overlay);
    }
}
