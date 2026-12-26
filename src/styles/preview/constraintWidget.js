/**
 * Shadow-DOM-safe styles for the interactive Android Studio-style Constraint Widget.
 * Passed via EditorFile `stylesheets: [...]` so styles apply inside Acode's Shadow DOM.
 */
export const constraintWidgetStyles = `
.cw-interactive-root {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.constraint-widget-container {
    position: relative;
    width: 200px;
    height: 180px;
    background: var(--secondary-color, #2b2d30);
    border: 1px solid var(--border-color, #3e4145);
    border-radius: 6px;
    margin: 0 auto;
    user-select: none;
    touch-action: none;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    overflow: visible;
}

/* Blueprint Grid Background */
.cw-grid-bg {
    position: absolute;
    inset: 10px;
    border: 1px solid var(--border-color, #3e4145);
    border-radius: 4px;
    background-image:
        linear-gradient(rgba(128, 128, 128, 0.14) 1px, transparent 1px),
        linear-gradient(90deg, rgba(128, 128, 128, 0.14) 1px, transparent 1px);
    background-size: 20px 20px;
    pointer-events: none;
}

/* Central View Box */
.cw-view-box {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 80px;
    height: 80px;
    background: rgba(0, 0, 0, 0.25);
    border: 1.5px solid var(--primary-text-color, #a9b7c6);
    border-radius: 3px;
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 2;
}

/* Dimension Icons inside View Box (stacked vertically — zero overlap with each other or + anchors) */
.cw-dim-icon {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 0 4px;
    margin: 0;
    border: 1px solid transparent;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.05);
    color: var(--primary-text-color, #a9b7c6);
    cursor: pointer;
    box-sizing: border-box;
    transition: color 0.15s ease, background 0.15s ease, border-color 0.15s ease;
    z-index: 3;
    font-family: inherit;
}
.cw-dim-icon:hover,
.cw-dim-icon:focus-visible {
    color: #64C8FF;
    background: rgba(100, 200, 255, 0.12);
    border-color: rgba(100, 200, 255, 0.45);
    outline: none;
}
.cw-dim-icon.h {
    width: 52px;
    height: 24px;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
}
.cw-dim-icon.w {
    width: 52px;
    height: 24px;
    bottom: 12px;
    left: 50%;
    transform: translateX(-50%);
}
.cw-dim-label {
    font-size: 9px;
    font-weight: 700;
    line-height: 1;
    opacity: 0.78;
}

/* Connection Anchors (+ or connected blue dot) */
.cw-anchor {
    position: absolute;
    transform: translate(-50%, -50%);
    width: 18px;
    height: 18px;
    padding: 0;
    border: 1px solid var(--border-color, #6c707e);
    border-radius: 50%;
    background: var(--primary-color, #2b2d30);
    color: var(--primary-text-color, #eee);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 8;
    transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
}
.cw-anchor.connected {
    width: 12px;
    height: 12px;
    background: #64C8FF;
    border-color: #1e293b;
}
.cw-anchor:hover,
.cw-anchor:focus-visible {
    border-color: #64C8FF;
    transform: translate(-50%, -50%) scale(1.2);
    outline: none;
}

/* Constraint Kill Buttons (×) */
.cw-kill-btn {
    position: absolute;
    transform: translate(-50%, -50%);
    width: 18px;
    height: 18px;
    padding: 0;
    background: var(--popup-background-color, #2b2d30);
    border: 1px solid var(--border-color, #555);
    border-radius: 50%;
    color: #ef4444;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    opacity: 0.92;
    z-index: 12;
    transition: opacity 0.15s ease, transform 0.12s ease, background 0.15s ease;
}
.cw-kill-btn:hover {
    opacity: 1;
    background: rgba(239, 68, 68, 0.16);
    border-color: #ef4444;
    transform: translate(-50%, -50%) scale(1.18);
}

/* Margin Chips */
.cw-margin {
    position: absolute;
    transform: translate(-50%, -50%);
    font-size: 10px;
    font-family: inherit;
    color: var(--primary-text-color, #eee);
    background: var(--primary-color, #2b2d30);
    border: 1px solid var(--border-color, #444);
    padding: 1px 5px;
    border-radius: 3px;
    z-index: 6;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 0.15s ease, transform 0.12s ease;
}
.cw-margin:hover {
    border-color: #64C8FF;
    transform: translate(-50%, -50%) scale(1.12);
}

/* Bias Sliders */
.cw-bias-track {
    position: absolute;
    background: var(--border-color, #555);
    border-radius: 2px;
    pointer-events: auto;
    z-index: 5;
}
.cw-bias-thumb {
    position: absolute;
    width: 14px;
    height: 14px;
    background: #64C8FF;
    border: 2px solid var(--secondary-color, #2b2d30);
    border-radius: 50%;
    transform: translate(-50%, -50%);
    z-index: 9;
    pointer-events: auto;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
    transition: transform 0.12s ease;
}
.cw-bias-thumb:hover {
    transform: translate(-50%, -50%) scale(1.2);
}
.cw-bias-label {
    position: absolute;
    font-size: 9px;
    color: #fff;
    background: rgba(0, 0, 0, 0.78);
    padding: 1px 4px;
    border-radius: 3px;
    pointer-events: none;
    z-index: 10;
    white-space: nowrap;
}

/* Target & Margin Popover Menu (Shadow DOM safe — NO document.head injection!) */
.cw-target-popover {
    position: fixed;
    z-index: 26000;
    min-width: 168px;
    max-width: 240px;
    max-height: 240px;
    overflow-y: auto;
    background: var(--popup-background-color, var(--secondary-color, #252526));
    color: var(--popup-text-color, var(--primary-text-color, #f1f5f9));
    border: 1px solid var(--popup-border-color, var(--border-color, #475569));
    border-radius: 8px;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    padding: 4px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 11px;
    box-sizing: border-box;
    animation: cwPopIn 0.14s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes cwPopIn {
    from { opacity: 0; transform: translateY(-4px) scale(0.97); }
    to { opacity: 1; transform: translateY(0) scale(1); }
}

.cw-popover-head {
    padding: 5px 8px;
    margin-bottom: 2px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--secondary-text-color, #94a3b8);
    border-bottom: 1px solid var(--border-color, #334155);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
}

.cw-popover-close {
    border: none;
    background: transparent;
    color: var(--secondary-text-color, #94a3b8);
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    padding: 0 3px;
    border-radius: 3px;
}
.cw-popover-close:hover {
    color: var(--primary-text-color, #fff);
    background: var(--popup-active-color, rgba(255, 255, 255, 0.08));
}

.cw-target-item {
    width: 100%;
    text-align: left;
    border: none;
    background: transparent;
    color: var(--popup-text-color, var(--primary-text-color, #f1f5f9));
    padding: 6px 8px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 11px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    box-sizing: border-box;
    transition: background 0.12s ease;
}
.cw-target-item:hover,
.cw-target-item:focus-visible {
    background: var(--popup-active-color, var(--active-color, #334155));
    color: var(--active-text-color, #fff);
    outline: none;
}
.cw-target-item.danger {
    color: #ef4444;
    border-top: 1px solid var(--border-color, #334155);
    margin-top: 3px;
    padding-top: 7px;
    border-radius: 0 0 4px 4px;
}
.cw-target-item.danger:hover {
    background: rgba(239, 68, 68, 0.14);
    color: #f87171;
}
.cw-target-meta {
    opacity: 0.65;
    font-size: 9px;
    text-transform: uppercase;
}
.cw-target-sub {
    padding-left: 8px;
    opacity: 0.88;
}

.cw-popover-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 5px 6px;
}
.cw-popover-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 6px 6px;
}

.cw-quick-actions {
    display: flex;
    justify-content: center;
    gap: 5px;
    margin-top: 8px;
    flex-wrap: wrap;
}
`;
