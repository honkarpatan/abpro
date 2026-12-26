/**
 * Coordinates the modular visual layout editor inside LayoutPreviewUI:
 *  - Left dock (`+` Widget Palette & Component Tree tabs)
 *  - REUSES the existing `#attributes-sidebar` (NO duplicate right attribute sidebar!)
 *  - Android Studio-style long-press drag & drop (auto-closes sidepanel during drag)
 *  - Split Blueprint mode (side-by-side on wide screens, Design/Blueprint tabs on small screens)
 *  - Per-file edit history & Copy/Replace modal with Undo
 */
import {
    buildSourceMap,
    findNodeByPath,
    findNodeById,
    listSiblingTargets,
    setAttr,
    insertChildAt,
    removeNode,
    moveNodeTo,
    setConstraintAnchor,
    clearConstraintSide,
    setConstraintMargin,
    setConstraintBias,
    clearAllConstraints,
    lintLayoutXml,
} from 'xhlp/editor';
import { isContainerTag } from './XmlAstMutator.js';
import { EditHistoryManager } from './EditHistoryManager.js';
import { WidgetPalettePanel } from './WidgetPalettePanel.js';
import { ComponentTreePanel } from './ComponentTreePanel.js';
import { ProblemsPanel } from './ProblemsPanel.js';
import { CodeSnippetPanel } from './CodeSnippetPanel.js';
import { CanvasDragController } from './CanvasDragController.js';
import { CanvasResizeController } from './CanvasResizeController.js';
import { openCopyReplaceModal } from './CopyReplaceModal.js';
import { buildInspectorDataFromNode } from './inspectorAdapter.js';
import { applyConstraintDrag } from './constraintDragHelper.js';

export class EditorDockController {
    constructor(ui) {
        this.ui = ui;
        this.history = new EditHistoryManager();
        this.leftOpen = false;
        this.leftTab = 'palette';
        this.splitBlueprint = false;
        this.mobileSplitTab = 'design';
        this.selectedPath = '0';
        this._content = null;
        this._leftDock = null;
        this._splitTabs = null;

        this.palette = new WidgetPalettePanel({
            onInsertWidget: (built) => this.handleInsertWidget(built),
            onStartDragWidget: (label, built, x, y) => this.drag.startPaletteDrag(label, built, x, y),
            onWrapInsert: (built, parentNode) => this.handleWrapScrollInsert(built, parentNode),
        });
        this.tree = new ComponentTreePanel({
            onSelectNode: (path) => this.selectPath(path, true),
            onDeleteNode: (path) => this.handleDeleteNode(path),
        });
        this.problems = new ProblemsPanel({
            onSelectPath: (path) => this.selectPath(path, true),
            onQuickFix: (it) => { if (it.quickFix === 'wrap-scroll-children') this.handleWrapScrollChildren(it.path); },
        });
        this.code = new CodeSnippetPanel();
        this.drag = new CanvasDragController({
            getPreviewRoot: () => this.ui.$root,
            getXml: () => this.getActiveXml(),
            onClosePanels: () => this.closeAllSidePanels(),
            onDropNewWidget: (built, parentPath, index) => this.handleDropNewWidget(built, parentPath, index),
            onMoveExisting: (fromPath, toParentPath, toIndex) => this.handleMoveNode(fromPath, toParentPath, toIndex),
            onConstraintDrag: (path, dx, dy, parentRect, origRect, parentEl, anchorBounds) => this.handleConstraintDrag(path, dx, dy, parentRect, origRect, parentEl, anchorBounds),
            onLiveDrag: (live) => { const bp = this.ui?.blueprintRenderer; if (bp?.setLiveBias) bp.setLiveBias(live); else bp?.scheduleDraw?.(); },
            isBlocked: () => Boolean(this.resize?.isDragging?.()),
        });
        this.resize = new CanvasResizeController({
            getPreviewRoot: () => this.ui.$root,
            getOverlayHost: () => this._content,
            onCommitResize: (path, wDp, hDp) => this.handleResizeNode(path, wDp, hDp),
            onLiveResize: () => this.ui?.blueprintRenderer?.scheduleDraw?.(),
            onCancelDrag: () => this.drag?.cancelHold?.(),
            onSelectPath: (path) => this.selectPath(path, false),
        });
    }

    _getSidebar() {
        return this.ui?.controls?.sidebar || null;
    }

