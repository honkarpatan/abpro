// Blueprint & Hybrid wireframe mode styles
export const blueprintStyles = `
  /* ===========================
     BLUEPRINT
  =============================*/

/* Blueprint Mode Styles - Android Studio Theme */

/* Blueprint Mode Activation */
 #preview-root.blueprint-mode{
    background: #1e3a5f !important;
}

#preview-root.blueprint-mode .android-layout.constraint-layout {
    background-color: #2d4a6d !important;
}

/* View Outlines in Blueprint Mode */
#preview-root.blueprint-mode .android-view,
#preview-root.blueprint-mode .android-layout {
    border: 1px dashed rgba(100, 200, 255, 0.4) !important;
    background-color: rgba(45, 74, 109, 0.6) !important;
}

/* Hide images/text content in blueprint mode */
#preview-root.blueprint-mode .android-view img,
#preview-root.blueprint-mode .android-view span,
#preview-root.blueprint-mode .text-view span {
    opacity: 0.3 !important;
}

/* Show element IDs in blueprint mode */
#preview-root.blueprint-mode .android-view::before,
#preview-root.blueprint-mode .android-layout::before {
    content: attr(id);
    position: absolute;
    top: -16px;
    left: 0;
    font-size: 8px;
    color: #64C8FF;
    font-family: 'Roboto Mono', monospace;
    background: #1e3a5f4a;
    padding: 2px 6px;
    border-radius: 3px;
    z-index: 10;
    pointer-events: none;
}

/* Selected Element Highlight */
.blueprint-selected {
    border: 2px solid #FFD700 !important;
    box-shadow: 0 0 12px rgba(255, 215, 0, 0.6) !important;
    z-index: 100 !important;
}

.blueprint-selected::before {
    color: #FFD700 !important;
    font-weight: bold !important;
}

/* Hover Effect */
#preview-root.blueprint-mode .android-view:hover,
#preview-root.blueprint-mode .android-layout:hover {
    border-color: rgba(100, 200, 255, 0.8) !important;
    background-color: rgba(100, 200, 255, 0.15) !important;
    cursor: pointer;
}

/* Dimension Labels */
#preview-root.blueprint-mode .android-view::after {
    content: attr(data-dimensions);
    position: absolute;
    bottom: -16px;
    right: 0;
    font-size: 9px;
    color: #90CAF9;
    font-family: 'Roboto Mono', monospace;
    background: rgba(30, 58, 95, 0.8);
    padding: 2px 4px;
    border-radius: 2px;
    pointer-events: none;
}

/* Spring Connection Styles */
.blueprint-springs-overlay path {
    vector-effect: non-scaling-stroke;
}

/* Chain Indicators */
.blueprint-springs-overlay circle {
    filter: drop-shadow(0 0 3px rgba(255, 160, 0, 0.8));
}

/* Blueprint Toggle Button Style */
.blueprint-toggle-btn {
    position: fixed;
    bottom: 24px;
    right: 24px;
    padding: 12px 20px;
    background: linear-gradient(135deg, #1e88e5 0%, #1565c0 100%);
    color: white;
    border: none;
    border-radius: 8px;
    font-family: 'Roboto', sans-serif;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(30, 136, 229, 0.4);
    transition: all 0.3s ease;
    z-index: 10000;
}

.blueprint-toggle-btn:hover {
    background: linear-gradient(135deg, #1976d2 0%, #0d47a1 100%);
    box-shadow: 0 6px 16px rgba(30, 136, 229, 0.6);
    transform: translateY(-2px);
}

.blueprint-toggle-btn.active {
    background: linear-gradient(135deg, #ffa726 0%, #f57c00 100%);
    box-shadow: 0 4px 12px rgba(255, 167, 38, 0.4);
}

.blueprint-toggle-btn.active:hover {
    background: linear-gradient(135deg, #fb8c00 0%, #ef6c00 100%);
    box-shadow: 0 6px 16px rgba(255, 167, 38, 0.6);
}

/* Info Panel for Selected Element */
.blueprint-info-panel {
    position: fixed;
    top: 80px;
    right: 24px;
    background: rgba(30, 58, 95, 0.95);
    border: 1px solid #64C8FF;
    border-radius: 8px;
    padding: 16px;
    min-width: 250px;
    max-width: 350px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
    font-family: 'Roboto Mono', monospace;
    font-size: 12px;
    color: #E3F2FD;
    z-index: 10001;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
}

.blueprint-info-panel.visible {
    opacity: 1;
    pointer-events: auto;
}

.blueprint-info-panel .panel-title {
    color: #FFD700;
    font-size: 14px;
    font-weight: bold;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(100, 200, 255, 0.3);
}

.blueprint-info-panel .constraint-item {
    margin: 6px 0;
    padding-left: 8px;
    border-left: 2px solid #64C8FF;
}

.blueprint-info-panel .constraint-label {
    color: #90CAF9;
    font-weight: 500;
}

.blueprint-info-panel .constraint-value {
    color: #FFFFFF;
    margin-left: 4px;
}

/* Constraint Type Badges */
.constraint-badge {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: bold;
    margin-left: 4px;
}

.constraint-badge.horizontal {
    background: rgba(33, 150, 243, 0.3);
    color: #64B5F6;
}

.constraint-badge.vertical {
    background: rgba(76, 175, 80, 0.3);
    color: #81C784;
}

.constraint-badge.chain {
    background: rgba(255, 152, 0, 0.3);
    color: #FFB74D;
}

/* Animation for Blueprint Mode Toggle */
@keyframes blueprintFadeIn {
    from {
        opacity: 0;
        transform: scale(0.95);
    }
    to {
        opacity: 1;
        transform: scale(1);
    }
}

#preview-root.blueprint-mode .blueprint-springs-overlay {
    animation: blueprintFadeIn 0.4s ease;
}

/* Responsive Design */
@media (max-width: 768px) {
    .blueprint-toggle-btn {
        bottom: 16px;
        right: 16px;
        padding: 10px 16px;
        font-size: 13px;
    }

    .blueprint-info-panel {
        top: 60px;
        right: 16px;
        min-width: 200px;
        max-width: 280px;
        padding: 12px;
        font-size: 11px;
    }
}

/* Dark mode enhancement */
@media (prefers-color-scheme: dark) {
    #preview-root.blueprint-mode {
        background: #0d1b2a !important;
    }

    #preview-root.blueprint-mode .android-layout.constraint-layout {
        background-color: #1b2838 !important;
    }
}
            
            
            
            
            
            
            

            /* 🟪 MODE 2: HYBRID */
            #preview-root.blueprint-hybrid [class*="android-view"] {
                border: 1px dashed rgba(100, 200, 255, 0.6) !important;
            }
            #preview-root.blueprint-hybrid .blueprint-springs-overlay {
                opacity: 0.8 !important;
                filter: drop-shadow(0px 1px 2px rgba(0,0,0,0.5));
            }
        
`;
