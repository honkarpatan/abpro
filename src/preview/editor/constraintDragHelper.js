/**
 * Pure zoom-aware ConstraintLayout drag calculator.
 * Handles all 4 cases per axis so dragged widgets never snap back to 0% / top-left:
 *   1. Both ends constrained  -> delta-based bias update (prevBias + delta / freeSpace)
 *                                Skips 0dp / match_constraint / match_parent / zero-free-space axes
 *                                so dragging can never force or stick bias at 0%!
 *   2. Only start/top         -> updates marginStart/marginTop (+delta)
 *   3. Only end/bottom        -> updates marginEnd/marginBottom (-delta)
 *   4. Neither constrained    -> auto-anchors to parent (start/top) with exact drop margin
 */
import {
    buildSourceMap,
    findNodeByPath,
    setConstraintAnchor,
    setConstraintMargin,
    setConstraintBias,
} from 'xhlp/editor';

function parseDp(raw) {
    if (raw === undefined || raw === null || raw === '') return 0;
    const n = parseFloat(String(raw));
    return Number.isFinite(n) ? n : 0;
}

function parseBias(raw) {
    if (raw === undefined || raw === null || raw === '') return 0.5;
    const n = parseFloat(String(raw));
    if (!Number.isFinite(n)) return 0.5;
    return Math.max(0, Math.min(1, n));
}

function computeAxisDrag(xml, path, a, opts) {
    const {
        axis,
        dimMode,
        hasStart,
        hasEnd,
        startSide,
        endSide,
        startMarginKeys,
        endMarginKeys,
        biasKey,
        relPos,
        parentSpan,
        anchorSpan,
        origSpan,
        delta,
    } = opts;

    const startMargin = parseDp(startMarginKeys.map((k) => a[k]).find((v) => v !== undefined && v !== ''));
    const endMargin = parseDp(endMarginKeys.map((k) => a[k]).find((v) => v !== undefined && v !== ''));

    if (hasStart && hasEnd) {
        // Never overwrite bias on stretched (0dp / match_constraint / match_parent) widgets
        if (dimMode === '0dp' || dimMode === 'match_constraint' || dimMode === 'match_parent') {
            return xml;
        }
        const effectiveSpan = Number.isFinite(anchorSpan) && anchorSpan > 0 ? anchorSpan : parentSpan;
        const freeSpace = effectiveSpan - origSpan - startMargin - endMargin;
        if (!Number.isFinite(freeSpace) || freeSpace <= 1) {
            return xml;
        }
        const prevBias = parseBias(a[biasKey]);
        const nextBias = Math.max(0, Math.min(1, prevBias + (delta / freeSpace)));
        return setConstraintBias(xml, path, axis, nextBias);
    }
    if (hasStart) {
        return setConstraintMargin(xml, path, startSide, `${Math.max(0, Math.round(startMargin + delta))}dp`);
    }
    if (hasEnd) {
        return setConstraintMargin(xml, path, endSide, `${Math.max(0, Math.round(endMargin - delta))}dp`);
    }
    const clampedPos = Math.max(0, Math.min(Math.max(0, parentSpan - origSpan), relPos));
    const res = setConstraintAnchor(xml, path, startSide, 'parent', 'same', `${Math.round(clampedPos)}dp`);
    return res.ok ? res.xml : xml;
}

