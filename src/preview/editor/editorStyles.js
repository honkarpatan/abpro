/**
 * Acode-theme-matched CSS for the modular ABP visual layout editor.
 * Relies strictly on Acode CSS custom properties so it blends with every theme.
 */
export const editorStyles = `
.preview-toolbar {
    display: flex !important;
    flex-direction: row !important;
    justify-content: flex-start !important;
    align-items: center !important;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    flex-wrap: nowrap !important;
    overflow-x: auto !important;
    overflow-y: hidden !important;
}
.preview-toolbar::-webkit-scrollbar { display: none; }
.preview-toolbar .aid-icon-btn,
.preview-toolbar .toolbar-group > div {
    flex-shrink: 0;
}
.preview-toolbar .aid-icon-btn {
    min-width: 32px;
    height: 32px;
}
.xhlp-ed-dock {
    position: absolute;
    top: var(--xhlp-toolbar-height, 42px);
    left: 0;
    bottom: var(--xhlp-logcat-height, 0px);
    max-height: calc(100% - var(--xhlp-toolbar-height, 42px) - var(--xhlp-logcat-height, 0px));
    width: 268px;
    max-width: 86vw;
    background: var(--secondary-color);
    color: var(--primary-text-color);
    border-right: 1px solid var(--border-color);
    box-shadow: 4px 0 18px var(--box-shadow-color);
    z-index: 1200;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    font-size: 12px;
}
.xhlp-drag-ghost {
    position: fixed;
    z-index: 25000;
    pointer-events: none;
    transform: translate(-50%, -120%);
    background: var(--active-color, #3b82f6);
    color: #fff;
    padding: 5px 10px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
    white-space: nowrap;
}
.xhlp-drop-indicator {
    position: fixed;
    z-index: 24999;
    pointer-events: none;
    background: #38bdf8;
    border-radius: 2px;
    box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.35);
}
.xhlp-drop-target {
    outline: 2px dashed #38bdf8 !important;
    outline-offset: -2px;
}
.xhlp-ed-dock.right {
    left: auto;
    right: 0;
    border-right: none;
    border-left: 1px solid var(--border-color);
    box-shadow: -4px 0 18px var(--box-shadow-color);
}
.xhlp-ed-dock[hidden] { display: none !important; }
.xhlp-ed-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 10px;
    background: var(--primary-color);
    border-bottom: 1px solid var(--border-color);
    font-weight: 600;
    flex-shrink: 0;
}
.xhlp-ed-tabs { display: flex; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--border-color); background: var(--primary-color); flex-shrink: 0; }
.xhlp-ed-tabs::-webkit-scrollbar { display: none; }
.xhlp-ed-tab { flex: 0 0 auto; white-space: nowrap; border: none; background: transparent; color: var(--secondary-text-color); padding: 8px 9px; font-size: 11px; font-weight: 600; cursor: pointer; border-bottom: 2px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
.xhlp-ed-tab.active { color: var(--primary-text-color); border-bottom-color: var(--active-color, #4f8cff); }
.xhlp-ed-chips { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; padding: 6px 0 4px; }
.xhlp-ed-chips::-webkit-scrollbar { display: none; }
.xhlp-ed-chip { flex: 0 0 auto; border: 1px solid var(--border-color); background: var(--primary-color); color: var(--secondary-text-color); border-radius: 999px; padding: 3px 8px; font-size: 10px; font-weight: 600; cursor: pointer; white-space: nowrap; }
.xhlp-ed-chip.active { background: var(--active-color, #3b82f6); color: #fff; border-color: transparent; }
.xhlp-ed-body {
    flex: 1;
    overflow-y: auto;
    padding: 8px;
}
.xhlp-ed-btn {
    border: 1px solid var(--border-color);
    background: var(--primary-color);
    color: var(--primary-text-color);
    border-radius: 4px;
    padding: 4px 8px;
    font-size: 11px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.xhlp-ed-btn:hover { background: var(--popup-active-color); }
.xhlp-ed-btn.primary {
    background: var(--active-color, #3b82f6);
    color: #fff;
    border-color: transparent;
}
.xhlp-ed-btn.danger { color: #f87171; }
.xhlp-ed-icon-btn {
    border: none;
    background: transparent;
    color: var(--primary-text-color);
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
.xhlp-ed-icon-btn:hover { background: var(--popup-active-color); }
.xhlp-ed-input {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid var(--border-color);
    background: var(--primary-color);
    color: var(--primary-text-color);
    border-radius: 4px;
    padding: 5px 7px;
    font-size: 11px;
    outline: none;
}
.xhlp-ed-input:focus { border-color: var(--active-color, #4f8cff); }
.xhlp-ed-cat {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--secondary-text-color);
    margin: 10px 0 4px;
}
.xhlp-ed-widget-list { touch-action: pan-y; -webkit-overflow-scrolling: touch; }
.xhlp-ed-widget-item { width: 100%; border: 1px solid transparent; border-radius: 4px; display: flex; align-items: center; gap: 2px; touch-action: pan-y; }
.xhlp-ed-widget-item:hover { background: var(--popup-active-color); border-color: var(--border-color); }
.xhlp-ed-widget-tap { flex: 1; min-width: 0; border: none; background: transparent; color: var(--primary-text-color); text-align: left; padding: 7px 6px; font-size: 12px; cursor: pointer; display: flex; align-items: center; gap: 6px; touch-action: pan-y; }
.xhlp-ed-handle { flex: 0 0 30px; height: 30px; border: none; background: transparent; color: var(--secondary-text-color); font-size: 12px; cursor: grab; touch-action: none; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; }
.xhlp-ed-handle:active { background: var(--popup-active-color); color: var(--primary-text-color); }
.xhlp-ed-dep { font-size: 9px; padding: 1px 4px; border-radius: 3px; border: 1px solid var(--border-color); color: var(--secondary-text-color); }
.xhlp-prob-row { display: flex; align-items: flex-start; gap: 6px; padding: 6px; border-radius: 4px; margin-bottom: 4px; background: var(--primary-color); border: 1px solid var(--border-color); }
.xhlp-prob-row.error .xhlp-prob-dot { color: #f87171; }
.xhlp-prob-row.warning .xhlp-prob-dot { color: #fbbf24; }
.xhlp-prob-btn { flex: 1; min-width: 0; border: none; background: transparent; color: var(--primary-text-color); text-align: left; font-size: 11px; line-height: 1.35; display: flex; gap: 6px; cursor: pointer; padding: 0; }
.xhlp-code-box { margin: 0; padding: 8px; border-radius: 6px; background: var(--primary-color); border: 1px solid var(--border-color); color: var(--primary-text-color); font-family: monospace; font-size: 10px; line-height: 1.45; overflow: auto; max-height: 60vh; white-space: pre; }
.xhlp-ed-tree-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border-radius: 4px;
    cursor: pointer;
    border: 1px solid transparent;
}
.xhlp-ed-tree-row:hover { background: var(--popup-active-color); }
.xhlp-ed-tree-row.selected {
    background: var(--popup-active-color);
    border-color: var(--active-color, #4f8cff);
}
.xhlp-ed-tree-id {
    color: var(--secondary-text-color);
    font-size: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.xhlp-ed-field { margin-bottom: 8px; }
.xhlp-ed-label {
    display: block;
    font-size: 10px;
    color: var(--secondary-text-color);
    margin-bottom: 3px;
}
.xhlp-ed-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 4px; }
.xhlp-ed-chip {
    border: 1px solid var(--border-color);
    background: var(--primary-color);
    color: var(--secondary-text-color);
    border-radius: 3px;
    padding: 2px 6px;
    font-size: 10px;
    cursor: pointer;
}
.xhlp-ed-chip.active {
    background: var(--active-color, #3b82f6);
    color: #fff;
    border-color: transparent;
}
/* 4-sided Constraint Box */
.xhlp-cbox-wrap {
    display: grid;
    grid-template-columns: 52px 1fr 52px;
    grid-template-rows: 36px 52px 36px;
    align-items: center;
    justify-items: center;
    gap: 4px;
    padding: 8px;
    border: 1px solid var(--border-color);
    background: var(--primary-color);
    border-radius: 6px;
    margin-bottom: 8px;
}
.xhlp-cbox-core {
    width: 100%;
    height: 100%;
    border: 2px solid var(--active-color, #4f8cff);
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 600;
    background: var(--secondary-color);
}
.xhlp-cbox-edge {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}
.xhlp-cbox-toggle {
    border: 1px solid var(--border-color);
    background: var(--secondary-color);
    color: var(--secondary-text-color);
    font-size: 9px;
    padding: 1px 5px;
    border-radius: 3px;
    cursor: pointer;
}
.xhlp-cbox-toggle.on {
    background: var(--active-color, #3b82f6);
    color: #fff;
    border-color: transparent;
}
.xhlp-cbox-num {
    width: 44px;
    padding: 1px 3px;
    font-size: 10px;
    text-align: center;
    border: 1px solid var(--border-color);
    background: var(--secondary-color);
    color: var(--primary-text-color);
    border-radius: 3px;
}
/* Split Blueprint */
.xhlp-split-wrap {
    display: flex;
    gap: 18px;
    align-items: flex-start;
    justify-content: center;
}
.xhlp-split-tabs {
    display: none;
    justify-content: center;
    gap: 4px;
    padding: 4px 8px;
    background: var(--secondary-color);
    border-bottom: 1px solid var(--border-color);
}
@media (max-width: 820px) {
    .xhlp-split-tabs.active { display: flex; }
}
/* Copy / Replace Modal */
.xhlp-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    z-index: 20000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
}
.xhlp-modal {
    width: 100%;
    max-width: 460px;
    background: var(--popup-background-color, var(--secondary-color));
    color: var(--popup-text-color, var(--primary-text-color));
    border: 1px solid var(--popup-border-color, var(--border-color));
    border-radius: 8px;
    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.4);
    overflow: hidden;
}
.xhlp-modal-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border-color);
}
.xhlp-dirty-dot {
    display: inline-flex;
    min-width: 14px;
    height: 14px;
    padding: 0 3px;
    border-radius: 7px;
    background: var(--active-color, #3b82f6);
    color: #fff;
    font-size: 9px;
    font-weight: 700;
    align-items: center;
    justify-content: center;
}
/* Live Drag Badge & Double-Tap Resize Mode (4 Corner Dots) */
.xhlp-drag-active {
    outline: 2px solid var(--active-color, #38bdf8) !important;
    outline-offset: 0;
    z-index: 950 !important;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35) !important;
    touch-action: none !important;
    user-select: none !important;
    -webkit-user-select: none !important;
}
.xhlp-dragging-lock {
    touch-action: none !important;
    overflow: hidden !important;
    overscroll-behavior: none !important;
    user-select: none !important;
    -webkit-user-select: none !important;
}
.xhlp-resize-overlay {
    position: absolute;
    z-index: 1050;
    pointer-events: none;
    border: 2px solid var(--active-color, #38bdf8);
    border-radius: 3px;
    box-sizing: border-box;
    box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.45);
}
.xhlp-resize-dot {
    position: absolute;
    width: 28px;
    height: 28px;
    margin: 0;
    padding: 0;
    border: none;
    background: transparent;
    pointer-events: auto;
    touch-action: none;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: translate(-50%, -50%);
}
.xhlp-resize-dot::after {
    content: '';
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--active-color, #38bdf8);
    border: 2px solid #ffffff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    transition: transform 0.12s ease;
}
.xhlp-resize-dot:active::after {
    transform: scale(1.25);
}
.xhlp-resize-dot[data-handle="nw"] { left: 0; top: 0; cursor: nwse-resize; }
.xhlp-resize-dot[data-handle="ne"] { left: 100%; top: 0; cursor: nesw-resize; }
.xhlp-resize-dot[data-handle="sw"] { left: 0; top: 100%; cursor: nesw-resize; }
.xhlp-resize-dot[data-handle="se"] { left: 100%; top: 100%; cursor: nwse-resize; }
.xhlp-resize-badge {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 10px);
    transform: translateX(-50%);
    background: rgba(15, 23, 42, 0.9);
    color: #f8fafc;
    border: 1px solid rgba(56, 189, 248, 0.55);
    border-radius: 4px;
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 600;
    font-family: monospace;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
}
.xhlp-resize-badge.below {
    bottom: auto;
    top: calc(100% + 10px);
}
`;
