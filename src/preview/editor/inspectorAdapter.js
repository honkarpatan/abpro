/**
 * Maps a parsed xhlp/editor sourceMap node into the exact inspector data shape
 * consumed by the existing #attributes-sidebar (SideBar.js) and ConstraintWidgetRenderer.js.
 */
import { findNodeByPath, getAttrSchemaForNode } from 'xhlp/editor';

export function buildInspectorDataFromNode(map, node, computed = null) {
    if (!node) return null;
    const a = node.attrs || {};
    const get = (k) => a[k] || a[`android:${k}`] || a[`app:${k}`];
    const parentNode = node.parentPath ? findNodeByPath(map, node.parentPath) : null;
    const breadcrumb = [];
    let cur = node;
    while (cur && breadcrumb.length < 8) {
        breadcrumb.unshift({ path: cur.path, label: cur.id ? `${cur.shortTag}#${cur.id}` : cur.shortTag });
        cur = cur.parentPath ? findNodeByPath(map, cur.parentPath) : null;
    }
    return {
        meta: {
            id: node.id || '',
            type: node.shortTag || 'View',
            tag: node.tag,
            path: node.path,
            parentId: parentNode?.id || (node.parentPath ? 'parent' : 'root'),
            parentTag: parentNode?.tag || null,
            breadcrumb,
            schema: getAttrSchemaForNode(node.tag, parentNode?.tag || null),
        },
        rawAttrs: a,
        bounds: computed || { x: 0, y: 0, width: 0, height: 0 },
        dimensions: {
            layout_width: get('layout_width') || 'wrap_content',
            layout_height: get('layout_height') || 'wrap_content',
        },
        constraints: {
            startToStart: get('layout_constraintStart_toStartOf'),
            startToEnd: get('layout_constraintStart_toEndOf'),
            endToStart: get('layout_constraintEnd_toStartOf'),
            endToEnd: get('layout_constraintEnd_toEndOf'),
            leftToLeft: get('layout_constraintLeft_toLeftOf'),
            leftToRight: get('layout_constraintLeft_toRightOf'),
            rightToLeft: get('layout_constraintRight_toLeftOf'),
            rightToRight: get('layout_constraintRight_toRightOf'),
            topToTop: get('layout_constraintTop_toTopOf'),
            topToBottom: get('layout_constraintTop_toBottomOf'),
            bottomToTop: get('layout_constraintBottom_toTopOf'),
            bottomToBottom: get('layout_constraintBottom_toBottomOf'),
            baselineToBaseline: get('layout_constraintBaseline_toBaselineOf'),
            horizontalBias: get('layout_constraintHorizontal_bias'),
            verticalBias: get('layout_constraintVertical_bias'),
        },
        spacing: {
            padding: get('padding'),
            marginStart: get('layout_marginStart') || get('layout_marginLeft') || get('layout_margin'),
            marginEnd: get('layout_marginEnd') || get('layout_marginRight') || get('layout_margin'),
            marginTop: get('layout_marginTop') || get('layout_margin'),
            marginBottom: get('layout_marginBottom') || get('layout_margin'),
        },
        appearance: {
            visibility: get('visibility'),
            alpha: get('alpha'),
            background: get('background'),
            elevation: get('elevation'),
        },
        attributes: {
            text: {
                text: get('text'),
                textSize: get('textSize'),
                textColor: get('textColor'),
                textStyle: get('textStyle'),
                gravity: get('gravity'),
            },
            image: {
                src: get('src') || get('srcCompat'),
                scaleType: get('scaleType'),
                tint: get('tint'),
            },
        },
    };
}
