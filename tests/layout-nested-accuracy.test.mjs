import test from 'node:test';
import assert from 'node:assert/strict';
import { PreviewEngine, createMemoryFS } from '../../xhlp/src/index.js';

function assertCleanHtml(html, label) {
    assert.ok(typeof html === 'string' && html.length > 0, `${label}: empty HTML`);
    assert.doesNotMatch(html, /\bNaNpx\b|\bNaN\b|\bInfinitypx\b|undefinedpx|nullpx/i, `${label}: invalid numeric CSS detected`);
    assert.doesNotMatch(html, /ClassNotFound:|Runtime Exception/i, `${label}: runtime/class error in rendered HTML`);
}

function getInlineStyle(html, id) {
    const re = new RegExp(`id="${id}"[^>]*style="([^"]*)"|style="([^"]*)"[^>]*id="${id}"`);
    const m = html.match(re);
    assert.ok(m, `Element id="${id}" with inline style not found`);
    return m[1] || m[2] || '';
}

function getCssNum(style, prop) {
    const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*(-?[\\d.]+)px`);
    const m = style.match(re);
    return m ? parseFloat(m[1]) : null;
}

test('NESTED 1: Weighted LinearLayout passes true allocated width to nested ConstraintLayout (chains, guideline, ratio)', async () => {
    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="220dp"
        android:orientation="horizontal"
        android:padding="12dp">
        <!-- Fixed 60dp rail -->
        <View android:id="@+id/rail" android:layout_width="60dp" android:layout_height="match_parent" android:background="#334155"/>
        <!-- Remaining width: 360 - 24 (pad) - 60 (rail) = 276px. Split 1:2 => 92px and 184px -->
        <androidx.constraintlayout.widget.ConstraintLayout
            android:id="@+id/cl_left"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="1"
            android:background="#E0E7FF">
            <TextView android:id="@+id/cl_left_fill"
                android:layout_width="0dp"
                android:layout_height="36dp"
                android:text="L"
                app:layout_constraintStart_toStartOf="parent"
                app:layout_constraintEnd_toEndOf="parent"
                app:layout_constraintTop_toTopOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>

        <androidx.constraintlayout.widget.ConstraintLayout
            android:id="@+id/cl_right"
            android:layout_width="0dp"
            android:layout_height="match_parent"
            android:layout_weight="2"
            android:background="#DCFCE7">
            <androidx.constraintlayout.widget.Guideline
                android:id="@+id/g_half"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                app:layout_constraintGuide_percent="0.5"/>
            <View android:id="@+id/right_a"
                android:layout_width="0dp"
                android:layout_height="32dp"
                app:layout_constraintTop_toTopOf="parent"
                app:layout_constraintStart_toStartOf="parent"
                app:layout_constraintEnd_toStartOf="@id/g_half"/>
            <View android:id="@+id/right_b"
                android:layout_width="0dp"
                android:layout_height="0dp"
                app:layout_constraintDimensionRatio="16:9"
                app:layout_constraintTop_toBottomOf="@id/right_a"
                app:layout_constraintStart_toStartOf="@id/g_half"
                app:layout_constraintEnd_toEndOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>
    </LinearLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'Weighted LinearLayout -> ConstraintLayout');

    const leftFillW = getCssNum(getInlineStyle(res.html, 'cl_left_fill'), 'width');
    const rightAX = getCssNum(getInlineStyle(res.html, 'right_a'), 'left');
    const rightAW = getCssNum(getInlineStyle(res.html, 'right_a'), 'width');
    const rightBX = getCssNum(getInlineStyle(res.html, 'right_b'), 'left');
    const rightBW = getCssNum(getInlineStyle(res.html, 'right_b'), 'width');
    const rightBH = getCssNum(getInlineStyle(res.html, 'right_b'), 'height');

    assert.ok(Math.abs(leftFillW - 92) <= 2, `Expected cl_left_fill width ~92px (1/3 of 276), got ${leftFillW}`);
    assert.equal(rightAX, 0);
    assert.ok(Math.abs(rightAW - 92) <= 2, `Expected right_a width ~92px (50% of 184), got ${rightAW}`);
    assert.ok(Math.abs(rightBX - 92) <= 2, `Expected right_b left ~92px (guideline 50% of 184), got ${rightBX}`);
    assert.ok(Math.abs(rightBW - 92) <= 2, `Expected right_b width ~92px, got ${rightBW}`);
    assert.ok(Math.abs(rightBH - 52) <= 2, `Expected right_b height ~52px (92 * 9/16), got ${rightBH}`);
});

test('NESTED 2: GridLayout with rowSpan/colSpan/weights passes real cell bounds to nested ConstraintLayout & LinearLayout', async () => {
    const xml = `<GridLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:id="@+id/mix_grid"
        android:layout_width="match_parent"
        android:layout_height="300dp"
        android:columnCount="3"
        android:rowCount="2"
        android:padding="0dp">
        <!-- Row 0, Col 0-1 (colSpan 2, weight 2) => 2/3 of 360 = 240px -->
        <androidx.constraintlayout.widget.ConstraintLayout
            android:id="@+id/grid_cl_wide"
            android:layout_width="0dp"
            android:layout_height="120dp"
            android:layout_row="0"
            android:layout_column="0"
            android:layout_columnSpan="2"
            android:layout_columnWeight="2"
            android:layout_rowWeight="1">
            <View android:id="@+id/wide_badge"
                android:layout_width="40dp"
                android:layout_height="40dp"
                app:layout_constraintEnd_toEndOf="parent"
                app:layout_constraintTop_toTopOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>

        <!-- Row 0-1, Col 2 (rowSpan 2, weight 1) => 1/3 of 360 = 120px -->
        <LinearLayout
            android:id="@+id/grid_side_ll"
            android:layout_width="0dp"
            android:layout_height="0dp"
            android:layout_row="0"
            android:layout_column="2"
            android:layout_rowSpan="2"
            android:layout_columnWeight="1"
            android:layout_rowWeight="2"
            android:orientation="vertical"
            android:background="#FEF3C7">
            <TextView android:layout_width="match_parent" android:layout_height="wrap_content" android:text="Tall"/>
        </LinearLayout>

        <!-- Auto-placed children MUST flow into Row 1 Col 0 and Row 1 Col 1 (NOT collide with Row 0-1 Col 2!) -->
        <TextView android:id="@+id/grid_c1" android:layout_width="0dp" android:layout_height="wrap_content" android:layout_columnWeight="1" android:layout_rowWeight="1" android:text="R1C0"/>
        <TextView android:id="@+id/grid_c2" android:layout_width="0dp" android:layout_height="wrap_content" android:layout_columnWeight="1" android:layout_rowWeight="1" android:text="R1C1"/>
    </GridLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'GridLayout spans + weights');

    const gridStyle = getInlineStyle(res.html, 'mix_grid');
    assert.match(gridStyle, /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/, `Expected 3 minmax fr tracks, got: ${gridStyle}`);
    assert.match(gridStyle, /grid-template-rows:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/, `Expected 2 minmax row tracks, got: ${gridStyle}`);

    const wideBadgeX = getCssNum(getInlineStyle(res.html, 'wide_badge'), 'left');
    assert.ok(Math.abs(wideBadgeX - 200) <= 2, `Expected wide_badge left ~200px (240 - 40), got ${wideBadgeX}`);

    const sideStyle = getInlineStyle(res.html, 'grid_side_ll');
    assert.match(sideStyle, /grid-row-end:\s*span 2/, 'Side LinearLayout must span 2 rows');
    assert.match(sideStyle, /grid-column-start:\s*3/, 'Side LinearLayout must start at column 3');
});

