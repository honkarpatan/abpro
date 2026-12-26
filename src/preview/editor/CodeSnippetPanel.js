/**
 * Live XML Code mini-view for the currently selected node inside the editor dock.
 */
export class CodeSnippetPanel {
    constructor() {
        this.el = document.createElement('div');
    }

    render(xml, node) {
        if (!node || !xml) {
            this.el.innerHTML = `<div style="padding:14px 6px;font-size:11px;color:var(--secondary-text-color);">Select a view to inspect its XML.</div>`;
            return this.el;
        }
        const start = Number.isFinite(node.start) ? node.start : 0;
        const end = Number.isFinite(node.end) && node.end > start ? node.end : xml.length;
        const snippet = xml.slice(start, Math.min(end, start + 3500));
        const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

        this.el.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;">
                <span style="font-size:10px;color:var(--secondary-text-color);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(node.shortTag)}${node.id ? ` (@id/${esc(node.id)})` : ''}</span>
                <button type="button" class="xhlp-ed-btn" data-copy-node style="font-size:10px;padding:2px 8px;flex-shrink:0;">Copy</button>
            </div>
            <pre class="xhlp-code-box">${esc(snippet)}${end - start > 3500 ? '\n…' : ''}</pre>
        `;
        const btn = this.el.querySelector('[data-copy-node]');
        if (btn) {
            btn.onclick = async () => {
                try {
                    await navigator.clipboard.writeText(xml.slice(start, end));
                    window.toast?.('Node XML copied', 1400);
                } catch (_) {
                    window.toast?.('Copy failed', 1400);
                }
            };
        }
        return this.el;
    }
}
