/**
 * Thin barrel re-exporting modular ABP stylesheets for Acode EditorFile Shadow DOM.
 * Individual style modules live under ./pages/* and ./preview/*.
 * Note: ./styles.css is intentionally kept untouched for global Acode app chrome.
 */
import { customSelectStyles } from './customSelectStyles.js';
import {
    baseStyles,
    createPageStyles,
    gridStyles,
    configPageStyles,
    dropdownStyles,
    footerStyles,
    resultPageStyles,
} from './pages/base.js';
import { wizardStyles } from './pages/wizard.js';
import { configStyles, cloneStyles, buildUIStyles, buildStyles } from './pages/build.js';
import { imageGenStyles, splashStudioStyles } from './pages/imageGen.js';
import {
    featureStoreStyles,
    modalStyles,
    dropdownStyles2,
    checkboxStyles,
    packageStyles,
    snippetStyles,
    syntaxHighlightStyles,
} from './pages/featureStore.js';

export { previewStyles } from './preview/preview.js';
export { blueprintStyles } from './preview/blueprint.js';
export { frameStyles } from './preview/frame.js';
export { sideBarStyles } from './preview/sidebar.js';
export { constraintWidgetStyles } from './preview/constraintWidget.js';
export { logcatStyles } from './preview/logcat.js';

export const pageStyles = baseStyles + createPageStyles + gridStyles + configPageStyles + dropdownStyles + footerStyles + resultPageStyles + wizardStyles + buildStyles + imageGenStyles + splashStudioStyles + configStyles + cloneStyles + buildUIStyles + featureStoreStyles + modalStyles + dropdownStyles2 + checkboxStyles + packageStyles + snippetStyles + syntaxHighlightStyles + customSelectStyles;
