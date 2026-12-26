// Feature Store, modals, checkboxes, package viewer, snippets & syntax highlight styles
// 🔥 আপনার দেওয়া স্টাইল হুবহু কপি করা হলো
export const featureStoreStyles = `
.andro-feature-store {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--primary-color);
    color: var(--primary-text-color);
}
.store-header {
    padding: 5px 12px;
    background: var(--secondary-color);
    border: none;
    display: flex;
    align-items: center;
    gap: 19px;
}
.store-logo {
  height: 40px;
  width: auto;
}
.store-title h2 { margin: 0; font-size: 1.2rem; color: #a4c639; } 
.store-title p { margin: 0; opacity: 0.7; font-size: 0.8rem; }

.store-toolbar {
  padding: 1px;
  display: flex;
  gap: 10px;
  border-bottom: 1px solid var(--border-color);
}

#feature-search {
    flex: 1 1 0%;
    background: var(--primary-color);
    border: 1px solid var(--border-color);
    padding: 2px;
    color: var(--secondary-text-color);
    border-radius: 1px;
    height: 28px;
    margin-left: 9px;
}
.feature-head {
    display: flex;
    align-items: center;
    padding: 4px 8px 6px 3px;
    cursor: pointer;
    background: var(--secondary-color);
}
.feature-item {
    background: transparent;
    margin-bottom: 10px;
    border-radius: 1px;
    border-bottom: 1px solid rgb(62, 62, 62);
    overflow: hidden;
}
.feature-details {
    padding: 0px 10px 5px;
    border-top: 1px solid rgb(51, 51, 51);
}

.store-content {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
}

/* Feature Item */
.feature-head:hover { background: #3e715229; }
.feature-checkbox-wrapper { margin-right: 15px; }
.feature-info { flex: 1; }
.feature-name { font-weight: bold; font-size: 1rem; }
.version-tag {
  font-size: 0.7rem;
  background: #14399C1C;
  padding: 2px 5px;
  border-radius: 3px;
  margin-left: 5px;
  border: 1.5px solid var(--border-color);
}
.feature-desc { font-size: 0.8rem; opacity: 0.7; margin-top: 2px; }
.feature-status { margin-right: 10px; }
.status-installed { color: #4caf50; font-size: 0.75rem; border: 1px solid #4caf50; padding: 2px 6px; border-radius: 10px; }
.icon-expand { font-size: 0.8rem; opacity: 0.5; transition: transform 0.2s; }
.feature-item.expanded .icon-expand { transform: rotate(180deg); }

/* Details */
.comp-group-title {
    font-size: 0.75rem;
    font-weight: bold;
    color: #888;
    margin: 10px 0 5px 0;
    text-transform: uppercase;
}

.comp-label { font-size: 0.9rem; margin-left: 10px; word-break: break-all; }
.comp-file { color: #569cd6; margin-right: 5px; font-family: monospace; font-size: 0.8rem; }

/* Confirm Modal */
.confirm-list { max-height: 200px; overflow-y: auto; font-family: monospace; font-size: 0.85rem; background: #111; padding: 10px; border-radius: 4px; }
.comp-row {
    display: flex;
    align-items: center;
    padding: 0px;
    cursor: pointer;
}
.comp-cb {
  height: 20px !important;
}

/* Icon Buttons (Transparent Background) */
.toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-right: 5px;
}
.store-icon-btn {
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 4px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s;
}
.store-icon-btn:hover {
    background: rgba(255, 255, 255, 0.1);
}
.store-icon-btn:active {
    transform: scale(0.95);
}
/* SVG Size Control */
.store-icon-btn svg {
    width: 24px;
    height: 24px;
}

/* Package Badge */
.pkg-badge {
    font-family: monospace;
    font-size: 0.75rem;
    color: #4caf50;
    background: rgba(76, 175, 80, 0.1);
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid rgba(76, 175, 80, 0.2);
    display: inline-block;
    margin-top: 4px;
}

/* Empty State Container */
.store-empty-view {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    text-align: center;
    padding: 20px;
    animation: fadeIn 0.3s ease;
}

.empty-hero-img {
    width: 150px;
    height: auto;
    opacity: 0.8;
    margin-bottom: 20px;
    filter: drop-shadow(0 5px 15px rgba(0,0,0,0.2));
}

.empty-title {
    font-size: 1.4rem;
    color: var(--primary-text-color);
    margin-bottom: 10px;
}

.empty-desc {
    color: var(--secondary-text-color);
    font-size: 0.9rem;
    max-width: 300px;
    line-height: 1.5;
    margin-bottom: 30px;
}

.empty-actions {
    display: flex;
    gap: 10px;
    align-items: center;
    justify-content: center;
}

.text-link-btn {
    background: transparent;
    border: none;
    color: #42a5f5;
    cursor: pointer;
    font-size: 0.9rem;
    text-decoration: underline;
    padding: 5px;
}
.text-link-btn:hover { color: #64b5f6; }

.sep { color: #555; }

/* Footer */
.store-footer {
    padding: 0;
    border-top: 1px solid var(--border-color);
    display: flex;
    justify-content: center;
    background: var(--primary-color);
}

.footer-back-btn {
    background: transparent;
    border: 1px solid var(--border-color);
    color: var(--secondary-text-color);
    padding: 8px 20px;
    border-radius: 20px;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 0.9rem;
}
.footer-back-btn:hover {
    background: rgba(255,255,255,0.05);
    color: var(--primary-text-color);
    border-color: var(--primary-text-color);
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
}

/* Permissions List View */
.perm-list-container {
    background: var(--secondary-color);
    border: 1px solid var(--border-color);
    border-radius: 4px;
    overflow: hidden;
}
.perm-list-item {
    display: flex;
    align-items: center;
    padding: 12px;
    border-bottom: 1px solid rgba(255,255,255,0.05);
}
.perm-list-item:last-child { border-bottom: none; }
.perm-icon { font-size: 1.2rem; margin-right: 15px; opacity: 0.8; }
.perm-name { color: var(--primary-text-color); font-weight: 600; font-size: 0.95rem; }
.perm-full { color: var(--secondary-text-color); font-size: 0.75rem; font-family: monospace; margin-top: 2px; }

/* Empty State Container */
.store-empty-view {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    text-align: center;
    padding: 20px;
    animation: fadeIn 0.3s ease;
}
`;

