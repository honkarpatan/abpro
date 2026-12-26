import { PreviewEngine, DeviceConfig, LogManager, BlueprintRenderer, bindInteractions, destroyInteractions } from 'xhlp';
import { createAcodeFS } from 'xhlp/adapters/acode';
import { ToolbarControls } from './toolbar/ToolbarControls.js';
import { previewStyles, blueprintStyles, frameStyles, sideBarStyles, constraintWidgetStyles, logcatStyles } from '../../styles/styles.js';
import { customSelectStyles } from '../../styles/customSelectStyles.js';
import { StatusBar } from './StatusBar.js';
import { LogcatUI } from './LogcatUI.js';
import { openInspectorSidebar } from './sidebar/SideBar.js';
import { EditorDockController } from '../editor/EditorDockController.js';
import { editorStyles } from '../editor/editorStyles.js';
import { applyHtmlSmoothly } from './smoothPatch.js';

let instance = null;

export class LayoutPreviewUI {
    constructor() {
        if (instance) return instance;
        instance = this;
        this.engine = new PreviewEngine({ fs: createAcodeFS() });
        this.controls = new ToolbarControls(this);
        this.statusBar = new StatusBar();
        this.currentFileUri = null;
        this.isDark = this.controls.isDark;
        this._interactions = null;
        this._layoutStack = [];
        this._currentXml = null;
        this._currentLayoutLabel = '';
        this._sourceFile = null;
        this._blueprintToggleWrapped = false;
        this._onSwitchFile = null;
        this._onPreviewClose = null;
        this._renderSeq = 0;
        this.editorDock = new EditorDockController(this);

        this.blueprintRenderer = new BlueprintRenderer();
        this.blueprintRenderer.onSelectView = (viewId, _data, targetEl) => {
            if (!viewId && !targetEl) return;
            const toolbar = window.__toolbarControls;
            const sidebar = toolbar ? toolbar.sidebar : null;
            const shouldOpen = Boolean(sidebar && (!sidebar.suppressAutoOpen || sidebar.isOpen));
            if (this.editorDock) {
                const path = targetEl?.getAttribute?.('data-xhlp-path');
                if (path) {
                    this.editorDock.selectPath(path, shouldOpen);
                    return;
                }
                if (viewId) {
                    this.editorDock.selectById(viewId, shouldOpen);
                    return;
                }
            }
            if (shouldOpen && viewId) {
                if (typeof openInspectorSidebar === 'function') {
                    openInspectorSidebar(viewId);
                } else if (sidebar) {
                    const data = toolbar.buildInspectorData(viewId);
                    sidebar.open(data);
                }
            }
        };
    }

