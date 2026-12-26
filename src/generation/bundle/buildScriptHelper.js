/**
 * B1, B4, S8: Safe POSIX build runner helpers.
 * - Eliminates raw string interpolation into shell scripts.
 * - Wipes stale build outputs before running Gradle.
 * - Preserves Gradle exit code (no pipe-to-tee exit masking).
 * - Verifies artifact mtime >= build start timestamp (BusyBox-safe).
 * - Emits a single machine-readable XHLP_RESULT line.
 */

export function shellQuote(value) {
  const s = String(value ?? '');
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

export function normalizePosixPath(value) {
  return String(value ?? '')
    .replace(/^file:\/\//, '')
    .replace(/[\r\n\0]/g, '')
    .trim();
}

export function isValidBuildVariant(variant) {
  return variant === 'debug' || variant === 'release';
}

export function isValidBuildFormat(format) {
  return format === 'apk' || format === 'aab';
}

/**
 * Static POSIX script written once and invoked strictly with positional args:
 *   $1 projectRoot
 *   $2 androHome
 *   $3 javaHome
 *   $4 gradleHome
 *   $5 aapt2Path
 *   $6 logFile
 *   $7 gradleTask
 *   $8 format (apk|aab)
 *   $9 variant (debug|release)
 */
export const STATIC_BUILD_SCRIPT = `#!/bin/sh
set -u

PROJECT_ROOT="$1"
ANDRO_HOME="$2"
JAVA_HOME="$3"
GRADLE_HOME="$4"
AAPT2_PATH="$5"
LOG_FILE="$6"
GRADLE_TASK="$7"
FORMAT="$8"
VARIANT="$9"

LOG_DIR=$(dirname "$LOG_FILE")
mkdir -p "$LOG_DIR" || exit 1
: > "$LOG_FILE"

print_log() {
  printf '%s\\n' "$1" >> "$LOG_FILE"
  printf '%s\\n' "$1"
}

print_log "--- Build Started ---"
print_log "Mode: $FORMAT ($VARIANT)"
print_log "Project: $PROJECT_ROOT"
print_log "Task: $GRADLE_TASK"

export ANDROID_HOME="$ANDRO_HOME"
export JAVA_HOME="$JAVA_HOME"
export GRADLE_HOME="$GRADLE_HOME"
export PATH="$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$GRADLE_HOME/bin:$JAVA_HOME/bin:/usr/bin"
export JAVA_TOOL_OPTIONS="-Dfile.encoding=UTF-8 -Dorg.gradle.native=false -Dorg.gradle.vfs.watch=false"

if [ -f "$AAPT2_PATH" ]; then
  chmod +x "$AAPT2_PATH" 2>/dev/null || true
else
  print_log "Warning: AAPT2 not found at $AAPT2_PATH"
fi

if ! cd "$PROJECT_ROOT"; then
  print_log "BUILD_FAILED (Project directory not accessible)"
  print_log "XHLP_RESULT status=FAILED rc=2 reason=bad_project_dir path="
  exit 2
fi

# B1: Clear stale outputs so an old APK/AAB can never masquerade as a new build.
rm -rf ./app/build/outputs/apk ./app/build/outputs/bundle ./build/outputs/apk ./build/outputs/bundle 2>/dev/null || true

START_EPOCH=$(date +%s 2>/dev/null || echo 0)
START_MARKER="$LOG_DIR/.build_start_marker"
: > "$START_MARKER" 2>/dev/null || true

# B1: Preserve real Gradle exit code without piping directly into tee.
print_log "Running Gradle..."
if [ -f "./gradlew" ]; then
  sh ./gradlew "$GRADLE_TASK" --no-daemon --stacktrace >> "$LOG_FILE" 2>&1
  RC=$?
else
  gradle "$GRADLE_TASK" --no-daemon --stacktrace >> "$LOG_FILE" 2>&1
  RC=$?
fi

print_log "GRADLE_EXIT_CODE=$RC"

FOUND=""
if [ "$RC" -eq 0 ]; then
  if [ "$FORMAT" = "aab" ]; then
    FOUND=$(find "$PROJECT_ROOT/app/build/outputs/bundle" "$PROJECT_ROOT/build/outputs/bundle" -type f -name "*.aab" 2>/dev/null | grep -i "$VARIANT" | head -n 1 || true)
  else
    FOUND=$(find "$PROJECT_ROOT/app/build/outputs/apk" "$PROJECT_ROOT/build/outputs/apk" -type f -name "*.apk" 2>/dev/null | grep -v "unaligned" | grep -i "$VARIANT" | head -n 1 || true)
  fi
fi

# B1: Verify artifact freshness against build start marker/epoch.
FRESH=0
if [ -n "$FOUND" ] && [ -f "$FOUND" ]; then
  MTIME=$(stat -c %Y "$FOUND" 2>/dev/null || echo 0)
  if [ "$MTIME" -ge "$START_EPOCH" ] 2>/dev/null && [ "$START_EPOCH" -gt 0 ] 2>/dev/null; then
    FRESH=1
  elif [ -f "$START_MARKER" ] && [ "$FOUND" -nt "$START_MARKER" ]; then
    FRESH=1
  elif [ "$START_EPOCH" -eq 0 ]; then
    # Neither stat -c %Y nor timestamp comparison supported; directory was wiped above.
    FRESH=1
  fi
fi
rm -f "$START_MARKER" 2>/dev/null || true

if [ "$RC" -eq 0 ] && [ -n "$FOUND" ] && [ "$FRESH" -eq 1 ]; then
  print_log "APK_FOUND_AT: $FOUND"
  print_log "BUILD_SUCCESS"
  print_log "XHLP_RESULT status=SUCCESS rc=0 path=$FOUND"
elif [ "$RC" -ne 0 ]; then
  print_log "BUILD_FAILED (Gradle exited with code $RC)"
  print_log "XHLP_RESULT status=FAILED rc=$RC reason=gradle_error path="
else
  print_log "BUILD_FAILED (Fresh output artifact not found)"
  print_log "XHLP_RESULT status=FAILED rc=1 reason=missing_fresh_artifact path="
fi
print_log "--- Process Finished ---"
exit "$RC"
`;

export function buildInvocationCommand(wrapperScriptPath, args) {
  const safeWrapper = shellQuote(normalizePosixPath(wrapperScriptPath));
  const safeArgs = [
    args.projectRoot,
    args.androHome,
    args.javaHome,
    args.gradleHome,
    args.aapt2Path,
    args.logFile,
    args.gradleTask,
    args.format,
    args.variant,
  ].map((a) => shellQuote(normalizePosixPath(a)));
  return `sh ${safeWrapper} ${safeArgs.join(' ')}`;
}

export function parseXhlpResult(logContent) {
  const text = String(logContent || '');
  const lines = text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line.startsWith('XHLP_RESULT ')) continue;
    const statusMatch = line.match(/\bstatus=(SUCCESS|FAILED)\b/);
    const rcMatch = line.match(/\brc=(-?\d+)\b/);
    const reasonMatch = line.match(/\breason=([^\s]+)/);
    const pathMatch = line.match(/\bpath=(.*)$/);
    return {
      found: true,
      status: statusMatch ? statusMatch[1] : 'FAILED',
      rc: rcMatch ? parseInt(rcMatch[1], 10) : -1,
      reason: reasonMatch ? reasonMatch[1] : null,
      path: pathMatch ? pathMatch[1].trim() : '',
    };
  }
  return { found: false, status: null, rc: null, reason: null, path: '' };
}

/**
 * Byte-safe/UTF-16-safe incremental tail reader helper for build logs.
 * Resets cleanly if log file is truncated/recreated between builds.
 */
export function computeLogChunk(content, lastLength) {
  const str = String(content || '');
  if (str.length < lastLength) {
    return { chunk: str, nextLength: str.length, reset: true };
  }
  if (str.length === lastLength) {
    return { chunk: '', nextLength: lastLength, reset: false };
  }
  return { chunk: str.slice(lastLength), nextLength: str.length, reset: false };
}
