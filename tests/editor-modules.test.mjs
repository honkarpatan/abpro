import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
    parseXmlTree,
    findNodeById,
    findNodeByPath,
    setNodeAttr,
    insertChildWidget,
    deleteNodeByPath,
    flattenTree,
} from '../src/preview/editor/XmlAstMutator.js';
import { EditHistoryManager } from '../src/preview/editor/EditHistoryManager.js';
import { WIDGET_CATEGORIES, buildWidgetSnippet } from '../src/preview/editor/widgetCatalog.js';

const SAMPLE_XML = `<androidx.constraintlayout.widget.ConstraintLayout xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto" android:layout_width="match_parent" android:layout_height="match_parent">
    <TextView
        android:id="@+id/title"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Hello" />
</androidx.constraintlayout.widget.ConstraintLayout>`;

test('XmlAstMutator parses tree, updates attrs, inserts widget, and deletes cleanly', () => {
    const root = parseXmlTree(SAMPLE_XML);
    assert.ok(root);
    assert.equal(root.shortTag, 'ConstraintLayout');
    assert.equal(flattenTree(root).length, 2);

    const title = findNodeById(root, '@+id/title');
    assert.ok(title);
    assert.equal(title.path, '0.0');

    const updated = setNodeAttr(SAMPLE_XML, title.path, 'android:text', 'Updated');
    assert.match(updated, /android:text="Updated"/);

    const withMargin = setNodeAttr(updated, title.path, 'app:layout_constraintTop_toTopOf', 'parent');
    assert.match(withMargin, /app:layout_constraintTop_toTopOf="parent"/);

    const btnDef = WIDGET_CATEGORIES.flatMap((c) => c.items).find((i) => i.label === 'Button');
    const built = buildWidgetSnippet(btnDef, withMargin);
    const inserted = insertChildWidget(withMargin, '0', built.snippet);
    assert.match(inserted, new RegExp(`@\\+id/${built.id}`));

    const afterTree = parseXmlTree(inserted);
    const insertedNode = findNodeById(afterTree, built.id);
    assert.ok(insertedNode);
    const removed = deleteNodeByPath(inserted, insertedNode.path);
    assert.equal(findNodeById(parseXmlTree(removed), built.id), null);
    assert.ok(findNodeByPath(parseXmlTree(removed), '0.0'));
});

test('EditHistoryManager isolates multi-file edits, undo, replace backup, and undoReplace', () => {
    const h = new EditHistoryManager();
    h.recordChange('file:///a.xml', 'a.xml', '<A/>', '<A x="1"/>');
    h.recordChange('file:///b.xml', 'b.xml', '<B/>', '<B y="2"/>');
    assert.equal(h.getDirtyCount(), 2);

    const undone = h.undo('file:///a.xml');
    assert.equal(undone, '<A/>');
    assert.equal(h.getDirtyCount(), 1);

    h.markReplaced('file:///b.xml', '<B y="2"/>', '<B/>');
    assert.equal(h.getEntry('file:///b.xml').replaced, true);
    const restored = h.undoReplace('file:///b.xml');
    assert.equal(restored, '<B/>');
    assert.equal(h.getEntry('file:///b.xml').replaced, false);
});

test('All editor modules stay modular (<460 lines) and free of native select/radio controls', () => {
    const dir = 'abp/src/preview/editor';
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
    assert.ok(files.length >= 8);
    for (const f of files) {
        const src = fs.readFileSync(`${dir}/${f}`, 'utf8');
        const lines = src.split('\n').length;
        assert.ok(lines < 460, `${f} has ${lines} lines (expected <460)`);
        assert.equal(/<select[\s>]/i.test(src), false, `${f} must not use native <select>`);
        assert.equal(/type=["']radio["']/i.test(src), false, `${f} must not use native radio input`);
    }
});

test('Reuses existing #attributes-sidebar, scrolls toolbar, clears Logcat, and wires interactive ConstraintWidget + drag auto-close', () => {
    const dock = fs.readFileSync('abp/src/preview/editor/EditorDockController.js', 'utf8');
    assert.equal(dock.includes('xhlp-ed-dock right'), false, 'must not create duplicate right attribute sidebar');
    assert.equal(fs.existsSync('abp/src/preview/editor/AttributesEditorPanel.js'), false, 'duplicate AttributesEditorPanel should be removed');

    const previewUI = fs.readFileSync('abp/src/preview/ui/LayoutPreviewUI.js', 'utf8');
    assert.match(previewUI, /overflow-x:\s*auto/);

    const logcat = fs.readFileSync('abp/src/preview/ui/LogcatUI.js', 'utf8');
    assert.match(logcat, /--xhlp-logcat-height/);

    const stylesBarrel = fs.readFileSync('abp/src/styles/styles.js', 'utf8');
    assert.match(stylesBarrel, /constraintWidgetStyles/);
    assert.match(stylesBarrel, /logcatStyles/);
    assert.match(stylesBarrel, /sideBarStyles/);

    const sidebarCss = fs.readFileSync('abp/src/styles/preview/sidebar.js', 'utf8');
    assert.match(sidebarCss, /bottom:\s*var\(--xhlp-logcat-height/);

    const cwCss = fs.readFileSync('abp/src/styles/preview/constraintWidget.js', 'utf8');
    assert.match(cwCss, /\.cw-target-popover/);
    assert.match(cwCss, /\.cw-target-item/);
    assert.match(cwCss, /\.cw-popover-head/);

    const cw = fs.readFileSync('abp/src/preview/ui/sidebar/ConstraintWidgetRenderer.js', 'utf8');
    assert.match(cw, /<path d="\$\{d\}"\/>/, 'dimension SVGs must wrap path data in <path>');
    assert.equal(cw.includes('document.head.appendChild'), false, 'ConstraintWidgetRenderer must not inject styles into document.head (Shadow DOM)');
    assert.match(cw, /onAddConstraint/);
    assert.match(cw, /onRemoveConstraint/);
    assert.match(cw, /onChangeBias/);

    const logcatUi = fs.readFileSync('abp/src/preview/ui/LogcatUI.js', 'utf8');
    assert.equal(logcatUi.includes('document.head.appendChild'), false, 'LogcatUI must not inject styles into document.head (Shadow DOM)');

    assert.match(previewUI, /constraintWidgetStyles/);
    assert.match(previewUI, /logcatStyles/);
    assert.match(previewUI, /applyHtmlSmoothly\(/);
    assert.equal(/this\.\$root\.innerHTML\s*=\s*'';/.test(previewUI), false, 'LayoutPreviewUI must not wipe preview DOM before async render finishes (causes blink)');

    const smoothPatch = fs.readFileSync('abp/src/preview/ui/smoothPatch.js', 'utf8');
    assert.match(smoothPatch, /xhlp-view-enter/);
    assert.match(smoothPatch, /xhlp-view-exit/);

    const drag = fs.readFileSync('abp/src/preview/editor/CanvasDragController.js', 'utf8');
    assert.match(drag, /onClosePanels/);

    const webpackCfg = fs.readFileSync('abp/webpack.config.js', 'utf8');
    assert.match(webpackCfg, /'xhlp\/editor\$':\s*path\.resolve\(__dirname,\s*'\.\.\/xhlp\/src\/editor\/index\.js'\)/, 'webpack.config.js must alias xhlp/editor$');
});