export const modalStyles = `
/* 🔥 NEW: Reusable Modal Styles */
.andro-modal-overlay {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    background: var(--primary-color);
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    visibility: hidden;
    transition: opacity 0.3s;
    backdrop-filter: blur(0.1px);
}
.andro-modal-overlay.visible {
    opacity: 1;
    visibility: visible;
}
.andro-modal-box {
    background: var(--secondary-color);
    width: 90%;
    max-width: 400px;
    border: 1px solid var(--border-color);
    border-radius: 4px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.5);
    transform: translateY(20px);
    transition: transform 0.3s cubic-bezier(0.18, 0.89, 0.32, 1.28);
}
.andro-modal-overlay.visible .andro-modal-box {
    transform: translateY(0);
}
.andro-modal-header {
    padding: 12px 15px;
    border-bottom: 1px solid var(--border-color);
    display: flex;
    justify-content: space-between;
    align-items: center;
}
.andro-modal-title {
    font-weight: bold;
    color: var(--primary-text-color);
}
.andro-modal-close {
    cursor: pointer;
    font-size: 1.5rem;
    line-height: 1;
    color: var(--primary-text-color);
}
.andro-modal-close:hover { color: #6c9186; }
.andro-modal-body {
    padding: 15px;
    color: var(--primary-text-color);
    max-height: 60vh;
    overflow-y: auto;
}
.andro-modal-footer {
    padding: 10px 15px;
    border-top: 1px solid color: var(--border-color);
    display: flex;
    justify-content: flex-end;
    gap: 10px;
}
.andro-modal-btn {
    padding: 6px 16px;
    border-radius: 2px;
    border: none;
    cursor: pointer;
    font-weight: 500;
}
.andro-modal-btn.secondary {
    background: transparent;
    color: var(--primary-text-color);
    border: 1px solid #555;
}
.andro-modal-btn.secondary:hover { border-color: #888; color: #596689; }
.andro-modal-btn.primary {
    background: #4caf50;
    color: var(--primary-text-color);
}
.andro-modal-btn.primary:hover { background: #43a047; }`;

