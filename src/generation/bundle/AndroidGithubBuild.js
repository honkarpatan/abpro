/**
 * GitHub Actions Android build — AGP/Gradle/JDK smart detection, protected workflows,
 * incremental git-blob sync, encrypted release signing, and error classification.
 */
import { getSettings } from '../../services/settings.js';
import { BuildUI } from './buildUI.js';
import { Modal } from '../../reusable/Modal.js';
import {
  ensureProjectGithubConfig,
  writeProjectGithubConfig,
  projectLeafName,
  sanitizeRepoName,
  randomRepoSuffix,
  makeProjectId,
} from './projectGithubConfig.js';
import {
  resolveAndroidProjectRoot,
  detectApplicationModule,
  detectAgpVersion,
  detectWrapperInfo,
  parseBuildGradleHints,
  resolveCiEnvironment,
  classifyBuildError,
  applyJavaTargetToGradle,
} from './androidProjectInspector.js';
import { sealSecretValue, bytesToBase64 } from './githubSecretsCrypto.js';

const fs = acode.require('fs');

const DEFAULT_WF_PATH = '.github/workflows/xhlp-android-build.yml';
const MAX_SYNC_FILES = 5000;
const MAX_TEXT_BYTES = 1000000;
const MAX_BINARY_BYTES = 15000000;

function ghHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function gh(token, path, opts = {}, retries = 2) {
  let attempt = 0;
  while (true) {
    const res = await fetch(`https://api.github.com${path}`, {
      ...opts,
      headers: { ...ghHeaders(token), ...(opts.headers || {}) },
    });
    const text = await res.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch (_) {
      body = text;
    }
    if ((res.status === 429 || (res.status === 403 && /rate limit|secondary/i.test(text))) && attempt < retries) {
      attempt++;
      const retryAfter = parseInt(res.headers.get('retry-after') || '0', 10);
      const waitMs = Math.min(15000, Math.max(1500, (retryAfter || attempt * 2) * 1000));
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    if (!res.ok) {
      const msg = (body && body.message) || text || res.statusText;
      throw new Error(`GitHub ${res.status}: ${msg}`);
    }
    return body;
  }
}

/** Deterministic fast 32-bit FNV-1a hex hash for workflow stamp verification */
export function computeWorkflowHash(bodyText) {
  const norm = String(bodyText || '').replace(/\r\n/g, '\n').trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (ch + i) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function parseWorkflowStamp(ymlText) {
  const norm = String(ymlText || '').replace(/\r\n/g, '\n');
  const firstNl = norm.indexOf('\n');
  const firstLine = (firstNl === -1 ? norm : norm.slice(0, firstNl)).trim();
  const m = firstLine.match(/^#\s*xhlp-generated\s+sha=([a-f0-9]+)(?:\s+template=(\S+))?/i);
  if (!m) {
    return { isStamped: false, matches: false, sha: null, template: null };
  }
  const body = firstNl === -1 ? '' : norm.slice(firstNl + 1);
  const actualSha = computeWorkflowHash(body);
  return {
    isStamped: true,
    matches: actualSha === m[1].toLowerCase(),
    sha: m[1].toLowerCase(),
    actualSha,
    template: m[2] || null,
  };
}

export function parseWorkflowDispatchInputs(ymlText) {
  const norm = String(ymlText || '').replace(/\r\n/g, '\n');
  const hasDispatch = /(^|\n)\s*workflow_dispatch\s*:/m.test(norm);
  const lines = norm.split('\n');
  let inDispatch = false;
  let dispatchIndent = -1;
  let inInputs = false;
  let inputsIndent = -1;
  let inputKeyIndent = -1;
  const declared = new Set();

  for (const line of lines) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const indent = line.search(/\S/);
    const trimmed = line.trim();

    if (!inDispatch) {
      if (/^workflow_dispatch\s*:/.test(trimmed)) {
        inDispatch = true;
        dispatchIndent = indent;
      }
      continue;
    }

    if (indent <= dispatchIndent) {
      break;
    }

    if (!inInputs) {
      if (/^inputs\s*:/.test(trimmed)) {
        inInputs = true;
        inputsIndent = indent;
      }
      continue;
    }

    if (indent <= inputsIndent) {
      break;
    }

    if (inputKeyIndent === -1) {
      inputKeyIndent = indent;
    }
    if (indent === inputKeyIndent) {
      const keyMatch = trimmed.match(/^([A-Za-z0-9_-]+)\s*:/);
      if (keyMatch) {
        declared.add(keyMatch[1]);
      }
    }
  }

  return { hasDispatch, declared };
}

/** Read minSdk / targetSdk / compileSdk / AGP / Gradle / CI JDK hints from Android project */
export async function readAndroidBuildHints(projectRootUrl) {
  const hints = {
    compileSdk: '34',
    minSdk: '24',
    targetSdk: '34',
    versionCode: '1',
    versionName: '1.0',
    javaSourceVersion: '17',
    javaVersion: '17', // CI JDK version (kept >= AGP minJdk)
    ciJdkVersion: '17',
    agpVersion: null,
    wrapperGradleVersion: null,
    gradleVersion: '8.9',
    gradleSource: 'default',
    buildToolsVersion: '34.0.0',
    moduleName: 'app',
    hasFullWrapper: false,
    warnings: [],
    _gradleRel: null,
    _gradleUrl: null,
  };
  try {
    const mod = await detectApplicationModule(fs, projectRootUrl);
    hints.moduleName = mod.moduleName || 'app';
    hints._gradleRel = mod.gradleRel;
    hints._gradleUrl = mod.gradleUrl;

    if (mod.gradleText) {
      const parsed = parseBuildGradleHints(mod.gradleText);
      if (parsed.compileSdk) hints.compileSdk = parsed.compileSdk;
      if (parsed.minSdk) hints.minSdk = parsed.minSdk;
      if (parsed.targetSdk) hints.targetSdk = parsed.targetSdk;
      if (parsed.versionCode) hints.versionCode = parsed.versionCode;
      if (parsed.versionName) hints.versionName = parsed.versionName;
      if (parsed.javaSourceVersion) hints.javaSourceVersion = parsed.javaSourceVersion;
    }

    const agpVersion = await detectAgpVersion(fs, projectRootUrl, mod.gradleText ? [mod.gradleText] : []);
    const wrapper = await detectWrapperInfo(fs, projectRootUrl);
    hints.agpVersion = agpVersion;
    hints.wrapperGradleVersion = wrapper.wrapperGradleVersion;
    hints.hasFullWrapper = wrapper.hasFullWrapper;

    let preferredCiJdk = null;
    try {
      const sj = (getSettings().androidSdkJava || '').trim();
      if (/^(8|11|17|21)$/.test(sj)) preferredCiJdk = sj;
    } catch (_) {}

    const resolved = resolveCiEnvironment({
      agpVersion,
      wrapperGradleVersion: wrapper.wrapperGradleVersion,
      javaSourceVersion: hints.javaSourceVersion,
      preferredCiJdk,
      compileSdk: hints.compileSdk,
    });

    hints.gradleVersion = resolved.gradleVersion;
    hints.gradleSource = resolved.gradleSource;
    hints.ciJdkVersion = resolved.ciJdkVersion;
    hints.javaVersion = resolved.ciJdkVersion;
    hints.buildToolsVersion = resolved.buildToolsVersion;
    hints.warnings = resolved.warnings || [];
  } catch (_) {}
  return hints;
}

/** Write SDK / version fields back into the module build.gradle(.kts) */
export async function applyAndroidBuildHints(projectRootUrl, hints) {
  if (!hints) return false;
  const root = String(projectRootUrl || '').replace(/\/+$/, '');
  let url = hints._gradleUrl;
  let rel = hints._gradleRel;
  if (!url) {
    const mod = await detectApplicationModule(fs, projectRootUrl);
    url = mod.gradleUrl;
    rel = mod.gradleRel;
  }
  if (!url) return false;

  let text = String(await fs(url).readFile('utf-8'));
  const isKts = /\.kts$/i.test(rel || url);
  const replNum = (key, val) => {
    if (val == null || val === '') return;
    if (key === 'compileSdk' && /compileSdk\s*\{\s*version\s*=\s*release\s*\(\s*\d+\s*\)/.test(text)) {
      text = text.replace(
        /(compileSdk\s*\{\s*version\s*=\s*release\s*\()\s*\d+(\s*\))/,
        `$1${String(val)}$2`
      );
      return;
    }
    const re = new RegExp(key + '\\s*[=:]?\\s*\\d+');
    if (re.test(text)) {
      text = text.replace(re, key + (isKts ? ' = ' : ' ') + String(val));
    }
  };
  const replStr = (key, val) => {
    if (val == null || val === '') return;
    const re = new RegExp(key + "\\s*[=:]?\\s*['\"][^'\"]*['\"]");
    if (re.test(text)) {
      text = text.replace(re, key + (isKts ? ' = "' : ' "') + String(val) + (isKts ? '"' : '"'));
    }
  };
  replNum('compileSdk', hints.compileSdk);
  replNum('compileSdkVersion', hints.compileSdk);
  replNum('minSdk', hints.minSdk);
  replNum('minSdkVersion', hints.minSdk);
  replNum('targetSdk', hints.targetSdk);
  replNum('targetSdkVersion', hints.targetSdk);
  replNum('versionCode', hints.versionCode);
  replStr('versionName', hints.versionName);

  // Normalize Java/Kotlin JVM targets (maps Java 8 -> VERSION_1_8 and jvmTarget '1.8', never '8')
  text = applyJavaTargetToGradle(text, hints.javaSourceVersion, isKts);

  await fs(url).writeFile(text);
  return true;
}

/** Read viewBinding / multiDex / minify / applicationId from module gradle */
export async function readAndroidFeatureHints(projectRootUrl) {
  const feats = {
    applicationId: '',
    namespace: '',
    viewBinding: false,
    dataBinding: false,
    multiDexEnabled: false,
    minifyEnabled: false,
    _gradleUrl: null,
    _gradleRel: null,
  };
  try {
    const mod = await detectApplicationModule(fs, projectRootUrl);
    if (mod && mod.gradleText) {
      const text = mod.gradleText;
      const appId = text.match(/applicationId\s*[=:]?\s*['"]([^'"]+)['"]/);
      const ns = text.match(/namespace\s*[=:]?\s*['"]([^'"]+)['"]/);
      if (appId) feats.applicationId = appId[1];
      if (ns) feats.namespace = ns[1];
      feats.viewBinding = /viewBinding\s*[=:]?\s*true/.test(text);
      feats.dataBinding = /dataBinding\s*[=:]?\s*true/.test(text);
      feats.multiDexEnabled = /multiDexEnabled\s*[=:]?\s*true/.test(text);
      const relBlock = text.match(/buildTypes\s*\{[\s\S]*?release\s*\{([\s\S]*?)\}/);
      if (relBlock && /minifyEnabled\s*[=:]?\s*true/.test(relBlock[1])) {
        feats.minifyEnabled = true;
      }
      feats._gradleUrl = mod.gradleUrl;
      feats._gradleRel = mod.gradleRel;
    }
  } catch (_) {}
  return feats;
}

/** Write feature toggles into module build.gradle(.kts) */
export async function applyAndroidFeatureHints(projectRootUrl, feats) {
  if (!feats) return false;
  let url = feats._gradleUrl;
  let rel = feats._gradleRel;
  if (!url) {
    const mod = await detectApplicationModule(fs, projectRootUrl);
    url = mod.gradleUrl;
    rel = mod.gradleRel;
  }
  if (!url) return false;
  let text = String(await fs(url).readFile('utf-8'));
  const isKts = /\.kts$/i.test(rel || url);
  const eq = isKts ? ' = ' : ' ';
  const q = (s) => (isKts ? `"${s}"` : `'${s}'`);

  if (feats.applicationId) {
    if (/applicationId\s*[=:]?\s*['"][^'"]*['"]/.test(text)) {
      text = text.replace(
        /applicationId\s*[=:]?\s*['"][^'"]*['"]/,
        `applicationId${eq}${q(feats.applicationId)}`
      );
    }
  }
  if (feats.namespace) {
    if (/namespace\s*[=:]?\s*['"][^'"]*['"]/.test(text)) {
      text = text.replace(
        /namespace\s*[=:]?\s*['"][^'"]*['"]/,
        `namespace${eq}${q(feats.namespace)}`
      );
    }
  }

  const setBoolInDefaultConfig = (key, on) => {
    const val = on ? 'true' : 'false';
    const re = new RegExp(key + '\\s*[=:]?\\s*(true|false)');
    if (re.test(text)) {
      text = text.replace(re, key + eq + val);
      return;
    }
    if (on && /defaultConfig\s*\{/.test(text)) {
      text = text.replace(
        /defaultConfig\s*\{/,
        `defaultConfig {\n        ${key}${eq}${val}`
      );
    }
  };
  setBoolInDefaultConfig('multiDexEnabled', !!feats.multiDexEnabled);

  const vb = !!feats.viewBinding;
  const db = !!feats.dataBinding;
  if (/buildFeatures\s*\{/.test(text)) {
    if (/viewBinding\s*[=:]?\s*(true|false)/.test(text)) {
      text = text.replace(/viewBinding\s*[=:]?\s*(true|false)/, `viewBinding${eq}${vb}`);
    } else {
      text = text.replace(/buildFeatures\s*\{/, `buildFeatures {\n        viewBinding${eq}${vb}`);
    }
    if (/dataBinding\s*[=:]?\s*(true|false)/.test(text)) {
      text = text.replace(/dataBinding\s*[=:]?\s*(true|false)/, `dataBinding${eq}${db}`);
    } else if (db || vb) {
      text = text.replace(/buildFeatures\s*\{/, `buildFeatures {\n        dataBinding${eq}${db}`);
    }
  } else if (vb || db) {
    text = text.replace(
      /android\s*\{/,
      `android {\n    buildFeatures {\n        viewBinding${eq}${vb}\n        dataBinding${eq}${db}\n    }`
    );
  }

  const minOn = !!feats.minifyEnabled;
  if (/minifyEnabled\s*[=:]?\s*(true|false)/.test(text)) {
    text = text.replace(
      /(release\s*\{[\s\S]*?)minifyEnabled\s*[=:]?\s*(true|false)/,
      `$1minifyEnabled${eq}${minOn}`
    );
  } else if (minOn && /release\s*\{/.test(text)) {
    text = text.replace(
      /release\s*\{/,
      `release {\n            minifyEnabled${eq}true`
    );
  }

  await fs(url).writeFile(text);
  return true;
}

export function generateAndroidWorkflowYml(hints = {}) {
  const compileSdk = hints.compileSdk || '34';
  const resolved = resolveCiEnvironment({
    agpVersion: hints.agpVersion,
    wrapperGradleVersion: hints.wrapperGradleVersion,
    javaSourceVersion: hints.javaSourceVersion || '17',
    preferredCiJdk: hints.ciJdkVersion || hints.javaVersion || '17',
    compileSdk,
  });
  const ciJdk = resolved.ciJdkVersion;
  const gradleVersion = hints.gradleVersion || resolved.gradleVersion || '8.9';
  const buildTools = hints.buildToolsVersion || resolved.buildToolsVersion || '34.0.0';
  const moduleDir = (hints.moduleName && hints.moduleName !== '.') ? hints.moduleName : '.';
  const outputBase = moduleDir === '.' ? 'build/outputs' : `${moduleDir}/build/outputs`;

  const ghRef = '${{ github.ref }}';
  const ghVar = "${{ github.event.inputs.variant || 'debug' }}";
  const ghFmt = "${{ github.event.inputs.format || 'apk' }}";
  const secKs = '${{ secrets.XHLP_KEYSTORE_B64 }}';
  const secKsPass = '${{ secrets.XHLP_KEYSTORE_PASS }}';
  const secAlias = '${{ secrets.XHLP_KEY_ALIAS }}';
  const secKeyPass = '${{ secrets.XHLP_KEY_PASS }}';

  const body =
    'name: XHLP Android Build\n' +
    '\n' +
    'on:\n' +
    '  workflow_dispatch:\n' +
    '    inputs:\n' +
    '      variant:\n' +
    '        description: debug or release\n' +
    '        required: false\n' +
    '        default: debug\n' +
    '      format:\n' +
    '        description: apk or aab\n' +
    '        required: false\n' +
    '        default: apk\n' +
    '\n' +
    'permissions:\n' +
    '  contents: read\n' +
    '\n' +
    'concurrency:\n' +
    '  group: xhlp-build-' + ghRef + '\n' +
    '  cancel-in-progress: true\n' +
    '\n' +
    'jobs:\n' +
    '  build:\n' +
    '    runs-on: ubuntu-latest\n' +
    '    timeout-minutes: 45\n' +
    '    steps:\n' +
    '      - uses: actions/checkout@v4\n' +
    '\n' +
    '      - uses: actions/setup-java@v4\n' +
    '        with:\n' +
    '          distribution: temurin\n' +
    "          java-version: '" + ciJdk + "'\n" +
    '\n' +
    '      - name: Configure Android SDK (runner preinstall)\n' +
    '        shell: bash\n' +
    '        run: |\n' +
    '          set -e\n' +
    '          export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"\n' +
    '          export ANDROID_SDK_ROOT="$ANDROID_HOME"\n' +
    '          echo "ANDROID_HOME=$ANDROID_HOME" >> "$GITHUB_ENV"\n' +
    '          echo "ANDROID_SDK_ROOT=$ANDROID_SDK_ROOT" >> "$GITHUB_ENV"\n' +
    '          SM=$(find "$ANDROID_HOME/cmdline-tools" -type f -name sdkmanager 2>/dev/null | sort | tail -1 || true)\n' +
    '          if [ -z "$SM" ] && [ -x "$ANDROID_HOME/tools/bin/sdkmanager" ]; then SM="$ANDROID_HOME/tools/bin/sdkmanager"; fi\n' +
    '          if [ -z "$SM" ]; then\n' +
    '            echo "sdkmanager not found; installing cmdline-tools..."\n' +
    '            mkdir -p "$ANDROID_HOME/cmdline-tools"\n' +
    '            curl -fsSL -o /tmp/cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip\n' +
    '            unzip -q /tmp/cmdtools.zip -d "$ANDROID_HOME/cmdline-tools"\n' +
    '            mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest" || true\n' +
    '            SM="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"\n' +
    '          fi\n' +
    '          echo "Using sdkmanager: $SM"\n' +
    '          yes | "$SM" --sdk_root="$ANDROID_HOME" --licenses >/dev/null || true\n' +
    '          "$SM" --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-' + compileSdk + '" "build-tools;' + buildTools + '"\n' +
    '\n' +
    '      - name: Setup Gradle ' + gradleVersion + '\n' +
    '        uses: gradle/actions/setup-gradle@v4\n' +
    '        with:\n' +
    "          gradle-version: '" + gradleVersion + "'\n" +
    '          cache-cleanup: on-success\n' +
    '\n' +
    '      - name: Sanitize gradle.properties for CI\n' +
    '        run: |\n' +
    '          for f in gradle.properties */gradle.properties; do\n' +
    '            [ -f "$f" ] || continue\n' +
    "            sed -i '/aapt2FromMavenOverride/d' \"$f\" || true\n" +
    '          done\n' +
    '\n' +
    '      - name: Prepare Release Keystore (if secret set)\n' +
    '        if: ${{ env.XHLP_HAS_KS != \'false\' }}\n' +
    '        env:\n' +
    '          VARIANT: ' + ghVar + '\n' +
    '          KS_B64: ' + secKs + '\n' +
    '        run: |\n' +
    '          if [ "$VARIANT" = "release" ] && [ -n "$KS_B64" ]; then\n' +
    '            echo "$KS_B64" | base64 -d > /tmp/xhlp-release.jks\n' +
    '            echo "XHLP_KS_FILE=/tmp/xhlp-release.jks" >> "$GITHUB_ENV"\n' +
    '          fi\n' +
    '\n' +
    '      - name: Build\n' +
    '        env:\n' +
    '          VARIANT: ' + ghVar + '\n' +
    '          FORMAT: ' + ghFmt + '\n' +
    '          KS_PASS: ' + secKsPass + '\n' +
    '          KS_ALIAS: ' + secAlias + '\n' +
    '          KEY_PASS: ' + secKeyPass + '\n' +
    '        run: |\n' +
    '          set -e\n' +
    '          ROOT="."\n' +
    '          if [ ! -f settings.gradle ] && [ ! -f settings.gradle.kts ]; then\n' +
    '            FOUND=$(find . -maxdepth 3 \\( -name settings.gradle -o -name settings.gradle.kts \\) | head -1 || true)\n' +
    '            [ -n "$FOUND" ] && ROOT=$(dirname "$FOUND")\n' +
    '          fi\n' +
    '          cd "$ROOT"\n' +
    '          echo "Project root: $(pwd)"\n' +
    '          if [ -f gradlew ] && [ -f gradle/wrapper/gradle-wrapper.jar ]; then\n' +
    '            chmod +x gradlew\n' +
    '            GW="./gradlew"\n' +
    '          else\n' +
    '            GW="gradle"\n' +
    '          fi\n' +
    '          echo "Using $($GW --version | head -3 || true)"\n' +
    '          TASK="assembleDebug"\n' +
    '          if [ "$FORMAT" = "aab" ]; then\n' +
    '            if [ "$VARIANT" = "release" ]; then TASK="bundleRelease"; else TASK="bundleDebug"; fi\n' +
    '          else\n' +
    '            if [ "$VARIANT" = "release" ]; then TASK="assembleRelease"; else TASK="assembleDebug"; fi\n' +
    '          fi\n' +
    '          ARGS=("$TASK" --no-daemon --stacktrace)\n' +
    '          if [ "$VARIANT" = "release" ] && [ -n "${XHLP_KS_FILE:-}" ] && [ -f "$XHLP_KS_FILE" ]; then\n' +
    '            ARGS+=("-Pandroid.injected.signing.store.file=$XHLP_KS_FILE")\n' +
    '            ARGS+=("-Pandroid.injected.signing.store.password=$KS_PASS")\n' +
    '            ARGS+=("-Pandroid.injected.signing.key.alias=$KS_ALIAS")\n' +
    '            ARGS+=("-Pandroid.injected.signing.key.password=$KEY_PASS")\n' +
    '          fi\n' +
    '          echo "Running $GW $TASK"\n' +
    '          "$GW" "${ARGS[@]}"\n' +
    '          OUT_DIR="xhlp-upload"\n' +
    '          mkdir -p "$OUT_DIR"\n' +
    '          if [ "$FORMAT" = "aab" ]; then\n' +
    '            find . -path "*/build/outputs/bundle/*" -type f -name "*.aab" -exec cp -v {} "$OUT_DIR/" \\; 2>/dev/null || true\n' +
    '          else\n' +
    '            find . -path "*/build/outputs/apk/*" -type f -name "*.apk" ! -name "*unaligned*" -exec cp -v {} "$OUT_DIR/" \\; 2>/dev/null || true\n' +
    '          fi\n' +
    '          ls -lah "$OUT_DIR/" || true\n' +
    '          COUNT=$(find "$OUT_DIR" -type f | wc -l)\n' +
    '          if [ "$COUNT" -lt 1 ]; then\n' +
    '            echo "ERROR: no APK/AAB produced in ' + outputBase + '"\n' +
    '            find . -path "*/build/outputs/*" -type f \\( -name "*.apk" -o -name "*.aab" \\) || true\n' +
    '            exit 1\n' +
    '          fi\n' +
    '\n' +
    '      - name: Cleanup Release Keystore\n' +
    '        if: always()\n' +
    '        run: rm -f /tmp/xhlp-release.jks\n' +
    '\n' +
    '      - uses: actions/upload-artifact@v4\n' +
    '        with:\n' +
    '          name: android-output\n' +
    '          path: xhlp-upload/\n' +
    '          if-no-files-found: error\n' +
    '          compression-level: 0\n' +
    '          retention-days: 14\n';

  const sha = computeWorkflowHash(body);
  return `# xhlp-generated sha=${sha} template=v2\n` + body;
}

function buildLineDiffPreview(oldText, newText, maxLines = 40) {
  const a = String(oldText || '').replace(/\r\n/g, '\n').split('\n');
  const b = String(newText || '').replace(/\r\n/g, '\n').split('\n');
  const aSet = new Set(a);
  const bSet = new Set(b);
  const diff = [];
  for (const l of a) {
    if (!bSet.has(l)) diff.push('- ' + l);
  }
  for (const l of b) {
    if (!aSet.has(l)) diff.push('+ ' + l);
  }
  if (!diff.length) return 'No textual differences (only stamp/whitespace).';
  return diff.slice(0, maxLines).join('\n') + (diff.length > maxLines ? `\n… (${diff.length - maxLines} more lines)` : '');
}

async function gitBlobShaHex(content, encoding) {
  let payloadBytes;
  if (encoding === 'base64') {
    const bin = atob(String(content || '').replace(/\s/g, ''));
    payloadBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) payloadBytes[i] = bin.charCodeAt(i) & 0xff;
  } else {
    payloadBytes = new TextEncoder().encode(String(content ?? ''));
  }
  const header = new TextEncoder().encode(`blob ${payloadBytes.byteLength}\0`);
  const full = new Uint8Array(header.byteLength + payloadBytes.byteLength);
  full.set(header, 0);
  full.set(payloadBytes, header.byteLength);
  const digest = await crypto.subtle.digest('SHA-1', full);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class AndroidGithubBuildManager {
  constructor() {
    this.ui = new BuildUI();
    this._stop = false;
  }

  _log(msg) {
    try {
      if (this.ui && typeof this.ui.appendLog === 'function') {
        this.ui.appendLog(msg);
      } else if (this.ui && typeof this.ui.updateProgress === 'function') {
        this.ui.updateProgress(null, String(msg).split('\n')[0], msg, 'gradle');
      } else {
        console.log('[GitHubBuild]', msg);
      }
    } catch (e) {
      console.log('[GitHubBuild]', msg);
    }
  }

  async _getEffectiveWorkflowMode(settings) {
    if (settings.androidGithubWorkflowMode) {
      return String(settings.androidGithubWorkflowMode).toLowerCase();
    }
    return settings.androidGithubUseCustomWorkflow ? 'custom' : 'auto';
  }

  async _readLocalFileText(url) {
    try {
      if (await fs(url).exists()) {
        const raw = await fs(url).readFile('utf-8');
        return typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
      }
    } catch (_) {}
    return null;
  }

  async _readRemoteFileText(token, repo, branch, pathRel) {
    try {
      const data = await gh(
        token,
        `/repos/${repo}/contents/${encodeURIComponent(pathRel).replace(/%2F/g, '/')}?ref=${encodeURIComponent(branch)}`
      );
      if (data && data.content) {
        const bin = atob(String(data.content).replace(/\s/g, ''));
        const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i) & 0xff;
        return new TextDecoder('utf-8', { fatal: false }).decode(u8);
      }
    } catch (_) {}
    return null;
  }

  async _promptWorkflowConflict(wfRel, existingYml, generatedYml) {
    return new Promise((resolve) => {
      const diffText = buildLineDiffPreview(existingYml, generatedYml);
      const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const html = `
        <div style="font-size:0.85rem;line-height:1.45;">
          <p style="margin:0 0 8px;"><code>${esc(wfRel)}</code> was edited manually (stamp missing or modified).</p>
          <p style="margin:0 0 8px;opacity:0.8;">Choose whether to keep your version (switches mode to <b>Locked</b>) or regenerate XHLP's workflow.</p>
          <pre id="xhlp-wf-diff" style="display:none;max-height:180px;overflow:auto;background:#111;padding:8px;border-radius:4px;font-size:0.75rem;white-space:pre-wrap;">${esc(diffText)}</pre>
        </div>
      `;
      let settled = false;
      const done = (choice) => {
        if (settled) return;
        settled = true;
        resolve(choice);
      };
      const modal = new Modal('Workflow File Modified', html, [
        {
          label: 'Show diff',
          onClick: () => {
            const pre = modal.overlay.querySelector('#xhlp-wf-diff');
            if (pre) pre.style.display = pre.style.display === 'none' ? 'block' : 'none';
          },
        },
        {
          label: 'Keep mine',
          isPrimary: true,
          onClick: () => {
            modal.hide();
            done('keep');
          },
        },
        {
          label: 'Regenerate',
          onClick: () => {
            modal.hide();
            done('regen');
          },
        },
      ]);
      const origHide = modal.hide.bind(modal);
      modal.hide = () => {
        origHide();
        done('keep');
      };
      modal.show();
    });
  }

  async startBuild(currentFileUrl, options = { variant: 'debug', format: 'apk' }) {
    const s = getSettings();
    const token = (s.androidGithubToken || '').trim();
    if (!token) {
      window.toast('Set GitHub token in plugin settings (Android build)', 4000);
      return;
    }
    const projectRootUrl = await resolveAndroidProjectRoot(fs, currentFileUrl);
    if (!projectRootUrl) {
      window.toast('Open a file inside an Android project first', 3000);
      return;
    }

    this._stop = false;
    this._activeRunId = null;
    this._activeRepo = null;
    this._lastBuildArgs = { currentFileUrl, options };

    this.ui.show(async () => {
      this._stop = true;
      window.toast('Stopping GitHub Actions…', 2000);
      try {
        await this._cancelGithubRun();
      } catch (e) {
        this._log(`Cancel note: ${e.message || e}\n`);
      }
      window.toast('GitHub build cancelled', 2500);
    });
    this.ui.setState?.('gradle');
    try { this.ui.updateProgress?.(8, 'Starting GitHub build…', null, 'gradle'); } catch (_) {}
    this._log('GitHub Android build…\n');

    let fetchedLogsText = '';
    try {
      let projCfg =
        options.projectGithub ||
        (await ensureProjectGithubConfig(projectRootUrl));
      let repo = (projCfg.repo || '').trim();
      const forceNew = !!options.forceNewRepo;

      const me = await gh(token, '/user');
      const owner = me.login;
      let leaf = sanitizeRepoName(projectLeafName(projectRootUrl));

      if (forceNew) {
        leaf = leaf + '-' + randomRepoSuffix();
        repo = `${owner}/${leaf}`;
        this._log(`Force new repo → ${repo}\n`);
      } else if (!repo) {
        repo = `${owner}/${leaf}`;
        this._log(`Blank project repo → auto ${repo}\n`);
      } else if (!repo.includes('/')) {
        repo = `${owner}/${sanitizeRepoName(repo)}`;
      }

      projCfg = {
        ...projCfg,
        repo,
        projectId: projCfg.projectId || makeProjectId(),
      };
      await writeProjectGithubConfig(projectRootUrl, projCfg);
      const name = repo.split('/')[1] || sanitizeRepoName(projectLeafName(projectRootUrl));
      const branch =
        (projCfg.branch || s.androidGithubBranch || 'main').trim() || 'main';
      let wfMode = await this._getEffectiveWorkflowMode(s);
      const autoCreate = s.androidGithubAutoCreateRepo !== false;
      const wfRel = (s.androidGithubWorkflowPath || DEFAULT_WF_PATH).replace(/^\//, '');

      await this._ensureRepo(token, owner, name, autoCreate);
      repo = `${owner}/${name}`;

      // Inspect Android project hints (AGP, wrapper, module, JDK)
      const hints = await readAndroidBuildHints(projectRootUrl);
      if (options.overrideCiJdk) {
        hints.ciJdkVersion = String(options.overrideCiJdk);
        hints.javaVersion = String(options.overrideCiJdk);
      }
      if (options.overrideGradleVersion) {
        hints.gradleVersion = String(options.overrideGradleVersion);
      }
      for (const w of hints.warnings || []) {
        this._log(`Note: ${w}\n`);
      }
      this._log(
        `Project: module=${hints.moduleName} AGP=${hints.agpVersion || '?'} Gradle=${hints.gradleVersion} (${hints.gradleSource}) compileSdk=${hints.compileSdk} CI_JDK=${hints.ciJdkVersion} (source=${hints.javaSourceVersion})\n`
      );

      try {
        this.ui.setBuildMeta?.({
          mode: 'github',
          repo,
          branch,
          projectId: projCfg.projectId,
          variant: options.variant || 'debug',
          format: options.format || 'apk',
          compileSdk: hints.compileSdk,
          minSdk: hints.minSdk,
          targetSdk: hints.targetSdk,
          versionName: hints.versionName,
          versionCode: hints.versionCode,
          javaVersion: `${hints.ciJdkVersion} (src ${hints.javaSourceVersion})`,
        });
      } catch (_) {}

      // Protect workflow BEFORE syncing so user edits aren't overwritten silently
      const generatedYml = generateAndroidWorkflowYml(hints);
      const localWfUrl = `${projectRootUrl.replace(/\/$/, '')}/${wfRel}`;
      const localWfText = await this._readLocalFileText(localWfUrl);
      const remoteWfText = await this._readRemoteFileText(token, repo, branch, wfRel);
      let activeWorkflowYml = localWfText || remoteWfText || '';

      if (wfMode === 'custom') {
        this._log(`Workflow mode: Custom (${wfRel})\n`);
      } else if (wfMode === 'locked') {
        if (!localWfText && !remoteWfText) {
          await this._ensureLocalWorkflow(projectRootUrl, wfRel, generatedYml);
          activeWorkflowYml = generatedYml;
          this._log(`Workflow missing — initialized ${wfRel}\n`);
        } else {
          this._log(`Workflow mode: Locked — preserving ${wfRel}\n`);
        }
      } else {
        // 'auto' mode: only overwrite if missing OR untouched XHLP-stamped file (check both local and remote)
        const remoteStamp = remoteWfText ? parseWorkflowStamp(remoteWfText) : null;
        const remoteModifiedByUser = !!(remoteWfText && (!remoteStamp.isStamped || !remoteStamp.matches));
        const existingCandidate = remoteModifiedByUser ? remoteWfText : (localWfText || remoteWfText);
        if (!existingCandidate) {
          await this._ensureLocalWorkflow(projectRootUrl, wfRel, generatedYml);
          activeWorkflowYml = generatedYml;
          this._log(`Generated workflow: ${wfRel}\n`);
        } else {
          const stamp = parseWorkflowStamp(existingCandidate);
          if (stamp.isStamped && stamp.matches && !remoteModifiedByUser) {
            if (existingCandidate !== generatedYml) {
              await this._ensureLocalWorkflow(projectRootUrl, wfRel, generatedYml);
              this._log(`Updated XHLP workflow: ${wfRel}\n`);
            } else {
              this._log(`Workflow up-to-date: ${wfRel}\n`);
            }
            activeWorkflowYml = generatedYml;
          } else {
            // User modified workflow locally or directly on GitHub — prompt instead of overwriting!
            const decision = await this._promptWorkflowConflict(wfRel, existingCandidate, generatedYml);
            if (decision === 'regen') {
              await this._ensureLocalWorkflow(projectRootUrl, wfRel, generatedYml);
              activeWorkflowYml = generatedYml;
              this._log(`Regenerated workflow: ${wfRel}\n`);
            } else {
              wfMode = 'locked';
              if (remoteModifiedByUser && existingCandidate === remoteWfText) {
                await this._ensureLocalWorkflow(projectRootUrl, wfRel, remoteWfText);
              }
              try {
                s.androidGithubWorkflowMode = 'locked';
                s.androidGithubUseCustomWorkflow = false;
                acode.require('settings').update(false);
              } catch (_) {}
              activeWorkflowYml = existingCandidate;
              this._log(`Kept user workflow (switched to Locked): ${wfRel}\n`);
            }
          }
        }
      }

      // Incremental project sync → GitHub
      this._log('Syncing project to GitHub…\n');
      await this._pushProjectToGithub(token, repo, branch, projectRootUrl, {
        preserveRemoteWorkflowPath: wfMode !== 'auto' ? wfRel : null,
      });

      const hasGradle = await this._remoteHasGradle(token, repo, branch);
      if (!hasGradle) {
        throw new Error(
          `Could not sync project to ${repo}. Check token scopes (repo) and storage access.`
        );
      }

      // Ensure workflow exists on remote if auto/locked created it locally and SAF didn't save it
      if (wfMode !== 'custom' && activeWorkflowYml) {
        const remoteAfterSync = await this._readRemoteFileText(token, repo, branch, wfRel);
        if (!remoteAfterSync || (wfMode === 'auto' && remoteAfterSync !== activeWorkflowYml)) {
          await this._putWorkflowFile(token, repo, branch, wfRel, activeWorkflowYml);
          this._log(`Synced workflow to GitHub: ${wfRel}\n`);
        }
      }
      await new Promise((r) => setTimeout(r, 1200));

      // Upload encrypted release keystore secrets if provided
      if ((options.variant || 'debug') === 'release' && options.signingInfo && options.signingInfo.path) {
        await this._uploadSigningSecrets(token, repo, options.signingInfo);
      }

      const wfId = await this._findWorkflowId(token, repo, wfRel);

      // Snapshot latest run ID + timestamp BEFORE dispatching
      let prevLatestRunId = null;
      try {
        const prevRuns = await gh(token, `/repos/${repo}/actions/workflows/${wfId}/runs?per_page=1`);
        if (prevRuns.workflow_runs && prevRuns.workflow_runs[0]) {
          prevLatestRunId = prevRuns.workflow_runs[0].id;
        }
      } catch (_) {}
      const dispatchTimestamp = Date.now() - 5000;

      // Input-safe dispatch: only pass inputs declared in the active workflow
      const wfSourceForInputs =
        activeWorkflowYml || (await this._readRemoteFileText(token, repo, branch, wfRel)) || '';
      const { declared } = parseWorkflowDispatchInputs(wfSourceForInputs);
      const dispatchPayload = { ref: branch };
      const inputsToSend = {};
      if (declared.has('variant')) inputsToSend.variant = options.variant || 'debug';
      if (declared.has('format')) inputsToSend.format = options.format || 'apk';
      if (Object.keys(inputsToSend).length > 0) {
        dispatchPayload.inputs = inputsToSend;
      } else {
        this._log('Dispatching without inputs (workflow has no variant/format inputs)\n');
      }

      this._log(`Dispatch workflow id=${wfId}\n`);
      await gh(token, `/repos/${repo}/actions/workflows/${wfId}/dispatches`, {
        method: 'POST',
        body: JSON.stringify(dispatchPayload),
      });

      this._log('Waiting for new run…\n');
      const run = await this._waitForRun(token, repo, wfId, {
        prevLatestRunId,
        minCreatedAtMs: dispatchTimestamp,
      });
      if (!run) throw new Error('No new workflow run found after dispatch');
      this._log(`Run ${run.id} status=${run.status}\n`);
      this._activeRunId = run.id;
      this._activeRepo = repo;
      this._activeToken = token;
      try {
        this.ui.setBuildMeta?.({
          runId: String(run.id),
          actionsUrl: `https://github.com/${repo}/actions/runs/${run.id}`,
        });
      } catch (_) {}

      const finalRun = await this._pollRun(token, repo, run.id);
      fetchedLogsText = await this._fetchAndShowRunLogs(token, repo, run.id);
      if (finalRun.conclusion !== 'success') {
        this._log(`\nBuild FAILED — full log: https://github.com/${repo}/actions/runs/${run.id}\n`);
        const classified = classifyBuildError(fetchedLogsText);
        if (classified) {
          this._log(`\nDiagnosis: ${classified.title}\n${classified.explanation}\n`);
        }
        const err = new Error(`Build ${finalRun.conclusion || finalRun.status}`);
        err._classified = classified;
        throw err;
      }

      this._log('Downloading artifact…\n');
      const artifact = await this._downloadArtifactToOutputs(
        token,
        repo,
        run.id,
        projectRootUrl,
        options.variant || 'debug',
        options.format || 'apk',
        hints.moduleName || 'app'
      );

      const outDest = (s.androidGithubOutputDest || 'project').toLowerCase();
      const outLabel = (artifact && artifact.outDirRel) || 'Download';
      const fileName = (artifact && artifact.fileName) || `app-${options.variant || 'debug'}.apk`;
      const fullUrl = artifact && artifact.fullUrl;
      let alreadySavedDownloadUrl = artifact && artifact.downloadUrl;

      this.ui.showResult?.(true, {
        message: 'GitHub build OK — ' + outLabel,
        originalPath: fullUrl || alreadySavedDownloadUrl || outLabel,
        apkName: fileName,
        downloadLabel: alreadySavedDownloadUrl ? 'Saved in Download' : 'Save to Download',
        onDownload: async () => {
          try {
            window.toast('Saving to Download…', 2000);
            let saved;
            if (artifact && artifact.bytes && artifact.b64) {
              saved = await this._copyBytesToDownloads(
                artifact.fileName,
                artifact.b64,
                artifact.bytes
              );
            } else if (fullUrl) {
              saved = await this._copyProjectFileToDownloads(fullUrl, fileName);
            } else {
              throw new Error('No output file to save');
            }
            alreadySavedDownloadUrl = saved.url;
            window.toast('Saved to Download/' + (saved.fileName || fileName), 3500);
            this._log('Saved to Download/' + (saved.fileName || fileName) + '\n');
          } catch (err) {
            console.error(err);
            window.toast('Save failed: ' + (err.message || err), 4000);
            this._log('Save to Download failed: ' + (err.message || err) + '\n');
          }
        },
      });
      this._log(`Done. Saved to ${outLabel}\n`);
      window.toast('GitHub build complete', 3000);
    } catch (e) {
      console.error(e);
      this._log(`ERROR: ${e.message || e}\n`);
      const classified = e._classified || classifyBuildError(fetchedLogsText);
      const fixHandler = classified && classified.fixAction
        ? async () => {
            await this._applyFixAndRebuild(classified.fixAction, projectRootUrl, currentFileUrl, options);
          }
        : null;
      this.ui.showResult?.(false, {
        message: String(e.message || e),
        diagnosis: classified,
        onFix: fixHandler,
      });
      window.toast('GitHub build failed: ' + (e.message || e), 4000);
    }
  }

  async _applyFixAndRebuild(fixAction, projectRootUrl, currentFileUrl, prevOptions) {
    try {
      const nextOpts = { ...(prevOptions || {}) };
      if (fixAction.type === 'set_ci_jdk') {
        const st = getSettings();
        st.androidSdkJava = String(fixAction.value || '17');
        acode.require('settings').update(false);
        nextOpts.overrideCiJdk = String(fixAction.value || '17');
        window.toast(`CI JDK set to ${nextOpts.overrideCiJdk}, rebuilding…`, 2500);
      } else if (fixAction.type === 'set_gradle_version') {
        nextOpts.overrideGradleVersion = String(fixAction.value || '8.9');
        window.toast(`Using Gradle ${nextOpts.overrideGradleVersion}, rebuilding…`, 2500);
      } else if (fixAction.type === 'set_compile_sdk') {
        const hints = await readAndroidBuildHints(projectRootUrl);
        hints.compileSdk = String(fixAction.value);
        await applyAndroidBuildHints(projectRootUrl, hints);
        window.toast(`compileSdk updated to ${fixAction.value}, rebuilding…`, 2500);
      } else if (fixAction.type === 'regen_workflow') {
        const st = getSettings();
        st.androidGithubWorkflowMode = 'auto';
        st.androidGithubUseCustomWorkflow = false;
        acode.require('settings').update(false);
        const hints = await readAndroidBuildHints(projectRootUrl);
        const wfRel = (st.androidGithubWorkflowPath || DEFAULT_WF_PATH).replace(/^\//, '');
        await this._ensureLocalWorkflow(projectRootUrl, wfRel, generateAndroidWorkflowYml(hints));
        window.toast('Workflow regenerated, rebuilding…', 2500);
      } else if (fixAction.type === 'fix_jvm_target') {
        const hints = await readAndroidBuildHints(projectRootUrl);
        await applyAndroidBuildHints(projectRootUrl, hints);
        window.toast('Kotlin jvmTarget updated to 1.8, rebuilding…', 2500);
      }
      await this.startBuild(currentFileUrl, nextOpts);
    } catch (err) {
      window.toast('Auto-fix failed: ' + (err.message || err), 3500);
    }
  }

  async _uploadSigningSecrets(token, repo, signingInfo) {
    this._log('Uploading encrypted release signing secrets to GitHub…\n');
    const ksUrl = signingInfo.path.startsWith('file://') || signingInfo.path.startsWith('content://')
      ? signingInfo.path
      : 'file://' + signingInfo.path;
    let raw = null;
    try {
      raw = await fs(ksUrl).readFile();
    } catch (_) {
      raw = await fs(ksUrl).readFile('base64');
    }
    let ksB64;
    if (typeof raw === 'string') {
      ksB64 = raw.replace(/\s/g, '');
    } else {
      const u8 =
        raw instanceof Uint8Array
          ? raw
          : raw instanceof ArrayBuffer
            ? new Uint8Array(raw)
            : new Uint8Array(raw.buffer || raw);
      ksB64 = bytesToBase64(u8);
    }

    const pub = await gh(token, `/repos/${repo}/actions/secrets/public-key`);
    const pairs = [
      ['XHLP_KEYSTORE_B64', ksB64],
      ['XHLP_KEYSTORE_PASS', signingInfo.password || ''],
      ['XHLP_KEY_ALIAS', signingInfo.alias || ''],
      ['XHLP_KEY_PASS', signingInfo.aliasPass || signingInfo.password || ''],
    ];
    for (const [secretName, val] of pairs) {
      const encryptedValue = sealSecretValue(val, pub.key);
      await gh(token, `/repos/${repo}/actions/secrets/${secretName}`, {
        method: 'PUT',
        body: JSON.stringify({
          encrypted_value: encryptedValue,
          key_id: pub.key_id,
        }),
      });
    }
    this._log('Encrypted signing secrets updated.\n');
  }

  async _loadIgnorePatterns(projectRootUrl) {
    const patterns = [];
    for (const fname of ['.xhlpignore', '.gitignore']) {
      const txt = await this._readLocalFileText(`${projectRootUrl.replace(/\/+$/, '')}/${fname}`);
      if (!txt) continue;
      for (const rawLine of txt.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#') || line.startsWith('!')) continue;
        patterns.push(line.replace(/^\.\//, '').replace(/\/+$/, ''));
      }
    }
    return patterns;
  }

  _matchesIgnore(rel, patterns) {
    if (!patterns || !patterns.length) return false;
    const p = rel.replace(/\\/g, '/');
    const name = p.split('/').pop();
    for (const pat of patterns) {
      if (!pat) continue;
      if (pat.startsWith('/')) {
        const clean = pat.slice(1);
        if (p === clean || p.startsWith(clean + '/')) return true;
      } else if (pat.startsWith('*.')) {
        if (name.endsWith(pat.slice(1))) return true;
      } else if (pat.includes('/')) {
        if (p === pat || p.startsWith(pat + '/')) return true;
      } else {
        if (name === pat || p.split('/').includes(pat)) return true;
      }
    }
    return false;
  }

  _isSensitiveFile(rel) {
    const p = String(rel).replace(/\\/g, '/');
    const name = p.split('/').pop();
    if (/^(keystore\.properties|signing\.properties|secrets\.properties|credentials\.properties|apikey\.properties|\.env(\..+)?)$/i.test(name)) return true;
    if (/\.(jks|keystore|p12|pfx|pem|key)$/i.test(name)) return true;
    return false;
  }

  /** Skip build outputs, caches, sensitive keys — never skip src/ packages like com.x.build.* */
  _shouldSkipPath(rel, ignorePatterns = []) {
    const p = String(rel).replace(/\\/g, '/');
    // Explicitly allow gradle-wrapper.jar even though general .jar outside libs is skipped
    if (/^gradle\/wrapper\/gradle-wrapper\.jar$/i.test(p)) return false;

    // Never skip source/resource/asset packages named `build` under src/
    const isUnderSrc = /(^|\/)src\//i.test(p);
    if (!isUnderSrc && /(^|\/)build(\/|$)/i.test(p)) return true;

    const skipDirs = /(^|\/)(\.gradle|\.idea|\.git|node_modules|\.cxx|captures|\.externalNativeBuild|\.xhlp-cache|local\.properties)(\/|$)/i;
    if (skipDirs.test(p)) return true;

    // B4: Never sync transient build logs to GitHub.
    if (/(^|\/)(build_log\.txt|.*\.log)$/i.test(p)) return true;

    if (this._isSensitiveFile(p)) return true;

    // Skip build outputs / archives / compiled binaries
    if (/\.(apk|aab|o|class|dex|bin|zip|rar|7z|iml)$/i.test(p)) return true;

    if (this._matchesIgnore(p, ignorePatterns)) {
      // Never ignore gradle/wrapper/gradle-wrapper.jar or .github/workflows
      if (!/^(\.github\/workflows\/|gradle\/wrapper\/)/i.test(p)) return true;
    }

    return false;
  }

  _classifySyncFile(rel) {
    const p = String(rel).replace(/\\/g, '/');
    const name = p.split('/').pop();
    const isText =
      /\.(java|kt|kts|xml|gradle|properties|pro|md|txt|json|yml|yaml|toml|gitignore|xhlpignore|bat|sh|cmake|cpp|c|h|hpp|cc|html|css|js|svg|aidl|proto)$/i.test(name) ||
      name === 'gradlew' ||
      name === 'gradlew.bat' ||
      name === 'CMakeLists.txt';
    if (isText) return { include: true, binary: false };

    const isAllowedBinary =
      /^gradle\/wrapper\/gradle-wrapper\.jar$/i.test(p) ||
      /(^|\/)res\/(?:raw|font|drawable|mipmap)[^/]*\/.+/i.test(p) ||
      /(^|\/)res\/.*\.(png|webp|jpg|jpeg|gif|ttf|otf|ttc|mp3|ogg|wav|raw)$/i.test(p) ||
      /(^|\/)assets\/.+/i.test(p) ||
      /(^|\/)libs\/.+\.(jar|aar)$/i.test(p) ||
      /(^|\/)jniLibs\/.+\.so$/i.test(p);

    if (isAllowedBinary) return { include: true, binary: true };
    return { include: false, binary: false };
  }

  async _listProjectFiles(rootUrl, ignorePatterns, baseRel = '', state = null, depth = 0) {
    if (!state) state = { files: [], skipped: [], dropped: [], sensitive: [], truncated: false };
    if (depth > 14) return state;
    if (state.files.length >= MAX_SYNC_FILES) {
      state.truncated = true;
      return state;
    }
    const fsApi = acode.require('fs');
    let entries = [];
    try {
      entries = await fsApi(rootUrl).lsDir();
    } catch (e) {
      this._log(`list fail ${baseRel}: ${e.message}\n`);
      return state;
    }
    for (const ent of entries || []) {
      if (state.files.length >= MAX_SYNC_FILES) {
        state.truncated = true;
        break;
      }
      const name = ent.name || (ent.url && ent.url.split('/').pop());
      if (!name || name === '.' || name === '..') continue;
      const rel = baseRel ? baseRel + '/' + name : name;

      if (this._isSensitiveFile(rel)) {
        state.sensitive.push(rel);
        continue;
      }
      if (this._shouldSkipPath(rel, ignorePatterns)) {
        state.skipped.push(rel);
        continue;
      }

      const url = ent.url || (String(rootUrl).replace(/\/+$/, '') + '/' + name);
      const isDir = ent.isDirectory || ent.isFolder || (ent.type === 'folder');
      if (isDir) {
        await this._listProjectFiles(url, ignorePatterns, rel, state, depth + 1);
      } else {
        try {
          const kind = this._classifySyncFile(rel);
          if (!kind.include) {
            state.skipped.push(rel);
            state.dropped.push(`${rel} (unsupported type)`);
            continue;
          }

          let content;
          let encoding = 'utf-8';
          if (kind.binary) {
            let raw;
            try {
              raw = await fsApi(url).readFile();
            } catch (_) {
              try {
                raw = await fsApi(url).readFile('base64');
              } catch (e2) {
                state.skipped.push(rel);
                state.dropped.push(`${rel} (read error)`);
                continue;
              }
            }
            if (typeof raw === 'string') {
              if (/^[A-Za-z0-9+/=\s]+$/.test(raw.slice(0, 80)) && raw.length > 32) {
                content = raw.replace(/\s/g, '');
              } else {
                let bin = '';
                for (let i = 0; i < raw.length; i++) bin += String.fromCharCode(raw.charCodeAt(i) & 0xff);
                content = btoa(bin);
              }
              if (Math.floor(content.length * 0.75) > MAX_BINARY_BYTES) {
                state.skipped.push(rel);
                state.dropped.push(`${rel} (>15MB)`);
                continue;
              }
              encoding = 'base64';
            } else {
              const buf = raw instanceof ArrayBuffer ? raw : (raw && raw.buffer) ? raw.buffer : null;
              if (!buf) {
                state.skipped.push(rel);
                state.dropped.push(`${rel} (empty buffer)`);
                continue;
              }
              const bytes = new Uint8Array(buf);
              if (bytes.byteLength > MAX_BINARY_BYTES) {
                state.skipped.push(rel);
                state.dropped.push(`${rel} (>15MB)`);
                continue;
              }
              content = bytesToBase64(bytes);
              encoding = 'base64';
            }
          } else {
            content = await fsApi(url).readFile('utf-8');
            if (typeof content !== 'string') {
              try { content = new TextDecoder().decode(content); } catch (_) {
                state.skipped.push(rel);
                state.dropped.push(`${rel} (decode error)`);
                continue;
              }
            }
            if (content.length > MAX_TEXT_BYTES) {
              state.skipped.push(rel);
              state.dropped.push(`${rel} (>1MB text)`);
              continue;
            }
          }

          if (/gradle\.properties$/i.test(rel)) {
            content = String(content)
              .split('\n')
              .filter((line) => !/aapt2FromMavenOverride/i.test(line))
              .join('\n');
          }
          state.files.push({ path: rel.replace(/\\/g, '/'), content, encoding });
        } catch (e) {
          this._log(`skip ${rel}: ${e.message}\n`);
          state.skipped.push(rel);
          state.dropped.push(`${rel} (${e.message || 'error'})`);
        }
      }
    }
    return state;
  }

  async _pushProjectToGithub(token, repo, branch, projectRootUrl, opts = {}) {
    const ignorePatterns = await this._loadIgnorePatterns(projectRootUrl);
    const scan = await this._listProjectFiles(projectRootUrl, ignorePatterns);
    const files = scan.files;

    if (scan.sensitive.length) {
      this._log(`Excluded sensitive signing file(s): ${scan.sensitive.join(', ')}\n`);
    }
    if (scan.dropped.length) {
      const preview = scan.dropped.slice(0, 10).join(', ');
      const extra = scan.dropped.length > 10 ? ` …(+${scan.dropped.length - 10} more)` : '';
      this._log(`WARNING: ${scan.dropped.length} file(s) skipped: ${preview}${extra}\n`);
    }
    if (scan.truncated) {
      this._log(`WARNING: Project exceeded ${MAX_SYNC_FILES} files cap; some files were omitted.\n`);
    }
    if (!files.length) {
      throw new Error('No project files found to upload');
    }

    let parentSha = null;
    let baseTreeSha = null;
    const remoteShaMap = new Map();
    const remoteEntryMap = new Map();

    try {
      const ref = await gh(token, `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
      parentSha = ref.object && ref.object.sha;
      const commit = await gh(token, `/repos/${repo}/git/commits/${parentSha}`);
      baseTreeSha = commit.tree && commit.tree.sha;
      if (baseTreeSha) {
        const remoteTree = await gh(token, `/repos/${repo}/git/trees/${baseTreeSha}?recursive=1`);
        if (remoteTree && !remoteTree.truncated && Array.isArray(remoteTree.tree)) {
          for (const item of remoteTree.tree) {
            if (item.type === 'blob') {
              remoteShaMap.set(item.path, item.sha);
              remoteEntryMap.set(item.path, item);
            }
          }
        }
      }
    } catch (_) {
      this._log('No existing branch tip (fresh repo)\n');
    }

    const toUpload = [];
    const treeItems = [];
    let reusedCount = 0;

    for (const f of files) {
      const mode = f.path.endsWith('gradlew') ? '100755' : '100644';
      const localSha = await gitBlobShaHex(f.content, f.encoding);
      const existingSha = remoteShaMap.get(f.path);
      const existingEntry = remoteEntryMap.get(f.path);
      if (existingSha && existingSha === localSha && (!existingEntry || existingEntry.mode === mode)) {
        reusedCount++;
        treeItems.push({ path: f.path, mode, type: 'blob', sha: existingSha });
      } else {
        toUpload.push({ ...f, mode });
      }
    }

    // Preserve remote workflow file if locked/custom and not present locally
    if (opts.preserveRemoteWorkflowPath) {
      const wfP = opts.preserveRemoteWorkflowPath;
      const hasLocalWf = files.some((f) => f.path === wfP);
      if (!hasLocalWf && remoteEntryMap.has(wfP)) {
        const entry = remoteEntryMap.get(wfP);
        treeItems.push({ path: wfP, mode: entry.mode || '100644', type: 'blob', sha: entry.sha });
      }
    }

    this._log(
      `Sync plan: ${files.length} files (${toUpload.length} changed/new, ${reusedCount} unchanged, ${scan.skipped.length} ignored/skipped)\n`
    );

    if (toUpload.length === 0 && baseTreeSha && treeItems.length === remoteShaMap.size) {
      this._log('Remote repository already matches local files.\n');
      return;
    }

    // Upload changed/new blobs with bounded concurrency (4)
    let uploaded = 0;
    const queue = [...toUpload];
    const worker = async () => {
      while (queue.length > 0 && !this._stop) {
        const f = queue.shift();
        const blob = await gh(token, `/repos/${repo}/git/blobs`, {
          method: 'POST',
          body: JSON.stringify({
            content: f.content,
            encoding: f.encoding === 'base64' ? 'base64' : 'utf-8',
          }),
        });
        treeItems.push({
          path: f.path,
          mode: f.mode,
          type: 'blob',
          sha: blob.sha,
        });
        uploaded++;
        if (uploaded % 25 === 0 || uploaded === toUpload.length) {
          this._log(`Uploaded blobs ${uploaded}/${toUpload.length}…\n`);
        }
      }
    };
    const workers = Array.from({ length: Math.min(4, Math.max(1, toUpload.length)) }, () => worker());
    await Promise.all(workers);

    const tree = await gh(token, `/repos/${repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ tree: treeItems }),
    });

    const commitBody = {
      message: 'chore: sync Android project from xhlp',
      tree: tree.sha,
    };
    if (parentSha) commitBody.parents = [parentSha];
    const commit = await gh(token, `/repos/${repo}/git/commits`, {
      method: 'POST',
      body: JSON.stringify(commitBody),
    });

    try {
      await gh(token, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sha: commit.sha, force: !parentSha }),
      });
    } catch (_) {
      try {
        await gh(token, `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
          method: 'PATCH',
          body: JSON.stringify({ sha: commit.sha, force: true }),
        });
      } catch (__) {
        await gh(token, `/repos/${repo}/git/refs`, {
          method: 'POST',
          body: JSON.stringify({
            ref: `refs/heads/${branch}`,
            sha: commit.sha,
          }),
        });
      }
    }
    this._log(`Committed ${files.length} files (${toUpload.length} uploaded) → ${branch} (${commit.sha.slice(0, 7)})\n`);
  }

  async _remoteHasGradle(token, repo, branch) {
    const candidates = [
      'settings.gradle',
      'settings.gradle.kts',
      'app/build.gradle',
      'app/build.gradle.kts',
      'build.gradle',
      'build.gradle.kts',
    ];
    for (const path of candidates) {
      try {
        await gh(
          token,
          `/repos/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}?ref=${encodeURIComponent(branch)}`
        );
        this._log(`Remote OK: found ${path}\n`);
        return true;
      } catch (_) {}
    }
    return false;
  }

  async _ensureRepo(token, owner, repo, autoCreate) {
    try {
      await gh(token, `/repos/${owner}/${repo}`);
      this._log(`Repo exists: ${owner}/${repo}\n`);
      return;
    } catch (e) {
      if (!autoCreate) {
        throw new Error(
          `Repo ${owner}/${repo} not found. Enable Auto-create private repo or create it on GitHub.`
        );
      }
    }
    this._log(`Creating private repo ${owner}/${repo}…\n`);
    try {
      await gh(token, '/user/repos', {
        method: 'POST',
        body: JSON.stringify({
          name: repo,
          private: true,
          description: 'Auto-created by xhlp Android builder',
          auto_init: true,
        }),
      });
      this._log('Private repo created.\n');
      await new Promise((r) => setTimeout(r, 1500));
    } catch (e) {
      if (!/already exists/i.test(String(e.message || e))) {
        throw new Error('Could not create repo: ' + (e.message || e));
      }
    }
  }

  async _ensureLocalWorkflow(projectRootUrl, wfRel, yml) {
    const parts = wfRel.split('/');
    let cur = projectRootUrl.replace(/\/$/, '');
    for (let i = 0; i < parts.length - 1; i++) {
      const next = `${cur}/${parts[i]}`;
      try {
        if (!(await fs(next).exists())) await fs(cur).createDirectory(parts[i]);
      } catch (_) {}
      cur = next;
    }
    const fileUrl = `${projectRootUrl.replace(/\/$/, '')}/${wfRel}`;
    try {
      if (await fs(fileUrl).exists()) await fs(fileUrl).writeFile(yml);
      else {
        const parent = fileUrl.replace(/\/[^/]+$/, '');
        await fs(parent).createFile(parts[parts.length - 1], yml);
      }
    } catch (e) {
      console.warn('[XHLP] local workflow write', e);
    }
  }

  async _putWorkflowFile(token, repo, branch, wfRel, yml) {
    const path = wfRel;
    let sha;
    try {
      const existing = await gh(token, `/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`);
      sha = existing.sha;
    } catch (_) {}
    const body = {
      message: 'chore: update XHLP Android workflow',
      content: btoa(unescape(encodeURIComponent(yml))),
      branch,
    };
    if (sha) body.sha = sha;
    await gh(token, `/repos/${repo}/contents/${path}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async _findWorkflowId(token, repo, wfRel) {
    const list = await gh(token, `/repos/${repo}/actions/workflows?per_page=100`);
    const name = wfRel.split('/').pop();
    const w = (list.workflows || []).find(
      (x) => x.path === wfRel || x.path.endsWith(name) || x.name === 'XHLP Android Build'
    );
    if (!w) throw new Error('Workflow not found on GitHub — check workflow path or switch mode to Auto');
    return w.id;
  }

  async _waitForRun(token, repo, workflowId, { prevLatestRunId = null, minCreatedAtMs = 0 } = {}) {
    this._activeRepo = repo;
    this._activeToken = token;
    for (let i = 0; i < 30 && !this._stop; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      if (this._stop) return null;
      const runs = await gh(
        token,
        `/repos/${repo}/actions/workflows/${workflowId}/runs?per_page=5`
      );
      const list = runs.workflow_runs || [];
      const run = list.find((r) => {
        if (prevLatestRunId && r.id === prevLatestRunId) return false;
        const createdMs = new Date(r.created_at).getTime();
        return createdMs >= minCreatedAtMs;
      });
      if (run) {
        this._activeRunId = run.id;
        try {
          this.ui.setBuildMeta?.({
            runId: String(run.id),
            actionsUrl: `https://github.com/${repo}/actions/runs/${run.id}`,
            status: run.status,
          });
        } catch (_) {}
        return run;
      }
    }
    return null;
  }

  async _fetchAndShowRunLogs(token, repo, runId) {
    const actionsUrl = `https://github.com/${repo}/actions/runs/${runId}`;
    this._log(`Actions page: ${actionsUrl}\n`);
    let collected = '';

    try {
      const jobs = await gh(token, `/repos/${repo}/actions/runs/${runId}/jobs?per_page=20`);
      for (const job of jobs.jobs || []) {
        this._log(`\n=== Job: ${job.name} [${job.status}/${job.conclusion || ''}] ===\n`);
        for (const s of job.steps || []) {
          const mark =
            s.conclusion === 'success' ? '✓' :
            s.conclusion === 'failure' ? '✗' :
            s.conclusion === 'skipped' ? '·' : '…';
          this._log(`  ${mark} ${s.name} — ${s.status}${s.conclusion ? '/' + s.conclusion : ''}\n`);
        }
        if (job.id) {
          try {
            const logText = await this._downloadJobLogText(token, repo, job.id);
            if (logText) {
              collected += '\n' + logText;
              this._log(`\n--- log: ${job.name} (tail) ---\n`);
              const lines = logText.split(/\r?\n/);
              const errLines = lines.filter((l) =>
                /error:|FAILURE|FAILED|What went wrong|AAPT|e:\s|FAILED:|requires Java|Minimum supported Gradle/i.test(l)
              );
              if (errLines.length) {
                this._log(errLines.slice(-40).join('\n') + '\n');
              }
              this._log(lines.slice(-80).join('\n') + '\n');
              this._log('--- end log ---\n');
            }
          } catch (e) {
            this._log(`(job log download: ${e.message})\n`);
          }
        }
      }
    } catch (e) {
      this._log(`Jobs API: ${e.message}\n`);
    }

    if (!collected) {
      try {
        this._log('Trying full run log archive…\n');
        const texts = await this._downloadRunLogsArchive(token, repo, runId);
        if (texts && texts.length) {
          texts.sort((a, b) => b.content.length - a.content.length);
          const main = texts[0];
          collected = main.content;
          this._log(`\n--- GitHub archive: ${main.name} (tail) ---\n`);
          const lines = main.content.split(/\r?\n/);
          const errLines = lines.filter((l) =>
            /error:|FAILURE|FAILED|What went wrong|AAPT|e:\s|requires Java|Minimum supported Gradle/i.test(l)
          );
          if (errLines.length) this._log(errLines.slice(-50).join('\n') + '\n');
          this._log(lines.slice(-100).join('\n') + '\n');
          this._log('--- end archive log ---\n');
        }
      } catch (e) {
        this._log(
          `Full log archive unavailable (${e.message}).\n` +
            `Open in browser for full terminal output:\n${actionsUrl}\n`
        );
      }
    }
    return collected;
  }

  async _downloadJobLogText(token, repo, jobId) {
    const url = `https://api.github.com/repos/${repo}/actions/jobs/${jobId}/logs`;
    const res = await fetch(url, {
      headers: ghHeaders(token),
      redirect: 'follow',
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 10) throw new Error('empty');
    const u8 = new Uint8Array(buf);
    if (u8[0] === 0x50 && u8[1] === 0x4b) {
      const texts = await this._unzipAllText(buf);
      return texts.map((t) => t.content).join('\n\n');
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(u8);
  }

  async _downloadRunLogsArchive(token, repo, runId) {
    const url = `https://api.github.com/repos/${repo}/actions/runs/${runId}/logs`;
    const res = await fetch(url, {
      headers: { ...ghHeaders(token), Accept: 'application/vnd.github+json' },
      redirect: 'follow',
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 22) throw new Error('empty archive');
    return this._unzipAllText(buf);
  }

  async _unzipAllText(arrayBuffer) {
    const u8 = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const out = [];
    let eocd = -1;
    for (let i = u8.length - 22; i >= 0 && i > u8.length - 65557; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return out;
    const cdSize = view.getUint32(eocd + 12, true);
    const cdOffset = view.getUint32(eocd + 16, true);
    let off = cdOffset;
    const cdEnd = cdOffset + cdSize;
    while (off + 46 <= cdEnd) {
      if (view.getUint32(off, true) !== 0x02014b50) break;
      const method = view.getUint16(off + 10, true);
      const compSize = view.getUint32(off + 20, true);
      const nameLen = view.getUint16(off + 28, true);
      const extraLen = view.getUint16(off + 30, true);
      const commentLen = view.getUint16(off + 32, true);
      const localOff = view.getUint32(off + 42, true);
      const name = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nameLen));
      if (localOff + 30 <= u8.length && view.getUint32(localOff, true) === 0x04034b50) {
        const lNameLen = view.getUint16(localOff + 26, true);
        const lExtraLen = view.getUint16(localOff + 28, true);
        const dataStart = localOff + 30 + lNameLen + lExtraLen;
        const data = u8.subarray(dataStart, dataStart + compSize);
        let raw = data;
        if (method === 8) {
          try { raw = await this._inflateRaw(data); }
          catch (_) {
            try { raw = await this._inflateZlib(data); } catch (__) { raw = null; }
          }
        }
        if (raw && /\.(txt|log)$/i.test(name)) {
          out.push({ name, content: new TextDecoder('utf-8', { fatal: false }).decode(raw) });
        }
      }
      off += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  }

  async _cancelGithubRun() {
    const token = this._activeToken;
    const repo = this._activeRepo;
    let runId = this._activeRunId;
    this._log('--- Cancel GitHub Actions ---\n');
    this._log(`token: ${token ? 'yes (configured)' : 'NO'}\n`);
    this._log(`repo: ${repo || 'NO'}\n`);
    this._log(`runId: ${runId || 'not yet (will search)'}\n`);

    if (!token) {
      this._log('Cancel aborted: no token\n');
      return;
    }
    if (!repo) {
      this._log('Cancel aborted: no repo stored\n');
      return;
    }

    if (!runId) {
      this._log('Looking up latest workflow run to cancel…\n');
      try {
        const runs = await gh(token, `/repos/${repo}/actions/runs?per_page=10`);
        const list = runs.workflow_runs || [];
        const hit = list.find((r) =>
          r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting' || r.status === 'pending'
        ) || list[0];
        if (hit) {
          runId = hit.id;
          this._activeRunId = runId;
          this._log(`Found run id=${runId} status=${hit.status}\n`);
        } else {
          this._log('No recent runs found on GitHub\n');
        }
      } catch (e) {
        this._log(`List runs failed: ${e.message || e}\n`);
      }
    }

    if (!runId) {
      this._log('Cancel aborted: no run id\n');
      return;
    }

    const apiPath = `/repos/${repo}/actions/runs/${runId}/cancel`;
    const pageUrl = `https://github.com/${repo}/actions/runs/${runId}`;
    this._log(`POST https://api.github.com${apiPath}\n`);
    this._log(`Page: ${pageUrl}\n`);

    try {
      const res = await fetch(`https://api.github.com${apiPath}`, {
        method: 'POST',
        headers: ghHeaders(token),
      });
      const text = await res.text().catch(() => '');
      this._log(`Cancel HTTP ${res.status} ${res.statusText}\n`);
      if (text) this._log(`Cancel body: ${text.slice(0, 200)}\n`);
      if (res.status === 202 || res.ok) {
        this._log('✓ Cancel accepted by GitHub\n');
      } else if (res.status === 409) {
        this._log('Run already completed (nothing to cancel)\n');
      } else {
        this._log(`Cancel failed HTTP ${res.status}\n`);
      }
    } catch (e) {
      this._log(`Cancel request error: ${e.message || e}\n`);
    }

    try {
      await new Promise((r) => setTimeout(r, 1500));
      const run = await gh(token, `/repos/${repo}/actions/runs/${runId}`);
      this._log(`After cancel: status=${run.status} conclusion=${run.conclusion || ''}\n`);
      this.ui.setBuildMeta?.({
        status: run.status,
        conclusion: run.conclusion || 'cancelled',
        runId: String(runId),
        actionsUrl: pageUrl,
      });
    } catch (e) {
      this._log(`Verify status failed: ${e.message || e}\n`);
      try {
        this.ui.setBuildMeta?.({ status: 'cancelled', runId: String(runId), actionsUrl: pageUrl });
      } catch (_) {}
    }
    this._log('--- End cancel ---\n');
  }

  async _pollRun(token, repo, runId) {
    // Poll up to 35 minutes (420 * 5s)
    for (let i = 0; i < 420 && !this._stop; i++) {
      const run = await gh(token, `/repos/${repo}/actions/runs/${runId}`);
      const status = run.status || '';
      const conclusion = run.conclusion || '';

      let pct = 15;
      if (status === 'queued' || status === 'pending' || status === 'waiting') pct = 20 + Math.min(i, 10);
      else if (status === 'in_progress') pct = Math.min(88, 35 + i);
      else if (status === 'completed') pct = 95;
      try {
        this.ui.updateProgress?.(pct, `GitHub: ${status}${conclusion ? ' · ' + conclusion : ''}`, null, 'gradle');
        this.ui.setBuildMeta?.({
          status,
          conclusion: conclusion || '',
          progress: pct,
        });
      } catch (_) {}

      try {
        const jobs = await gh(token, `/repos/${repo}/actions/runs/${runId}/jobs`);
        const job = (jobs.jobs || [])[0];
        if (job) {
          const steps = job.steps || [];
          const active = steps.filter((s) => s.status === 'in_progress' || s.conclusion);
          const line = active
            .map((s) => `${s.name}: ${s.status}${s.conclusion ? '/' + s.conclusion : ''}`)
            .slice(-4)
            .join(' | ');
          if (line) this._log(`${line}\n`);
          const done = steps.filter((s) => s.conclusion === 'success').length;
          const total = Math.max(steps.length, 1);
          if (status === 'in_progress') {
            const stepPct = 35 + Math.floor((done / total) * 50);
            this.ui.updateProgress?.(stepPct, `Step ${done}/${total}: ${job.name || 'build'}`, null, 'gradle');
          }
        }
      } catch (_) {}

      this._log(`… ${status} ${conclusion}\n`);
      if (status === 'completed') return run;
      await new Promise((r) => setTimeout(r, 5000));
    }
    throw new Error('Timeout waiting for GitHub Actions (35 min limit)');
  }

  async _downloadArtifactToOutputs(token, repo, runId, projectRootUrl, variant, format, moduleName = 'app') {
    const arts = await gh(token, `/repos/${repo}/actions/runs/${runId}/artifacts`);
    const art = (arts.artifacts || []).find((a) => /android-output|apk|aab/i.test(a.name))
      || (arts.artifacts || [])[0];
    if (!art) throw new Error('No artifact on run');

    this._log(`Artifact: ${art.name} (${art.size_in_bytes || '?'} bytes)\n`);
    const res = await fetch(art.archive_download_url, {
      headers: ghHeaders(token),
    });
    if (!res.ok) throw new Error('Artifact download failed HTTP ' + res.status);
    const zipBuf = await res.arrayBuffer();
    if (!zipBuf || zipBuf.byteLength < 22) {
      throw new Error('Artifact zip empty/corrupt');
    }

    const wantExt = format === 'aab' ? '.aab' : '.apk';
    let extracted = await this._unzipFindBinary(zipBuf, wantExt, variant);
    if (!extracted) {
      extracted = await this._unzipFindBinary(zipBuf, format === 'aab' ? '.apk' : '.aab', variant);
    }

    const modPrefix = moduleName && moduleName !== '.' ? `${moduleName}/build/outputs` : 'build/outputs';

    if (!extracted) {
      try {
        const b64z = this._bytesToBase64(new Uint8Array(zipBuf));
        await this._writeBinaryFile(
          projectRootUrl.replace(/\/$/, '') + '/' + modPrefix,
          `github-artifact-${variant}.zip`,
          b64z,
          new Uint8Array(zipBuf)
        );
        this._log(`Saved raw artifact zip under ${modPrefix}/ (extract manually)\n`);
      } catch (e) {
        this._log(`Could not save raw zip: ${e.message}\n`);
      }
      throw new Error(
        'No ' + wantExt + ' inside artifact zip. Open the zip from outputs or GitHub Actions page.'
      );
    }

    let fileName = extracted.name.split('/').pop() || `${moduleName}-${variant}${wantExt}`;
    if (!fileName.toLowerCase().endsWith(wantExt)) {
      fileName = `${moduleName}-${variant}${wantExt}`;
    }
    const b64 = this._bytesToBase64(extracted.bytes);
    const outDest = (getSettings().androidGithubOutputDest || 'project').toLowerCase();

    const result = {
      fileName,
      dirUrl: null,
      fullUrl: null,
      outDirRel: null,
      downloadUrl: null,
      bytes: extracted.bytes,
      b64,
    };

    if (outDest === 'project' || outDest === 'both') {
      const outDirRel =
        format === 'aab'
          ? `${modPrefix}/bundle/${variant}`
          : `${modPrefix}/apk/${variant}`;
      const root = projectRootUrl.replace(/\/$/, '');
      const segments = outDirRel.split('/');
      let cur = root;
      for (const seg of segments) {
        const next = `${cur}/${seg}`;
        try {
          if (!(await fs(next).exists())) await fs(cur).createDirectory(seg);
        } catch (_) {}
        cur = next;
      }
      await this._writeBinaryFile(cur, fileName, b64, extracted.bytes);
      result.dirUrl = cur;
      result.fullUrl = String(cur).replace(/\/+$/, '') + '/' + fileName;
      result.outDirRel = outDirRel + '/' + fileName;
      this._log(`Saved APK/AAB → ${result.outDirRel} (${extracted.bytes.byteLength} bytes)\n`);
    }

    if (outDest === 'download' || outDest === 'both') {
      try {
        const saved = await this._copyBytesToDownloads(fileName, b64, extracted.bytes);
        result.downloadUrl = saved.url;
        if (!result.outDirRel) result.outDirRel = 'Download/' + saved.fileName;
        this._log(`Saved to Download/${saved.fileName}\n`);
      } catch (e) {
        this._log(`Download folder save skipped: ${e.message}\n`);
      }
    }

    return result;
  }

  /**
   * Save APK/AAB into public Download via Acode fs (overwrites clean filename instead of creating `(1)(2)` duplicates).
   */
  async _copyBytesToDownloads(fileName, b64, bytes) {
    const roots = [
      'file:///storage/emulated/0/Download',
      'file:///sdcard/Download',
      'file:///storage/emulated/0/Downloads',
      'file:///sdcard/Downloads',
    ];
    let lastErr = null;
    for (const root of roots) {
      try {
        await this._writeBinaryFile(root, fileName, b64, bytes);
        return { root, fileName, url: root + '/' + fileName };
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('Could not write to Download folder');
  }

  async _copyProjectFileToDownloads(fileUrl, fileName) {
    const fsApi = acode.require('fs') || acode.require('fsOperation');
    const url = String(fileUrl || '');
    let raw = null;
    try {
      raw = await fsApi(url).readFile('base64');
    } catch (_) {
      try {
        raw = await fsApi(url).readFile();
      } catch (e2) {
        throw new Error('Cannot read output file: ' + (e2.message || e2));
      }
    }
    let b64;
    let bytes;
    if (typeof raw === 'string') {
      b64 = raw.replace(/\s/g, '');
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
    } else {
      bytes =
        raw instanceof ArrayBuffer
          ? new Uint8Array(raw)
          : raw instanceof Uint8Array
            ? raw
            : new Uint8Array(raw.buffer || raw);
      b64 = this._bytesToBase64(bytes);
    }
    return this._copyBytesToDownloads(fileName || url.split('/').pop(), b64, bytes);
  }

  _bytesToBase64(u8) {
    return bytesToBase64(u8);
  }

  async _writeBinaryFile(dirUrl, fileName, b64, bytes) {
    const fsApi = acode.require('fs');
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (u8.byteLength < 4 || u8[0] !== 0x50 || u8[1] !== 0x4b) {
      const hx = Array.from(u8.subarray(0, 8)).map((b) => b.toString(16).padStart(2, '0')).join(' ');
      this._log(`Bad APK magic: ${hx} (len=${u8.byteLength})\n`);
      throw new Error('Extracted payload is not a valid ZIP/APK (bad magic)');
    }
    const ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
    const target = String(dirUrl).replace(/\/$/, '') + '/' + fileName;

    const verify = async () => {
      try {
        const raw = await fsApi(target).readFile();
        let head;
        if (raw instanceof ArrayBuffer) head = new Uint8Array(raw);
        else if (raw && raw.buffer) head = new Uint8Array(raw.buffer || raw);
        else if (typeof raw === 'string') {
          return raw.charCodeAt(0) === 0x50 && raw.charCodeAt(1) === 0x4b;
        } else return false;
        return head && head.byteLength >= 4 && head[0] === 0x50 && head[1] === 0x4b;
      } catch (_) {
        return false;
      }
    };

    const attempts = [
      async () => {
        const f = fsApi(target);
        if (await f.exists()) await f.writeFile(ab);
        else await fsApi(dirUrl).createFile(fileName, ab);
      },
      async () => {
        const f = fsApi(target);
        if (await f.exists()) await f.writeFile(u8);
        else await fsApi(dirUrl).createFile(fileName, u8);
      },
      async () => {
        const f = fsApi(target);
        if (typeof f.writeFile === 'function') await f.writeFile(b64, 'base64');
        else await fsApi(dirUrl).createFile(fileName, b64, { encoding: 'base64' });
      },
      async () => {
        const blob = new Blob([u8], { type: 'application/vnd.android.package-archive' });
        const f = fsApi(target);
        if (await f.exists()) await f.writeFile(blob);
        else await fsApi(dirUrl).createFile(fileName, blob);
      },
    ];

    let last;
    for (const fn of attempts) {
      try {
        await fn();
        const ok = await verify();
        if (ok === false) {
          last = new Error('verify magic failed after write');
          continue;
        }
        this._log(`Binary write OK (${u8.byteLength} bytes) → ${fileName}\n`);
        return;
      } catch (e) {
        last = e;
      }
    }
    throw last || new Error('binary write failed');
  }

  /**
   * Robust ZIP extract with variant/flavor scoring (prefers matching variant, signed, and universal APK).
   */
  async _unzipFindBinary(arrayBuffer, ext, preferredVariant = 'debug') {
    const u8 = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const extLower = String(ext || '').toLowerCase();
    const files = [];

    let eocd = -1;
    for (let i = u8.length - 22; i >= 0 && i > u8.length - 65557; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }

    const tryPush = async (name, method, data) => {
      if (!name || name.endsWith('/')) return;
      if (!name.toLowerCase().endsWith(extLower)) return;
      let out = null;
      if (method === 0) out = data;
      else if (method === 8) {
        try {
          out = await this._inflateRaw(data);
        } catch (e1) {
          try {
            out = await this._inflateZlib(data);
          } catch (e2) {
            this._log(`inflate fail ${name}: ${e1.message}\n`);
            return;
          }
        }
      } else {
        this._log(`skip ${name}: compression method ${method}\n`);
        return;
      }
      if (!out || out.byteLength < 4) return;
      if (out[0] !== 0x50 || out[1] !== 0x4b) {
        this._log(`skip ${name}: not PK magic (got ${out[0]},${out[1]})\n`);
        return;
      }
      files.push({ name, bytes: out });
      this._log(`extracted ${name} (${out.byteLength} bytes)\n`);
    };

    if (eocd >= 0) {
      const cdSize = view.getUint32(eocd + 12, true);
      const cdOffset = view.getUint32(eocd + 16, true);
      let off = cdOffset;
      const cdEnd = cdOffset + cdSize;
      while (off + 46 <= cdEnd && off + 46 <= u8.length) {
        if (view.getUint32(off, true) !== 0x02014b50) break;
        const method = view.getUint16(off + 10, true);
        const compSize = view.getUint32(off + 20, true);
        const nameLen = view.getUint16(off + 28, true);
        const extraLen = view.getUint16(off + 30, true);
        const commentLen = view.getUint16(off + 32, true);
        const localOff = view.getUint32(off + 42, true);
        const name = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nameLen));
        if (localOff + 30 <= u8.length && view.getUint32(localOff, true) === 0x04034b50) {
          const lNameLen = view.getUint16(localOff + 26, true);
          const lExtraLen = view.getUint16(localOff + 28, true);
          const dataStart = localOff + 30 + lNameLen + lExtraLen;
          const dataEnd = dataStart + compSize;
          if (dataEnd <= u8.length) {
            await tryPush(name, method, u8.subarray(dataStart, dataEnd));
          }
        }
        off += 46 + nameLen + extraLen + commentLen;
      }
    }

    if (!files.length) {
      let offset = 0;
      while (offset + 30 < u8.length) {
        const sig = view.getUint32(offset, true);
        if (sig !== 0x04034b50) {
          offset++;
          continue;
        }
        const flags = view.getUint16(offset + 6, true);
        const method = view.getUint16(offset + 8, true);
        const compSize = view.getUint32(offset + 18, true);
        const nameLen = view.getUint16(offset + 26, true);
        const extraLen = view.getUint16(offset + 28, true);
        const name = new TextDecoder().decode(u8.subarray(offset + 30, offset + 30 + nameLen));
        const dataStart = offset + 30 + nameLen + extraLen;
        if (flags & 0x8) {
          offset = dataStart + 1;
          continue;
        }
        const dataEnd = dataStart + compSize;
        if (dataEnd > u8.length) break;
        await tryPush(name, method, u8.subarray(dataStart, dataEnd));
        offset = dataEnd;
      }
    }

    if (!files.length) return null;
    if (files.length > 1) {
      this._log(`Multiple outputs found: ${files.map((f) => f.name).join(', ')}\n`);
    }

    const vLower = String(preferredVariant || 'debug').toLowerCase();
    const score = (entry) => {
      const n = entry.name.toLowerCase();
      let s = 0;
      if (n.includes(vLower)) s += 100;
      if (!n.includes('unsigned')) s += 50;
      if (n.includes('universal')) s += 20;
      if (n.includes('androidtest') || n.includes('-test')) s -= 200;
      return s;
    };
    files.sort((a, b) => {
      const ds = score(b) - score(a);
      if (ds !== 0) return ds;
      return b.bytes.byteLength - a.bytes.byteLength;
    });
    const topScore = score(files[0]);
    const tied = files.filter((f) => score(f) === topScore && topScore > 0);
    if (tied.length > 1) {
      return await this._promptFlavorChoice(tied);
    }
    return files[0];
  }

  async _promptFlavorChoice(candidates) {
    return new Promise((resolve) => {
      const esc = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const itemsHtml = candidates.map((c, idx) => {
        const kb = (c.bytes.byteLength / 1024).toFixed(0);
        const name = c.name.split('/').pop();
        return `<button type="button" class="xhlp-flavor-opt" data-idx="${idx}" style="display:block;width:100%;text-align:left;padding:8px 10px;margin:4px 0;background:#2b2b2b;color:#eee;border:1px solid #444;border-radius:4px;cursor:pointer;"><b>${esc(name)}</b> <span style="opacity:0.65;font-size:0.75rem;">(${kb} KB)</span></button>`;
      }).join('');
      let settled = false;
      const done = (entry) => {
        if (settled) return;
        settled = true;
        resolve(entry);
      };
      const modal = new Modal('Multiple Build Outputs', `<div style="font-size:0.84rem;"><p style="margin:0 0 8px;">Select which flavor / APK to keep:</p>${itemsHtml}</div>`, [
        {
          label: 'Use First',
          isPrimary: true,
          onClick: () => {
            modal.hide();
            done(candidates[0]);
          },
        },
      ]);
      const origHide = modal.hide.bind(modal);
      modal.hide = () => {
        origHide();
        done(candidates[0]);
      };
      modal.show();
      modal.overlay.querySelectorAll('.xhlp-flavor-opt').forEach((btn) => {
        btn.onclick = () => {
          const idx = parseInt(btn.dataset.idx, 10) || 0;
          modal.hide();
          done(candidates[idx] || candidates[0]);
        };
      });
    });
  }

  async _inflateRaw(compressed) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream not available');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([compressed]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  async _inflateZlib(compressed) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream not available');
    }
    const ds = new DecompressionStream('deflate');
    const stream = new Blob([compressed]).stream().pipeThrough(ds);
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }

  // --- Run history & artifact cleanup helpers ---
  async listWorkflowRuns(token, repo, perPage = 10) {
    const res = await gh(token, `/repos/${repo}/actions/runs?per_page=${perPage}`);
    return res.workflow_runs || [];
  }

  async deleteWorkflowRun(token, repo, runId) {
    await gh(token, `/repos/${repo}/actions/runs/${runId}`, { method: 'DELETE' });
    return true;
  }

  async listRepoArtifacts(token, repo, perPage = 30) {
    const res = await gh(token, `/repos/${repo}/actions/artifacts?per_page=${perPage}`);
    return res.artifacts || [];
  }

  async deleteRepoArtifact(token, repo, artifactId) {
    await gh(token, `/repos/${repo}/actions/artifacts/${artifactId}`, { method: 'DELETE' });
    return true;
  }
}

export const androidGithubBuildManager = new AndroidGithubBuildManager();
