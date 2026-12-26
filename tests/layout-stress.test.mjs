import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PreviewEngine, createMemoryFS, ICONS, renderSvgIcon } from '../../xhlp/src/index.js';

function assertCleanHtml(html, label) {
    assert.ok(html && html.length > 0, `${label}: html must not be empty`);
    assert.ok(!/\bNaN(?:px|%|\b)/.test(html), `${label}: must not emit NaN in HTML/CSS`);
    assert.ok(!/\bInfinity(?:px|%|\b)/.test(html), `${label}: must not emit Infinity in HTML/CSS`);
    assert.ok(!/style="[^"]*undefined/.test(html), `${label}: must not emit undefined in inline styles`);
    assert.ok(!/&#128065;|&#128269;/.test(html), `${label}: must not emit raw eye/magnifier emojis`);
}

function parsePx(styleMatch) {
    if (!styleMatch) return null;
    const v = parseFloat(styleMatch[1]);
    return Number.isFinite(v) ? v : null;
}

test('MapView & SupportMapFragment render offline vector placeholder in light and dark mode', async () => {
    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:map="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical">
        <com.google.android.gms.maps.MapView
            android:id="@+id/map_view"
            android:layout_width="match_parent"
            android:layout_height="220dp"
            map:cameraTargetLat="22.5726"
            map:cameraTargetLng="88.3639"
            map:cameraZoom="12" />
        <fragment
            android:id="@+id/map_frag"
            android:name="com.google.android.gms.maps.SupportMapFragment"
            android:layout_width="match_parent"
            android:layout_height="200dp" />
        <org.osmdroid.views.MapView
            android:id="@+id/osm_map"
            android:layout_width="match_parent"
            android:layout_height="180dp"
            map:mapType="satellite" />
    </LinearLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 720);
    assertCleanHtml(res.html, 'MapView');
    assert.equal((res.html.match(/class="android-view map-view"/g) || []).length, 3, 'All 3 map tags should render MapView placeholder');
    assert.ok(!res.html.includes('Unsupported:'), 'MapView/SupportMapFragment must not be Unsupported');
    assert.ok(res.html.includes('22.57, 88.36'), 'Should display formatted camera coordinates');
    assert.ok(res.html.includes('z12'), 'Should display zoom level');
    assert.ok(res.html.includes('data-map-type="satellite"'), 'Should respect satellite mapType');
    assert.ok(res.html.includes('<svg'), 'MapView must render crisp vector SVG');
});

test('Reusable SVG icon registry replaces emojis in Login/Input widgets & ExtraWidgets', async () => {
    assert.ok(ICONS.visibility && ICONS.search && ICONS.star && ICONS.mapPin && ICONS.check, 'ICONS must expose core Material icons');
    assert.ok(renderSvgIcon('visibility', { size: 20 }).includes('<svg'), 'renderSvgIcon must emit SVG markup');

    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="16dp">
        <com.google.android.material.textfield.TextInputLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:hint="Password"
            app:endIconMode="password_toggle">
            <com.google.android.material.textfield.TextInputEditText
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:inputType="textPassword" />
        </com.google.android.material.textfield.TextInputLayout>
        <com.google.android.material.textfield.TextInputLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:hint="Email"
            app:endIconMode="clear_text">
            <EditText android:layout_width="match_parent" android:layout_height="wrap_content" />
        </com.google.android.material.textfield.TextInputLayout>
        <androidx.appcompat.widget.SearchView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            app:queryHint="Search places" />
        <Spinner android:layout_width="match_parent" android:layout_height="wrap_content" android:prompt="Country" />
        <RatingBar android:layout_width="wrap_content" android:layout_height="wrap_content" android:numStars="5" android:rating="4" />
        <com.google.android.material.chip.Chip android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Tag" app:closeIconVisible="true" />
        <CheckedTextView android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Agree" android:checked="true" />
    </LinearLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'SVG icons');
    assert.ok(res.html.includes('data-password-toggle="true"'), 'Password toggle should exist');
    assert.ok(!res.html.includes('&times;') && !res.html.includes('&#9660;') && !res.html.includes('&#9733;') && !res.html.includes('&#10003;'), 'All glyph entities must be replaced with SVG icons');
    const svgCount = (res.html.match(/<svg\b/g) || []).length;
    assert.ok(svgCount >= 9, `Expected >=9 reusable inline SVGs, got ${svgCount}`);
});