export const dropdownStyles2 = `
/* Comp Row Layout */
.comp-row-wrapper {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 0;
}
.comp-row {
    flex-grow: 1;
    display: flex;
    align-items: center;
    cursor: pointer;
}

/* Version Button */
.version-btn {
    background: rgba(255,255,255,0.05);
    border: 1px solid var(--border-color);
    color: #4caf50;
    font-size: 0.75rem;
    padding: 2px 8px;
    border-radius: 4px;
    cursor: pointer;
    font-family: monospace;
    display: flex;
    align-items: center;
    transition: all 0.2s;
}
.version-btn:hover {
    background: rgba(76, 175, 80, 0.1);
    border-color: #4caf50;
}

/* Dropdown Menu */
.andro-dropdown-menu {
    position: fixed;
    background: var(--primary-color);
    border: 1px solid var(--border-color);
    border-radius: 2px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.5);
    z-index: 9999;
    min-width: 120px;
    overflow: hidden;
    animation: fadeIn 0.1s ease;
}
.dropdown-item {
    padding: 8px 12px;
    font-size: 0.85rem;
    color: #ccc;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
}
.dropdown-item:hover {
    background: #094771;
    color: #fff;
}
.badge-def {
    font-size: 0.65rem;
    background: #333;
    padding: 1px 4px;
    border-radius: 2px;
    opacity: 0.7;
}
.dropdown-divider {
    height: 1px;
    background: #333;
    margin: 4px 0;
}
.dropdown-input-row {
    padding: 8px;
    display: flex;
    gap: 5px;
}
.dropdown-custom-input {
    width: 70px;
    background: var(--primary-color);
    border: 1px solid #444;
    color: var(--primary-text-color);
    font-size: 0.8rem;
    padding: 4px;
    border-radius: 2px;
}
.dropdown-add-btn {
    background: #4caf50;
    color: white;
    border: none;
    font-size: 0.75rem;
    padding: 0 8px;
    border-radius: 2px;
    cursor: pointer;
}
`;


// 🔥 NEW: Custom Checkbox Styles (Blue for User Select, Green for Installed)
export const checkboxStyles = `
/* Global Checkbox Reset */
.andro-feature-store input[type="checkbox"], 
.andro-config-container input[type="checkbox"],
.andro-modal-box input[type="checkbox"],
.andro-wizard-container input[type="checkbox"] {
    -webkit-appearance: none;
    appearance: none;
    margin: 0;
    padding: 0;
    width: 22px;
    height: 22px;
    border: none;
    outline: none;
    cursor: pointer;
    background-color: transparent;
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
    transition: all 0.2s ease;
    vertical-align: middle;
}

/* ⬜ UNCHECKED STATE (Grey Stroke) */
.andro-feature-store input[type="checkbox"], 
.andro-config-container input[type="checkbox"],
.andro-modal-box input[type="checkbox"],
.andro-wizard-container input[type="checkbox"] {
    background-image: url("data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 7.2002V16.8002C4 17.9203 4 18.4801 4.21799 18.9079C4.40973 19.2842 4.71547 19.5905 5.0918 19.7822C5.5192 20 6.07899 20 7.19691 20H16.8031C17.921 20 18.48 20 18.9074 19.7822C19.2837 19.5905 19.5905 19.2842 19.7822 18.9079C20 18.4805 20 17.9215 20 16.8036V7.19691C20 6.07899 20 5.5192 19.7822 5.0918C19.5905 4.71547 19.2837 4.40973 18.9074 4.21799C18.4796 4 17.9203 4 16.8002 4H7.2002C6.08009 4 5.51962 4 5.0918 4.21799C4.71547 4.40973 4.40973 4.71547 4.21799 5.0918C4 5.51962 4 6.08009 4 7.2002Z' stroke='%23666666' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}

/* 🟦 USER SELECTED STATE (Blue Stroke - Default Checked) */
/* ইউজার যখন নতুন কিছু সিলেক্ট করবে তখন এই কালার দেখাবে */
.andro-feature-store input[type="checkbox"]:checked, 
.andro-config-container input[type="checkbox"]:checked,
.andro-modal-box input[type="checkbox"]:checked,
.andro-wizard-container input[type="checkbox"]:checked {
    background-image: url("data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 14L9 19L20 8M6 8.88889L9.07692 12L16 5' stroke='%232196F3' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}

/* ✅ ALREADY INSTALLED STATE (Green Stroke) */
/* আগে থেকেই ইন্সটল করা থাকলে এই ক্লাসটি পাবে এবং সবুজ দেখাবে */
.andro-feature-store input[type="checkbox"].installed:checked {
    background-image: url("data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 14L9 19L20 8M6 8.88889L9.07692 12L16 5' stroke='%234CAF50' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}

/* ➖ INDETERMINATE STATE */
.andro-feature-store input[type="checkbox"]:indeterminate {
    opacity: 0.7;
    filter: grayscale(100%);
    background-image: url("data:image/svg+xml,%3Csvg width='24' height='24' viewBox='0 0 24 24' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M4 14L9 19L20 8M6 8.88889L9.07692 12L16 5' stroke='%23999999' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
}

.andro-feature-store input[type="checkbox"]:hover {
    opacity: 0.8;
    transform: scale(1.05);
}
`;

