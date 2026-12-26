import { getSettings } from '../services/settings.js';
import { defaultDownloadConfig, getResolvedPaths } from '../services/pathManager.js';
import { DEFAULT_TOOLCHAIN } from './toolchainMatrix.js';
import { shellQuote } from '../generation/bundle/buildScriptHelper.js';
import checksums from './checksums.json';

function lookupChecksum(url, fallbackKey) {
    const entries = Object.entries(checksums || {}).filter(([k]) => !k.startsWith('_'));
    for (const [, entry] of entries) {
        if (entry && entry.url && url && entry.url === url && typeof entry.sha256 === 'string') {
            return entry.sha256.trim().toLowerCase();
        }
    }
    if (fallbackKey && checksums[fallbackKey]?.sha256) {
        return String(checksums[fallbackKey].sha256).trim().toLowerCase();
    }
    return '';
}

export function getSetupScript(logFile, statusFile) {
    const homeDir = window.ANDRO_HOME;
    const settings = getSettings();
    const paths = getResolvedPaths();

    // 1. Download URLs Logic
    let dlConfig = defaultDownloadConfig;
    if (settings.downloadUrls) {
        try {
            dlConfig = { ...defaultDownloadConfig, ...JSON.parse(settings.downloadUrls) };
        } catch (_) {}
    }

    // 2. Dynamic Java Path & Home Calculation
    let javaBin = paths.java.path;
    if (javaBin.startsWith('file://')) javaBin = javaBin.replace('file://', '');

    let javaHome = javaBin;
    if (javaBin.endsWith('/bin/java')) {
        javaHome = javaBin.substring(0, javaBin.length - '/bin/java'.length);
    } else if (javaBin.includes('/bin/')) {
        javaHome = javaBin.split('/bin/')[0];
    }

    // 3. Dynamic Versions (aligned to toolchainMatrix defaults)
    const buildToolsVer = paths.buildTools.version || DEFAULT_TOOLCHAIN.buildTools;
    const platformVer = paths.platform.version || `android-${DEFAULT_TOOLCHAIN.compileSdk}`;
    const gradleVer = paths.gradle.version || DEFAULT_TOOLCHAIN.recommendedGradle;

    // 4. URLs & pinned SHA-256 hashes (S2/S3)
    const sdkUrl = dlConfig.sdkUrl || defaultDownloadConfig.sdkUrl;
    const gradleUrl = dlConfig.gradleUrl || defaultDownloadConfig.gradleUrl;
    const aapt2Url = dlConfig.aapt2Url || defaultDownloadConfig.aapt2Url || '';

    const sdkSha256 = dlConfig.sdkSha256 || lookupChecksum(sdkUrl, 'commandlinetools-linux-11076708_latest.zip');
    const gradleSha256 = dlConfig.gradleSha256 || lookupChecksum(gradleUrl, `gradle-${gradleVer}-bin.zip`);
    const aapt2Sha256 = dlConfig.aapt2Sha256 || lookupChecksum(aapt2Url, 'aapt2-linux-arm64');
    const allowUnverified = settings.allowUnverifiedDownloads === true ? '1' : '0';

    return `#!/bin/sh
set -u

# --- CONFIGURATION ---
LOG=${shellQuote(logFile)}
STATUS=${shellQuote(statusFile)}
HOME_DIR=${shellQuote(homeDir)}
SDK_ROOT=${shellQuote(homeDir)}
GRADLE_DIR="$HOME_DIR/gradle"

# Configurable Versions (Dynamic)
PLATFORM_VERSION=${shellQuote(platformVer)}
BUILD_TOOLS_VERSION=${shellQuote(buildToolsVer)}
GRADLE_VERSION=${shellQuote(gradleVer)}

# Dynamic Java Paths
JAVA_BIN=${shellQuote(javaBin)}
JAVA_HOME_DIR=${shellQuote(javaHome)}

# Dynamic Download URLs & Checksums (S2/S3)
SDK_DOWNLOAD_URL=${shellQuote(sdkUrl)}
SDK_SHA256=${shellQuote(sdkSha256)}
GRADLE_DOWNLOAD_URL=${shellQuote(gradleUrl)}
GRADLE_SHA256=${shellQuote(gradleSha256)}
AAPT2_DOWNLOAD_URL=${shellQuote(aapt2Url)}
AAPT2_SHA256=${shellQuote(aapt2Sha256)}
ALLOW_UNVERIFIED=${shellQuote(allowUnverified)}

# Helper Functions
log() { printf '%s\\n' "$1" >> "$LOG"; }
status() { printf '%s:%s\\n' "$1" "$2" > "$STATUS"; }

# S2: Strict TLS download with mandatory SHA-256 verification (fail closed unless opted in).
fetch_verified() {
    URL="$1"
    OUT="$2"
    EXPECTED_SHA="$3"
    LABEL="$4"

    if [ -z "$URL" ]; then
        log "Error: $LABEL download URL is not configured."
        return 1
    fi

    case "$URL" in
        https://*) ;;
        *)
            log "Error: Refusing non-HTTPS download URL for $LABEL: $URL"
            return 1
            ;;
    esac

    if [ -z "$EXPECTED_SHA" ] && [ "$ALLOW_UNVERIFIED" != "1" ]; then
        log "Error: Missing pinned SHA-256 checksum for $LABEL. Populate src/setup/checksums.json or enable 'Allow unverified setup downloads' in settings."
        return 1
    fi

    TMP_OUT="\${OUT}.tmp"
    rm -f "$TMP_OUT"
    if ! wget -q "$URL" -O "$TMP_OUT" >> "$LOG" 2>&1; then
        rm -f "$TMP_OUT"
        log "Error: TLS download failed for $LABEL."
        return 1
    fi

    if [ ! -s "$TMP_OUT" ]; then
        rm -f "$TMP_OUT"
        log "Error: Downloaded file for $LABEL is empty."
        return 1
    fi

    if [ -n "$EXPECTED_SHA" ]; then
        ACTUAL_SHA=""
        if command -v sha256sum >/dev/null 2>&1; then
            ACTUAL_SHA=$(sha256sum "$TMP_OUT" | awk '{print tolower($1)}')
        elif command -v openssl >/dev/null 2>&1; then
            ACTUAL_SHA=$(openssl dgst -sha256 "$TMP_OUT" | awk '{print tolower($NF)}')
        else
            rm -f "$TMP_OUT"
            log "Error: No SHA-256 tool (sha256sum or openssl) available to verify $LABEL."
            return 1
        fi

        if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
            rm -f "$TMP_OUT"
            log "Error: SHA-256 mismatch for $LABEL (expected $EXPECTED_SHA, got $ACTUAL_SHA)."
            return 1
        fi
        log "Verified SHA-256 for $LABEL."
    else
        log "WARNING: Unverified download explicitly allowed for $LABEL (no pinned SHA-256)."
    fi

    mv -f "$TMP_OUT" "$OUT"
    return 0
}

echo "" > "$LOG"
echo "0:Initializing..." > "$STATUS"

# --- 1. CLEANUP ---
rm -f "$HOME_DIR/gradle.zip" "$HOME_DIR/gradle.zip.tmp"
rm -f "$HOME_DIR/cmdline-tools.zip" "$HOME_DIR/cmdline-tools.zip.tmp"
rm -f "$HOME_DIR/system_deps.mark"

# --- 2. SYSTEM DEPENDENCIES (JAVA CHECK) ---
find_java() {
    if [ -n "$1" ] && [ -x "$1" ]; then echo "$1"; return 0; fi
    for c in \\
        /usr/lib/jvm/java-17-openjdk/bin/java \\
        /usr/lib/jvm/java-21-openjdk/bin/java \\
        /usr/lib/jvm/java-11-openjdk/bin/java \\
        /usr/lib/jvm/default-jvm/bin/java \\
        /usr/bin/java
    do
        if [ -x "$c" ]; then echo "$c"; return 0; fi
    done
    if command -v java >/dev/null 2>&1; then command -v java; return 0; fi
    return 1
}

FOUND_JAVA=$(find_java "$JAVA_BIN" 2>/dev/null || true)

if [ -z "$FOUND_JAVA" ] || [ ! -x "$FOUND_JAVA" ]; then
    status 10 "Installing Java..."
    log "Java binary missing (looked for $JAVA_BIN). Installing openjdk17..."
    apk update >> "$LOG" 2>&1
    apk add --force openjdk17 openjdk17-jdk wget unzip ca-certificates openssl >> "$LOG" 2>&1

    FOUND_JAVA=$(find_java "$JAVA_BIN" 2>/dev/null || true)
    if [ -z "$FOUND_JAVA" ] || [ ! -x "$FOUND_JAVA" ]; then
        log "Error: Java installation failed."
        ls -la /usr/lib/jvm 2>>"$LOG" || true
        status "Error" "Java Install Failed"
        exit 1
    fi
    log "Java installed successfully at $FOUND_JAVA"
else
    log "Java found at $FOUND_JAVA"
fi

JAVA_BIN="$FOUND_JAVA"
case "$JAVA_BIN" in
    */bin/java) JAVA_HOME_DIR=$(echo "$JAVA_BIN" | sed 's|/bin/java$||') ;;
    *) JAVA_HOME_DIR=$(dirname "$JAVA_BIN") ;;
esac

export JAVA_HOME="$JAVA_HOME_DIR"
export PATH="$PATH:$JAVA_HOME/bin:/usr/bin"
log "JAVA_HOME=$JAVA_HOME"

# --- 3. GRADLE SETUP (VERIFIED TLS + SHA-256) ---
if [ ! -f "$GRADLE_DIR/bin/gradle" ]; then
    status 25 "Downloading Gradle..."
    log "Downloading Gradle $GRADLE_VERSION..."
    if fetch_verified "$GRADLE_DOWNLOAD_URL" "$HOME_DIR/gradle.zip" "$GRADLE_SHA256" "Gradle $GRADLE_VERSION"; then
        status 35 "Installing Gradle..."
        unzip -q -o "$HOME_DIR/gradle.zip" -d "$HOME_DIR" >> "$LOG" 2>&1

        if [ -d "$HOME_DIR/gradle-$GRADLE_VERSION" ]; then
            rm -rf "$GRADLE_DIR"
            mv "$HOME_DIR/gradle-$GRADLE_VERSION" "$GRADLE_DIR"
        elif [ -d "$HOME_DIR"/gradle-* ]; then
            log "Warning: Using wildcard match for Gradle directory..."
            rm -rf "$GRADLE_DIR"
            mv "$HOME_DIR"/gradle-* "$GRADLE_DIR"
        fi

        rm -f "$HOME_DIR/gradle.zip"
        chmod +x "$GRADLE_DIR/bin/gradle"
        rm -f /usr/bin/gradle
        ln -s "$GRADLE_DIR/bin/gradle" /usr/bin/gradle
        log "Gradle installed."
    else
        status "Error" "Gradle Verification Failed"
        exit 1
    fi
else
    log "Gradle found."
fi

# --- 4. ANDROID SDK TOOLS (VERIFIED TLS + SHA-256) ---
if [ ! -f "$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" ]; then
    status 45 "Downloading SDK Tools..."
    log "Downloading Command Line Tools..."
    if fetch_verified "$SDK_DOWNLOAD_URL" "$HOME_DIR/cmdline-tools.zip" "$SDK_SHA256" "Android cmdline-tools"; then
        status 55 "Extracting SDK..."
        unzip -q -o "$HOME_DIR/cmdline-tools.zip" -d "$HOME_DIR" >> "$LOG" 2>&1
        mkdir -p "$SDK_ROOT/cmdline-tools/latest"

        if [ -d "$HOME_DIR/cmdline-tools/cmdline-tools" ]; then
            mv "$HOME_DIR/cmdline-tools/cmdline-tools/"* "$SDK_ROOT/cmdline-tools/latest/" >> "$LOG" 2>&1
            rm -rf "$HOME_DIR/cmdline-tools/cmdline-tools"
        elif [ -d "$HOME_DIR/cmdline-tools/bin" ]; then
            mv "$HOME_DIR/cmdline-tools/"* "$SDK_ROOT/cmdline-tools/latest/" >> "$LOG" 2>&1
        fi
        rm -f "$HOME_DIR/cmdline-tools.zip"
        log "SDK Tools installed."
    else
        status "Error" "SDK Verification Failed"
        exit 1
    fi
else
    log "SDK Tools found."
fi

# --- 5. PLATFORMS & BUILD TOOLS ---
export ANDROID_HOME="$SDK_ROOT"
export PATH="$PATH:$SDK_ROOT/cmdline-tools/latest/bin:$GRADLE_DIR/bin"

if ! command -v sdkmanager >/dev/null 2>&1; then
    log "Error: sdkmanager not found."
    status "Error" "SDK Setup Failed"
    exit 1
fi

if [ ! -d "$SDK_ROOT/platforms/$PLATFORM_VERSION" ] || [ ! -d "$SDK_ROOT/build-tools/$BUILD_TOOLS_VERSION" ]; then
    status 70 "Configuring SDK..."
    yes | sdkmanager --licenses --sdk_root="$SDK_ROOT" >> "$LOG" 2>&1

    status 80 "Downloading Platform & Build Tools..."
    log "Installing $PLATFORM_VERSION & Build Tools $BUILD_TOOLS_VERSION..."
    sdkmanager "platforms;$PLATFORM_VERSION" "build-tools;$BUILD_TOOLS_VERSION" --sdk_root="$SDK_ROOT" >> "$LOG" 2>&1
else
    log "Platform $PLATFORM_VERSION and Build Tools $BUILD_TOOLS_VERSION found."
fi

# --- 6. ARM64 AAPT2 PATCHING (PINNED ONLY) ---
AAPT2_PATH="$SDK_ROOT/build-tools/$BUILD_TOOLS_VERSION/aapt2"
if [ -n "$AAPT2_DOWNLOAD_URL" ]; then
    status 90 "Patching AAPT2..."
    log "Downloading pinned ARM64 AAPT2..."
    if fetch_verified "$AAPT2_DOWNLOAD_URL" "$AAPT2_PATH" "$AAPT2_SHA256" "aapt2-linux-arm64"; then
        chmod +x "$AAPT2_PATH"
        log "AAPT2 Patched (ARM64)."
    else
        log "Warning: AAPT2 patch skipped/failed verification."
    fi
else
    log "Skipping AAPT2 override: no pinned aapt2Url configured (S3)."
fi

status 100 "Setup Complete!"
log "Environment is ready."
`;
}