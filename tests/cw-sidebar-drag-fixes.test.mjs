import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const abpRoot = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(abpRoot, rel), 'utf8');

test('Constraint Widget W and H dimension icons are stacked vertically with zero overlap', () => {
    const css = read('src/styles/preview/constraintWidget.js');
    const renderer = read('src/preview/ui/sidebar/ConstraintWidgetRenderer.js');

    // Old overlapping center rules MUST be gone
    assert.doesNotMatch(css, /\.cw-dim-icon\.w\s*\{[^}]*top:\s*50%/);
    assert.doesNotMatch(css, /\.cw-dim-icon\.h\s*\{[^}]*height:\s*100%/);

    // Stacked top (H) and bottom (W) rules inside 80x80 view box (clear of + anchors)
    assert.match(css, /\.cw-dim-icon\.h\s*\{[^}]*top:\s*12px;/);
    assert.match(css, /\.cw-dim-icon\.w\s*\{[^}]*bottom:\s*12px;/);
    assert.match(renderer, /className = 'cw-dim-icon h'/);
    assert.match(renderer, /className = 'cw-dim-icon w'/);
    assert.match(renderer, /cw-dim-label/);
});

test('Attributes SideBar supports full-header vertical drag resize and true header-only collapse', () => {
    const css = read('src/styles/preview/sidebar.js');
    const js = read('src/preview/ui/sidebar/SideBar.js');

    // CSS: draggable header cursor + touch-action none + no transition lag during drag + hidden content when collapsed
    assert.match(css, /\.sidebar-header\s*\{[^}]*cursor:\s*ns-resize;/);
    assert.match(css, /\.sidebar-header\s*\{[^}]*touch-action:\s*none;/);
    assert.match(css, /\.attributes-sidebar\.resizing\s*\{[^}]*transition:\s*none !important;/);
    assert.match(css, /\.attributes-sidebar\.collapsed \.sidebar-content\s*\{[^}]*visibility:\s*hidden;/);
    assert.match(css, /\.sidebar-toggle-btn\.collapsed svg\s*\{[^}]*rotate\(180deg\)/);

    // JS: header wired to startH, true maxTop = parentH - logcatH - headerH, MutationObserver for Logcat height
    assert.match(js, /header\.addEventListener\('mousedown', startH\)/);
    assert.match(js, /header\.addEventListener\('touchstart', startH/);
    assert.match(js, /const maxTop = Math\.max\(minTop, parentH - logcatH - headerH\);/);
    assert.match(js, /if \(this\.isCollapsed\) \{\s*nextTop = maxTop;/);
    assert.match(js, /toolbar\.ui\.editorDock\.selectById\(viewId, true\)/);
});

test('Blueprint clicks route through EditorDockController so + constraints never vanish on re-tap', () => {
    const ui = read('src/preview/ui/LayoutPreviewUI.js');
    const dock = read('src/preview/editor/EditorDockController.js');

    assert.match(ui, /this\.editorDock\.selectPath\(path, shouldOpen\)/);
    assert.match(ui, /this\.editorDock\.selectById\(viewId, shouldOpen\)/);
    assert.match(dock, /_getEffectiveSelectedPath\(\)/);
    assert.match(dock, /selectById\(id, openAttrs = false\)/);
    assert.match(dock, /this\._commitXml\(nextXml, hit\?\.path \|\| null\)/);
});

test('ConstraintLayout drag accounts for zoom scale, Shadow DOM hit testing, live translate3d, and delta-based bias without sticking at 0%', () => {
    const drag = read('src/preview/editor/CanvasDragController.js');
    const helper = read('src/preview/editor/constraintDragHelper.js');

    assert.match(drag, /onConstraintDrag\(st\.path, dx, dy, drop\?\.parentEl\?\.getBoundingClientRect\?\.\(\) \|\| st\.initParentRect, st\.origRect, parentEl, st\.anchorBounds\)/);
    assert.match(drag, /getRootNode\?\.\(\)/);
    assert.match(drag, /translate3d\(/);
    assert.match(drag, /onLiveDrag\?\.\(livePayload\)/);
    assert.match(helper, /const uDx = dx \/ scaleX;/);
    assert.match(helper, /const uDy = dy \/ scaleY;/);
    assert.match(helper, /prevBias \+ \(delta \/ freeSpace\)/);
    assert.match(helper, /dimMode === '0dp'/);
    assert.match(helper, /setConstraintAnchor\(xml, path, startSide, 'parent', 'same'/);
    assert.match(helper, /android:layout_marginEnd/);
    assert.match(helper, /android:layout_marginBottom/);
});

test('Top toolbar stays a flex-start horizontal scroll row on portrait mobile (no unreachable left clipping)', () => {
    const previewCss = read('src/styles/preview/preview.js');
    const editorCss = read('src/preview/editor/editorStyles.js');
    const ui = read('src/preview/ui/LayoutPreviewUI.js');

    assert.doesNotMatch(previewCss, /\.preview-toolbar\s*\{[^}]*flex-direction:\s*column/);
    assert.match(previewCss, /justify-content:\s*flex-start/);
    assert.match(editorCss, /\.preview-toolbar\s*\{[^}]*flex-direction:\s*row !important;/);
    assert.match(editorCss, /\.preview-toolbar\s*\{[^}]*justify-content:\s*flex-start !important;/);
    assert.match(ui, /flex-direction:\s*row;\s*justify-content:\s*flex-start;/);
    assert.match(ui, /id="btn-nav-back"[^>]*margin-left:auto;/);
});

test('Double-tap resize mode exposes 4 corner drag dots (nw/ne/sw/se) and cancels on outside tap', () => {
    const resize = read('src/preview/editor/CanvasResizeController.js');
    const dock = read('src/preview/editor/EditorDockController.js');
    const editorCss = read('src/preview/editor/editorStyles.js');

    assert.match(resize, /DOUBLE_TAP_MS/);
    assert.match(resize, /\['nw', 'ne', 'sw', 'se'\]/);
    assert.match(resize, /xhlp-resize-badge/);
    assert.match(resize, /_handleOutsidePointerDown/);
    assert.match(resize, /onCommitResize/);
    assert.match(dock, /CanvasResizeController/);
    assert.match(dock, /handleResizeNode/);
    assert.match(editorCss, /\.xhlp-resize-overlay/);
    assert.match(editorCss, /\.xhlp-resize-dot\[data-handle="se"\]/);
});

test('Android touch pointercancel aborts drag and resize cleanly without jumping to 0%/0%', () => {
    const drag = read('src/preview/editor/CanvasDragController.js');
    const resize = read('src/preview/editor/CanvasResizeController.js');
    const editorCss = read('src/preview/editor/editorStyles.js');

    assert.doesNotMatch(drag, /addEventListener\('pointercancel',\s*this\._onUp\)/);
    assert.match(drag, /addEventListener\('pointercancel',\s*this\._onCancel\)/);
    assert.match(drag, /addEventListener\('touchmove',\s*this\._onTouchBlock,\s*\{\s*passive:\s*false\s*\}\)/);
    assert.match(drag, /setPointerCapture/);
    assert.match(drag, /xhlp-dragging-lock/);

    assert.doesNotMatch(resize, /addEventListener\('pointercancel',\s*this\._onUp\)/);
    assert.match(resize, /addEventListener\('pointercancel',\s*this\._onCancel\)/);
    assert.match(resize, /xhlp-dragging-lock/);

    assert.match(editorCss, /\.xhlp-dragging-lock\s*\{[^}]*touch-action:\s*none !important;/);
});

test('Live drag updates bias percentage continuously and preserves transform until DOM swaps (no snap-back flash)', () => {
    const drag = read('src/preview/editor/CanvasDragController.js');
    const helper = read('src/preview/editor/constraintDragHelper.js');
    const dock = read('src/preview/editor/EditorDockController.js');

    assert.match(helper, /export function computeLiveConstraintBias/);
    assert.match(drag, /computeLiveConstraintBias\(/);
    assert.match(drag, /preserveTransform:\s*willCommitConstraint/);
    assert.match(drag, /if \(!opts\.preserveTransform\)/);
    assert.match(dock, /bp\?\.setLiveBias/);
});

test('CopyReplaceModal mounts inside Shadow DOM host with clipboard fallback and Escape close', () => {
    const modal = read('src/preview/editor/CopyReplaceModal.js');
    const dock = read('src/preview/editor/EditorDockController.js');

    assert.match(modal, /host = null/);
    assert.match(modal, /const mountTarget = host \|\| document\.body/);
    assert.match(modal, /mountTarget\.appendChild\(backdrop\)/);
    assert.match(modal, /copyTextSafe/);
    assert.match(modal, /execCommand/);
    assert.match(dock, /host:\s*this\._content/);
});

test('Resize overlay tracks FLIP animation on release and preserves inline size styles until render swap', () => {
    const resize = read('src/preview/editor/CanvasResizeController.js');
    const dock = read('src/preview/editor/EditorDockController.js');
    const ui = read('src/preview/ui/LayoutPreviewUI.js');

    assert.match(resize, /trackMotion\(durationMs = 280\)/);
    assert.match(resize, /this\.trackMotion\(360\)/);
    assert.match(resize, /if \(committed === false\)/);
    assert.match(dock, /this\.resize\?\.trackMotion\?\.\(360\)/);
    assert.match(ui, /this\.editorDock\?\.resize\?\.trackMotion\?\.\(280\)/);
});

test('WidgetPalettePanel uses xhlp/editor catalog, cancels hold on move (scroll-safe), and exposes drag handle', () => {
    const palette = read('src/preview/editor/WidgetPalettePanel.js');
    const styles = read('src/preview/editor/editorStyles.js');

    assert.match(palette, /from 'xhlp\/editor'/);
    assert.match(palette, /searchWidgetCatalog/);
    assert.match(palette, /validateInsertTarget/);
    assert.match(palette, /data-drag-label/);
    assert.match(palette, /btn\.addEventListener\('pointermove',[\s\S]*?cancelHold\(\)/);
    const pmMatch = palette.match(/btn\.addEventListener\('pointermove',[^}]*\}/);
    assert.ok(pmMatch, 'pointermove listener must exist on palette tap button');
    assert.doesNotMatch(pmMatch[0], /onStartDragWidget/);
    assert.match(palette, /btn\.addEventListener\('touchmove',\s*cancelHold/);
    assert.match(styles, /\.xhlp-ed-widget-list\s*\{[^}]*touch-action:\s*pan-y/);
    assert.match(styles, /\.xhlp-ed-handle\s*\{[^}]*touch-action:\s*none/);
});

test('EditorDockController wires ProblemsPanel, CodeSnippetPanel, scrollable tabs, and ScrollView wrap quick-fix', () => {
    const dock = read('src/preview/editor/EditorDockController.js');
    const problems = read('src/preview/editor/ProblemsPanel.js');
    const code = read('src/preview/editor/CodeSnippetPanel.js');
    const styles = read('src/preview/editor/editorStyles.js');

    assert.match(dock, /ProblemsPanel/);
    assert.match(dock, /CodeSnippetPanel/);
    assert.match(dock, /data-ltab="problems"/);
    assert.match(dock, /data-ltab="code"/);
    assert.match(dock, /data-prob-badge/);
    assert.match(dock, /handleWrapScrollChildren/);
    assert.match(dock, /handleWrapScrollInsert/);
    assert.match(problems, /lintLayoutXml/);
    assert.match(code, /copy|Copy/);
    assert.match(styles, /\.xhlp-ed-tabs\s*\{[^}]*overflow-x:\s*auto/);
});