test('NESTED 3: wrap_content ConstraintLayout accurately hugs children inside ScrollView -> LinearLayout -> CardView', async () => {
    const xml = `<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent">
        <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical" android:padding="16dp">
            <com.google.android.material.card.MaterialCardView
                android:id="@+id/card_wrap"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                app:cardCornerRadius="12dp">
                <androidx.constraintlayout.widget.ConstraintLayout
                    android:id="@+id/cl_wrap"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:paddingTop="12dp"
                    android:paddingBottom="16dp"
                    android:paddingStart="12dp"
                    android:paddingEnd="12dp">
                    <View android:id="@+id/hdr" android:layout_width="48dp" android:layout_height="48dp" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toStartOf="parent"/>
                    <View android:id="@+id/body" android:layout_width="0dp" android:layout_height="60dp" android:layout_marginTop="12dp" app:layout_constraintTop_toBottomOf="@id/hdr" app:layout_constraintStart_toStartOf="parent" app:layout_constraintEnd_toEndOf="parent"/>
                </androidx.constraintlayout.widget.ConstraintLayout>
            </com.google.android.material.card.MaterialCardView>
        </LinearLayout>
    </ScrollView>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 740);
    assertCleanHtml(res.html, 'wrap_content ConstraintLayout in CardView');

    const clH = getCssNum(getInlineStyle(res.html, 'cl_wrap'), 'height');
    // Expected: 12 (pt) + 48 (hdr) + 12 (mt) + 60 (body) + 16 (pb) = 148px
    assert.ok(Math.abs(clH - 148) <= 2, `Expected cl_wrap height ~148px (NOT 740px), got ${clH}`);
});

test('NESTED 4: Fixed-size ConstraintLayout (240dp x 160dp) solves children within its own bounds', async () => {
    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:orientation="vertical">
        <androidx.constraintlayout.widget.ConstraintLayout
            android:id="@+id/cl_fixed"
            android:layout_width="240dp"
            android:layout_height="160dp"
            android:layout_marginTop="10dp"
            android:background="#E2E8F0">
            <View android:id="@+id/corner_br"
                android:layout_width="40dp"
                android:layout_height="30dp"
                app:layout_constraintEnd_toEndOf="parent"
                app:layout_constraintBottom_toBottomOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>
    </LinearLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'Fixed-size ConstraintLayout');

    const clStyle = getInlineStyle(res.html, 'cl_fixed');
    assert.equal(getCssNum(clStyle, 'width'), 240);
    assert.equal(getCssNum(clStyle, 'height'), 160);

    const brStyle = getInlineStyle(res.html, 'corner_br');
    assert.equal(getCssNum(brStyle, 'left'), 200, 'End-anchored 40dp child in 240dp CL must be at x=200');
    assert.equal(getCssNum(brStyle, 'top'), 130, 'Bottom-anchored 30dp child in 160dp CL must be at y=130');
});

test('NESTED 5: RTL -> LTR -> RTL sibling ConstraintLayouts do not leak sticky isRTL flag', async () => {
    const xml = `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical">
        <androidx.constraintlayout.widget.ConstraintLayout android:layout_width="match_parent" android:layout_height="60dp" android:layoutDirection="rtl">
            <View android:id="@+id/rtl_start" android:layout_width="40dp" android:layout_height="40dp" app:layout_constraintStart_toStartOf="parent" app:layout_constraintTop_toTopOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>
        <androidx.constraintlayout.widget.ConstraintLayout android:layout_width="match_parent" android:layout_height="60dp">
            <View android:id="@+id/default_ltr_start" android:layout_width="40dp" android:layout_height="40dp" app:layout_constraintStart_toStartOf="parent" app:layout_constraintTop_toTopOf="parent"/>
        </androidx.constraintlayout.widget.ConstraintLayout>
    </LinearLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'RTL -> LTR sibling CLs');

    assert.equal(getCssNum(getInlineStyle(res.html, 'rtl_start'), 'left'), 320, 'RTL start should anchor to right edge (360-40=320)');
    assert.equal(getCssNum(getInlineStyle(res.html, 'default_ltr_start'), 'left'), 0, 'Next CL without direction must reset to LTR (left=0)');
});