export function applyConstraintDrag(xml, path, dx, dy, parentRect, origRect, parentEl = null, anchorBounds = null) {
    const map = buildSourceMap(xml);
    const node = findNodeByPath(map, path);
    if (!node) return xml;
    const a = node.attrs || {};

    const scaleX = (parentEl?.offsetWidth > 0 && parentRect.width > 0) ? parentRect.width / parentEl.offsetWidth : 1;
    const scaleY = (parentEl?.offsetHeight > 0 && parentRect.height > 0) ? parentRect.height / parentEl.offsetHeight : 1;
    const uDx = dx / scaleX;
    const uDy = dy / scaleY;
    const parentW = parentRect.width / scaleX;
    const parentH = parentRect.height / scaleY;
    const origW = origRect.width / scaleX;
    const origH = origRect.height / scaleY;
    const relX = (origRect.left - parentRect.left) / scaleX + uDx;
    const relY = (origRect.top - parentRect.top) / scaleY + uDy;

    let out = xml;
    out = computeAxisDrag(out, path, a, {
        axis: 'horizontal',
        dimMode: a['android:layout_width'] || '',
        hasStart: Boolean(a['app:layout_constraintStart_toStartOf'] || a['app:layout_constraintStart_toEndOf'] || a['app:layout_constraintLeft_toLeftOf'] || a['app:layout_constraintLeft_toRightOf']),
        hasEnd: Boolean(a['app:layout_constraintEnd_toEndOf'] || a['app:layout_constraintEnd_toStartOf'] || a['app:layout_constraintRight_toRightOf'] || a['app:layout_constraintRight_toLeftOf']),
        startSide: 'start',
        endSide: 'end',
        startMarginKeys: ['android:layout_marginStart', 'android:layout_marginLeft', 'android:layout_margin'],
        endMarginKeys: ['android:layout_marginEnd', 'android:layout_marginRight', 'android:layout_margin'],
        biasKey: 'app:layout_constraintHorizontal_bias',
        relPos: relX,
        parentSpan: parentW,
        anchorSpan: anchorBounds?.width,
        origSpan: origW,
        delta: uDx,
    });

    out = computeAxisDrag(out, path, a, {
        axis: 'vertical',
        dimMode: a['android:layout_height'] || '',
        hasStart: Boolean(a['app:layout_constraintTop_toTopOf'] || a['app:layout_constraintTop_toBottomOf']),
        hasEnd: Boolean(a['app:layout_constraintBottom_toBottomOf'] || a['app:layout_constraintBottom_toTopOf']),
        startSide: 'top',
        endSide: 'bottom',
        startMarginKeys: ['android:layout_marginTop', 'android:layout_margin'],
        endMarginKeys: ['android:layout_marginBottom', 'android:layout_margin'],
        biasKey: 'app:layout_constraintVertical_bias',
        relPos: relY,
        parentSpan: parentH,
        anchorSpan: anchorBounds?.height,
        origSpan: origH,
        delta: uDy,
    });

    return out;
}

function axisLiveBias(a, hasStart, hasEnd, dimMode, startKeys, endKeys, biasKey, parentSpan, anchorSpan, origSpan, delta) {
    if (!hasStart || !hasEnd) return null;
    if (dimMode === '0dp' || dimMode === 'match_constraint' || dimMode === 'match_parent') return null;
    const startMargin = parseDp(startKeys.map((k) => a[k]).find((v) => v !== undefined && v !== ''));
    const endMargin = parseDp(endKeys.map((k) => a[k]).find((v) => v !== undefined && v !== ''));
    const effectiveSpan = Number.isFinite(anchorSpan) && anchorSpan > 0 ? anchorSpan : parentSpan;
    const freeSpace = effectiveSpan - origSpan - startMargin - endMargin;
    if (!Number.isFinite(freeSpace) || freeSpace <= 1) return null;
    return Math.max(0, Math.min(1, parseBias(a[biasKey]) + (delta / freeSpace)));
}

export function computeLiveConstraintBias(node, dx, dy, parentRect, origRect, scaleX = 1, scaleY = 1, anchorBounds = null) {
    if (!node || !parentRect || !origRect) return { hBias: null, vBias: null };
    const a = node.attrs || {};
    const hBias = axisLiveBias(
        a,
        Boolean(a['app:layout_constraintStart_toStartOf'] || a['app:layout_constraintStart_toEndOf'] || a['app:layout_constraintLeft_toLeftOf'] || a['app:layout_constraintLeft_toRightOf']),
        Boolean(a['app:layout_constraintEnd_toEndOf'] || a['app:layout_constraintEnd_toStartOf'] || a['app:layout_constraintRight_toRightOf'] || a['app:layout_constraintRight_toLeftOf']),
        a['android:layout_width'] || '',
        ['android:layout_marginStart', 'android:layout_marginLeft', 'android:layout_margin'],
        ['android:layout_marginEnd', 'android:layout_marginRight', 'android:layout_margin'],
        'app:layout_constraintHorizontal_bias',
        parentRect.width / scaleX,
        anchorBounds?.width,
        origRect.width / scaleX,
        dx / scaleX,
    );
    const vBias = axisLiveBias(
        a,
        Boolean(a['app:layout_constraintTop_toTopOf'] || a['app:layout_constraintTop_toBottomOf']),
        Boolean(a['app:layout_constraintBottom_toBottomOf'] || a['app:layout_constraintBottom_toTopOf']),
        a['android:layout_height'] || '',
        ['android:layout_marginTop', 'android:layout_margin'],
        ['android:layout_marginBottom', 'android:layout_margin'],
        'app:layout_constraintVertical_bias',
        parentRect.height / scaleY,
        anchorBounds?.height,
        origRect.height / scaleY,
        dy / scaleY,
    );
    return { hBias, vBias };
}

