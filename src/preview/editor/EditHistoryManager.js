/**
 * Tracks per-file XML modifications, undo history, and replace backups
 * so editing multiple linked files in a single preview never mixes changes.
 */

export class EditHistoryManager {
    constructor() {
        this._files = new Map();
    }

    _ensure(fileUri, label, baseXml) {
        if (!this._files.has(fileUri)) {
            this._files.set(fileUri, {
                fileUri,
                label: label || String(fileUri).split('/').pop() || 'layout.xml',
                originalXml: baseXml ?? '',
                currentXml: baseXml ?? '',
                undoStack: [],
                replacedBackupXml: null,
                replaced: false,
                editCount: 0,
            });
        }
        return this._files.get(fileUri);
    }

    recordChange(fileUri, label, previousXml, nextXml) {
        if (!fileUri || previousXml === nextXml) return;
        const entry = this._ensure(fileUri, label, previousXml);
        if (entry.undoStack.length > 50) entry.undoStack.shift();
        entry.undoStack.push(entry.currentXml || previousXml);
        entry.currentXml = nextXml;
        entry.replaced = false;
        entry.editCount += 1;
    }

    getEntry(fileUri) {
        return this._files.get(fileUri) || null;
    }

    getCurrentXml(fileUri) {
        return this._files.get(fileUri)?.currentXml ?? null;
    }

    canUndo(fileUri) {
        const entry = this._files.get(fileUri);
        return Boolean(entry && (entry.undoStack.length > 0 || entry.replacedBackupXml !== null));
    }

    undo(fileUri) {
        const entry = this._files.get(fileUri);
        if (!entry || entry.undoStack.length === 0) return null;
        const prev = entry.undoStack.pop();
        entry.currentXml = prev;
        entry.editCount = Math.max(0, entry.editCount - 1);
        if (entry.currentXml === entry.originalXml) {
            entry.editCount = 0;
        }
        return prev;
    }

    markReplaced(fileUri, writtenXml, previousDiskXml) {
        const entry = this._ensure(fileUri, null, previousDiskXml);
        if (entry.replacedBackupXml === null) {
            entry.replacedBackupXml = previousDiskXml;
        }
        entry.currentXml = writtenXml;
        entry.replaced = true;
    }

    undoReplace(fileUri) {
        const entry = this._files.get(fileUri);
        if (!entry || entry.replacedBackupXml === null) return null;
        const backup = entry.replacedBackupXml;
        entry.replacedBackupXml = null;
        entry.replaced = false;
        entry.currentXml = backup;
        return backup;
    }

    getModifiedFiles() {
        const list = [];
        for (const entry of this._files.values()) {
            const isDirty = entry.currentXml !== entry.originalXml || entry.replaced;
            if (isDirty) list.push({ ...entry });
        }
        return list;
    }

    hasModifications() {
        return this.getModifiedFiles().length > 0;
    }

    getDirtyCount() {
        return this.getModifiedFiles().length;
    }

    clear() {
        this._files.clear();
    }
}