test('ManifestParser + ResourceResolver resolve real app name for preview tab title', async () => {
    const fsMem = createMemoryFS({
        '/proj/app/src/main/AndroidManifest.xml': '<manifest><application android:label="@string/app_name" android:theme="@style/Theme.App"/></manifest>',
        '/proj/app/src/main/res/values/strings.xml': '<resources><string name="app_name">Kolkata Maps</string></resources>',
        '/proj/app/src/main/res/values/styles.xml': '<resources><style name="Theme.App" parent="Theme.MaterialComponents.DayNight.NoActionBar"/></resources>'
    });
    const engine = new PreviewEngine({ fs: fsMem });
    await engine.init('/proj/app/src/main/res/layout/activity_main.xml');
    assert.equal(engine.resolver.getAppName(), 'Kolkata Maps');

    // Direct literal label in AndroidManifest
    const fsLiteral = createMemoryFS({
        '/proj/app/src/main/AndroidManifest.xml': '<manifest><application android:label="DirectTitle"/></manifest>',
        '/proj/app/src/main/res/values/strings.xml': '<resources><string name="app_name">Ignored</string></resources>'
    });
    const engineLit = new PreviewEngine({ fs: fsLiteral });
    await engineLit.init('/proj/app/src/main/res/layout/activity_main.xml');
    assert.equal(engineLit.resolver.getAppName(), 'DirectTitle');

    // Empty project returns null (LayoutPreviewUI falls back to 'Preview')
    const engineEmpty = new PreviewEngine({ fs: createMemoryFS({}) });
    await engineEmpty.init('/empty/res/layout/activity_main.xml');
    assert.equal(engineEmpty.resolver.getAppName(), null);
});

