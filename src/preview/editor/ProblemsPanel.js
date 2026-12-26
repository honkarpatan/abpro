/**
 * Live Problems / Lint tab powered by `xhlp/editor` lintLayoutXml.
 * Tap any issue to select/highlight the offending view; offers quick-fix for ScrollView > 1 child.
 */
import { lintLayoutXml } from 'xhlp/editor';

export class ProblemsPanel {
    constructor({ onSelectPath, onQuickFix }) {
        this.onSelectPath = onSelectPath;
        this.onQuickFix = onQuickFix;
        this.el = document.createElement('div');
    }

    render(xml) {
        const issues = lintLayoutXml(xml);
        if (issues.length === 0) {
            this.el.innerHTML = `<div style="padding:14px 6px;font-size:11px;color:var(--secondary-text-color);">No layout issues found.</div>`;
            return this.el;
        }
        const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        this.el.innerHTML = issues.map((it, idx) => `
            <div class="xhlp-prob-row ${it.severity}">
                <button type="button" class="xhlp-prob-btn" data-idx="${idx}">
                    <span class="xhlp-prob-dot">${it.severity === 'error' ? '●' : '▲'}</span>
                    <span>${esc(it.message)}</span>
                </button>
                ${it.quickFix ? `<button type="button" class="xhlp-ed-btn" data-fix="${idx}" style="font-size:10px;padding:2px 6px;flex-shrink:0;">Wrap</button>` : ''}
            </div>
        `).join('');

        this.el.querySelectorAll('[data-idx]').forEach((btn) => {
            btn.onclick = () => {
                const it = issues[Number(btn.dataset.idx)];
                if (it?.path) this.onSelectPath?.(it.path);
            };
        });
        this.el.querySelectorAll('[data-fix]').forEach((btn) => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const it = issues[Number(btn.dataset.fix)];
                if (it) this.onQuickFix?.(it);
            };
        });
        return this.el;
    }
}