    async show() {
        const activeFile = editorManager.activeFile;
        if (!activeFile || !activeFile.uri.endsWith('.xml')) {
            window.toast('❌ Please open an XML file', 2000);
            return;
        }

        // Safely dispose any previously opened preview screen (handles already-closed/destroyed EditorFile)
        this._cleanupPreviousScreen();

        this.controls.blueprintRenderer = this.blueprintRenderer;

        if (!this._blueprintToggleWrapped) {
            const originalToggle = this.controls.toggleBlueprint.bind(this.controls);
            this.controls.toggleBlueprint = (force) => {
                originalToggle(force);
                this.updateThemeUI(this.$root, this.controls.isDark);
            };
            this._blueprintToggleWrapped = true;
        }

        const quickTools = document.querySelector('#quick-tools');
        const quickToolsToggler = document.querySelector('#quicktools-toggler');

        this._onSwitchFile = () => {
            const file = editorManager.activeFile;
            if (file && (file.uri || file.location)) {
                if (quickTools) quickTools.style.display = '';
                if (quickToolsToggler) quickToolsToggler.style.display = '';
            } else {
                if (quickTools) quickTools.style.display = 'none';
                if (quickToolsToggler) quickToolsToggler.style.display = 'none';
            }
        };

        if (quickTools) quickTools.style.display = 'none';
        if (quickToolsToggler) quickToolsToggler.style.display = 'none';
        editorManager.on('switch-file', this._onSwitchFile);

        this._sourceFile = activeFile;
        this.currentFileUri = activeFile.uri;
        this._layoutStack = [];
        this._currentXml = null;
        this._currentLayoutLabel = activeFile.name || String(activeFile.uri).split('/').pop() || 'layout.xml';
        await this.engine.init(activeFile.uri);

        const EditorFile = acode.require('editorFile');
        const $content = document.createElement('div');
        $content.className = 'xml-preview-container';
        $content.style.cssText = 'height: 100%; width: 100%; min-width: 0; max-width: 100%; overflow: hidden; display: flex; flex-direction: column; background: var(--primary-color); position: relative; color: var(--primary-text-color); box-sizing: border-box;';

        const cameraHtml = `
            <div class="hardware-camera" style="
                position: absolute;
                width: 14px; height: 14px;
                background: #000; border-radius: 50%;
                display: flex; align-items: center; justify-content: center;
                z-index: 9999; pointer-events: none;
                box-shadow: 0 0 0 2px rgba(0,0,0,0.1);
            ">
                <div style="width: 6px; height: 6px; border-radius: 50%; background: #1a1a1a; border: 1.5px solid #333;">
                    <div style="width: 2px; height: 2px; background: rgba(255,255,255,0.4); border-radius: 50%; margin: 0.5px;"></div>
                </div>
            </div>
        `;

        $content.innerHTML = `
            <div class="preview-toolbar" style="padding: 4px 10px; border-bottom: 1px solid var(--border-color); background: var(--secondary-color); display: flex; flex-direction: row; justify-content: flex-start; align-items: center; gap: 8px; width: 100%; min-width: 0; max-width: 100%; box-sizing: border-box; flex-shrink: 0; flex-wrap: nowrap; overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch; scrollbar-width: none; box-shadow: 0 2px 4px var(--box-shadow-color); position: relative; z-index: 999; color: var(--primary-text-color);">
                <div style="display:flex; gap:6px; align-items:center; min-height:32px; flex-wrap:nowrap; flex-shrink:0; width:max-content;">
                    ${this.controls.render()}
                </div>
                <button id="btn-nav-back" type="button" hidden style="margin-left:auto; flex-shrink:0; white-space:nowrap; border:1px solid var(--border-color); background:var(--primary-color); color:var(--primary-text-color); font-size:11px; padding:2px 8px; border-radius:4px; cursor:pointer; display:none; align-items:center; gap:4px;">← Back</button>
            </div>

            <div class="frame-wrapper" style="flex: 1; overflow: auto; display: flex; align-items: flex-start; justify-content: center; padding: 18px 10px 10px 10px; position: relative; z-index: 1;">
                <div class="device-frame" style="
                    background: var(--bg-default);
                    width: ${DeviceConfig.width}px;
                    height: ${DeviceConfig.height}px;
                    min-width: ${DeviceConfig.width}px;
                    max-width: ${DeviceConfig.width}px;
                    min-height: ${DeviceConfig.height}px;
                    max-height: ${DeviceConfig.height}px;
                    border: 12px solid #333;
                    border-radius: 24px;
                    box-shadow: 0 20px 50px rgba(0,0,0,0.2);
                    position: relative;
                    flex-shrink: 0;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                    color: var(--text-default);">

                    ${cameraHtml}

                    <div id="status-bar-container" style="height: 24px; width: 100%; position: absolute; top: 0; left: 0; z-index: 1000; pointer-events: none;"></div>

                    <div id="preview-root" style="flex: 1; width: 100%; height: 100%; overflow: hidden; position: relative; background: var(--bg-default); color: var(--text-default); display: flex; flex-direction: column;">
                        <div style="padding: 20px; text-align: center; color: #888;">Loading...</div>
                    </div>
                </div>
            </div>
        `;

        this.$content = $content;
        this.$root = $content.querySelector('#preview-root');
        this.$statusBarContainer = $content.querySelector('#status-bar-container');
        this.$backNavBtn = $content.querySelector('#btn-nav-back');

        this.$statusBarContainer.appendChild(this.statusBar.getElement());
        this.applyStatusBarVisibility();

        if (this.$backNavBtn) {
            this.$backNavBtn.onclick = () => this.navigateBack();
        }

        if (this.controls && this.controls.sidebar && typeof this.controls.sidebar.attachTo === 'function') {
            this.controls.sidebar.attachTo($content);
        }

        this.controls.bindEvents($content, (isDark) => {
            this.isDark = isDark;
            if (this.engine.context && this.engine.context.setDarkMode) {
                this.engine.context.setDarkMode(isDark);
            }
            this.updateThemeUI($content, isDark);
            this.manualRefresh();
        });

        $content.querySelector('#btn-refresh').onclick = () => {
            this._layoutStack = [];
            this._currentXml = null;
            this._updateBackNavBtn();
            this.manualRefresh();
        };

        const tabTitle = this.engine?.resolver?.getAppName?.() || 'Preview';
        const previewScreen = new EditorFile(tabTitle, {
            type: 'page',
            content: $content,
            id: 'js.xml.preview.engine',
            tabIcon: 'icon aid-xhlp-icon',
            hideQuickTools: true,
            stylesheets: [
                previewStyles || '',
                frameStyles,
                sideBarStyles,
                constraintWidgetStyles,
                logcatStyles,
                blueprintStyles,
                customSelectStyles,
                editorStyles,
            ]
        });
        window.XHLP_PREVIEW_SCREEN = previewScreen;
        this.editorDock.attach($content);

        // Clear singleton reference automatically when user closes the Preview tab
        if (typeof previewScreen.on === 'function') {
            this._onPreviewClose = () => {
                if (window.XHLP_PREVIEW_SCREEN === previewScreen) {
                    window.XHLP_PREVIEW_SCREEN = null;
                }
                this._detachRuntimeListeners();
            };
            try {
                previewScreen.on('close', this._onPreviewClose);
            } catch (_) {
                /* ignore if Acode version doesn't emit 'close' */
            }
        }

        this.updateThemeUI($content, this.isDark);

        this._lastFrameKey = `${DeviceConfig.width}x${DeviceConfig.height}`;
        this.observer = new ResizeObserver(() => {
            const key = `${DeviceConfig.width}x${DeviceConfig.height}`;
            if (key !== this._lastFrameKey) {
                this._lastFrameKey = key;
                this.manualRefresh();
            }
        });
        const frameEl = $content.querySelector('.device-frame');
        if (frameEl) this.observer.observe(frameEl);

        this.onSave = () => {
            if (!this.controls.autoRefreshOnSave) return;
            if (editorManager.activeFile?.uri === this.currentFileUri) {
                this._currentXml = null;
                this.manualRefresh();
            }
        };
        editorManager.on('save-file', this.onSave);

        this._initLogcat($content);

        // Render initial frame immediately (ResizeObserver skips when initial dimensions match _lastFrameKey)
        this.manualRefresh();

        LogManager.d('PreviewEngine', 'Engine Initialized successfully.');
        LogManager.i('DeviceConfig', `Device: ${DeviceConfig.width}x${DeviceConfig.height}`);
    }

