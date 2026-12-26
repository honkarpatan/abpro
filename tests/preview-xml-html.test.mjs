import test from 'node:test';
import assert from 'node:assert/strict';

// Lightweight in-memory XML DOMParser + acode.require stub for Node unit testing
function decodeEntities(str) {
    return str
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&');
}

function parseXmlTree(src) {
    const cleaned = src.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();
    const stack = [{ tagName: '#doc', attributes: [], childNodes: [], children: [] }];
    const tokenRe = /<(\/)?([a-zA-Z0-9_.:-]+)([^>]*?)(\/?)>|([^<]+)/g;
    let match;
    while ((match = tokenRe.exec(cleaned)) !== null) {
        if (match[5] !== undefined) {
            stack[stack.length - 1].childNodes.push({ nodeType: 3, nodeValue: decodeEntities(match[5]) });
            continue;
        }
        const [, closing, tagName, rawAttrs, selfClosing] = match;
        if (closing) {
            if (stack.length > 1) stack.pop();
            continue;
        }
        const attrs = [];
        const attrRe = /([a-zA-Z0-9_.:-]+)\s*=\s*"([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(rawAttrs || '')) !== null) {
            attrs.push({ name: am[1], value: decodeEntities(am[2]) });
        }
        const node = {
            nodeType: 1,
            tagName,
            attributes: attrs,
            childNodes: [],
            children: [],
            getAttribute(name) {
                return attrs.find((a) => a.name === name)?.value ?? null;
            },
            get textContent() {
                return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
            },
            getElementsByTagName(name) {
                const out = [];
                const walk = (n) => {
                    for (const c of n.children || []) {
                        if (c.tagName === name) out.push(c);
                        walk(c);
                    }
                };
                walk(this);
                return out;
            }
        };
        const parent = stack[stack.length - 1];
        parent.children.push(node);
        parent.childNodes.push(node);
        if (!selfClosing) stack.push(node);
    }
    const root = stack[0].children[0] || null;
    return {
        documentElement: root,
        querySelector(sel) {
            if (sel === 'parsererror') return root ? null : { textContent: 'Empty XML' };
            return null;
        },
        getElementsByTagName(name) {
            const out = [];
            const walk = (n) => {
                if (!n) return;
                if (n.tagName === name) out.push(n);
                for (const c of n.children || []) walk(c);
            };
            walk(root);
            return out;
        }
    };
}

globalThis.DOMParser = class MockDOMParser {
    parseFromString(str) {
        if (!str || !str.trim().startsWith('<')) {
            return {
                documentElement: null,
                querySelector: (s) => (s === 'parsererror' ? { textContent: 'Invalid XML' } : null),
                getElementsByTagName: () => []
            };
        }
        return parseXmlTree(str);
    }
};

// Virtual Android project files
const VIRTUAL_FILES = new Map();
function setFile(path, content) { VIRTUAL_FILES.set(path, content); }