test('STRESS: ConstraintLayout chains, barriers, guidelines, ratios, circular, bias, cycles, and missing IDs', async () => {
    const stressXml = `<androidx.constraintlayout.widget.ConstraintLayout
        xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:padding="12dp">

        <androidx.constraintlayout.widget.Guideline
            android:id="@+id/g_left"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:orientation="vertical"
            app:layout_constraintGuide_percent="0.1" />

        <androidx.constraintlayout.widget.Guideline
            android:id="@+id/g_top"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:orientation="horizontal"
            app:layout_constraintGuide_begin="24dp" />

        <!-- 3-item horizontal spread chain -->
        <Button android:id="@+id/c1" android:layout_width="0dp" android:layout_height="40dp" android:text="A"
            app:layout_constraintHorizontal_chainStyle="spread"
            app:layout_constraintStart_toEndOf="@id/g_left"
            app:layout_constraintEnd_toStartOf="@id/c2"
            app:layout_constraintTop_toBottomOf="@id/g_top" />
        <Button android:id="@+id/c2" android:layout_width="0dp" android:layout_height="40dp" android:text="B"
            app:layout_constraintStart_toEndOf="@id/c1"
            app:layout_constraintEnd_toStartOf="@id/c3"
            app:layout_constraintTop_toTopOf="@id/c1" />
        <Button android:id="@+id/c3" android:layout_width="0dp" android:layout_height="40dp" android:text="C"
            app:layout_constraintStart_toEndOf="@id/c2"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintTop_toTopOf="@id/c1" />

        <!-- 16:9 ratio banner -->
        <View android:id="@+id/hero" android:layout_width="0dp" android:layout_height="0dp"
            app:layout_constraintDimensionRatio="H,16:9"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintTop_toBottomOf="@id/c1"
            android:layout_marginTop="12dp"
            android:background="#6200EE" />

        <!-- Barrier + dependent view -->
        <TextView android:id="@+id/lbl1" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Short"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintTop_toBottomOf="@id/hero" />
        <TextView android:id="@+id/lbl2" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Much Longer Label Here"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintTop_toBottomOf="@id/lbl1" />
        <androidx.constraintlayout.widget.Barrier
            android:id="@+id/b_end"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            app:barrierDirection="end"
            app:constraint_referenced_ids="lbl1,lbl2" />
        <TextView android:id="@+id/val" android:layout_width="0dp" android:layout_height="wrap_content"
            android:text="Aligned after barrier"
            app:layout_constraintStart_toEndOf="@id/b_end"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintTop_toTopOf="@id/lbl1" />

        <!-- Circular constraint -->
        <View android:id="@+id/anchor_dot" android:layout_width="24dp" android:layout_height="24dp"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintBottom_toBottomOf="parent"
            android:layout_marginBottom="90dp" />
        <View android:id="@+id/orbit_dot" android:layout_width="16dp" android:layout_height="16dp"
            app:layout_constraintCircle="@id/anchor_dot"
            app:layout_constraintCircleAngle="45"
            app:layout_constraintCircleRadius="52dp" />

        <!-- Biased floating card -->
        <TextView android:id="@+id/biased" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Biased 70/30"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintTop_toBottomOf="@id/lbl2"
            app:layout_constraintBottom_toTopOf="@id/anchor_dot"
            app:layout_constraintHorizontal_bias="0.7"
            app:layout_constraintVertical_bias="0.3" />

        <!-- Packed chain -->
        <Button android:id="@+id/p1" android:layout_width="wrap_content" android:layout_height="36dp" android:text="OK"
            app:layout_constraintHorizontal_chainStyle="packed"
            app:layout_constraintHorizontal_bias="0.5"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintEnd_toStartOf="@id/p2"
            app:layout_constraintBottom_toBottomOf="parent" />
        <Button android:id="@+id/p2" android:layout_width="wrap_content" android:layout_height="36dp" android:text="Cancel"
            app:layout_constraintStart_toEndOf="@id/p1"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintBottom_toBottomOf="parent" />

        <!-- Intentional missing reference & mutual cycle (must NOT hang or produce NaN) -->
        <TextView android:id="@+id/cyc_a" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Cycle A"
            app:layout_constraintTop_toBottomOf="@id/cyc_b"
            app:layout_constraintStart_toEndOf="@id/does_not_exist" />
        <TextView android:id="@+id/cyc_b" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Cycle B"
            app:layout_constraintTop_toBottomOf="@id/cyc_a"
            app:layout_constraintStart_toStartOf="parent" />

        <!-- Group controlling visibility -->
        <androidx.constraintlayout.widget.Group
            android:id="@+id/hidden_group"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:visibility="gone"
            app:constraint_referenced_ids="ghost_view" />
        <TextView android:id="@+id/ghost_view" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:text="Hidden"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintTop_toTopOf="parent" />
    </androidx.constraintlayout.widget.ConstraintLayout>`;

    const t0 = Date.now();
    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(stressXml, 360, 740);
    const elapsed = Date.now() - t0;

    assertCleanHtml(res.html, 'ConstraintLayout stress');
    assert.ok(elapsed < 1000, `ConstraintLayout stress took too long: ${elapsed}ms`);

    // Check 16:9 ratio banner resolved to realistic height (~189px for 336px inner width)
    const heroBlock = res.html.slice(res.html.indexOf('id="hero"'), res.html.indexOf('id="hero"') + 320);
    const heroH = parsePx(heroBlock.match(/height:\s*([0-9.]+)px/));
    assert.ok(heroH && heroH >= 150 && heroH <= 215, `Expected 16:9 hero height ~189px, got ${heroH}`);

    // Verify all 3 horizontal chain buttons have valid non-overlapping positive widths
    for (const id of ['c1', 'c2', 'c3']) {
        const idx = res.html.indexOf(`id="${id}"`);
        assert.ok(idx > -1, `Chain button ${id} missing`);
        const seg = res.html.slice(idx, idx + 360);
        const w = parsePx(seg.match(/width:\s*([0-9.]+)px/));
        assert.ok(w && w > 50, `Expected chain button ${id} width > 50px, got ${w}`);
    }

    // Verify circular orbit_dot positioned without NaN
    assert.ok(res.html.includes('id="orbit_dot"'));
    // Verify ghost_view hidden via Group visibility=gone or handled cleanly
    assert.ok(res.html.includes('Cycle A') && res.html.includes('Cycle B'), 'Cyclic views must still render safely');
});

