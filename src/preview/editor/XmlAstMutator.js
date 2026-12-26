/**
 * Pure, dependency-free XML tree parser & range-preserving mutator for ABP visual editor.
 * Computes exact character offsets so edits preserve formatting, comments, and namespaces.
 */

function parseAttributes(raw) {
    const attrs = {};
    const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
    let m;
    while ((m = re.exec(raw)) !== null) {
        attrs[m[1]] = m[2];
    }
    return attrs;
}

function stripIdPrefix(raw) {
    if (!raw) return '';
    return String(raw).replace(/^@\+?id\//, '').trim();
}

export function parseXmlTree(xml) {
    const src = String(xml || '');
    const stack = [];
    let root = null;
    const tagRe = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[\s\S]*?>|<\/([a-zA-Z_][\w:.-]*)\s*>|<([a-zA-Z_][\w:.-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g;

    let match;
    while ((match = tagRe.exec(src)) !== null) {
        const full = match[0];
        if (full.startsWith('<!--') || full.startsWith('<?') || full.startsWith('<!')) continue;

        if (match[1]) {
            const closeTag = match[1];
            for (let i = stack.length - 1; i >= 0; i--) {
                if (stack[i].tag === closeTag) {
                    const closed = stack.splice(i, 1)[0];
                    closed.end = match.index + full.length;
                    closed.closeTagStart = match.index;
                    break;
                }
            }
            continue;
        }

        const tag = match[2];
        const rawAttrs = match[3] || '';
        const selfClosing = match[4] === '/';
        const attrs = parseAttributes(rawAttrs);
        const parent = stack[stack.length - 1] || null;
        const childIndex = parent ? parent.children.length : 0;
        const path = parent ? `${parent.path}.${childIndex}` : '0';

        const node = {
            path,
            tag,
            shortTag: tag.split('.').pop(),
            id: stripIdPrefix(attrs['android:id'] || attrs.id),
            attrs,
            children: [],
            start: match.index,
            openTagEnd: match.index + full.length,
            closeTagStart: selfClosing ? match.index + full.length : -1,
            end: selfClosing ? match.index + full.length : -1,
            selfClosing,
            rawAttrsStart: match.index + 1 + tag.length,
            rawAttrsEnd: match.index + 1 + tag.length + rawAttrs.length,
        };

        if (parent) {
            parent.children.push(node);
        } else if (!root) {
            root = node;
        }

        if (!selfClosing) {
            stack.push(node);
        }
    }

    return root;
}

export function findNodeByPath(root, path) {
    if (!root) return null;
    if (root.path === path) return root;
    for (const child of root.children || []) {
        const hit = findNodeByPath(child, path);
        if (hit) return hit;
    }
    return null;
}

export function findNodeById(root, id) {
    const clean = stripIdPrefix(id);
    if (!root || !clean) return null;
    if (root.id === clean) return root;
    for (const child of root.children || []) {
        const hit = findNodeById(child, clean);
        if (hit) return hit;
    }
    return null;
}

export function flattenTree(root, depth = 0, out = []) {
    if (!root) return out;
    out.push({ node: root, depth });
    for (const child of root.children || []) {
        flattenTree(child, depth + 1, out);
    }
    return out;
}

function escapeXmlAttr(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export function setNodeAttr(xml, path, attrName, value) {
    const src = String(xml || '');
    const root = parseXmlTree(src);
    const node = findNodeByPath(root, path);
    if (!node) return src;

    const rawAttrs = src.slice(node.rawAttrsStart, node.rawAttrsEnd);
    const escapedName = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const attrRe = new RegExp(`(\\s+)${escapedName}\\s*=\\s*"[^"]*"`);

    let nextAttrs;
    if (value === null || value === undefined || value === '') {
        nextAttrs = rawAttrs.replace(attrRe, '');
    } else if (attrRe.test(rawAttrs)) {
        nextAttrs = rawAttrs.replace(attrRe, `$1${attrName}="${escapeXmlAttr(value)}"`);
    } else {
        const indentMatch = rawAttrs.match(/\n([ \t]+)/);
        const sep = indentMatch ? `\n${indentMatch[1]}` : ' ';
        nextAttrs = `${rawAttrs}${sep}${attrName}="${escapeXmlAttr(value)}"`;
    }

    return src.slice(0, node.rawAttrsStart) + nextAttrs + src.slice(node.rawAttrsEnd);
}

export function generateUniqueId(xml, baseName) {
    const safeBase = String(baseName || 'view').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'view';
    const existing = new Set();
    const re = /android:id\s*=\s*"@\+?id\/([^"]+)"/g;
    let m;
    while ((m = re.exec(String(xml || ''))) !== null) existing.add(m[1]);
    let idx = 1;
    while (existing.has(`${safeBase}_${idx}`)) idx++;
    return `${safeBase}_${idx}`;
}

export function insertChildWidget(xml, parentPath, snippet) {
    const src = String(xml || '');
    const root = parseXmlTree(src);
    const parent = findNodeByPath(root, parentPath) || root;
    if (!parent) return src;

    const lineStart = src.lastIndexOf('\n', parent.start) + 1;
    const baseIndent = (src.slice(lineStart, parent.start).match(/^[ \t]*/) || [''])[0];
    const childIndent = `${baseIndent}    `;
    const indentedSnippet = String(snippet)
        .trim()
        .split('\n')
        .map((line) => `${childIndent}${line}`)
        .join('\n');

    if (parent.selfClosing) {
        const openTag = src.slice(parent.start, parent.openTagEnd).replace(/\s*\/>$/, '>');
        const expanded = `${openTag}\n${indentedSnippet}\n${baseIndent}</${parent.tag}>`;
        return src.slice(0, parent.start) + expanded + src.slice(parent.end);
    }

    const closeStart = parent.closeTagStart >= 0 ? parent.closeTagStart : parent.end;
    const before = src.slice(0, closeStart);
    const needsLeadNl = !before.endsWith('\n');
    const insertion = `${needsLeadNl ? '\n' : ''}${indentedSnippet}\n${baseIndent}`;
    return before + insertion + src.slice(closeStart);
}

export function deleteNodeByPath(xml, path) {
    if (!path || path === '0') return String(xml || '');
    const src = String(xml || '');
    const root = parseXmlTree(src);
    const node = findNodeByPath(root, path);
    if (!node || node.end < 0) return src;

    let start = node.start;
    let end = node.end;
    const beforeLineStart = src.lastIndexOf('\n', start - 1);
    if (beforeLineStart !== -1 && /^[ \t]*$/.test(src.slice(beforeLineStart + 1, start))) {
        start = beforeLineStart;
    }
    if (src[end] === '\r' && src[end + 1] === '\n') end += 2;
    else if (src[end] === '\n') end += 1;

    return src.slice(0, start) + src.slice(end);
}

export function isContainerTag(tag) {
    const short = String(tag || '').split('.').pop();
    return [
        'LinearLayout', 'RelativeLayout', 'FrameLayout', 'ConstraintLayout',
        'GridLayout', 'CoordinatorLayout', 'AppBarLayout', 'CollapsingToolbarLayout',
        'ScrollView', 'NestedScrollView', 'HorizontalScrollView',
        'CardView', 'MaterialCardView', 'DrawerLayout', 'RadioGroup',
        'ChipGroup', 'TableLayout', 'TableRow', 'TextInputLayout', 'ViewFlipper',
    ].includes(short);
}