// Package View Styles
export const packageStyles = `
/* Package Group Title */
.pkg-section-title {
    font-size: 0.75rem;
    font-weight: bold;
    color: #a4c639; /* Android Green */
    margin: 15px 0 5px 0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    border-bottom: 1px dashed rgba(164, 198, 57, 0.3);
    padding-bottom: 4px;
}

/* See Packages Button */
.btn-view-packages {
  background: transparent;
  border: none;
  color: rgb(164, 198, 57);
  width: 100%;
  padding: 0;
  margin-top: 15px;
  border-radius: 1px;
  font-size: 0.8rem;
  cursor: pointer;
  transition: 0.2s;
  text-align: start;
  display: flex;
  align-items: center;
  gap: 5px;
  font-style: italic;
  margin-left: 6px;
  font-style: italic;
  text-decoration-line: underline;
}
.btn-view-packages:hover {
    background: rgba(164, 198, 57, 0.1);
    border-color: #a4c639;
}

/* Package Viewer Container (Replaces details content) */
.package-view-container {
    padding: 10px 5px;
    animation: slideInRight 0.3s ease;
    position: relative;
}

/* Back Button */
.pkg-back-btn {
    position: absolute;
    top: 5px;
    right: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 5px;
    border-radius: 50%;
    transition: background 0.2s;
}
.pkg-back-btn:hover { background: rgba(255,255,255,0.1); }

/* Tree Hierarchy */
.pkg-tree-root { margin-bottom: 15px; }
.pkg-name {
  font-family: monospace;
  color: var(--secondary-text-color);
  font-weight: bold;
  font-size: 0.9rem;
}
.pkg-desc { font-size: 0.8rem; color: #888; margin-bottom: 8px; font-style: italic; }

.pkg-content { margin-left: 15px; border-left: 1px solid #444; padding-left: 10px; }

/* Items */
.cls-item, .int-item {
    margin: 4px 0;
    font-size: 0.85rem;
}
.cls-name { color: #64b5f6; font-family: monospace; } /* Blue for Class */
.int-name { color: #ffb74d; font-family: monospace; } /* Orange for Interface */
.item-desc { color: #aaa; font-size: 0.75rem; margin-left: 5px; }

/* Sub Package */
.sub-pkg { margin-top: 10px; }
.sub-pkg-name { color: #ce93d8; font-family: monospace; font-size: 0.85rem; font-weight: bold; }

@keyframes slideInRight {
    from { opacity: 0; transform: translateX(10px); }
    to { opacity: 1; transform: translateX(0); }
}



/* Activity Selector in Toolbar */
.activity-selector-bar {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    background: #1e1e1e;
    border-bottom: 1px solid var(--border-color);
    font-size: 0.85rem;
    gap: 10px;
}
.act-sel-label { opacity: 0.7; }
.act-dropdown-trigger {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    background: rgba(255,255,255,0.05);
    padding: 4px 10px;
    border-radius: 4px;
    border: 1px solid var(--border-color);
    color: #4caf50;
    font-weight: 500;
}
.act-dropdown-trigger:hover { background: rgba(255,255,255,0.1); }
.act-lang-badge {
    font-size: 0.65rem;
    padding: 1px 4px;
    border-radius: 3px;
    color: #000;
    font-weight: bold;
}
.act-lang-badge.java { background: #ffca28; }
.act-lang-badge.kotlin { background: #7e57c2; color: #fff; }


`;