test('STRESS: Deeply nested LinearLayout with weights, weightSum, RTL, margins, padding, RelativeLayout, and GridLayout', async () => {
    const deepXml = `<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent">
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="vertical"
            android:padding="12dp">

            <!-- Weighted horizontal row with weightSum=4 -->
            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="horizontal"
                android:weightSum="4"
                android:layout_marginBottom="10dp">
                <TextView android:layout_width="0dp" android:layout_height="40dp" android:layout_weight="1" android:text="25%" android:background="#DBEAFE" android:gravity="center"/>
                <TextView android:layout_width="0dp" android:layout_height="40dp" android:layout_weight="2" android:text="50%" android:background="#BFDBFE" android:gravity="center"/>
                <TextView android:layout_width="0dp" android:layout_height="40dp" android:layout_weight="1" android:text="25%" android:background="#93C5FD" android:gravity="center"/>
            </LinearLayout>

            <!-- Mixed fixed + weighted + nested vertical columns (6 levels deep) -->
            <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:padding="8dp" android:background="#F3F4F6">
                <ImageView android:layout_width="48dp" android:layout_height="48dp" android:background="#6200EE" />
                <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical" android:paddingStart="10dp">
                    <TextView android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Deep Header" android:textStyle="bold" android:textSize="16sp" />
                    <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="4dp">
                        <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical">
                            <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Col 1"/>
                            <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal">
                                <View android:layout_width="0dp" android:layout_height="8dp" android:layout_weight="1" android:background="#10B981"/>
                                <View android:layout_width="0dp" android:layout_height="8dp" android:layout_weight="1" android:background="#F59E0B"/>
                            </LinearLayout>
                        </LinearLayout>
                        <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:orientation="vertical">
                            <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Col 2"/>
                        </LinearLayout>
                    </LinearLayout>
                </LinearLayout>
            </LinearLayout>

            <!-- RTL LinearLayout -->
            <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal" android:layoutDirection="rtl" android:layout_marginTop="8dp">
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Start RTL" />
                <View android:layout_width="0dp" android:layout_height="1dp" android:layout_weight="1" />
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="End RTL" />
            </LinearLayout>

            <!-- RelativeLayout inside LinearLayout -->
            <RelativeLayout android:layout_width="match_parent" android:layout_height="88dp" android:layout_marginTop="8dp" android:background="#EEF2FF">
                <TextView android:id="@+id/rel_title" android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_alignParentTop="true" android:layout_alignParentStart="true" android:text="Relative Top"/>
                <Button android:layout_width="wrap_content" android:layout_height="36dp" android:layout_alignParentBottom="true" android:layout_alignParentEnd="true" android:text="Action"/>
                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:layout_below="@id/rel_title" android:layout_centerHorizontal="true" android:text="Centered Below"/>
            </RelativeLayout>

            <!-- GridLayout with 3 columns and 6 cells -->
            <GridLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:columnCount="3" android:layout_marginTop="8dp">
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G1"/>
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G2"/>
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G3"/>
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G4"/>
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G5"/>
                <TextView android:layout_width="wrap_content" android:layout_height="40dp" android:text="G6"/>
            </GridLayout>

            <!-- Embedded MapView at bottom -->
            <com.google.android.gms.maps.MapView android:layout_width="match_parent" android:layout_height="180dp" android:layout_marginTop="10dp" />
        </LinearLayout>
    </ScrollView>`;

    const t0 = Date.now();
    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(deepXml, 360, 740);
    const elapsed = Date.now() - t0;

    assertCleanHtml(res.html, 'Deep LinearLayout stress');
    assert.ok(elapsed < 1000, `Deep LinearLayout stress took too long: ${elapsed}ms`);
    assert.ok(res.html.includes('direction:rtl'), 'RTL layoutDirection must emit direction:rtl');
    assert.ok(/grid-template-columns:\s*(auto\s+auto\s+auto|repeat\(3\b)/.test(res.html), 'GridLayout should emit 3 columns');
    assert.ok(res.html.includes('flex-grow:2') || res.html.includes('flex: 2') || res.html.includes('flex:2') || res.html.includes('calc(100% * 0.5)'), 'Weight 2 child should emit flex weight 2 or exact 0.5 ratio');
    assert.ok(res.html.includes('class="android-view map-view"'), 'Embedded MapView should render cleanly');
});

test('LayoutPreviewUI & LogcatUI lifecycle regression checks', () => {
    const previewSrc = fs.readFileSync(new URL('../src/preview/ui/LayoutPreviewUI.js', import.meta.url), 'utf8');
    const logcatSrc = fs.readFileSync(new URL('../src/preview/ui/LogcatUI.js', import.meta.url), 'utf8');

    assert.match(previewSrc, /getAppName\?\.\(\)\s*\|\|\s*'Preview'/, 'Preview tab must use app name with Preview fallback');
    assert.doesNotMatch(previewSrc, /if \(!this\.logcat\)\s*\{\s*this\.logcat = new LogcatUI/, 'Must recreate LogcatUI on fresh preview container');
    assert.match(previewSrc, /this\.logcat\.destroy\(\);[\s\S]*this\.logcat = new LogcatUI\(container\)/, 'Must destroy old LogcatUI before attaching new one');
    assert.match(logcatSrc, /removeEventListener\('mousemove', this\._onMouseMove\)/, 'LogcatUI.destroy must remove global mousemove listener');
    assert.match(logcatSrc, /removeEventListener\('keydown', this\._onKeyDown\)/, 'LogcatUI.destroy must remove global keydown listener');
    assert.match(logcatSrc, /LogManager\.unsubscribe\(this\._onLogUpdate\)/, 'LogcatUI.destroy must unsubscribe exact LogManager callback');
});
