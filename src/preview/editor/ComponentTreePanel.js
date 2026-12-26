/**
 * Interactive hierarchical Component Tree panel for ABP visual editor.
 */
import { flattenTree } from './XmlAstMutator.js';

export class ComponentTreePanel {
    constructor({ onSelectNode, onDeleteNode }) {
        this.onSelectNode = onSelectNode;
        this.onDeleteNode = onDeleteNode;
        this.el = document.createElement('div');
    }

    render(treeRoot, selectedPath) {
        if (!treeRoot) {
            this.el.innerHTML = `<div style="padding:12px 4px;color:var(--secondary-text-color);">No XML tree parsed</div>`;
            return this.el;
        }

        const flat = flattenTree(treeRoot);
        const rowsHtml = flat.map(({ node, depth }) => {
            const isSel = node.path === selectedPath;
            const pad = Math.min(depth * 12, 84);
            const idPart = node.id ? `<span class="xhlp-ed-tree-id">@id/${node.id}</span>` : '';
            const canDelete = node.path !== '0';
            return `
                <div class="xhlp-ed-tree-row ${isSel ? 'selected' : ''}" data-path="${node.path}" style="padding-left:${pad + 6}px;">
                    <span style="font-weight:${node.children.length ? '600' : '400'};white-space:nowrap;">${node.shortTag}</span>
                    ${idPart}
                    ${canDelete ? `<button type="button" class="xhlp-ed-icon-btn" data-del-path="${node.path}" aria-label="Delete ${node.shortTag}" title="Delete node" style="margin-left:auto;font-size:11px;color:var(--secondary-text-color);">×</button>` : ''}
                </div>
            `;
        }).join('');

        this.el.innerHTML = rowsHtml;

        this.el.querySelectorAll('.xhlp-ed-tree-row').forEach((row) => {
            row.onclick = (e) => {
                if (e.target.closest('[data-del-path]')) return;
                this.onSelectNode?.(row.dataset.path);
            };
        });

        this.el.querySelectorAll('[data-del-path]').forEach((btn) => {
            btn.onclick = (e) => {
                e.stopPropagation();
                this.onDeleteNode?.(btn.dataset.delPath);
            };
        });

        return this.el;
    }
}