export const snippetStyles = `
/* Snippet List Item */
.snippet-item {
    display: flex;
    align-items: center;
    padding: 8px;
    margin: 4px 0;
    cursor: pointer;
    border-radius: 4px;
    background: rgba(255,255,255,0.02);
    transition: background 0.2s;
}
.snippet-item:hover {
    background: rgba(255,255,255,0.05);
}
.snippet-icon {
    font-family: monospace;
    color: #4caf50;
    background: rgba(76, 175, 80, 0.1);
    padding: 2px 5px;
    border-radius: 3px;
    margin-right: 10px;
    font-size: 0.8rem;
    font-weight: bold;
}
.snippet-label {
    font-size: 0.9rem;
    color: var(--primary-text-color);
}

/* Snippet View Header */
.snippet-header {
    margin-bottom: 20px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border-color);
}
.snippet-title-row {
display: flex;
    align-items: center;
    margin-bottom: 5px;
    justify-content: flex-start;
    gap: 30px;
}
.snippet-view-title {
    font-size: 1rem;
    font-weight: bold;
    color: #4caf50;
}
.snippet-desc {
    font-size: 0.85rem;
    color: var(--secondary-text-color);
    font-style: italic;
}

/* Push Button */
.btn-push-snippet {
    background: #4caf50;
    color: white;
    border: none;
    padding: 6px 12px;
    border-radius: 1px;
    cursor: pointer;
    font-size: 0.8rem;
    font-weight: bold;
    box-shadow: 0 2px 5px rgba(0,0,0,0.2);
    transition: background 0.2s;
}
.btn-push-snippet:hover {
    background: #43a047;
}

/* Code Preview */
.code-preview-box {
    background: #1e1e1e;
    border: 1px solid #333;
    border-radius: 4px;
    overflow: hidden;
}
.code-lang-label {
    background: #252526;
    color: #888;
    font-size: 0.7rem;
    padding: 4px 10px;
    border-bottom: 1px solid #333;
    font-weight: bold;
}
.code-content {
    padding: 10px;
    margin: 0;
    color: #d4d4d4;
    font-family: 'Consolas', monospace;
    font-size: 0.8rem;
    overflow-x: auto;
    white-space: pre;
    user-select:text;
}
.snippet-note {
    margin-top: 15px;
    font-size: 0.75rem;
    color: #888;
    border-left: 3px solid #ff9800;
    padding-left: 10px;
}




.snippet-tasks-list {
    margin-top: 15px;
    display: flex;
    flex-direction: column;
    gap: 15px;
}

.snippet-task-card {
    background: rgba(0,0,0,0.2);
    border: 1px solid var(--border-color);
    border-radius: 4px;
    padding: 10px;
    position:relative;
}

.task-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
}

.task-info {
    display: flex;
    align-items: center;
    gap: 10px;
}

.task-checkbox {
    width: 20px;
    height: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
}
.task-checkbox.checked svg path { stroke: #4caf50; }

.task-title {
    font-size: 0.9rem;
    font-weight: bold;
    color: #eee;
}

.task-path {
    font-size: 0.75rem;
    color: #888;
    font-family: monospace;
}

.btn-push-single {
    background: transparent;
    border: 1px solid #4caf50;
    color: #4caf50;
    padding: 4px 10px;
    border-radius: 2px;
    font-size: 0.75rem;
    cursor: pointer;
    transition: all 0.2s;
    position: absolute;
    right: 1px;
    top: 1px;
    border-color: #19E73C23;
}
.btn-push-single:hover {
    background: #4caf50;
    color: white;
}

.btn-push-all {
    background: #4caf50;
    color: white;
    border: none;
    padding: 6px 12px;
    border-radius: 2px;
    font-weight: bold;
    font-size: 0.8rem;
    cursor: pointer;
}
`;

export const syntaxHighlightStyles = `
/* 🔥 SYNTAX HIGHLIGHTING COLORS (Dracula Theme inspired) */
.syn-kwd { color: #ff79c6; font-weight: bold; } /* Keywords (public, class, val) */
.syn-str { color: #f1fa8c; } /* Strings ("Hello") */
.syn-com { color: #6272a4; font-style: italic; } /* Comments (// code) */
.syn-num { color: #bd93f9; } /* Numbers */
.syn-type { color: #8be9fd; font-style: italic; } /* Types/Classes */
.syn-ann { color: #50fa7b; } /* Annotations (@Override) */

/* XML / HTML Specific */
.syn-tag { color: #ff79c6; } /* Tags (<Button>) */
.syn-attr { color: #50fa7b; font-style: italic; } /* Attributes (android:id) */
.syn-val { color: #f1fa8c; } /* Attribute Values */

.code-content {
    padding: 10px;
    margin: 0;
    color: #f8f8f2; /* Default Text Color */
    font-family: 'Consolas', 'Fira Code', monospace;
    font-size: 0.85rem;
    line-height: 1.5;
    overflow-x: auto;
    white-space: pre;
}
`;
