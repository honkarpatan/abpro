import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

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
        if (closing) { if (stack.length > 1) stack.pop(); continue; }
        const attrs = [];
        const attrRe = /([a-zA-Z0-9_.:-]+)\s*=\s*"([^"]*)"/g;
        let am;
        while ((am = attrRe.exec(rawAttrs || '')) !== null) {
            attrs.push({ name: am[1], value: decodeEntities(am[2]) });
        }
        const node = {
            nodeType: 1, tagName, attributes: attrs, childNodes: [], children: [],
            getAttribute(name) { return attrs.find((a) => a.name === name)?.value ?? null; },
            get textContent() { return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join(''); },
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
        querySelector: (sel) => (sel === 'parsererror' ? (root ? null : { textContent: 'Empty XML' }) : null),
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

globalThis.DOMParser = class {
    parseFromString(str) {
        if (!str || !str.trim().startsWith('<')) {
            return { documentElement: null, querySelector: (s) => (s === 'parsererror' ? { textContent: 'Invalid' } : null), getElementsByTagName: () => [] };
        }
        return parseXmlTree(str);
    }
};

const VFS = new Map();
const setV = (p, c) => VFS.set(p, c);
globalThis.acode = {
    require(name) {
        if (name === 'fs') {
            return (rawPath) => {
                const path = String(rawPath || '').replace(/^file:\/\//, '');
                return {
                    async exists() {
                        if (VFS.has(path)) return true;
                        const pfx = path.endsWith('/') ? path : `${path}/`;
                        for (const k of VFS.keys()) if (k.startsWith(pfx)) return true;
                        return false;
                    },
                    async readFile() {
                        if (!VFS.has(path)) throw new Error(`ENOENT: ${path}`);
                        return VFS.get(path);
                    },
                    async lsDir() {
                        const pfx = path.endsWith('/') ? path : `${path}/`;
                        const seen = new Set();
                        const out = [];
                        for (const k of VFS.keys()) {
                            if (!k.startsWith(pfx)) continue;
                            const rest = k.slice(pfx.length);
                            const seg = rest.split('/')[0];
                            if (seen.has(seg)) continue;
                            seen.add(seg);
                            const isDir = rest.includes('/');
                            out.push({ name: seg, url: `${pfx}${seg}`, isDirectory: isDir, isFile: !isDir });
                        }
                        return out;
                    }
                };
            };
        }
        throw new Error(`Unexpected acode.require(${name})`);
    }
};

const ROOT = '/demo';
const RES = `${ROOT}/app/src/main/res`;
setV(`${ROOT}/settings.gradle`, `include ':app'`);
setV(`${ROOT}/app/src/main/AndroidManifest.xml`, `<manifest><application android:theme="@style/Theme.Demo"/></manifest>`);
setV(`${RES}/values/strings.xml`, `<resources>
    <string name="app_name">Demo App</string>
    <string name="email_hint">Email "address"</string>
    <string name="sign_in">Sign In</string>
    <string name="multiline_desc">First line\\nSecond line</string>
</resources>`);
setV(`${RES}/values/colors.xml`, `<resources>
    <color name="brand">#6200EE</color>
    <color name="accent">#03DAC5</color>
    <color name="brand_alpha">#80FF0000</color>
    <color name="brand_alias">@color/brand_alpha</color>
</resources>`);
setV(`${RES}/values/dimens.xml`, `<resources>
    <dimen name="card_elev">6dp</dimen>
    <dimen name="card_radius">12dp</dimen>
    <dimen name="pad_md">16dp</dimen>
    <dimen name="text_lg">20sp</dimen>
</resources>`);
setV(`${RES}/values/extras.xml`, `<resources>
    <integer name="max_cols">3</integer>
    <bool name="feature_flag">true</bool>
    <string-array name="countries"><item>India</item><item>Japan</item><item>Norway</item></string-array>
    <integer-array name="scores"><item>10</item><item>20</item><item>30</item></integer-array>
    <plurals name="items"><item quantity="zero">No items</item><item quantity="one">1 item</item><item quantity="other">%d items</item></plurals>
</resources>`);
setV(`${RES}/values/themes.xml`, `<resources>
    <style name="Theme.Demo" parent="Theme.MaterialComponents.Light.NoActionBar">
        <item name="colorPrimary">@color/brand</item>
        <item name="colorAccent">@color/accent</item>
        <item name="colorSurface">#FFFFFF</item>
        <item name="colorOnSurface">#1C1B1F</item>
    </style>
    <style name="TextAppearance.BigHeading">
        <item name="android:textSize">24sp</item>
        <item name="android:textStyle">bold</item>
    </style>
</resources>`);
setV(`${RES}/drawable/layer_card.xml`, `<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item><shape android:shape="rectangle"><solid android:color="#FFFFFF"/><corners android:radius="8dp"/></shape></item>
    <item><shape android:shape="rectangle"><solid android:color="#110000FF"/><stroke android:width="2dp" android:color="#6200EE"/></shape></item>
</layer-list>`);
setV(`${RES}/drawable/ripple_btn.xml`, `<ripple xmlns:android="http://schemas.android.com/apk/res/android" android:color="#336200EE">
    <item android:id="@android:id/mask"><shape><corners android:radius="14dp"/><solid android:color="#FFFFFF"/></shape></item>
    <item><shape><solid android:color="#6200EE"/></shape></item>
</ripple>`);
setV(`${RES}/drawable/adaptive_svg.xml`, `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background><vector android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#1E88E5" android:pathData="M0,0h108v108h-108z"/></vector></background>
    <foreground><vector android:viewportWidth="24" android:viewportHeight="24"><path android:fillColor="#FFEB3B" android:pathData="M12,2L2,22h20z"/><path android:fillColor="#E91E63" android:pathData="M12,8l4,8h-8z"/></vector></foreground>
</adaptive-icon>`);
setV(`${RES}/drawable/bg_alpha.xml`, `<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="@color/brand_alias"/>
    <corners android:radius="@dimen/card_radius"/>
</shape>`);
setV(`${RES}/menu/bottom_nav.xml`, `<menu xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:id="@+id/nav_home" android:title="Home" android:checked="true" android:icon="@drawable/ic_home"/>
    <item android:id="@+id/nav_fav" android:title="Saved" android:icon="@android:drawable/btn_star"/>
    <item android:id="@+id/nav_cfg" android:title="Settings" android:icon="@android:drawable/ic_menu_manage"/>
</menu>`);

const { ProjectContext } = await import('../../xhlp/src/core/ProjectContext.js');
const { createAcodeFS } = await import('../../xhlp/src/adapters/acodeFS.js');
const { ResourceResolver } = await import('../../xhlp/src/resolvers/ResourceResolver.js');
const { PreviewEngine } = await import('../../xhlp/src/core/PreviewEngine.js');
const { TextMeasurer } = await import('../../xhlp/src/text/TextMeasurer.js');
const { DimensionEstimator } = await import('../../xhlp/src/solvers/constraint/DimensionEstimator.js');
const { AttributeHelper } = await import('../../xhlp/src/solvers/utils/AttributeHelper.js');
const { ShapeDrawable } = await import('../../xhlp/src/drawables/ShapeDrawable.js');
const { ViewFactory } = await import('../../xhlp/src/renderers/ViewFactory.js');
const { sealSecretValue } = await import('../src/generation/bundle/githubSecretsCrypto.js');

async function bootEngine() {
    const ctx = new ProjectContext({ fs: createAcodeFS() });
    await ctx.initialize(`${ROOT}/app/src/main/res/layout/activity_main.xml`);
    const resolver = new ResourceResolver(ctx);
    await resolver.loadResources();
    const engine = new PreviewEngine({ context: ctx, resolver, viewFactory: new ViewFactory(resolver) });
    return { ctx, resolver, engine };
}

test('Example 1: Login & Form Screen (TextInputLayout, EditText, Buttons, RadioGroup, Spinner, RatingBar, SeekBar)', async () => {
    const { engine } = await bootEngine();
    const xml = `<ScrollView xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto" android:layout_width="match_parent" android:layout_height="match_parent">
        <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical" android:padding="@dimen/pad_md">
            <TextView android:id="@+id/tv_desc" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="@string/multiline_desc" android:autoLink="all" />
            <TextView android:id="@+id/tv_links" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Visit https://example.com or a@b.co or +1 555 123 4567" android:autoLink="all" />
            <com.google.android.material.textfield.TextInputLayout android:id="@+id/til_email" android:layout_width="match_parent" android:layout_height="wrap_content" android:hint="@string/email_hint" app:boxBackgroundMode="outline" app:error="Required field" app:counterEnabled="true" app:counterMaxLength="50" app:endIconMode="clear_text">
                <com.google.android.material.textfield.TextInputEditText android:id="@+id/et_email" android:layout_width="match_parent" android:layout_height="wrap_content" android:hint="@string/email_hint" android:inputType="textEmailAddress" android:drawableStart="@android:drawable/ic_dialog_email" />
            </com.google.android.material.textfield.TextInputLayout>
            <EditText android:id="@+id/et_bio" android:layout_width="match_parent" android:layout_height="wrap_content" android:inputType="textMultiLine" android:minLines="3" android:text="Hello bio" />
            <com.google.android.material.button.MaterialButton android:id="@+id/btn_primary" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="@string/sign_in" app:cornerRadius="20dp" app:icon="@android:drawable/ic_menu_send" />
            <com.google.android.material.button.MaterialButton android:id="@+id/btn_outline" style="@style/Widget.MaterialComponents.Button.OutlinedButton" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Cancel" />
            <RadioGroup android:id="@+id/rg_plan" android:layout_width="match_parent" android:layout_height="wrap_content" android:checkedButton="@+id/rb_pro">
                <RadioButton android:id="@+id/rb_free" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Free" />
                <RadioButton android:id="@+id/rb_pro" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Pro" />
            </RadioGroup>
            <Switch android:id="@+id/sw_alerts" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Alerts" android:checked="true" />
            <Spinner android:id="@+id/sp_country" android:layout_width="match_parent" android:layout_height="wrap_content" android:entries="@array/countries" />
            <RatingBar android:id="@+id/rb_score" android:layout_width="wrap_content" android:layout_height="wrap_content" android:numStars="5" android:rating="4" android:progressTint="#FF5722" />
            <SeekBar android:id="@+id/sb_vol" android:layout_width="match_parent" android:layout_height="wrap_content" android:min="10" android:max="100" android:progress="60" android:secondaryProgress="80" />
        </LinearLayout>
    </ScrollView>`;

    const rendered = await engine.render(xml);
    const html = typeof rendered === 'string' ? rendered : rendered.html;
    assert.ok(html.includes('Required field') && html.includes('0/50'), 'TextInputLayout should render error and counter');
    assert.ok(html.includes('placeholder="Email &quot;address&quot;"'), 'EditText must resolve @string/ and escape quotes');
    assert.equal((html.match(/id="et_email"/g) || []).length, 1, 'EditText must not emit duplicate id attributes');
    assert.ok(html.includes('type="email"'), 'textEmailAddress should map to type="email"');
    assert.ok(/<textarea[^>]*\bid="et_bio"/.test(html), 'textMultiLine should render textarea');
    assert.ok(html.includes('min-height: 66px'), 'minLines=3 should size textarea');
    assert.ok(!/id="tv_desc"[^>]*white-space:\s*nowrap/.test(html), 'Multiline text with \\n must not force nowrap');
    assert.ok(html.includes('href="https://example.com"') && html.includes('href="mailto:a@b.co"'), 'autoLink should link URL and email cleanly');
    assert.ok(!/href="[^"]*<a/.test(html), 'autoLink phone regex must not corrupt anchor tags');
    assert.ok(html.includes('border-radius: 20px'), 'MaterialButton cornerRadius should apply');
    assert.ok(html.includes('flex-direction:column'), 'RadioGroup defaults to vertical');
    assert.ok(html.includes('data-entries-count="3"') && html.includes('India'), 'Spinner should resolve @array/countries');
    assert.ok(html.includes('data-rating="4"') && html.includes('#FF5722'), 'RatingBar should apply progressTint');
    assert.ok(html.includes('data-min="10"') && html.includes('data-progress="60"') && html.includes('data-secondary-progress="80"'), 'SeekBar attrs');
});

test('Example 2: Dashboard (CardView, GridLayout, TableLayout, ChipGroup, ProgressBar, ToggleButton, CheckedTextView, TextClock)', async () => {
    const { engine } = await bootEngine();
    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto" android:layout_width="match_parent" android:layout_height="match_parent" android:orientation="vertical">
        <com.google.android.material.card.MaterialCardView android:id="@+id/card_kpi" android:layout_width="match_parent" android:layout_height="wrap_content" app:cardElevation="@dimen/card_elev" app:cardCornerRadius="@dimen/card_radius" app:strokeWidth="1dp" app:strokeColor="#6200EE" app:contentPaddingLeft="20dp">
            <TextClock android:id="@+id/tc_now" android:layout_width="wrap_content" android:layout_height="wrap_content" android:textSize="22sp" />
        </com.google.android.material.card.MaterialCardView>
        <GridLayout android:id="@+id/gl_tiles" android:layout_width="match_parent" android:layout_height="wrap_content" android:columnCount="2" android:useDefaultMargins="true">
            <ToggleButton android:id="@+id/tb_wifi" android:layout_width="wrap_content" android:layout_height="wrap_content" android:checked="true" android:textOn="WiFi ON" android:textOff="WiFi OFF" />
            <CheckedTextView android:id="@+id/ctv_sync" android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Auto Sync" android:checked="true" />
        </GridLayout>
        <TableLayout android:id="@+id/tbl_stats" android:layout_width="match_parent" android:layout_height="wrap_content" android:stretchColumns="*">
            <TableRow android:id="@+id/tr_1" android:layout_width="match_parent" android:layout_height="wrap_content">
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="CPU" />
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="32%" />
            </TableRow>
        </TableLayout>
        <com.google.android.material.chip.ChipGroup android:id="@+id/cg_tags" android:layout_width="match_parent" android:layout_height="wrap_content" app:chipSpacing="6dp">
            <com.google.android.material.chip.Chip android:id="@+id/chip_1" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Android" android:checked="true" app:chipStrokeColor="#6200EE" app:chipCornerRadius="16dp" />
            <com.google.android.material.chip.Chip android:id="@+id/chip_2" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Kotlin" app:closeIconVisible="true" />
        </com.google.android.material.chip.ChipGroup>
        <ProgressBar android:id="@+id/pb_dl" style="?android:attr/progressBarStyleHorizontal" android:layout_width="match_parent" android:layout_height="6dp" android:max="100" android:progress="45" android:secondaryProgress="75" />
    </LinearLayout>`;

    const rendered = await engine.render(xml);
    const html = typeof rendered === 'string' ? rendered : rendered.html;
    assert.ok(html.includes('border-radius:12px') && html.includes('padding-left: 20px') && html.includes('border: 1px solid #6200EE'), 'MaterialCardView dimens/stroke/padding');
    assert.ok(html.includes('id="gl_tiles"') && html.includes('gap: 8px;'), 'GridLayout id and useDefaultMargins');
    assert.ok(html.includes('WiFi ON') && html.includes('data-checked="true"'), 'ToggleButton checked state');
    assert.ok(html.includes('id="ctv_sync"') && html.includes('<svg') && html.includes('M9 16.17'), 'CheckedTextView check mark SVG');
    assert.ok(html.includes('flex:1 1 0; min-width:0;'), 'TableLayout stretchColumns="*" should distribute columns');
    assert.ok(html.includes('flex-wrap:wrap') && html.includes('border-radius:16px'), 'ChipGroup wrapping and Chip radius');
    assert.ok(html.includes('id="pb_dl"') && html.includes('width:75%'), 'ProgressBar id and secondaryProgress');
});

test('Example 3: Tabbed + BottomNavigationView screen', async () => {
    const { engine } = await bootEngine();
    const xml = `<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto" android:layout_width="match_parent" android:layout_height="match_parent">
        <com.google.android.material.appbar.AppBarLayout android:layout_width="match_parent" android:layout_height="wrap_content">
            <com.google.android.material.tabs.TabLayout android:id="@+id/tabs" android:layout_width="match_parent" android:layout_height="wrap_content">
                <com.google.android.material.tabs.TabItem android:text="Feed" />
                <com.google.android.material.tabs.TabItem android:text="Explore" />
                <com.google.android.material.tabs.TabItem android:text="Saved" />
            </com.google.android.material.tabs.TabLayout>
        </com.google.android.material.appbar.AppBarLayout>
        <com.google.android.material.bottomnavigation.BottomNavigationView android:id="@+id/bottom_nav" android:layout_width="match_parent" android:layout_height="wrap_content" android:layout_gravity="bottom" app:menu="@menu/bottom_nav" />
    </androidx.coordinatorlayout.widget.CoordinatorLayout>`;
    const rendered = await engine.render(xml);
    const html = typeof rendered === 'string' ? rendered : rendered.html;
    assert.ok(html.includes('Feed') && html.includes('Explore') && html.includes('Saved'), 'TabLayout renders TabItem labels');
    assert.ok(html.includes('Home') && html.includes('Settings') && html.includes('id="bottom_nav"'), 'BottomNavigationView inflates @menu/bottom_nav');
});

test('Drawables & Typed Resolvers (no double #AARRGGBB inversion, layer-list cascade, ripple mask, adaptive SVG bg)', async () => {
    const { resolver } = await bootEngine();
    assert.equal(resolver.resolveInteger('@integer/max_cols'), 3);
    assert.equal(resolver.resolveBool('@bool/feature_flag'), true);
    assert.deepEqual(resolver.resolveStringArray('@array/countries'), ['India', 'Japan', 'Norway']);
    assert.deepEqual(resolver.resolveIntegerArray('@array/scores'), [10, 20, 30]);
    assert.equal(resolver.resolveQuantityString('@plurals/items', 0), 'No items');
    assert.equal(resolver.resolveQuantityString('@plurals/items', 1), '1 item');
    assert.equal(resolver.resolveQuantityString('@plurals/items', 5), '%d items');

    // No double inversion on @color/brand_alias (#80FF0000 -> #FF000080)
    const alphaShape = await resolver.resolveDrawable('@drawable/bg_alpha');
    assert.ok(alphaShape.value.includes('#FF000080'), `Expected #FF000080, got: ${alphaShape.value}`);
    assert.ok(alphaShape.value.includes('border-radius: 12px'), 'Shape should resolve @dimen/card_radius');

    // Direct literal #AARRGGBB in ShapeDrawable
    const sd = new ShapeDrawable(resolver);
    assert.equal(sd._resolveColor('#8000FF00'), '#00FF0080');

    // Layer-list forward CSS cascade (second item border should remain after first item background)
    const ll = await resolver.resolveDrawable('@drawable/layer_card');
    assert.ok(ll.value.includes('border: 2px solid #6200EE') && ll.value.indexOf('#FFFFFF') < ll.value.indexOf('#110000FF'.replace('#110000FF', '#0000FF11')));

    // Ripple mask border-radius extracted
    const rip = await resolver.resolveDrawable('@drawable/ripple_btn');
    assert.ok(rip.value.includes('border-radius: 14px'), `Ripple should extract mask radius: ${rip.value}`);

    // Adaptive icon preserves SVG background and multi-color foreground
    const ai = await resolver.resolveDrawable('@drawable/adaptive_svg');
    assert.ok(ai.value.includes('#1E88E5') && ai.value.includes('#FFEB3B') && ai.value.includes('#E91E63'));
});

test('Measurement Accuracy (TextMeasurer + DimensionEstimator)', async () => {
    const { resolver } = await bootEngine();
    const tm = new TextMeasurer(resolver);

    const mDimen = tm.measure('Hello', { textSize: '@dimen/text_lg', padding: '@dimen/pad_md' });
    assert.equal(mDimen.height, Math.ceil(20 * 1.35) + 32, 'TextMeasurer must resolve @dimen/ textSize and padding');

    const mMono = tm.measure('HelloWorld', { textSize: '16sp', fontFamily: 'monospace' });
    const mSans = tm.measure('HelloWorld', { textSize: '16sp', fontFamily: 'sans-serif' });
    const mCond = tm.measure('HelloWorld', { textSize: '16sp', fontFamily: 'sans-serif-condensed' });
    assert.ok(mMono.width > mSans.width && mSans.width > mCond.width, 'Font family width ratios must order monospace > sans > condensed');

    const mBold = tm.measure('Sample Text', { textSize: '16sp', textStyle: 'bold' });
    const mNorm = tm.measure('Sample Text', { textSize: '16sp' });
    assert.ok(mBold.width > mNorm.width, 'Bold text must measure wider than normal');

    const mNoPad = tm.measure('One', { textSize: '20sp', includeFontPadding: 'false' });
    const mWithPad = tm.measure('One', { textSize: '20sp', includeFontPadding: 'true' });
    assert.equal(mNoPad.height, Math.ceil(20 * 1.2));
    assert.equal(mWithPad.height, Math.ceil(20 * 1.35));

    const mLines = tm.measure('Line 1\nLine 2\nLine 3', { textSize: '14sp' });
    assert.equal(mLines.lineCount, 3, 'Explicit newlines must produce exact lineCount');

    const mCapped = tm.measure('Line 1\nLine 2\nLine 3\nLine 4', { textSize: '14sp', maxLines: '2' });
    assert.equal(mCapped.lineCount, 2, 'maxLines must cap lineCount and height');

    const mWrap = tm.measure('This is a longer sentence that should wrap cleanly across multiple lines', { textSize: '16sp' }, 140);
    assert.ok(mWrap.lineCount >= 3, `Expected >= 3 wrapped lines, got ${mWrap.lineCount}`);

    // DimensionEstimator with TextAppearance + multi-line height
    const solverStub = { parentW: 360, parentH: 640, resolver, nodeMap: new Map() };
    solverStub.helper = new AttributeHelper(solverStub);
    const est = new DimensionEstimator(solverStub);
    const bigNode = { type: 'TextView', attributes: { 'android:text': 'Headline', 'android:textAppearance': '@style/TextAppearance.BigHeading' } };
    const normNode = { type: 'TextView', attributes: { 'android:text': 'Headline' } };
    assert.ok(est.estimateHeight(bigNode, 300) > est.estimateHeight(normNode, 300) + 10, 'DimensionEstimator must apply textAppearance textSize');
    const multiNode = { type: 'TextView', attributes: { 'android:text': 'A\nB\nC', 'android:textSize': '14sp' } };
    assert.equal(est.estimateHeight(multiNode, 300), Math.ceil(3 * 14 * 1.35), 'DimensionEstimator must measure multi-line height accurately');
    const fabMini = { type: 'FloatingActionButton', attributes: { 'app:fabSize': 'mini' } };
    assert.equal(est.estimateWidth(fabMini), 40);
    assert.equal(est.estimateHeight(fabMini, 40), 40);
});

test('Upstream crypto module (githubSecretsCrypto) & agpCompatibility.json sanity', () => {
    const table = JSON.parse(fs.readFileSync('abp/src/generation/bundle/agpCompatibility.json', 'utf8'));
    assert.equal(table['8.7'].minGradle, '8.9');
    assert.equal(table['8.7'].minJdk, '17');
    assert.equal(table['9.0'].minGradle, '9.1.0');

    const fakePk = Buffer.alloc(32, 7).toString('base64');
    const sealedB64 = sealSecretValue('my-secret-token', fakePk);
    const raw = Buffer.from(sealedB64, 'base64');
    assert.equal(raw.length, 32 + 16 + 'my-secret-token'.length, 'Sealed box must be epk(32)+mac(16)+ciphertext');
});