globalThis.acode = {
    require(name) {
        if (name === 'fs') {
            return (rawPath) => {
                const path = String(rawPath || '').replace(/^file:\/\//, '');
                return {
                    async exists() {
                        if (VIRTUAL_FILES.has(path)) return true;
                        const prefix = path.endsWith('/') ? path : `${path}/`;
                        for (const key of VIRTUAL_FILES.keys()) {
                            if (key.startsWith(prefix)) return true;
                        }
                        return false;
                    },
                    async readFile() {
                        if (!VIRTUAL_FILES.has(path)) throw new Error(`ENOENT: ${path}`);
                        return VIRTUAL_FILES.get(path);
                    },
                    async lsDir() {
                        const prefix = path.endsWith('/') ? path : `${path}/`;
                        const seen = new Set();
                        for (const key of VIRTUAL_FILES.keys()) {
                            if (key.startsWith(prefix)) {
                                const rest = key.slice(prefix.length);
                                const entry = rest.split('/')[0];
                                if (entry) seen.add(entry);
                            }
                        }
                        return Array.from(seen).map((name) => ({ name }));
                    }
                };
            };
        }
        return null;
    }
};

// Import modules under test from standalone xhlp engine AFTER installing DOMParser & acode stubs
const { PreviewEngine } = await import('../../xhlp/src/core/PreviewEngine.js');
const { XmlParser } = await import('../../xhlp/src/parsers/XmlParser.js');
const { DensityConverter } = await import('../../xhlp/src/device/DensityConverter.js');
const { ShapeDrawable } = await import('../../xhlp/src/drawables/ShapeDrawable.js');
const { VectorDrawable } = await import('../../xhlp/src/drawables/VectorDrawable.js');
const { StateListDrawable } = await import('../../xhlp/src/drawables/StateListDrawable.js');
const { DrawableLoader } = await import('../../xhlp/src/drawables/DrawableLoader.js');
const { ResourceResolver } = await import('../../xhlp/src/resolvers/ResourceResolver.js');
const { ProjectContext: BaseProjectContext } = await import('../../xhlp/src/core/ProjectContext.js');
const { createAcodeFS } = await import('../../xhlp/src/adapters/acodeFS.js');
const { escapeHtml } = await import('../../xhlp/src/utils/htmlUtils.js');
const { LogManager } = await import('../../xhlp/src/core/LogManager.js');

class ProjectContext extends BaseProjectContext {
    constructor(opts = {}) {
        super({ fs: createAcodeFS(), ...opts });
    }
}

const ROOT = '/proj/app/src/main/res';

function seedProject() {
    VIRTUAL_FILES.clear();
    setFile('/proj/app/src/main/AndroidManifest.xml', `<manifest><application android:theme="@style/Theme.App"/></manifest>`);
    setFile(`${ROOT}/values/strings.xml`, `<resources>
        <string name="app_name">Demo Drawer</string>
        <string name="appbar_scrolling_view_behavior">com.google.android.material.appbar.AppBarLayout$ScrollingViewBehavior</string>
        <string name="rich">Hello <b>World</b> &amp; It\\'s \\u0041</string>
    </resources>`);
    setFile(`${ROOT}/values/colors.xml`, `<resources>
        <color name="purple_500">#6200EE</color>
        <color name="nav_header_bg">#00796B</color>
        <color name="brand_accent">@color/purple_500</color>
    </resources>`);
    setFile(`${ROOT}/values-night/colors.xml`, `<resources>
        <color name="nav_header_bg">#004D40</color>
    </resources>`);
    setFile(`${ROOT}/values/dimens.xml`, `<resources>
        <dimen name="pad_md">16dp</dimen>
        <dimen name="card_r">@dimen/pad_md</dimen>
    </resources>`);
    setFile(`${ROOT}/values/extra.xml`, `<resources>
        <integer name="span_cols">3</integer>
        <bool name="is_beta">true</bool>
        <string-array name="tabs"><item>One</item><item>Two</item></string-array>
        <plurals name="items"><item quantity="one">1 item</item><item quantity="other">%d items</item></plurals>
    </resources>`);
    setFile(`${ROOT}/values/themes.xml`, `<resources>
        <style name="Theme.App" parent="Theme.MaterialComponents.DayNight.NoActionBar">
            <item name="colorPrimary">@color/purple_500</item>
            <item name="colorSecondary">#03DAC6</item>
        </style>
    </resources>`);
    setFile(`${ROOT}/layout/activity_main.xml`, `<?xml version="1.0" encoding="utf-8"?>
<androidx.drawerlayout.widget.DrawerLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    xmlns:tools="http://schemas.android.com/tools"
    android:id="@+id/drawer_layout"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:fitsSystemWindows="true"
    tools:openDrawer="start">
    <include layout="@layout/app_bar_main" android:layout_width="match_parent" android:layout_height="match_parent" />
    <com.google.android.material.navigation.NavigationView
        android:id="@+id/nav_view"
        android:layout_width="wrap_content"
        android:layout_height="match_parent"
        android:layout_gravity="start"
        android:fitsSystemWindows="true"
        app:headerLayout="@layout/nav_header_main"
        app:menu="@menu/activity_main_drawer" />
</androidx.drawerlayout.widget.DrawerLayout>`);
    setFile(`${ROOT}/layout/app_bar_main.xml`, `<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent">
    <com.google.android.material.appbar.AppBarLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:theme="@style/Theme.App">
        <androidx.appcompat.widget.Toolbar
            android:id="@+id/toolbar"
            android:layout_width="match_parent"
            android:layout_height="?attr/actionBarSize"
            android:background="?attr/colorPrimary"
            app:title="@string/app_name"
            app:popupTheme="@style/Theme.App" />
    </com.google.android.material.appbar.AppBarLayout>
    <include layout="@layout/content_main" />
    <com.google.android.material.floatingactionbutton.FloatingActionButton
        android:id="@+id/fab"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_gravity="bottom|end"
        android:layout_marginEnd="16dp"
        android:layout_marginBottom="16dp"
        app:srcCompat="@android:drawable/ic_dialog_email" />
</androidx.coordinatorlayout.widget.CoordinatorLayout>`);
    setFile(`${ROOT}/layout/content_main.xml`, `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    app:layout_behavior="@string/appbar_scrolling_view_behavior">
    <TextView
        android:id="@+id/text_content"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Navigation Drawer Content"
        android:textSize="20sp"
        app:layout_constraintBottom_toBottomOf="parent"
        app:layout_constraintLeft_toLeftOf="parent"
        app:layout_constraintRight_toRightOf="parent"
        app:layout_constraintTop_toTopOf="parent" />
</androidx.constraintlayout.widget.ConstraintLayout>`);
    setFile(`${ROOT}/layout/nav_header_main.xml`, `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="176dp"
    android:background="@color/nav_header_bg"
    android:gravity="bottom"
    android:orientation="vertical"
    android:padding="16dp"
    android:theme="@style/Theme.App">
    <ImageView
        android:id="@+id/imageView"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:contentDescription="Nav Header"
        android:paddingTop="8dp"
        app:srcCompat="@mipmap/ic_launcher_round" />
    <TextView
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:paddingTop="8dp"
        android:text="Android Studio"
        android:textAppearance="@style/TextAppearance.AppCompat.Body1"
        android:textColor="#FFFFFF"
        android:textStyle="bold" />
    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="android.studio@android.com"
        android:textColor="#EFEFEF"
        android:textSize="14sp" />
</LinearLayout>`);
    setFile(`${ROOT}/menu/activity_main_drawer.xml`, `<?xml version="1.0" encoding="utf-8"?>
<menu xmlns:android="http://schemas.android.com/apk/res/android">
    <group android:checkableBehavior="single">
        <item android:id="@+id/nav_camera" android:icon="@drawable/ic_menu_camera" android:title="Import" android:checked="true" />
        <item android:id="@+id/nav_gallery" android:icon="@drawable/ic_menu_gallery" android:title="Gallery" />
        <item android:id="@+id/nav_slideshow" android:icon="@drawable/ic_menu_slideshow" android:title="Slideshow" />
    </group>
    <item android:title="Communicate">
        <menu>
            <item android:id="@+id/nav_share" android:icon="@drawable/ic_menu_share" android:title="Share" />
            <item android:id="@+id/nav_send" android:icon="@drawable/ic_menu_send" android:title="Send" />
        </menu>
    </item>
</menu>`);
    setFile(`${ROOT}/mipmap-anydpi-v26/ic_launcher_round.xml`, `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
        <background android:drawable="@color/nav_header_bg" />
        <foreground android:drawable="@drawable/ic_home" />
    </adaptive-icon>`);
    setFile(`${ROOT}/layout/merged_part.xml`, `<merge><TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="MergedItem"/></merge>`);
    setFile(`${ROOT}/layout/frag_sample.xml`, `<FrameLayout android:layout_width="match_parent" android:layout_height="match_parent"><TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="FragLoaded"/></FrameLayout>`);
}

test('XmlParser preserves @android: values and separates tools: from android:', () => {
    const parser = new XmlParser();
    const ast = parser.parse(`<ImageView android:src="@android:drawable/ic_dialog_email" android:tint="@android:color/white" tools:text="PreviewOnly" android:text="RealText" />`);
    assert.equal(ast.attributes['android:src'], '@android:drawable/ic_dialog_email');
    assert.equal(ast.attributes['android:tint'], '@android:color/white');
    assert.equal(ast.attributes['android:text'], 'RealText');
    assert.equal(ast.attributes['tools:text'], 'PreviewOnly');
});

test('ResourceResolver loads arbitrary values XML, dark mode values-night, @dimen recursion, and neutral ?attr fallback', async () => {
    seedProject();
    const ctx = new ProjectContext();
    ctx.setDarkMode(true);
    await ctx.initialize(`file://${ROOT}/layout/activity_main.xml`);
    const resolver = new ResourceResolver(ctx);
    await resolver.loadResources();

    assert.equal(resolver.resolveColor('@color/nav_header_bg'), '#004D40');
    assert.equal(resolver.resolveColor('@color/brand_accent'), '#6200EE');
    assert.equal(resolver.resolveColor('?attr/someUnknownColor'), '#9E9E9E');
    assert.equal(resolver.resolveDimen('@dimen/card_r'), '16dp');
    assert.equal(resolver.integers.get('span_cols'), '3');
    assert.equal(resolver.bools.get('is_beta'), true);
    assert.deepEqual(resolver.arrays.get('tabs'), ['One', 'Two']);
    assert.equal(resolver.plurals.get('items').one, '1 item');
    assert.ok(resolver.resolveString('@string/rich').includes('<b>World</b>'));

    const conv = new DensityConverter(resolver);
    assert.equal(conv.parse('@dimen/card_r'), '16px');
    assert.equal(conv.parse('?attr/actionBarSize'), '56px');
});

test('Drawables support Shape @color/@dimen, Vector groups/clip-path/evenOdd, StateList multi-state, and ExtendedDrawables', async () => {
    seedProject();
    const ctx = new ProjectContext();
    await ctx.initialize(`file://${ROOT}/layout/activity_main.xml`);
    const resolver = new ResourceResolver(ctx);
    await resolver.loadResources();

    const parser = new XmlParser();
    const shape = new ShapeDrawable(resolver);
    const shapeCss = shape.createStyle(parser.parse(`<shape><solid android:color="@color/purple_500"/><corners android:radius="@dimen/card_r"/></shape>`));
    assert.ok(shapeCss.includes('#6200EE'));
    assert.ok(shapeCss.includes('16px'));

    const vd = new VectorDrawable(resolver);
    const svg = vd.createSVG(parser.parse(`<vector android:viewportWidth="24" android:viewportHeight="24" android:tint="@color/purple_500">
        <clip-path android:pathData="M0,0h24v24h-24z"/>
        <group android:translateX="2" android:rotation="45">
            <path android:pathData="M1,1h10v10z" android:fillColor="#000000" android:fillAlpha="0.5" android:fillType="evenOdd"/>
        </group>
    </vector>`));
    assert.ok(svg.includes('<clipPath id="vd_clip_1">'));
    assert.ok(svg.includes('rotate(45'));
    assert.ok(svg.includes('fill-rule="evenodd"'));
    assert.ok(svg.includes('fill="#6200EE"'));

    const sld = new StateListDrawable(resolver);
    const sel = await sld.process(parser.parse(`<selector>
        <item android:state_checked="true" android:color="@color/purple_500"/>
        <item android:state_enabled="false" android:color="#CCCCCC"/>
        <item android:color="@android:color/white"/>
    </selector>`));
    assert.equal(sel.items.length, 3);
    assert.equal(sel.items[0].state, 'checked');
    assert.equal(sel.items[1].state, 'disabled');

    const loader = new DrawableLoader(resolver);
    const ripple = await loader.process(parser.parse(`<ripple android:color="#33000000"><item><shape><solid android:color="@color/purple_500"/></shape></item></ripple>`));
    assert.ok(ripple.value.includes('--ripple-color'));

    const adaptive = await resolver.resolveDrawable('@mipmap/ic_launcher_round');
    assert.equal(adaptive.type, 'svg');
    assert.ok(adaptive.value.includes('#004D40') || adaptive.value.includes('#00796B'));
});

test('Full 4-file Navigation Drawer template renders cleanly without Unsupported placeholders', async () => {
    seedProject();
    const engine = new PreviewEngine({ fs: createAcodeFS() });
    await engine.init(`file://${ROOT}/layout/activity_main.xml`);
    const xml = VIRTUAL_FILES.get(`${ROOT}/layout/activity_main.xml`);
    const result = await engine.render(xml, 360, 640);

    assert.ok(!result.html.includes('Unsupported: include'), 'Should not render Unsupported: include');
    assert.ok(result.html.includes('Demo Drawer'), 'Toolbar title should resolve @string/app_name');
    assert.ok(result.html.includes('opacity:1'), 'Standalone Toolbar title should be visible');
    assert.ok(result.html.includes('data-appbar-height="56"'), 'CoordinatorLayout AppBar height should be 56px, not 300px');
    assert.ok(result.html.includes('Navigation Drawer Content'), 'content_main should be included');
    assert.ok(result.html.includes('Android Studio'), 'nav_header_main should be inflated');
    assert.ok(result.html.includes('android.studio@android.com'), 'nav_header_main email should render');
    assert.ok(result.html.includes('Import'), 'NavigationView menu item should render');
    assert.ok(result.html.includes('Communicate'), 'NavigationView submenu header should render');
    assert.ok(result.html.includes('data-drawer-open="true"'), 'tools:openDrawer="start" should open drawer');
    assert.ok(result.html.includes('data-src="@android:drawable/ic_dialog_email"'), 'FAB should preserve @android:drawable/ic_dialog_email');
    assert.ok(result.html.includes('bottom: 16px; right: 16px;'), 'Unanchored FAB should be positioned bottom|end');
});

test('Modern Material widgets, <merge>, <fragment>, and XSS escaping work properly', async () => {
    seedProject();
    const engine = new PreviewEngine({ fs: createAcodeFS() });
    await engine.init(`file://${ROOT}/layout/activity_main.xml`);

    const xml = `<LinearLayout android:layout_width="match_parent" android:layout_height="match_parent" android:orientation="vertical" android:showDividers="middle">
        <include layout="@layout/merged_part"/>
        <androidx.fragment.app.FragmentContainerView android:layout_width="match_parent" android:layout_height="40dp" tools:layout="@layout/frag_sample"/>
        <com.google.android.material.tabs.TabLayout android:layout_width="match_parent" android:layout_height="wrap_content">
            <com.google.android.material.tabs.TabItem android:text="Feed"/>
            <com.google.android.material.tabs.TabItem android:text="Saved"/>
        </com.google.android.material.tabs.TabLayout>
        <com.google.android.material.textfield.TextInputLayout app:hint="Email" app:helperText="Required">
            <com.google.android.material.textfield.TextInputEditText android:layout_width="match_parent" android:layout_height="wrap_content"/>
        </com.google.android.material.textfield.TextInputLayout>
        <com.google.android.material.chip.Chip android:text="Kotlin" android:checked="true"/>
        <RadioButton android:text="Option A" android:checked="true"/>
        <Spinner android:prompt="Choose"/>
        <RatingBar android:numStars="5" android:rating="4"/>
        <SearchView android:queryHint="Find files"/>
        <com.google.android.material.divider.MaterialDivider/>
        <androidx.recyclerview.widget.RecyclerView app:layoutManager="androidx.recyclerview.widget.GridLayoutManager" app:spanCount="2"/>
        <com.google.android.material.bottomnavigation.BottomNavigationView app:menu="@menu/activity_main_drawer"/>
        <TextView android:text="&lt;script&gt;alert(1)&lt;/script&gt;"/>
        <WebView android:layout_width="match_parent" android:layout_height="48dp"/>
    </LinearLayout>`;

    const result = await engine.render(xml, 360, 800);
    assert.ok(result.html.includes('MergedItem'));
    assert.ok(result.html.includes('FragLoaded'));
    assert.ok(result.html.includes('Feed') && result.html.includes('Saved'));
    assert.ok(result.html.includes('Email') && result.html.includes('Required'));
    assert.ok(result.html.includes('material-chip'));
    assert.ok(result.html.includes('radio-button'));
    assert.ok(result.html.includes('android-spinner'));
    assert.ok(result.html.includes('rating-bar'));
    assert.ok(result.html.includes('search-view'));
    assert.ok(result.html.includes('material-divider'));
    assert.ok(result.html.includes('grid-template-columns:repeat(2'));
    assert.ok(result.html.includes('bottom-navigation-view'));
    assert.ok(result.html.includes('ll-divider'));
    assert.ok(!result.html.includes('<script>alert(1)</script>'), 'XSS script tag must be escaped');
    assert.ok(result.html.includes(escapeHtml('<script>alert(1)</script>')));
    assert.ok(result.html.includes('Unsupported: WebView'));
});

test('Scroll Activity CollapsingToolbarLayout has no fake "App" title, no unrequested hamburger, and wires smooth collapse', async () => {
    seedProject();
    const { scrollActivityFiles } = await import('../src/templates/scroll_activity/files.js');
    VIRTUAL_FILES.set(`${ROOT}/drawable/header_image.xml`, scrollActivityFiles.headerImageXml);
    VIRTUAL_FILES.set(
        `${ROOT}/values/strings.xml`,
        `<resources><string name="app_name">scroll</string></resources>`
    );

    const engine = new PreviewEngine({ fs: createAcodeFS() });
    await engine.init(`file://${ROOT}/layout/activity_main.xml`);
    const result = await engine.render(scrollActivityFiles.activityMain, 360, 640);

    assert.ok(result.html.includes('data-collapse-enabled="true"'), 'Should enable CoordinatorLayout collapsing scroll behavior');
    assert.ok(result.html.includes('data-appbar-height="300"'), 'Expanded AppBarLayout height should be 300px');
    assert.ok(result.html.includes('data-collapsed-height="56"'), 'Collapsed height should match Toolbar height (56px)');
    assert.ok(result.html.includes('collapsing-scrim'), 'Should include contentScrim overlay');
    assert.ok(result.html.includes('data-collapse-mode="parallax"'), 'Header image should use parallax collapse mode');
    assert.ok(result.html.includes('data-anchored="true"'), 'FAB should track AppBarLayout anchor');
    assert.ok(result.html.includes('>scroll</div>'), 'CollapsingToolbarLayout title should resolve @string/app_name');
    assert.ok(!result.html.includes('>App</span>'), 'Toolbar must NOT render fake "App" text when untitled');
    assert.ok(!result.html.includes('data-drawer-toggle="true"'), 'Standalone Scroll Activity must NOT auto-inject drawer hamburger icon');
    assert.ok(!result.html.includes('document.currentScript'), 'Must NOT emit fragile document.currentScript inline script');

    const docHtml = await engine.renderDocument(scrollActivityFiles.activityMain, { width: 360, height: 640 });
    assert.ok(docHtml.includes('coordinator-layout'), 'renderDocument should include collapsing coordinator layout');
    assert.ok(docHtml.includes('__xhlpInit'), 'renderDocument should embed standalone interaction bootstrap');
    assert.ok(!docHtml.includes('<script><script>'), 'renderDocument must not double-wrap script tags');

    // Newly added aliases render cleanly
    const aliasXml = `<androidx.appcompat.widget.LinearLayoutCompat android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical">
        <com.google.android.material.progressindicator.LinearProgressIndicator android:layout_width="match_parent" android:layout_height="wrap_content"/>
        <com.google.android.material.progressindicator.CircularProgressIndicator android:layout_width="wrap_content" android:layout_height="wrap_content"/>
        <com.google.android.material.slider.RangeSlider android:layout_width="match_parent" android:layout_height="wrap_content"/>
    </androidx.appcompat.widget.LinearLayoutCompat>`;
    const aliasRes = await engine.render(aliasXml, 360, 300);
    assert.ok(!aliasRes.html.includes('Unsupported:'), 'LinearLayoutCompat & ProgressIndicators must not render as unsupported');
});

test('Linked TabLayout + ViewPager2 renders real fragment_tab1..3 pages, Java adapter titles, and Toolbar overflow popup', async () => {
    seedProject();
    const { tabbedActivityFiles } = await import('../src/templates/tabbed_activity/files.js');
    VIRTUAL_FILES.set(`${ROOT}/layout/activity_main.xml`, tabbedActivityFiles.activityMain);
    VIRTUAL_FILES.set(`${ROOT}/layout/fragment_tab1.xml`, tabbedActivityFiles.fragmentTab1);
    VIRTUAL_FILES.set(`${ROOT}/layout/fragment_tab2.xml`, tabbedActivityFiles.fragmentTab2);
    VIRTUAL_FILES.set(`${ROOT}/layout/fragment_tab3.xml`, tabbedActivityFiles.fragmentTab3);
    VIRTUAL_FILES.set(`${ROOT}/menu/toolbar_menu.xml`, `<?xml version="1.0" encoding="utf-8"?>
<menu xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto">
    <item android:id="@+id/action_settings" android:title="Settings" app:showAsAction="never"/>
    <item android:id="@+id/action_about" android:title="About" app:showAsAction="never"/>
</menu>`);

    // 1. Heuristic discovery (even without Java/Kotlin files)
    const engine = new PreviewEngine({ fs: createAcodeFS() });
    await engine.init(`file://${ROOT}/layout/activity_main.xml`);
    const res = await engine.render(tabbedActivityFiles.activityMain, 360, 640);

    assert.ok(res.html.includes('android-layout viewpager'), 'ViewPager2 should use dedicated swipeable renderer');
    assert.ok(res.html.includes('coordinator-scrolling-content'), 'ViewPager2 should receive scrolling behavior class');
    assert.ok(res.html.includes('data-page-count="3"'), 'Should link all 3 fragment_tab* layouts');
    assert.ok(res.html.includes('Tab 1 Content'), 'Tab 1 fragment XML should render inside track');
    assert.ok(res.html.includes('Tab 2 Content'), 'Tab 2 fragment XML should render inside track');
    assert.ok(res.html.includes('Tab 3 Content'), 'Tab 3 fragment XML should render inside track');
    assert.ok(res.html.includes('tab-indicator'), 'TabLayout should render animated indicator');
    assert.ok(res.html.includes('viewpager-track'), 'ViewPager2 should render horizontal track');

    // 2. Java source linking (ViewPagerAdapter + TabLayoutMediator custom labels)
    VIRTUAL_FILES.set('/proj/app/src/main/java/com/example/Tab1Fragment.java', tabbedActivityFiles.tab1FragmentJava('com.example'));
    VIRTUAL_FILES.set('/proj/app/src/main/java/com/example/Tab2Fragment.java', tabbedActivityFiles.tab2FragmentJava('com.example'));
    VIRTUAL_FILES.set('/proj/app/src/main/java/com/example/Tab3Fragment.java', tabbedActivityFiles.tab3FragmentJava('com.example'));
    VIRTUAL_FILES.set('/proj/app/src/main/java/com/example/ViewPagerAdapter.java', tabbedActivityFiles.viewPagerAdapterJava('com.example'));
    VIRTUAL_FILES.set('/proj/app/src/main/java/com/example/MainActivity.java',
        tabbedActivityFiles.mainActivityJava('com.example')
            .replace('"Tab 1"', '"Chats"')
            .replace('"Tab 2"', '"Status"')
            .replace('"Tab 3"', '"Calls"')
    );
    await engine.reloadResources();
    const resLinked = await engine.render(tabbedActivityFiles.activityMain, 360, 640);
    assert.ok(resLinked.html.includes('>Chats</div>'), 'Should extract exact tab label from TabLayoutMediator');
    assert.ok(resLinked.html.includes('>Status</div>'));
    assert.ok(resLinked.html.includes('>Calls</div>'));

    // 3. Toolbar overflow menu popup
    const tbRes = await engine.render(`<androidx.appcompat.widget.Toolbar android:layout_width="match_parent" android:layout_height="?attr/actionBarSize" app:title="Demo" app:menu="@menu/toolbar_menu"/>`, 360, 120);
    assert.ok(tbRes.html.includes('data-menu-toggle="true"'), 'Toolbar should render overflow button for never-show items');
    assert.ok(tbRes.html.includes('toolbar-overflow-popup'), 'Toolbar should render interactive popup menu');
    assert.ok(tbRes.html.includes('Settings') && tbRes.html.includes('About'));

    // 4. Built-in Material strings & @android:drawable/* should emit zero false warnings even without user strings.xml entry
    VIRTUAL_FILES.set(`${ROOT}/values/strings.xml`, `<resources><string name="app_name">Demo Tabs</string></resources>`);
    LogManager.clear();
    await engine.reloadResources();
    await engine.render(tabbedActivityFiles.activityMain, 360, 640);
    assert.equal(engine.resolver.resolveString('@string/appbar_scrolling_view_behavior'), 'com.google.android.material.appbar.AppBarLayout$ScrollingViewBehavior');
    const warnings = LogManager.logs
        .filter((l) => l.level === 'W')
        .map((l) => `${l.tag}: ${l.msg}`);
    assert.ok(!warnings.some((w) => w.includes('appbar_scrolling_view_behavior')), `Unexpected warning: ${warnings.join(' | ')}`);
    assert.ok(!warnings.some((w) => w.includes('ic_dialog_email')), `Unexpected warning: ${warnings.join(' | ')}`);
});