    attach($content) {
        this._content = $content;
        const wrapper = $content.querySelector('.frame-wrapper');
        if (!wrapper) return;

        // Wire live edit callbacks into the EXISTING #attributes-sidebar
        const sidebar = this._getSidebar();
        if (sidebar?.setEditorCallbacks) {
            sidebar.setEditorCallbacks({
                canUndo: () => this.history.canUndo(this.getActiveFileInfo().uri),
                onUndo: () => this.handleUndo(),
                onDelete: () => this.handleDeleteNode(this._getEffectiveSelectedPath()),
                onChangeAttr: (attrName, value) => this.handleSetAttr(this._getEffectiveSelectedPath(), attrName, value),
                getConstraintTargets: () => listSiblingTargets(buildSourceMap(this.getActiveXml()), this._getEffectiveSelectedPath()),
                onAddConstraint: (side, target, relation, margin) => this.handleAddConstraint(side, target, relation, margin),
                onRemoveConstraint: (side) => this.handleRemoveConstraint(side),
                onChangeMargin: (side, val) => this.handleChangeMargin(side, val),
                onChangeBias: (axis, val) => this.handleChangeBias(axis, val),
                onCenter: (axis) => this.handleCenter(axis),
                onClearAllConstraints: () => this.handleClearAllConstraints(),
            });
        }

        // Small-screen Design | Blueprint tab strip
        const splitTabs = document.createElement('div');
        splitTabs.className = 'xhlp-split-tabs';
        splitTabs.innerHTML = `<button type="button" class="xhlp-ed-tab active" data-stab="design">Design</button><button type="button" class="xhlp-ed-tab" data-stab="blueprint">Blueprint</button>`;
        splitTabs.querySelectorAll('[data-stab]').forEach((btn) => { btn.onclick = () => { this.mobileSplitTab = btn.dataset.stab; this._applySplitMode(); }; });
        wrapper.parentNode.insertBefore(splitTabs, wrapper);
        this._splitTabs = splitTabs;

        // Left dock: + Widgets | Tree | Problems | Code (Right side reuses #attributes-sidebar!)
        const leftDock = document.createElement('aside');
        leftDock.className = 'xhlp-ed-dock';
        leftDock.hidden = !this.leftOpen;
        leftDock.innerHTML = `
            <div class="xhlp-ed-head"><span>Layout Studio</span><button type="button" class="xhlp-ed-icon-btn" data-close-left aria-label="Close panel">×</button></div>
            <div class="xhlp-ed-tabs">
                <button type="button" class="xhlp-ed-tab ${this.leftTab === 'palette' ? 'active' : ''}" data-ltab="palette">+ Widgets</button>
                <button type="button" class="xhlp-ed-tab ${this.leftTab === 'tree' ? 'active' : ''}" data-ltab="tree">Tree</button>
                <button type="button" class="xhlp-ed-tab ${this.leftTab === 'problems' ? 'active' : ''}" data-ltab="problems">Problems <span class="xhlp-dirty-dot" data-prob-badge hidden>0</span></button>
                <button type="button" class="xhlp-ed-tab ${this.leftTab === 'code' ? 'active' : ''}" data-ltab="code">Code</button>
            </div>
            <div class="xhlp-ed-body" data-left-body></div>
        `;
        leftDock.querySelector('[data-close-left]').onclick = () => { this.leftOpen = false; leftDock.hidden = true; };
        leftDock.querySelectorAll('[data-ltab]').forEach((btn) => { btn.onclick = () => { this.leftTab = btn.dataset.ltab; this.refreshPanels(); }; });
        $content.appendChild(leftDock);
        this._leftDock = leftDock;

        // Tap / long-press drag support on preview canvas (works for ID-less nodes via data-xhlp-path!)
        if (this.ui.$root) {
            this.drag.attachToCanvas(this.ui.$root);
            this.resize.attach(this.ui.$root, $content);
            this.ui.$root.addEventListener('click', (e) => {
                const sb = this._getSidebar();
                if (!sb?.isOpen && !this.leftOpen && !this.ui.controls?.showBlueprint) return;
                const byPath = e.target.closest?.('[data-xhlp-path]');
                const path = byPath?.getAttribute?.('data-xhlp-path');
                if (path) { this.selectPath(path, Boolean(sb?.isOpen)); return; }
                const byId = e.target.closest?.('[id]');
                if (byId?.id && byId.id !== 'preview-root') this.selectById(byId.id, Boolean(sb?.isOpen));
            });
        }
        this.refreshPanels();
        this._applySplitMode();
    }

