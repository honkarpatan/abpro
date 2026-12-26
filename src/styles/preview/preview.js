// Core XML layout preview container, toolbar, Android views & smooth edit transition styles
export const previewStyles = `
/* ==========================================
   XML Preview Styles
   ========================================== */

.xml-preview-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: linear-gradient(135deg, #1e1e1e 0%, #2d2d2d 100%);
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* Toolbar */
.preview-toolbar {
    display: flex;
    flex-direction: row;
    justify-content: flex-start;
    align-items: center;
    padding: 4px 10px;
    background: #252525;
    border-bottom: 1px solid #3d3d3d;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
    overflow-x: auto;
    overflow-y: hidden;
    flex-wrap: nowrap;
}

.aid-icon-btn{
width:28px;
}

.preview-title {
    color: #e0e0e0;
    font-size: 14px;
    font-weight: 500;
}

.preview-actions {
    display: flex;
    gap: 8px;
}

.preview-actions button {
    background: #3d3d3d;
    border: 1px solid #555;
    color: #e0e0e0;
    padding: 6px 12px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
    transition: all 0.2s;
}

.preview-actions button:hover {
    background: #4d4d4d;
    border-color: #666;
}

.preview-actions button:active {
    transform: scale(0.95);
}

/* Device Frame */
#preview-root {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    overflow: auto;
}

.device-screen {
    width: 360px;
    max-width: 100%;
    min-height: 640px;
    background: white;
    border-radius: 30px;
    box-shadow: 
        0 0 0 10px #1a1a1a,
        0 0 0 12px #333,
        0 20px 60px rgba(0, 0, 0, 0.5);
    overflow: auto;
    border: 2px solid #000;
    transition: transform 0.3s ease;
}

/* Preview Content */
.android-preview-root {
    width: 100%;
    min-height: 100%;
    background: #f5f5f5;
}

/* Android Views */
.android-linear-layout,
.android-relative-layout,
.android-frame-layout {
    box-sizing: border-box;
}

.android-text-view {
    box-sizing: border-box;
    font-family: 'Roboto', sans-serif;
}

.android-button {
    font-family: 'Roboto', sans-serif;
    transition: box-shadow 0.2s;
}

.android-button:hover {
    box-shadow: 0 4px 8px rgba(0,0,0,0.3);
}

.android-edit-text {
    font-family: 'Roboto', sans-serif;
    box-sizing: border-box;
}

.android-edit-text:focus {
    border-bottom-color: #6200EE;
}

.android-image-view {
    box-sizing: border-box;
}

.android-checkbox {
    cursor: pointer;
    user-select: none;
}

.android-checkbox input[type="checkbox"] {
    width: 18px;
    height: 18px;
    cursor: pointer;
}

.android-card-view {
    box-sizing: border-box;
}

.android-scroll-view {
    box-sizing: border-box;
}

.android-unknown-view {
    box-sizing: border-box;
}

/* Preview States */
.preview-error {
    padding: 20px;
    color: #d32f2f;
    background: #ffebee;
    border-left: 4px solid #d32f2f;
    margin: 20px;
    border-radius: 4px;
}

.preview-error h3 {
    margin-top: 0;
    font-size: 16px;
}

.preview-error pre {
    background: #fff;
    padding: 10px;
    border-radius: 4px;
    overflow-x: auto;
    font-size: 12px;
}

.preview-empty {
    padding: 40px;
    text-align: center;
    color: #999;
    font-size: 16px;
}

/* Footer */
.preview-footer {
    padding: 12px 20px;
    background: #252525;
    border-top: 1px solid #3d3d3d;
    text-align: center;
}

.preview-info {
    color: #b0b0b0;
    font-size: 12px;
}

/* Scrollbar */
.device-frame::-webkit-scrollbar,
.device-screen::-webkit-scrollbar {
    width: 8px;
    height: 8px;
}

.device-frame::-webkit-scrollbar-track,
.device-screen::-webkit-scrollbar-track {
    background: #2d2d2d;
}

.device-frame::-webkit-scrollbar-thumb,
.device-screen::-webkit-scrollbar-thumb {
    background: #555;
    border-radius: 4px;
}

.device-frame::-webkit-scrollbar-thumb:hover,
.device-screen::-webkit-scrollbar-thumb:hover {
    background: #666;
}

/* Responsive */
@media (max-width: 768px) {
    .device-screen {
        width: 100%;
        border-radius: 0;
        box-shadow: none;
    }
    
    .preview-toolbar {
        flex-direction: row;
        justify-content: flex-start;
        gap: 6px;
    }
}

  /* ==========================================
   TOOLBAR Styles
   ========================================== */
  #toolbar-menu{
    display: none;
    position: absolute;
    top: 100%;
    left: 0;
    margin-top: 4px;
    background: #fff;
    border: 1px solid #ddd;
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    min-width: 220px;
    z-index: 10000;
    overflow: hidden
  }
  
  #aid-btn-menu{
  border:none; background:transparent; cursor:pointer; padding:6px; border-radius:4px; display:flex; align-items:center; justify-content:center; color:inherit;
  }
  
  #aid-toolbar-menu{
  padding: 8px 12px; border-bottom: 1px solid #eee; font-size: 11px; color: #888; font-weight: 600; text-transform: uppercase;
  }
  #aid-toolbar-menu .menu-item{
  padding: 8px 12px; cursor: pointer; font-size: 13px; display: flex; align-items: center; gap: 8px;
  }
  

`;