test('NESTED 6: GONE containers in ConstraintLayout stay hidden (!important) and spread_inside chain with 1 visible item avoids NaN', async () => {
    const xml = `<androidx.constraintlayout.widget.ConstraintLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="300dp">
        <LinearLayout android:id="@+id/gone_ll"
            android:layout_width="match_parent"
            android:layout_height="80dp"
            android:visibility="gone"
            android:orientation="horizontal"
            app:layout_constraintTop_toTopOf="parent"
            app:layout_constraintStart_toStartOf="parent">
            <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Hidden"/>
        </LinearLayout>
        <View android:id="@+id/sc_a" android:layout_width="60dp" android:layout_height="40dp"
            app:layout_constraintHorizontal_chainStyle="spread_inside"
            app:layout_constraintStart_toStartOf="parent"
            app:layout_constraintEnd_toStartOf="@id/sc_b"
            app:layout_constraintTop_toBottomOf="@id/gone_ll"/>
        <View android:id="@+id/sc_b" android:layout_width="60dp" android:layout_height="40dp"
            android:visibility="gone"
            app:layout_constraintStart_toEndOf="@id/sc_a"
            app:layout_constraintEnd_toEndOf="parent"
            app:layout_constraintTop_toBottomOf="@id/gone_ll"/>
    </androidx.constraintlayout.widget.ConstraintLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'GONE container + single-visible spread_inside');

    assert.match(getInlineStyle(res.html, 'gone_ll'), /display:\s*none\s*!important/, 'GONE LinearLayout must enforce display:none !important');
    assert.ok(Number.isFinite(getCssNum(getInlineStyle(res.html, 'sc_a'), 'left')), 'sc_a left must be finite');
});

test('NESTED 7: 6-level ALL-TYPE mix (Coordinator -> Frame -> Relative -> Grid -> Constraint -> Linear -> Table)', async () => {
    const xml = `<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:layout_width="match_parent"
        android:layout_height="match_parent">
        <FrameLayout android:id="@+id/lvl_frame" android:layout_width="match_parent" android:layout_height="match_parent" android:padding="8dp">
            <RelativeLayout android:id="@+id/lvl_rel" android:layout_width="match_parent" android:layout_height="match_parent" android:background="#F8FAFC">
                <TextView android:id="@+id/rel_hdr" android:layout_width="match_parent" android:layout_height="36dp" android:text="Mega Mix Dashboard" android:textStyle="bold" android:layout_alignParentTop="true"/>
                <GridLayout android:id="@+id/lvl_grid" android:layout_width="match_parent" android:layout_height="wrap_content" android:columnCount="2" android:useDefaultMargins="true" android:layout_below="@id/rel_hdr">
                    <com.google.android.material.card.MaterialCardView android:layout_width="0dp" android:layout_height="wrap_content" android:layout_columnWeight="1" app:cardCornerRadius="10dp">
                        <androidx.constraintlayout.widget.ConstraintLayout android:id="@+id/lvl_cl_1" android:layout_width="match_parent" android:layout_height="wrap_content" android:padding="10dp">
                            <TextView android:id="@+id/k_lbl" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Revenue" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toStartOf="parent"/>
                            <LinearLayout android:layout_width="0dp" android:layout_height="wrap_content" android:orientation="horizontal" android:layout_marginTop="6dp" app:layout_constraintTop_toBottomOf="@id/k_lbl" app:layout_constraintStart_toStartOf="parent" app:layout_constraintEnd_toEndOf="parent">
                                <TextView android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1" android:text="$42k"/>
                                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="+18%" android:textColor="#16A34A"/>
                            </LinearLayout>
                        </androidx.constraintlayout.widget.ConstraintLayout>
                    </com.google.android.material.card.MaterialCardView>
                    <com.google.android.material.card.MaterialCardView android:layout_width="0dp" android:layout_height="wrap_content" android:layout_columnWeight="1" app:cardCornerRadius="10dp">
                        <TableLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:stretchColumns="*" android:padding="8dp">
                            <TableRow android:layout_width="match_parent" android:layout_height="wrap_content">
                                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Users"/>
                                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="1,284"/>
                            </TableRow>
                            <TableRow android:layout_width="match_parent" android:layout_height="wrap_content">
                                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Uptime"/>
                                <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="99.9%"/>
                            </TableRow>
                        </TableLayout>
                    </com.google.android.material.card.MaterialCardView>
                </GridLayout>
                <LinearLayout android:id="@+id/lvl_bottom_ll" android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="vertical" android:layout_below="@id/lvl_grid" android:layout_marginTop="12dp">
                    <androidx.constraintlayout.widget.ConstraintLayout android:layout_width="match_parent" android:layout_height="120dp" android:background="#FFFFFF">
                        <TextView android:id="@+id/chain_1" android:layout_width="0dp" android:layout_height="40dp" android:text="A" android:gravity="center" android:background="#DBEAFE" app:layout_constraintHorizontal_weight="1" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toStartOf="parent" app:layout_constraintEnd_toStartOf="@id/chain_2"/>
                        <TextView android:id="@+id/chain_2" android:layout_width="0dp" android:layout_height="40dp" android:text="B" android:gravity="center" android:background="#DCFCE7" app:layout_constraintHorizontal_weight="2" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toEndOf="@id/chain_1" app:layout_constraintEnd_toStartOf="@id/chain_3"/>
                        <TextView android:id="@+id/chain_3" android:layout_width="0dp" android:layout_height="40dp" android:text="C" android:gravity="center" android:background="#FEF3C7" app:layout_constraintHorizontal_weight="1" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toEndOf="@id/chain_2" app:layout_constraintEnd_toEndOf="parent"/>
                        <Button android:layout_width="0dp" android:layout_height="44dp" android:text="Submit" app:layout_constraintBottom_toBottomOf="parent" app:layout_constraintStart_toStartOf="parent" app:layout_constraintEnd_toEndOf="parent" android:layout_margin="10dp"/>
                    </androidx.constraintlayout.widget.ConstraintLayout>
                </LinearLayout>
            </RelativeLayout>
        </FrameLayout>
    </androidx.coordinatorlayout.widget.CoordinatorLayout>`;

    const t0 = Date.now();
    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 740);
    const elapsed = Date.now() - t0;

    assertCleanHtml(res.html, '6-level ALL-TYPE mix');
    assert.ok(elapsed < 1000, `6-level mix took too long: ${elapsed}ms`);

    // Inside lvl_frame (360 - 16 = 344px wide), chain_1:chain_2:chain_3 = 1:2:1 => 86 : 172 : 86
    const c1W = getCssNum(getInlineStyle(res.html, 'chain_1'), 'width');
    const c2W = getCssNum(getInlineStyle(res.html, 'chain_2'), 'width');
    const c3W = getCssNum(getInlineStyle(res.html, 'chain_3'), 'width');
    assert.ok(Math.abs(c1W - 86) <= 2, `Expected chain_1 width ~86px, got ${c1W}`);
    assert.ok(Math.abs(c2W - 172) <= 2, `Expected chain_2 width ~172px, got ${c2W}`);
    assert.ok(Math.abs(c3W - 86) <= 2, `Expected chain_3 width ~86px, got ${c3W}`);
});

test('NESTED 8: Chromium-caught regressions (RelativeLayout zero phantom border, TextView center_vertical, RelativeSolver below GridLayout)', async () => {
    const xml = `<RelativeLayout xmlns:android="http://schemas.android.com/apk/res/android"
        xmlns:app="http://schemas.android.com/apk/res-auto"
        android:id="@+id/reg_rel"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:background="#F8FAFC">
        <TextView android:id="@+id/reg_hdr" android:layout_width="match_parent" android:layout_height="40dp" android:text="Title" android:gravity="center_vertical" android:layout_alignParentTop="true"/>
        <GridLayout android:id="@+id/reg_grid" android:layout_width="match_parent" android:layout_height="wrap_content" android:columnCount="2" android:padding="8dp" android:layout_below="@id/reg_hdr">
            <com.google.android.material.card.MaterialCardView android:layout_width="0dp" android:layout_height="wrap_content" android:layout_columnWeight="1">
                <androidx.constraintlayout.widget.ConstraintLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:padding="10dp">
                    <TextView android:id="@+id/reg_rev" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="Revenue" app:layout_constraintTop_toTopOf="parent" app:layout_constraintStart_toStartOf="parent"/>
                    <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="$42k" android:textSize="18sp" android:layout_marginTop="6dp" app:layout_constraintTop_toBottomOf="@id/reg_rev" app:layout_constraintStart_toStartOf="parent"/>
                </androidx.constraintlayout.widget.ConstraintLayout>
            </com.google.android.material.card.MaterialCardView>
        </GridLayout>
        <View android:id="@+id/reg_after" android:layout_width="match_parent" android:layout_height="40dp" android:layout_below="@id/reg_grid" android:layout_marginTop="8dp"/>
    </RelativeLayout>`;

    const engine = new PreviewEngine({ fs: createMemoryFS({}) });
    const res = await engine.render(xml, 360, 640);
    assertCleanHtml(res.html, 'Chromium regression locks');

    const relStyle = getInlineStyle(res.html, 'reg_rel');
    assert.doesNotMatch(relStyle, /border-style:\s*solid/i, 'RelativeLayout must not leave bare border-style:solid (phantom 3px border)');

    const hdrStyle = getInlineStyle(res.html, 'reg_hdr');
    assert.match(hdrStyle, /text-align:\s*left/i, 'gravity="center_vertical" must keep horizontal text-align:left');
    assert.match(hdrStyle, /justify-content:\s*center/i, 'gravity="center_vertical" must center vertically');

    const revW = getCssNum(getInlineStyle(res.html, 'reg_rev'), 'width');
    assert.ok(revW >= 55, `Expected "Revenue" wrap_content width >= 55px to avoid clipping, got ${revW}`);

    const afterTop = getCssNum(getInlineStyle(res.html, 'reg_after'), 'top');
    // reg_hdr (40) + grid padding (16) + card CL padding (20) + rev (19) + mt (6) + $42k (25) + after mt (8) = ~134px (must clear grid >= 120px)
    assert.ok(afterTop >= 120, `Expected view below GridLayout top >= 120px (no overlap), got ${afterTop}`);
});