    closeAllSidePanels() {
        this.leftOpen = false;
        if (this._leftDock) this._leftDock.hidden = true;
        this._getSidebar()?.close?.();
        this.resize?.exit?.();
    }

    getActiveFileInfo() {
        const uri = this.ui?._currentFileUri || this.ui?.currentFileUri || 'layout.xml';
        const label = this.ui?._currentLayoutLabel || String(uri).split('/').pop() || 'layout.xml';
        return { uri, label };
    }

    getActiveXml() {
        if (this.ui._currentXml !== null && this.ui._currentXml !== undefined) {
            return this.ui._currentXml;
        }
        return this.ui._sourceFile?.session?.getValue?.() ?? window.editorManager?.editor?.getValue?.() ?? '';
    }

    _getEffectiveSelectedPath() {
        const sbPath = this._getSidebar()?.selectedViewData?.meta?.path;
        if (sbPath) {
            const map = buildSourceMap(this.getActiveXml());
            if (findNodeByPath(map, sbPath)) {
                this.selectedPath = sbPath;
                return sbPath;
            }
        }
        return this.selectedPath || '0';
    }

    _commitXml(nextXml, nextSelectedPath = null) {
        const { uri, label } = this.getActiveFileInfo();
        const prevXml = this.getActiveXml();
        if (prevXml === nextXml) return false;
        this.history.recordChange(uri, label, prevXml, nextXml);
        this.ui._currentXml = nextXml;
        if (nextSelectedPath) this.selectedPath = nextSelectedPath;
        this._updateDirtyBadge();
        this.ui.manualRefresh();
        this.refreshPanels();
        return true;
    }

    _updateDirtyBadge() {
        const count = this.history.getDirtyCount();
        const badge = this._content?.querySelector('#ed-dirty-badge');
        if (badge) { badge.textContent = String(count); badge.hidden = count === 0; badge.style.display = count > 0 ? 'inline-flex' : 'none'; }
    }
    toggleLeft(tab = null) {
        if (tab && this.leftOpen && this.leftTab !== tab) this.leftTab = tab;
        else { if (tab) this.leftTab = tab; this.leftOpen = !this.leftOpen; }
        if (this._leftDock) this._leftDock.hidden = !this.leftOpen;
        this.refreshPanels();
    }
    toggleAttributes() {
        const sb = this._getSidebar();
        if (!sb) return;
        if (sb.isOpen) { sb.close(); return; }
        sb.resetAutoOpen?.();
        sb.open(this._buildSelectedInspectorData());
    }
    toggleSplitBlueprint() {
        this.splitBlueprint = !this.splitBlueprint;
        if (this.splitBlueprint) this.mobileSplitTab = 'blueprint';
        this._applySplitMode();
        this.ui.manualRefresh();
    }

    _applySplitMode() {
        if (!this._content) return;
        const btn = this._content.querySelector('#btn-split-bp');
        if (btn) btn.style.color = this.splitBlueprint ? '#64C8FF' : 'var(--primary-text-color)';
        if (this._splitTabs) {
            this._splitTabs.classList.toggle('active', this.splitBlueprint);
            this._splitTabs.querySelectorAll('[data-stab]').forEach((t) => {
                t.classList.toggle('active', t.dataset.stab === this.mobileSplitTab);
            });
        }
        const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 820;
        if (this.splitBlueprint && this.ui.controls) {
            this.ui.controls.toggleBlueprint(isNarrow ? (this.mobileSplitTab === 'blueprint' ? 1 : 0) : 2);
        }
    }

    _buildSelectedInspectorData() {
        const map = buildSourceMap(this.getActiveXml());
        const node = findNodeByPath(map, this.selectedPath) || map.root;
        if (!node) return null;
        this.selectedPath = node.path;
        let computed = null;
        const el = this.ui.$root?.querySelector?.(`[data-xhlp-path="${node.path}"]`);
        if (el && this.ui.$root) {
            const pr = this.ui.$root.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            computed = { x: Math.round(r.left - pr.left), y: Math.round(r.top - pr.top), width: Math.round(r.width), height: Math.round(r.height) };
        }
        return buildInspectorDataFromNode(map, node, computed);
    }

