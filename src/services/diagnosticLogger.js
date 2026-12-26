/**
 * OP1: Production-safe diagnostic ring-buffer logger with secret redaction.
 * Replaces blanket terser `drop_console: true` so failures remain debuggable
 * without spamming the console or leaking tokens/passwords.
 */

const DEFAULT_CAPACITY = 200;

const SECRET_PATTERNS = [
  /(gh[pousr]_[A-Za-z0-9_]{12,})/g,
  /(github_pat_[A-Za-z0-9_]{12,})/g,
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /(--?(?:ks-pass|key-pass|storepass|keypass)\s+(?:pass:)?)\S+/gi,
  /(password|storepass|keypass|aliaspass|token|authorization|secret)(\s*[:=]\s*["']?)(?!REDACTED\b)[^\s"',&]+/gi,
];

export function redactSecrets(input) {
  let text = typeof input === 'string' ? input : String(input ?? '');
  text = text.replace(SECRET_PATTERNS[0], 'gh*_REDACTED');
  text = text.replace(SECRET_PATTERNS[1], 'github_pat_REDACTED');
  text = text.replace(SECRET_PATTERNS[2], '$1REDACTED');
  text = text.replace(SECRET_PATTERNS[3], '$1REDACTED');
  text = text.replace(SECRET_PATTERNS[4], '$1$2REDACTED');
  return text;
}

function serializeArg(arg) {
  if (arg instanceof Error) {
    return `${arg.name}: ${arg.message}`;
  }
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch (_) {
    return String(arg);
  }
}

export class DiagnosticLogger {
  constructor(capacity = DEFAULT_CAPACITY) {
    this.capacity = capacity;
    this.entries = [];
  }

  _record(level, tag, args) {
    const rawMsg = args.map(serializeArg).join(' ');
    const entry = {
      ts: new Date().toISOString(),
      level,
      tag: String(tag || 'ABP'),
      message: redactSecrets(rawMsg),
    };
    this.entries.push(entry);
    if (this.entries.length > this.capacity) {
      this.entries.splice(0, this.entries.length - this.capacity);
    }
    return entry;
  }

  debug(tag, ...args) {
    return this._record('D', tag, args);
  }

  info(tag, ...args) {
    return this._record('I', tag, args);
  }

  warn(tag, ...args) {
    const entry = this._record('W', tag, args);
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[${entry.tag}] ${entry.message}`);
    }
    return entry;
  }

  error(tag, ...args) {
    const entry = this._record('E', tag, args);
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error(`[${entry.tag}] ${entry.message}`);
    }
    return entry;
  }

  getEntries(levelFilter = null) {
    if (!levelFilter) return [...this.entries];
    return this.entries.filter((e) => e.level === levelFilter);
  }

  clear() {
    this.entries.length = 0;
  }

  formatReport() {
    return this.entries
      .map((e) => `${e.ts} ${e.level}/${e.tag}: ${e.message}`)
      .join('\n');
  }

  async copyDiagnostics() {
    const text = this.formatReport();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true, length: this.entries.length };
    }
    return { ok: false, length: this.entries.length, text };
  }
}

export const diagnosticLogger = new DiagnosticLogger();
