/**
 * Shadow-DOM-safe styles for Logcat panel animations & scrollbars.
 * Passed via EditorFile `stylesheets: [...]` so rules apply inside Acode's Shadow DOM.
 */
export const logcatStyles = `
@keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}
@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}
#log-search:focus {
    border-color: var(--link-text-color) !important;
    outline: none;
}
.logcat-container::-webkit-scrollbar {
    width: 10px;
}
.logcat-container::-webkit-scrollbar-track {
    background: var(--secondary-color);
}
.logcat-container::-webkit-scrollbar-thumb {
    background: var(--scrollbar-color);
    border-radius: 5px;
}
.logcat-container::-webkit-scrollbar-thumb:hover {
    background: var(--active-color);
}
`;
