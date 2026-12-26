// Existing #attributes-sidebar panel styles (Logcat-aware, Acode theme matched)
export const sideBarStyles = `
            /* ========== SIDEBAR CONTAINER ========== */
            .attributes-sidebar {
                position: absolute;
                right: 0;
                top: var(--xhlp-toolbar-height, 42px);
                bottom: var(--xhlp-logcat-height, 0px);
                max-height: calc(100% - var(--xhlp-toolbar-height, 42px) - var(--xhlp-logcat-height, 0px));
                width: 280px;
                background-color: var(--primary-color);
                color: var(--secondary-text-color);
                z-index: 1250;
                display: flex;
                flex-direction: column;
                box-shadow: -4px 0 12px var(--box-shadow-color);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 12px;
                transition: transform 0.2s ease-out, top 0.18s cubic-bezier(0.22, 1, 0.36, 1);
                border-left: 1px solid var(--border-color);
                overflow: hidden;
            }
            
            .attributes-sidebar.resizing {
                transition: none !important;
            }
            
            .attributes-sidebar.hidden {
                transform: translateX(100%);
            }
            
            .attributes-sidebar.open {
                transform: translateX(0);
            }
            
            /* ========== HEADER (draggable from anywhere to resize/expand even when collapsed) ========== */
            .sidebar-header {
                position: relative;
                min-height: 38px;
                padding: 6px 10px 4px 12px;
                border-bottom: 1px solid var(--border-color);
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                background-color: var(--secondary-color);
                flex-shrink: 0;
                cursor: ns-resize;
                touch-action: none;
                user-select: none;
                box-sizing: border-box;
            }
            
            .sidebar-header::before {
                content: '';
                position: absolute;
                top: 3px;
                left: 50%;
                transform: translateX(-50%);
                width: 30px;
                height: 3px;
                border-radius: 99px;
                background-color: var(--border-color);
                opacity: 0.9;
                pointer-events: none;
            }
            
            .sidebar-header button {
                cursor: pointer;
                touch-action: none;
            }
            
            .sidebar-title {
                font-size: 13px;
                font-weight: 600;
                color: var(--primary-text-color);
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                flex: 1;
                min-width: 0;
                pointer-events: none;
            }
            
            .sidebar-toggle-btn {
                background: none;
                outline: none;
                border: none;
                color: currentColor;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 4px;
                border-radius: 4px;
                flex-shrink: 0;
            }
            .sidebar-toggle-btn svg {
                transition: transform 0.18s ease;
            }
            .sidebar-toggle-btn.collapsed svg {
                transform: rotate(180deg);
            }
            
            .sidebar-close {
                background: none;
                border: none;
                color: var(--secondary-text-color);
                cursor: pointer;
                padding: 4px;
                display: flex;
                align-items: center;
                border-radius: 3px;
                transition: background 0.15s;
            }
            
            .sidebar-close:hover {
                background: var(--active-color);
                color: var(--active-text-color);
            }
            
            /* ========== CONTENT ========== */
            .sidebar-content {
                flex: 1;
                overflow-y: auto;
                overflow-x: hidden;
                padding-bottom: 55px;
            }
            .attributes-sidebar.collapsed .sidebar-content {
                visibility: hidden;
                pointer-events: none;
                overflow: hidden;
            }
            
            .sidebar-content::-webkit-scrollbar {
                width: 6px;
            }
            
            .sidebar-content::-webkit-scrollbar-track {
                background: var(--primary-color);
            }
            
            .sidebar-content::-webkit-scrollbar-thumb {
                background: var(--scrollbar-color);
                border-radius: 5px;
            }
            
            /* ========== SECTIONS ========== */
            .sidebar-section {
                border-bottom: 1px solid var(--border-color);
            }
            
            .section-header {
                padding: 4px 16px;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 6px;
                background-color: var(--primary-color);
                transition: background 0.15s;
                user-select: none;
            }
            
            .section-header:hover {
                background: var(--secondary-color);
            }
            
            .section-title {
                font-size: 12px;
                font-weight: 600;
                color: var(--primary-text-color);
            }
            
            .section-body {
                padding: 12px 16px;
                background-color: var(--primary-color);
            }
            
            .section-subheader {
                font-size: 11px;
                font-weight: 600;
                color: var(--secondary-text-color);
                margin-bottom: 8px;
                margin-top: 8px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            /* ========== ATTRIBUTE ROWS ========== */
            .attr-row {
                display: flex;
                justify-content: space-between;
                padding: 6px 0;
                font-size: 12px;
                border-bottom: 1px solid var(--border-color);
            }
            
            .attr-label {
                color: var(--link-text-color);
                font-family: Consolas, monospace;
            }
            
            .attr-value {
                color: var(--active-text-color);
                font-family: Consolas, monospace;
                text-align: right;
            }
            
            /* ========== CONSTRAINT ROWS ========== */
            .constraint-row {
                padding: 6px 0;
                font-size: 11px;
                border-bottom: 1px solid var(--border-color);
                display: flex;
                justify-content: space-between;
                align-items: center;
                color: var(--secondary-text-color);
            }
            
            .margin-badge {
                color: var(--active-text-color);
                font-size: 10px;
                background-color: var(--active-color);
                padding: 2px 6px;
                border-radius: 3px;
            }
            
            /* ========== RESIZE HANDLE ========== */
            .resize-handle {
                position: absolute;
                left: 0;
                top: 0;
                bottom: 0;
                width: 8px;
                cursor: col-resize;
                z-index: 1001;
                display: flex;
                align-items: center;
                justify-content: center;
                transform: translateX(-50%);
            }
            
            .resize-visual {
                width: 2px;
                height: 30px;
                background-color: var(--border-color);
                border-radius: 2px;
                transition: background-color 0.2s;
            }

            .resize-handle:hover .resize-visual {
                background-color: var(--active-color);
            }
            
`;