    selectPath(path, openAttrs = false) {
        this.selectedPath = path || '0';
        const sb = this._getSidebar();
        if (openAttrs && sb) {
            sb.resetAutoOpen?.();
            sb.open(this._buildSelectedInspectorData());
        } else if (sb?.isOpen) {
            sb.open(this._buildSelectedInspectorData());
        }
        this.refreshPanels();
    }

    selectById(id, openAttrs = false) {
        const map = buildSourceMap(this.getActiveXml());
        const hit = findNodeById(map, id);
        if (hit) this.selectPath(hit.path, openAttrs);
    }

    handleInsertWidget(built) {
        const xml = this.getActiveXml();
        const map = buildSourceMap(xml);
        const sel = findNodeByPath(map, this._getEffectiveSelectedPath());
        const parentPath = sel && isContainerTag(sel.tag) ? sel.path : (sel?.parentPath || '0');
        const nextXml = insertChildAt(xml, parentPath, built.snippet, -1);
        const hit = findNodeById(buildSourceMap(nextXml), built.id);
        this._commitXml(nextXml, hit?.path || null);
        window.toast?.(`Added @id/${built.id}`, 1400);
    }

    handleWrapScrollChildren(scrollPath, extraSnippet = null) {
        const xml = this.getActiveXml();
        const node = findNodeByPath(buildSourceMap(xml), scrollPath);
        if (!node || !node.children?.length) return false;
        const first = node.children[0];
        const last = node.children[node.children.length - 1];
        const inner = xml.slice(first.start, last.end);
        const wrapped = `<LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical">\n    ${inner}${extraSnippet ? `\n    ${extraSnippet}` : ''}\n</LinearLayout>`;
        const ok = this._commitXml(xml.slice(0, first.start) + wrapped + xml.slice(last.end), scrollPath);
        if (ok) window.toast?.('Wrapped ScrollView children in LinearLayout', 1800);
        return ok;
    }
    handleWrapScrollInsert(built, parentNode) {
        if (!parentNode?.path) return;
        this.handleWrapScrollChildren(parentNode.path, built?.snippet || null);
    }
    handleDropNewWidget(built, parentPath, index) {
        const nextXml = insertChildAt(this.getActiveXml(), parentPath, built.snippet, index);
        const hit = findNodeById(buildSourceMap(nextXml), built.id);
        this._commitXml(nextXml, hit?.path || null);
        window.toast?.(`Dropped @id/${built.id}`, 1400);
    }

    handleMoveNode(fromPath, toParentPath, toIndex) {
        const nextXml = moveNodeTo(this.getActiveXml(), fromPath, toParentPath, toIndex);
        this._commitXml(nextXml);
        window.toast?.('Moved view', 1200);
    }

    handleConstraintDrag(path, dx, dy, parentRect, origRect, parentEl = null, anchorBounds = null) {
        return this._commitXml(applyConstraintDrag(this.getActiveXml(), path, dx, dy, parentRect, origRect, parentEl, anchorBounds), path);
    }

    handleResizeNode(path, widthDp, heightDp) {
        let nextXml = setAttr(this.getActiveXml(), path, 'android:layout_width', `${Math.max(16, Math.round(widthDp))}dp`);
        nextXml = setAttr(nextXml, path, 'android:layout_height', `${Math.max(16, Math.round(heightDp))}dp`);
        const ok = this._commitXml(nextXml, path);
        this.resize?.trackMotion?.(360);
        return ok;
    }

