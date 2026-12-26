// Icon Studio & Splash Studio styles
export const imageGenStyles = `
/* Large Top Image */
.camera-logo-large {
  margin: 0;
  filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));
  opacity: 0.9;
  object-fit: cover;
  object-position: 0px -37px;
  height: 53px;
  object-fit: cover;
  margin-bottom: 10px;
  aspect-ratio: 16 / 9;
  width: 261px;
  height: 107px;
}

/* Project ID Badge */
.project-id-badge {
    font-size: 0.75rem;
    background-color: rgba(255, 255, 255, 0.1);
    padding: 2px 8px;
    border-radius: 4px;
    color: #aaa;
    margin-left: 10px;
    font-family: monospace;
    border: 1px solid rgba(255, 255, 255, 0.05);
}

/* Config Card */
.icon-config-card {
    background-color: var(--secondary-color);
    border: 1px solid var(--border-color);
    border-radius: 6px;
    padding: 20px;
    width: auto;
    max-width: 450px;
    margin-top: 20px;
    text-align: left;
    box-shadow: 0 4px 10px rgba(0,0,0,0.1);
}

/* Preview Section Layout */
.preview-section {
    display: flex; 
    gap: 20px; 
    align-items: center; 
    margin-bottom: 20px;
}

.icon-preview-box {
    width: 80px; 
    height: 80px; 
    background: #333; 
    border-radius: 1px; 
    display: flex; 
    align-items: center; 
    justify-content: center;
    border: 1px dashed #555; 
    overflow: hidden; 
    position: relative;
    flex-shrink: 0;
}

.preview-placeholder {
    opacity: 0.5; 
    font-size: 0.7rem;
}

.preview-img-element {
    width: 100%; 
    height: 100%; 
    object-fit: cover; 
    display: none;
}

/* Input Area */
.input-area {
    flex-grow: 1;
}

.input-row {
    display: flex; 
    gap: 5px;
}

.input-path-field {
    font-size: 0.85rem; 
    padding: 8px;
}

/* Meta Data (Size & Dims) */
.icon-meta-info {
    margin-top: 8px;
    display: none; /* Hidden initially */
}

.meta-tag {
    font-size: 0.75rem;
    font-family: monospace;
    padding: 2px 6px;
    border-radius: 3px;
    margin-right: 5px;
}

.meta-dim {
    color: #4CAF50;
    background: rgba(76, 175, 80, 0.1);
    border: 1px solid rgba(76, 175, 80, 0.2);
}

.meta-size {
    color: #2196F3;
    background: rgba(33, 150, 243, 0.1);
    border: 1px solid rgba(33, 150, 243, 0.2);
}

/* Divider */
.card-divider {
    border-top: 1px solid rgba(255,255,255,0.05); 
    margin: 15px 0;
}

/* File List (Tree View) */
.gen-file-list {
    margin-top: 15px;
    background: rgba(0,0,0,0.2);
    padding: 10px;
    border-radius: 4px;
    font-family: monospace;
    font-size: 0.8rem;
    color: #81C784; /* Dark Greenish */
    display: none; /* Hidden initially */
    max-height: 150px;
    overflow-y: auto;
    border: 1px solid rgba(76, 175, 80, 0.2);
}

.tree-root { opacity: 0.7; color: #fff; margin-bottom: 5px; }
.tree-parent { margin-left: 10px; color: #AED581;display: flex;
  gap: 5px; flex-direction:row; align-items:center; }
.tree-child { margin-left: 25px; opacity: 0.9; display: block;   display: flex;
  gap: 5px; flex-direction:row; align-items:center;}

/* Progress Bar (Premium Look) */
.gen-progress-wrapper {
    width: 100%;
    margin-top: 15px;
    display: none; /* Hidden initially */
}

.gen-progress-track {
    height: 6px;
    width: 100%;
    background-color: rgba(255,255,255,0.1);
    border-radius: 3px;
    overflow: hidden;
}

.gen-progress-bar {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, #4CAF50, #8BC34A);
    transition: width 0.2s ease;
    box-shadow: 0 0 10px rgba(76, 175, 80, 0.4);
}

.gen-status-text {
    font-size: 0.8rem;
    color: #aaa;
    margin-top: 5px;
    text-align: center;
    font-style: italic;
}

/* Info Text */
.info-text {
    font-size: 0.8rem; 
    color: #888; 
    line-height: 1.4;
}


/* —— Icon Studio (live preview) —— */

.icon-source-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.icon-src-btn {
  flex: 1;
  min-width: 120px;
  padding: 10px 12px;
  border-radius: 2px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(255,255,255,0.05);
  color: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.icon-src-btn svg { width: 16px; height: 16px; }
.icon-src-store {
  border-color: rgba(251,192,45,0.45);
  background: rgba(251,192,45,0.1);
  color: #FBC02D;
}
.icon-store-panel {
  margin-top: 12px;
  padding: 10px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.1);
  background: rgba(0,0,0,0.25);
}
.icon-store-search-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.icon-store-hint {
  font-size: 0.72rem;
  opacity: 0.6;
  margin: 6px 0 8px;
}
.icon-store-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
}
.icon-store-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255,255,255,0.04);
  color: inherit;
  cursor: pointer;
  font-size: 0.62rem;
  opacity: 0.9;
}
.icon-store-item:hover, .icon-store-item:active {
  border-color: #FBC02D;
  background: rgba(251,192,45,0.12);
}
.icon-store-item img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.icon-store-item span {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.icon-store-status {
  font-size: 0.72rem;
  opacity: 0.7;
  margin-top: 8px;
  text-align: center;
}

.icon-live-sticky {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--popup-background-color, #1e1e1e);
  padding: 10px 0 8px;
  margin: 0 -4px 4px;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  backdrop-filter: blur(8px);
}
.icon-target-list {
  margin: 10px 0 4px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.icon-target-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 6px;
  border-radius: 8px;
  background: rgba(255,255,255,0.03);
  cursor: pointer;
}
.icon-target-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.88rem;
}
.icon-target-text small {
  font-size: 0.72rem;
  opacity: 0.55;
}
.feature-main-cb {
  width: 20px;
  height: 20px;
  accent-color: #FBC02D;
  cursor: pointer;
}
.icon-studio-card { max-width: 520px; margin: 0 auto; }
.icon-live-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: center;
  align-items: flex-end;
  margin-bottom: 4px;
  top:-20px;
}
.icon-live-item { text-align: center; }
.icon-live-canvas {
  width: 96px;
  height: 96px;
  display: block;
  background: repeating-conic-gradient(#333 0% 25%, #2a2a2a 0% 50%) 50% / 12px 12px;
  border-radius: 4px;
  box-shadow: 0 4px 14px rgba(0,0,0,0.35);
}
.icon-live-round-frame { border-radius: 50%; }
.icon-live-label {
  font-size: 0.72rem;
  opacity: 0.7;
  margin-top: 6px;
}
.icon-phone-mock {
  width: 88px;
  padding: 10px 8px 8px;
  border-radius: 12px;
  background: #1a1a1a;
  border: 1px solid rgba(255,255,255,0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.icon-home-canvas {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: block;
}
.icon-home-name {
  font-size: 0.62rem;
  opacity: 0.75;
  max-width: 72px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.icon-ctrl-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 14px;
  margin-bottom: 12px;
}
@media (max-width: 400px) {
  .icon-ctrl-grid { grid-template-columns: 1fr; }
}
.icon-ctrl {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.78rem;
  opacity: 0.95;
}
.icon-ctrl input[type=range] { width: 100%; accent-color: #FBC02D; }
.icon-ctrl b { color: #FBC02D; font-weight: 600; }
.icon-shape-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.icon-shape-btn {
  flex: 1;
  min-width: 64px;
  padding: 8px 6px;
  font-size: 0.75rem;
  border-radius: 20px;
  border: 1px solid rgba(255,255,255,0.15);
  background: rgba(255,255,255,0.04);
  color: inherit;
  cursor: pointer;
}
.icon-shape-btn.active {
  border-color: #FBC02D;
  background: rgba(251, 192, 45, 0.15);
  color: #FBC02D;
}
.icon-bg-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.icon-bg-row input[type=color] {
  width: 42px;
  height: 36px;
  border: none;
  border-radius: 8px;
  padding: 0;
  background: transparent;
  cursor: pointer;
}
.icon-check { font-size: 0.8rem; opacity: 0.9; cursor: pointer; }

.btn-disabled-processing {
    opacity: 0.7;
    cursor: wait;
}
.package-id-text{
  color: #81C784; /* Dark Greenish */
  font-size: 0.85rem;
  margin-top: 5px;
  font-weight: 500;
  opacity: 0.9;
  text-align: center;   
  text-align: center;   
  padding: 2px;   
  border-radius: 1px;   
  align-items: center;   
  justify-content: center;   
  display: flex;
}
 .id-code {
  font-family: monospace;
  background: rgba(76, 175, 80, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(76, 175, 80, 0.2);
  border-radius: 1px;
}
`;