    _detachRuntimeListeners() {
        try {
            if (this.$root) destroyInteractions(this.$root);
            this._interactions = null;
        } catch (_) {}
        try {
            if (this.onSave) {
                editorManager.off('save-file', this.onSave);
                this.onSave = null;
            }
        } catch (_) {}
        try {
            if (this._onSwitchFile) {
                editorManager.off('switch-file', this._onSwitchFile);
                this._onSwitchFile = null;
            }
        } catch (_) {}
        try {
            if (this.observer) {
                this.observer.disconnect();
                this.observer = null;
            }
        } catch (_) {}
    }

    _cleanupPreviousScreen() {
        this._detachRuntimeListeners();

        const prev = window.XHLP_PREVIEW_SCREEN;
        window.XHLP_PREVIEW_SCREEN = null;
        if (!prev) return;

        // Detach close handler so manual removal does not double-run
        if (this._onPreviewClose && typeof prev.off === 'function') {
            try { prev.off('close', this._onPreviewClose); } catch (_) {}
        }
        this._onPreviewClose = null;

        // Skip calling remove() on an already-closed / destroyed EditorFile (prevents Acode's null.remove TypeError)
        const files = editorManager?.files;
        const stillOpen = Array.isArray(files) ? files.includes(prev) : true;
        const tabAlive = !('tab' in prev) || Boolean(prev.tab);
        if (!stillOpen || !tabAlive || typeof prev.remove !== 'function') {
            return;
        }

        try {
            prev.remove(true);
        } catch (error) {
            console.warn('Skipped removing stale preview screen:', error?.message || error);
        }
    }

    applyStatusBarVisibility() {
        if (!this.$statusBarContainer) return;
        const show = this.controls?.showStatusBar !== false;
        this.$statusBarContainer.style.display = show ? 'block' : 'none';
    }