    handleSetAttr(path, attrName, value) {
        this._commitXml(setAttr(this.getActiveXml(), path, attrName, value), path);
    }
    handleAddConstraint(side, target, relation = 'same', margin = '8dp') {
        const path = this._getEffectiveSelectedPath();
        const res = setConstraintAnchor(this.getActiveXml(), path, side, target, relation, margin);
        if (!res.ok) { window.toast?.(res.reason, 2200); return; }
        this._commitXml(res.xml, path);
    }
    handleRemoveConstraint(side) {
        const path = this._getEffectiveSelectedPath();
        this._commitXml(clearConstraintSide(this.getActiveXml(), path, side), path);
    }
    handleChangeMargin(side, val) {
        const path = this._getEffectiveSelectedPath();
        this._commitXml(setConstraintMargin(this.getActiveXml(), path, side, val), path);
    }
    handleChangeBias(axis, val) {
        const path = this._getEffectiveSelectedPath();
        this._commitXml(setConstraintBias(this.getActiveXml(), path, axis, val), path);
    }
    handleCenter(axis) {
        const path = this._getEffectiveSelectedPath();
        let xml = this.getActiveXml();
        const pair = axis === 'horizontal' ? ['start', 'end'] : ['top', 'bottom'];
        xml = setConstraintAnchor(xml, path, pair[0], 'parent', 'same', '0dp').xml;
        xml = setConstraintAnchor(xml, path, pair[1], 'parent', 'same', '0dp').xml;
        this._commitXml(xml, path);
    }
    handleClearAllConstraints() {
        const path = this._getEffectiveSelectedPath();
        this._commitXml(clearAllConstraints(this.getActiveXml(), path), path);
    }
    handleDeleteNode(path) {
        const nextXml = removeNode(this.getActiveXml(), path);
        this.selectedPath = '0';
        this._commitXml(nextXml);
    }
    handleUndo() {
        const { uri } = this.getActiveFileInfo();
        const prev = this.history.undo(uri);
        if (prev === null) return;
        this.ui._currentXml = prev;
        this._updateDirtyBadge();
        this.ui.manualRefresh();
        this.refreshPanels();
    }

    refreshPanels() {
        const xml = this.getActiveXml();
        const map = buildSourceMap(xml);
        const sel = findNodeByPath(map, this.selectedPath) || map.root;
        if (sel) this.selectedPath = sel.path;

        if (this._leftDock) {
            const pCount = lintLayoutXml(xml).length;
            const pb = this._leftDock.querySelector('[data-prob-badge]');
            if (pb) { pb.textContent = String(pCount); pb.hidden = pCount === 0; pb.style.display = pCount > 0 ? 'inline-flex' : 'none'; }
            this._leftDock.querySelectorAll('[data-ltab]').forEach((b) => b.classList.toggle('active', b.dataset.ltab === this.leftTab));
            const body = this._leftDock.querySelector('[data-left-body]');
            if (body) {
                body.innerHTML = '';
                if (this.leftTab === 'palette') {
                    const targetNode = sel && isContainerTag(sel.tag) ? sel : map.root;
                    const label = targetNode ? `${targetNode.shortTag}${targetNode.id ? ` (@id/${targetNode.id})` : ''}` : 'root';
                    body.appendChild(this.palette.render(xml, label, targetNode));
                } else if (this.leftTab === 'problems') {
                    body.appendChild(this.problems.render(xml));
                } else if (this.leftTab === 'code') {
                    body.appendChild(this.code.render(xml, sel));
                } else {
                    body.appendChild(this.tree.render(map.root, this.selectedPath));
                }
            }
        }

        const sb = this._getSidebar();
        if (sb?.isOpen) {
            sb.selectedViewData = this._buildSelectedInspectorData();
            sb.render();
        }
        this._updateDirtyBadge();
    }

    openCopyModal() {
        if (!this.history.hasModifications()) {
            navigator.clipboard.writeText(this.getActiveXml()).then(() => window.toast?.('XML copied to clipboard!', 1800));
            return;
        }
        openCopyReplaceModal({
            historyManager: this.history,
            host: this._content,
            onWriteFile: (uri, nextXml) => this._writeToFile(uri, nextXml),
            onUndoReplace: (uri, prevXml) => this._writeToFile(uri, prevXml),
        });
    }

    async _writeToFile(uri, content) {
        try {
            const openFile = window.editorManager?.files?.find((f) => f.uri === uri);
            if (openFile?.session) {
                const prev = openFile.session.getValue();
                openFile.session.setValue(content);
                if (typeof openFile.save === 'function') await openFile.save();
                if (uri === this.getActiveFileInfo().uri) this.ui._currentXml = content;
                return prev;
            }
            const fsOperation = window.acode?.require?.('fs');
            if (!fsOperation) return false;
            const op = fsOperation(uri);
            const prev = await op.readFile('utf8').catch(() => '');
            await op.writeFile(content);
            return prev;
        } catch (err) {
            window.toast?.(`Write failed: ${err?.message || err}`, 2200);
            return false;
        }
    }

    destroy() {
        this.drag.destroy();
        this.resize.destroy();
        this._leftDock?.remove();
        this._splitTabs?.remove();
        this._leftDock = this._splitTabs = this._content = null;
    }
}