export const splashStudioStyles = `
                .splash-studio-card { max-width: 520px; margin: 0 auto; }
.splash-live-sticky {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 8px 0 10px;
  background: var(--popup-background-color, #1e1e1e);
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.splash-phone {
  width: 160px;
  margin: 0 auto;
  border-radius: 22px;
  border: 2px solid rgba(255,255,255,0.18);
  background: #111;
  padding: 10px 8px 8px;
  box-shadow: 0 8px 28px rgba(0,0,0,0.45);
  transition: opacity 0.45s ease;
}
.splash-phone-notch {
  width: 48px;
  height: 6px;
  border-radius: 4px;
  background: rgba(255,255,255,0.15);
  margin: 0 auto 8px;
}
#splash-canvas {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 8px;
}
.splash-phone-label {
  text-align: center;
  font-size: 0.68rem;
  opacity: 0.65;
  margin-top: 6px;
}
.splash-preview-actions {
  display: flex;
  gap: 6px;
  justify-content: center;
  margin-top: 10px;
  flex-wrap: wrap;
}
.splash-exit-fade { opacity: 0; }
.splash-warnings {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  border-left: 4px solid #FFB300;
  background: rgba(255, 179, 0, 0.1);
  font-size: 0.78rem;
  line-height: 1.4;
  color: #FFE082;
}

`;
