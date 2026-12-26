/**
 * Modal shown on "Copy XML" when one or more linked XML files were modified.
 * Lists each modified file with Copy, Replace (direct file write), and instant Undo.
 * Mounts inside the EditorFile Shadow DOM host so editorStyles & Acode theme vars apply.
 */

function escapeHtmlText(str) {
    return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function copyTextSafe(text) {
    if (navigator.clipboard?.writeText) {
        try { await navigator.clipboard.writeText(text); return true; } catch (_) {}
    }
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand?.('copy');
        ta.remove();
        return Boolean(ok);
    } catch (_) {
        return false;
    }
}

export function openCopyReplaceModal({ historyManager, host = null, onWriteFile, onUndoReplace }) {
    const mountTarget = host || document.body;
    mountTarget.querySelector?.('.xhlp-modal-backdrop')?.remove();
    document.querySelector('.xhlp-modal-backdrop')?.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'xhlp-modal-backdrop';
    backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.58);z-index:20000;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;';

    const closeModal = () => {
        backdrop.remove();
        document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', onKey);

    const renderBody = () => {
        const files = historyManager.getModifiedFiles();
        const rowsHtml = files.length === 0
            ? `<div style="padding:16px;color:var(--secondary-text-color,#94a3b8);">No modified XML files yet.</div>`
            : files.map((f) => `
                <div class="xhlp-modal-row" data-uri="${escapeHtmlText(f.fileUri)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid var(--border-color,rgba(255,255,255,0.12));">
                    <div style="min-width:0;flex:1;">
                        <div style="font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtmlText(f.label)}</div>
                        <div style="font-size:10px;color:var(--secondary-text-color,#94a3b8);">${f.replaced ? 'Replaced in file' : `${f.editCount} edit${f.editCount === 1 ? '' : 's'}`}</div>
                    </div>
                    <div style="display:flex;gap:6px;flex-shrink:0;">
                        <button type="button" class="xhlp-ed-btn" data-act="copy">Copy</button>
                        ${f.replaced && f.replacedBackupXml !== null
                            ? `<button type="button" class="xhlp-ed-btn" data-act="undo-replace">Undo</button>`
                            : `<button type="button" class="xhlp-ed-btn primary" data-act="replace">Replace</button>`}
                    </div>
                </div>
            `).join('');

        backdrop.innerHTML = `
            <div class="xhlp-modal" role="dialog" aria-modal="true" aria-label="Modified XML Files" style="width:100%;max-width:460px;background:var(--popup-background-color,var(--secondary-color,#1e2128));color:var(--popup-text-color,var(--primary-text-color,#f3f4f6));border:1px solid var(--popup-border-color,var(--border-color,rgba(255,255,255,0.14)));border-radius:8px;box-shadow:0 12px 36px rgba(0,0,0,0.45);overflow:hidden;">
                <div class="xhlp-ed-head">
                    <span>Modified XML Files (${files.length})</span>
                    <button type="button" class="xhlp-ed-icon-btn" data-act="close" aria-label="Close">×</button>
                </div>
                <div style="max-height:60vh;overflow-y:auto;">${rowsHtml}</div>
                <div style="padding:8px 12px;display:flex;justify-content:flex-end;background:var(--primary-color,rgba(255,255,255,0.04));">
                    <button type="button" class="xhlp-ed-btn" data-act="close">Done</button>
                </div>
            </div>
        `;

        backdrop.querySelectorAll('[data-act="close"]').forEach((btn) => { btn.onclick = closeModal; });

        backdrop.querySelectorAll('.xhlp-modal-row').forEach((row) => {
            const uri = row.dataset.uri;
            const entry = historyManager.getEntry(uri);
            if (!entry) return;

            const copyBtn = row.querySelector('[data-act="copy"]');
            if (copyBtn) {
                copyBtn.onclick = async () => {
                    const ok = await copyTextSafe(entry.currentXml);
                    window.toast?.(ok ? `Copied ${entry.label}` : 'Copy failed', 1800);
                };
            }

            const replaceBtn = row.querySelector('[data-act="replace"]');
            if (replaceBtn) {
                replaceBtn.onclick = async () => {
                    const prevDisk = await onWriteFile?.(uri, entry.currentXml);
                    if (prevDisk !== false) {
                        historyManager.markReplaced(uri, entry.currentXml, typeof prevDisk === 'string' ? prevDisk : entry.originalXml);
                        window.toast?.(`Replaced ${entry.label}`, 1800);
                        renderBody();
                    }
                };
            }

            const undoBtn = row.querySelector('[data-act="undo-replace"]');
            if (undoBtn) {
                undoBtn.onclick = async () => {
                    const restored = historyManager.undoReplace(uri);
                    if (restored !== null) {
                        await onUndoReplace?.(uri, restored);
                        window.toast?.(`Restored ${entry.label}`, 1800);
                        renderBody();
                    }
                };
            }
        });
    };

    backdrop.onclick = (e) => { if (e.target === backdrop) closeModal(); };
    renderBody();
    mountTarget.appendChild(backdrop);
}