    _updateBackNavBtn() {
        if (!this.$backNavBtn) return;
        const hasStack = this._layoutStack.length > 0;
        this.$backNavBtn.hidden = !hasStack;
        this.$backNavBtn.style.display = hasStack ? 'inline-flex' : 'none';
        if (hasStack) {
            this.$backNavBtn.textContent = `← Back (${this._layoutStack.length})`;
        }
    }

    async navigateToLayout(layoutName, title = '') {
        if (!layoutName || !this.engine?.resolver) return;
        const nextXml = await this.engine.resolver.getLayout(layoutName);
        if (!nextXml) {
            window.toast(`Layout not found: @layout/${layoutName}`, 2000);
            return;
        }
        const currentXml = this._currentXml ?? this._sourceFile?.session?.getValue?.() ?? editorManager.editor?.getValue?.() ?? '';
        this._layoutStack.push({ xml: currentXml, label: this._currentLayoutLabel, uri: this._currentFileUri || this.currentFileUri });
        this._currentXml = nextXml;
        this._currentLayoutLabel = title || layoutName;
        this._currentFileUri = `res/layout/${layoutName}.xml`;
        this._updateBackNavBtn();
        await this.renderWithDimensions(DeviceConfig.width, DeviceConfig.height);
        this.editorDock?.refreshPanels();
    }

    async navigateBack() {
        if (this._interactions && this._interactions.getBackStackDepth() > 0 && this._layoutStack.length === 0) {
            this._interactions.goBack();
            return;
        }
        const prev = this._layoutStack.pop();
        if (!prev) return;
        this._currentXml = prev.xml;
        this._currentLayoutLabel = prev.label;
        this._currentFileUri = prev.uri || this.currentFileUri;
        this._updateBackNavBtn();
        await this.renderWithDimensions(DeviceConfig.width, DeviceConfig.height);
        this.editorDock?.refreshPanels();
    }

    updateThemeUI(container, isDark) {
        const root = container;
        const $previewRoot = container?.querySelector?.('#preview-root') || this.$root;
        const viewMode = this.controls ? (this.controls.viewMode || 0) : 0;
        if (!$previewRoot) return;

        $previewRoot.classList.remove('blueprint-mode', 'blueprint-hybrid');

        if (viewMode === 1) {
            $previewRoot.classList.add('blueprint-mode');
            root.style.setProperty('--bg-default', '#1b4e8f');
            root.style.setProperty('--text-default', '#ffffff');
            root.style.setProperty('--btn-text-default', '#ffffff');
            this.statusBar.setTheme(true);
        } else if (viewMode === 2) {
            $previewRoot.classList.add('blueprint-hybrid');
            this._applyNormalTheme(root, isDark);
        } else {
            this._applyNormalTheme(root, isDark);
        }
    }

    _applyNormalTheme(root, isDark) {
        if (isDark) {
            root.style.setProperty('--bg-default', '#000000');
            root.style.setProperty('--text-default', '#ffffff');
            root.style.setProperty('--btn-text-default', '#ffffff');
            this.statusBar.setTheme(true);
        } else {
            root.style.setProperty('--bg-default', '#ffffff');
            root.style.setProperty('--text-default', '#000000');
            root.style.setProperty('--btn-text-default', '#000000');
            this.statusBar.setTheme(false);
        }
    }

    manualRefresh() {
        if (!this.$root) return;
        const width = DeviceConfig.width;
        const height = DeviceConfig.height;

        const frame = this.$root.closest('.device-frame');
        if (frame) {
            frame.style.width = `${width}px`;
            frame.style.height = `${height}px`;
            frame.style.minWidth = `${width}px`;
            frame.style.maxWidth = `${width}px`;
            frame.style.minHeight = `${height}px`;
            frame.style.maxHeight = `${height}px`;
        }
        this._lastFrameKey = `${width}x${height}`;
        this.applyStatusBarVisibility();
        this.renderWithDimensions(width, height);
    }

