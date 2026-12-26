/**
 * P1: Structured compiler/build problems parser for Gradle, javac, kotlinc, and aapt2.
 * Extracts actionable { tool, severity, file, line, column, message } items.
 */

const KOTLIN_RE = /^([ew]):\s+(?:file:\/\/)?(.+?):(\d+):(\d+)\s+(.+)$/;
const JAVAC_RE = /^(.+?\.java):(\d+):\s+(error|warning):\s+(.+)$/i;
const AAPT2_RE = /^(?:ERROR:\s*)?(.+?\.xml):(\d+)(?::(\d+))?:\s*(?:AAPT:\s*)?(error|warning):\s*(.+)$/i;
const GRADLE_LINE_RE = /^>\s+(Task\s+\S+\s+FAILED|Could not resolve\s+.+|Execution failed for task\s+'[^']+'\.?.*)$/;
const GRADLE_LOC_RE = /^Build file\s+'(.+?)'\s+line:\s+(\d+)/i;

export function parseBuildProblems(logText, maxItems = 100) {
  const lines = String(logText || '').split(/\r?\n/);
  const problems = [];
  const seen = new Set();

  const push = (item) => {
    if (problems.length >= maxItems) return;
    const key = `${item.tool}|${item.file}|${item.line}|${item.column}|${item.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    problems.push(item);
  };

  let pendingGradleFile = null;
  let pendingGradleLine = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // 1. Kotlin compiler (e:/w: file:///.../Foo.kt:12:5 msg)
    const km = line.match(KOTLIN_RE);
    if (km) {
      push({
        tool: 'kotlinc',
        severity: km[1] === 'e' ? 'error' : 'warning',
        file: km[2],
        line: parseInt(km[3], 10),
        column: parseInt(km[4], 10),
        message: km[5].trim(),
      });
      continue;
    }

    // 2. javac (.../Foo.java:42: error: cannot find symbol)
    const jm = line.match(JAVAC_RE);
    if (jm) {
      push({
        tool: 'javac',
        severity: jm[3].toLowerCase() === 'error' ? 'error' : 'warning',
        file: jm[1],
        line: parseInt(jm[2], 10),
        column: 1,
        message: jm[4].trim(),
      });
      continue;
    }

    // 3. aapt2 (.../activity_main.xml:15: AAPT: error: ...)
    const am = line.match(AAPT2_RE);
    if (am) {
      push({
        tool: 'aapt2',
        severity: am[4].toLowerCase() === 'error' ? 'error' : 'warning',
        file: am[1],
        line: parseInt(am[2], 10),
        column: am[3] ? parseInt(am[3], 10) : 1,
        message: am[5].trim(),
      });
      continue;
    }

    // 4. Gradle build file location line
    const locm = line.match(GRADLE_LOC_RE);
    if (locm) {
      pendingGradleFile = locm[1];
      pendingGradleLine = parseInt(locm[2], 10);
      continue;
    }

    // 5. Gradle summary error line
    const gm = line.match(GRADLE_LINE_RE);
    if (gm) {
      push({
        tool: 'gradle',
        severity: 'error',
        file: pendingGradleFile || '',
        line: pendingGradleLine || 0,
        column: 0,
        message: gm[1].trim(),
      });
      pendingGradleFile = null;
      pendingGradleLine = null;
    }
  }

  return problems;
}

export function summarizeProblems(problems) {
  const list = Array.isArray(problems) ? problems : [];
  let errors = 0;
  let warnings = 0;
  for (const p of list) {
    if (p.severity === 'error') errors++;
    else warnings++;
  }
  return { total: list.length, errors, warnings };
}