    async renderWithDimensions(width, height) {
        if (!this.$root) return;
        const seq = ++this._renderSeq;

        try {
            const xmlContent = this._currentXml !== null
                ? this._currentXml
                : (this._sourceFile?.session?.getValue?.() ?? editorManager.editor?.getValue?.() ?? '');

            const hasFitsTrue = /android:fitsSystemWindows\s*=\s*"true"/.test(xmlContent);
            const hasFitsFalse = /android:fitsSystemWindows\s*=\s*"false"/.test(xmlContent);
            const isFullScreen = /windowFullscreen\s*=\s*"true"/.test(xmlContent) || hasFitsFalse;
            const showStatus = this.controls?.showStatusBar !== false;

            let renderHeight = height;
            const isNormalMode = showStatus && !isFullScreen && !hasFitsTrue;

            if (isNormalMode) {
                renderHeight = height - 24;
            }

            // Render offscreen BEFORE touching existing DOM so edits never blink empty
            const { html, statusBarColor } = await this.engine.render(xmlContent, width, renderHeight);
            if (seq !== this._renderSeq || !this.$root) return;

            destroyInteractions(this.$root);
            this._interactions = null;

            applyHtmlSmoothly(this.$root, html, {
                animate: true,
                overlayHost: this.$content || this.$root,
            });

            // Shadow-DOM-safe interactive runtime (collapsing scroll, TabLayout/ViewPager2 swipe,
            // DrawerLayout slide sidebar, NavigationView/BottomNav stack switch, Toolbar overflow menu)
            this._interactions = bindInteractions(this.$root, {
                enabled: this.controls?.interactiveEnabled !== false,
                onNavigate: ({ layout, title }) => this.navigateToLayout(layout, title),
                onBack: () => this.navigateBack()
            });

            // Apply configured font scale cleanly inside preview root
            const fontScale = Number(this.controls?.fontScale) || 1;
            if (Math.abs(fontScale - 1) > 0.01) {
                this.$root.style.fontSize = `${Math.round(fontScale * 100)}%`;
            } else {
                this.$root.style.fontSize = '';
            }

            this.$root.style.height = '100%';
            this.$root.style.boxSizing = 'border-box';
            this.$root.style.display = 'flex';
            this.$root.style.flexDirection = 'column';
            this.$root.style.justifyContent = 'flex-start';
            this.$root.style.paddingTop = isNormalMode ? '24px' : '0px';

            // Let CoordinatorLayout / DrawerLayout manage their own inner scroll cleanly
            const hasManagedScroll = Boolean(this.$root.querySelector('.coordinator-layout, .drawer-layout'));
            this.$root.style.overflow = hasManagedScroll ? 'hidden' : 'auto';

            const rootTagMatch = xmlContent.match(/<[^>]+xmlns:android[^>]*>/);
            if (rootTagMatch) {
                const rootTagString = rootTagMatch[0];
                if (/android:layout_gravity\s*=\s*"[^"]*bottom[^"]*"/.test(rootTagString)) {
                    this.$root.style.justifyContent = 'flex-end';
                } else if (/android:layout_gravity\s*=\s*"[^"]*center[^"]*"/.test(rootTagString)) {
                    this.$root.style.justifyContent = 'center';
                }
            }

            // Re-apply grid overlay if enabled
            if (this.controls?.showGrid) {
                this.controls.renderGridOverlay(this.$root);
            }

            const effectiveFullScreen = isFullScreen;
            const isBlueprint = this.controls && this.controls.showBlueprint;

            if (effectiveFullScreen) {
                this.statusBar.setBackground('transparent');
                setTimeout(() => { this._updateDynamicContrast(); }, 50);
            } else if (statusBarColor) {
                this.statusBar.setBackground(statusBarColor);
            } else if (isBlueprint) {
                this.statusBar.setBackground('rgba(0,0,0,0.2)');
            } else {
                this.statusBar.setBackground(this.isDark ? '#000000' : 'rgba(0,0,0,0.1)');
            }

            this.updateThemeUI(this.$root, this.isDark);

            if (isBlueprint) {
                const solver = window.__latestConstraintSolver || null;
                this.blueprintRenderer.enableBlueprint(this.$root, solver);
                if (solver) this.blueprintRenderer.trackMotion?.(280);
            }
            this.editorDock?.resize?.sync?.();
            this.editorDock?.resize?.trackMotion?.(280);
        } catch (e) {
            this.showError(e);
        }
    }

    _updateDynamicContrast() {
        if (!this.$root) return;
        const frame = this.$root.closest('.device-frame');
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        const x = rect.left + 20;
        const y = rect.top + 10;
        const sbContainer = frame.querySelector('#status-bar-container');
        if (!sbContainer) return;
        sbContainer.style.display = 'none';
        let element = document.elementFromPoint(x, y);
        sbContainer.style.display = this.controls?.showStatusBar !== false ? 'block' : 'none';
        let effectiveColor = 'rgba(0, 0, 0, 0)';
        while (element && element !== document.body) {
            const style = window.getComputedStyle(element);
            const bg = style.backgroundColor;
            if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
                effectiveColor = bg;
                break;
            }
            element = element.parentElement;
        }
        const isDark = this.statusBar._isColorDark(effectiveColor);
        this.statusBar.setTheme(isDark);
    }

    toggleDrawer(gravity = null) {
        if (this._interactions) {
            this._interactions.toggleDrawer(gravity || 'start');
            return;
        }
        const container = this.$root;
        if (!container) return;
        const openDrawer = Array.from(container.querySelectorAll('.android-drawer')).find((d) =>
            d.getAttribute('data-drawer-open') === 'true' || d.style.transform === 'translateX(0%)' || d.style.transform === 'translateY(0%)'
        );
        if (!gravity && openDrawer) {
            this.closeAllDrawers(container);
        } else {
            this.openSpecificDrawer(container, gravity || 'start');
        }
    }

    openSpecificDrawer(container, gravity) {
        let selector = '.drawer-start';
        if (gravity === 'end' || gravity === 'right') selector = '.drawer-end';
        if (gravity === 'bottom') selector = '.drawer-bottom';

        const drawer = container.querySelector(selector);
        const scrim = container.querySelector('.drawer-scrim');
        if (drawer) {
            drawer.style.transform = gravity === 'bottom' ? 'translateY(0%)' : 'translateX(0%)';
            drawer.setAttribute('data-drawer-open', 'true');
            if (scrim) {
                scrim.style.opacity = '1';
                scrim.style.pointerEvents = 'auto';
            }
        }
    }

    closeAllDrawers(container) {
        if (this._interactions) {
            this._interactions.closeDrawers();
            return;
        }
        const drawers = container.querySelectorAll('.android-drawer');
        const scrim = container.querySelector('.drawer-scrim');
        drawers.forEach((d) => {
            if (d.classList.contains('drawer-start')) d.style.transform = 'translateX(-100%)';
            if (d.classList.contains('drawer-end')) d.style.transform = 'translateX(100%)';
            if (d.classList.contains('drawer-bottom')) d.style.transform = 'translateY(100%)';
            d.setAttribute('data-drawer-open', 'false');
        });
        if (scrim) {
            scrim.style.opacity = '0';
            scrim.style.pointerEvents = 'none';
        }
    }

    showError(e) {
        if (!this.$root) return;
        this.$root.innerHTML = `
            <div style="padding: 20px; color: #D32F2F; font-family: monospace; background: #FFEBEE; height:100%;">
                <h3 style="margin-top:0;">🚫 Rendering Error</h3>
                <p>${String(e?.message || e)}</p>
                <div style="font-size:12px; background:#fff; padding:10px; border:1px solid #ffcdd2; margin-top:10px;">
                    ${e?.stack ? String(e.stack).replace(/\n/g, '<br>') : ''}
                </div>
            </div>
        `;
    }

    _initLogcat(container) {
        const isLogcatEnabled = localStorage.getItem('aid_preview_logcat') !== 'false';
        if (typeof LogManager.setEnabled === 'function') {
            LogManager.setEnabled(isLogcatEnabled);
        }

        // Always destroy the previous LogcatUI (it was attached to the old preview DOM)
        if (this.logcat) {
            this.logcat.destroy();
            this.logcat = null;
        }
        LogManager.clear();

        this.logcat = new LogcatUI(container);

        if (isLogcatEnabled) {
            this.logcat.show();
        } else {
            this.logcat.hide();
        }
    }

    destroy() {
        try {
            this._cleanupPreviousScreen();
            if (this.logcat) {
                this.logcat.destroy();
                this.logcat = null;
            }
            if (this.editorDock) {
                this.editorDock.destroy();
            }
            if (this.$root && this.$root.parentNode) {
                this.$root.remove();
            }
            this.$root = null;
            this.$content = null;
            this._sourceFile = null;
        } catch (error) {
            console.error('Error destroying LayoutPreviewUI:', error);
        }
    }
}