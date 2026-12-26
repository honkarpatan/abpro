import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TOOLCHAIN_MATRIX,
  DEFAULT_TOOLCHAIN,
  resolveToolchainForAgp,
  validateToolchain,
  generateGradleWrapperProperties,
  generateGradlewScript,
} from '../src/setup/toolchainMatrix.js';
import {
  shellQuote,
  STATIC_BUILD_SCRIPT,
  buildInvocationCommand,
  parseXhlpResult,
  computeLogChunk,
} from '../src/generation/bundle/buildScriptHelper.js';
import { DiagnosticLogger, redactSecrets } from '../src/services/diagnosticLogger.js';
import { parseBuildProblems, summarizeProblems } from '../src/run/problemsParser.js';
import {
  parseAapt2Badging,
  isLoopbackHost,
  HandoffDriver,
  AdbDriver,
  ShareDriver,
  createInstallDriver,
} from '../src/run/installDriver.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ABP_ROOT = path.resolve(__dirname, '..');

test('B2 toolchainMatrix: AGP 8.5.2 resolves to Gradle 8.7 and rejects 8.5', () => {
  assert.equal(DEFAULT_TOOLCHAIN.agp, '8.5.2');
  assert.equal(DEFAULT_TOOLCHAIN.recommendedGradle, '8.7');
  assert.equal(resolveToolchainForAgp('8.5.2').minGradle, '8.7');

  const bad = validateToolchain({ agpVersion: '8.5.2', gradleVersion: '8.5', jdkVersion: '17' });
  assert.equal(bad.ok, false);
  assert.equal(bad.issues[0].code, 'GRADLE_TOO_OLD');

  const good = validateToolchain({ agpVersion: '8.5.2', gradleVersion: '8.7', jdkVersion: '17' });
  assert.equal(good.ok, true);
  assert.equal(good.issues.length, 0);

  const oldJdk = validateToolchain({ agpVersion: '8.5.2', gradleVersion: '8.7', jdkVersion: '11' });
  assert.equal(oldJdk.ok, false);
  assert.equal(oldJdk.issues[0].code, 'JDK_TOO_OLD');

  const props = generateGradleWrapperProperties('8.7');
  assert.match(props, /gradle-8\.7-bin\.zip/);
  assert.match(props, /validateDistributionUrl=true/);

  const gradlew = generateGradlewScript();
  assert.match(gradlew, /^#!\/bin\/sh/);
  assert.match(gradlew, /gradle-wrapper\.jar/);
  assert.ok(TOOLCHAIN_MATRIX.length >= 4);
});

test('B1/B4/S8 buildScriptHelper: static script, safe quoting, XHLP_RESULT parsing', () => {
  // Ensure static script cleans stale outputs and captures exit code before deciding outcome
  assert.match(STATIC_BUILD_SCRIPT, /rm -rf \.\/app\/build\/outputs\/apk/);
  assert.match(STATIC_BUILD_SCRIPT, /RC=\$\?/);
  assert.match(STATIC_BUILD_SCRIPT, /XHLP_RESULT status=SUCCESS rc=0 path=\$FOUND/);
  assert.doesNotMatch(STATIC_BUILD_SCRIPT, /2>&1\s*\|\s*tee/);

  // Injection attempt in project path must stay single-quoted
  const quoted = shellQuote(`/sdcard/my app'; rm -rf /; #`);
  assert.equal(quoted, `'/sdcard/my app'\\''; rm -rf /; #'`);

  const cmd = buildInvocationCommand('/public/abp/temp_build_script.sh', {
    projectRoot: `/sdcard/App's Demo`,
    androHome: '/public/abp',
    javaHome: '/usr/lib/jvm/java-17-openjdk',
    gradleHome: '/public/abp/gradle',
    aapt2Path: '/public/abp/build-tools/34.0.0/aapt2',
    logFile: '/sdcard/App/.xhlp-cache/build.log',
    gradleTask: 'assembleDebug',
    format: 'apk',
    variant: 'debug',
  });
  assert.match(cmd, /^sh '\/public\/abp\/temp_build_script\.sh' /);
  assert.match(cmd, /'\/sdcard\/App'\\''s Demo'/);

  // XHLP_RESULT parsing
  const ok = parseXhlpResult('noise\nXHLP_RESULT status=SUCCESS rc=0 path=/sdcard/app-debug.apk\n--- Process Finished ---');
  assert.deepEqual(ok, { found: true, status: 'SUCCESS', rc: 0, reason: null, path: '/sdcard/app-debug.apk' });

  const fail = parseXhlpResult('XHLP_RESULT status=FAILED rc=1 reason=missing_fresh_artifact path=');
  assert.deepEqual(fail, { found: true, status: 'FAILED', rc: 1, reason: 'missing_fresh_artifact', path: '' });

  const pending = parseXhlpResult('Running Gradle...\n> Task :app:compileDebugKotlin');
  assert.equal(pending.found, false);

  // Log truncation reset
  const chunk = computeLogChunk('new', 120);
  assert.equal(chunk.reset, true);
  assert.equal(chunk.chunk, 'new');
  assert.equal(chunk.nextLength, 3);
});

test('OP1 diagnosticLogger: redacts secrets and caps ring buffer', () => {
  const logger = new DiagnosticLogger(3);
  logger.info('Auth', 'Token=ghp_1234567890abcdefghijklmnop');
  logger.warn('Sign', '--ks-pass pass:SuperSecret123 --key-pass pass:AliasSecret456');
  logger.error('Net', 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.abc.def');
  logger.debug('Extra', 'password=my_password_value');

  const entries = logger.getEntries();
  assert.equal(entries.length, 3); // capped at capacity 3
  const report = logger.formatReport();
  assert.doesNotMatch(report, /SuperSecret123/);
  assert.doesNotMatch(report, /AliasSecret456/);
  assert.doesNotMatch(report, /eyJhbGciOiJIUzI1NiJ9/);
  assert.doesNotMatch(report, /my_password_value/);
  assert.match(redactSecrets('github_pat_11AAAAAA_BBBBBBBBBBBB'), /REDACTED/);
});

test('P1 problemsParser: parses kotlinc, javac, aapt2, and gradle errors', () => {
  const sample = [
    'e: file:///sdcard/MyApp/app/src/main/java/com/example/MainActivity.kt:14:9 Unresolved reference: foo',
    '/sdcard/MyApp/app/src/main/java/com/example/Helper.java:42: error: cannot find symbol',
    'ERROR: /sdcard/MyApp/app/src/main/res/layout/activity_main.xml:19: AAPT: error: resource color/missing not found.',
    "Build file '/sdcard/MyApp/app/build.gradle' line: 27",
    "> Execution failed for task ':app:compileDebugKotlin'.",
    'w: file:///sdcard/MyApp/app/src/main/java/com/example/MainActivity.kt:8:5 Unused variable',
  ].join('\n');

  const problems = parseBuildProblems(sample);
  assert.equal(problems.length, 5);
  assert.equal(problems[0].tool, 'kotlinc');
  assert.equal(problems[0].line, 14);
  assert.equal(problems[1].tool, 'javac');
  assert.equal(problems[2].tool, 'aapt2');
  assert.equal(problems[3].tool, 'gradle');
  assert.equal(problems[3].line, 27);
  const summary = summarizeProblems(problems);
  assert.deepEqual(summary, { total: 5, errors: 4, warnings: 1 });
});

test('P1 installDriver: badging parser, handoff gating, and loopback-only ADB', async () => {
  const badging = parseAapt2Badging(
    "package: name='com.example.demo' versionCode='12' versionName='1.2.0'\n" +
      "launchable-activity: name='com.example.demo.MainActivity' label='Demo'"
  );
  assert.deepEqual(badging, {
    packageName: 'com.example.demo',
    versionCode: '12',
    versionName: '1.2.0',
    launchableActivity: 'com.example.demo.MainActivity',
  });

  // Missing launchAppWithFile -> falls back to ShareDriver
  const fallback = createInstallDriver({ systemApi: {} });
  assert.ok(fallback instanceof ShareDriver);
  const noApiRes = await fallback.install('/sdcard/app-debug.apk');
  assert.equal(noApiRes.ok, false);
  assert.equal(noApiRes.code, 'API_UNAVAILABLE');

  // Present launchAppWithFile -> uses HandoffDriver
  let called = null;
  const handoff = createInstallDriver({
    systemApi: {
      launchAppWithFile: async (url, mime) => {
        called = { url, mime };
      },
      launchApp: async () => {},
    },
  });
  assert.ok(handoff instanceof HandoffDriver);
  const okRes = await handoff.install('/sdcard/app-debug.apk');
  assert.equal(okRes.ok, true);
  assert.equal(called.mime, 'application/vnd.android.package-archive');

  // ADB rejects non-loopback host
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('192.168.1.50'), false);
  const badAdb = new AdbDriver({ host: '192.168.1.50', port: 5555, exec: async () => 'Success' });
  const badAdbRes = await badAdb.install('/sdcard/app-debug.apk');
  assert.equal(badAdbRes.ok, false);
  assert.equal(badAdbRes.code, 'ADB_NON_LOOPBACK');

  // ADB succeeds on loopback
  const goodAdb = new AdbDriver({ host: '127.0.0.1', port: 5555, exec: async () => 'Success' });
  const goodAdbRes = await goodAdb.install('/sdcard/app-debug.apk');
  assert.equal(goodAdbRes.ok, true);
});

test('S1/S2/S3/S6/OP1/PV3 static source hygiene checks', () => {
  const setupSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/setup/setupScript.js'), 'utf8');
  assert.doesNotMatch(setupSrc, /--no-check-certificate/);
  assert.match(setupSrc, /fetch_verified/);

  const pathSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/services/pathManager.js'), 'utf8');
  assert.doesNotMatch(pathSrc, /refs\/heads\/main/);
  assert.doesNotMatch(pathSrc, /gradle-8\.5-bin\.zip/);

  const ksSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/generation/bundle/keystoreManager.js'), 'utf8');
  assert.doesNotMatch(ksSrc, /--ks-pass pass:/);
  assert.doesNotMatch(ksSrc, /--key-pass pass:/);
  assert.doesNotMatch(ksSrc, /-storepass "/);
  assert.match(ksSrc, /-storepass:file/);
  assert.match(ksSrc, /--ks-pass "file:\$SP_FILE"/);
  assert.match(ksSrc, /trap cleanup EXIT/);

  const previewClientSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/preview/external/PreviewHostClient.js'), 'utf8');
  assert.match(previewClientSrc, /External preview requires a pairing token/);

  const webpackSrc = fs.readFileSync(path.join(ABP_ROOT, 'webpack.config.js'), 'utf8');
  assert.doesNotMatch(webpackSrc, /drop_console:\s*true/);
  assert.doesNotMatch(webpackSrc, /'console\.error'/);

  const logcatSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/preview/ui/LogcatUI.js'), 'utf8');
  assert.match(logcatSrc, />Preview Log</);

  const vfSrc = fs.readFileSync(path.join(ABP_ROOT, '../xhlp/src/renderers/ViewFactory.js'), 'utf8');
  assert.match(vfSrc, /new UnsupportedView\(this\.resolver, tagName\)/);
  assert.match(vfSrc, /renderer instanceof UnsupportedView/);
  assert.match(vfSrc, /MaterialButton/);
  assert.match(vfSrc, /TextInputLayout/);

  const ghSrc = fs.readFileSync(path.join(ABP_ROOT, 'src/generation/bundle/AndroidGithubBuild.js'), 'utf8');
  assert.match(ghSrc, /\.xhlp-cache/);
  assert.match(ghSrc, /build_log/);

  const gitignoreSrc = fs.readFileSync(path.join(ABP_ROOT, '.gitignore'), 'utf8');
  assert.match(gitignoreSrc, /\.devServer\/server\.key/);
  assert.match(gitignoreSrc, /\.xhlp-cache\//);
  assert.match(gitignoreSrc, /\*\.jks/);
});

test('applyJavaTargetToGradle maps Java 8 to VERSION_1_8 and Kotlin jvmTarget 1.8 (never 8)', async () => {
  const inspectorUrl = new URL('../src/generation/bundle/androidProjectInspector.js', import.meta.url);
  const agpJsonUrl = new URL('../src/generation/bundle/agpCompatibility.json', import.meta.url);
  const agpJson = fs.readFileSync(agpJsonUrl, 'utf8');
  const inspectorSrc = fs
    .readFileSync(inspectorUrl, 'utf8')
    .replace("import agpTable from './agpCompatibility.json';", `const agpTable = ${agpJson};`);
  const { applyJavaTargetToGradle, classifyBuildError } = await import(
    `data:text/javascript;base64,${Buffer.from(inspectorSrc).toString('base64')}`
  );

  const sampleGroovy = `
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_1_8
        targetCompatibility JavaVersion.VERSION_1_8
    }
    kotlinOptions {
        jvmTarget = '1.8'
    }`;

  const out8 = applyJavaTargetToGradle(sampleGroovy, '8', false);
  assert.match(out8, /JavaVersion\.VERSION_1_8/);
  assert.match(out8, /jvmTarget = '1\.8'/);
  assert.doesNotMatch(out8, /jvmTarget = '8'/);

  const out17Kts = applyJavaTargetToGradle(
    sampleGroovy.replace("jvmTarget = '1.8'", 'jvmTarget = "1.8"'),
    '17',
    true
  );
  assert.match(out17Kts, /JavaVersion\.VERSION_17/);
  assert.match(out17Kts, /jvmTarget = "17"/);

  const healed = applyJavaTargetToGradle(
    `kotlinOptions { jvmTarget = '8' }\ncompilerOptions { jvmTarget.set(JvmTarget.JVM_8) }`,
    '',
    false
  );
  assert.match(healed, /jvmTarget = '1\.8'/);
  assert.match(healed, /JvmTarget\.JVM_1_8/);

  const classified = classifyBuildError('> Unknown Kotlin JVM target: 8');
  assert.equal(classified?.code, 'KOTLIN_JVM_TARGET');
  assert.deepEqual(classified?.fixAction, { type: 'fix_jvm_target' });
});

test('Zero native <select> or <input type="radio"> controls remain in abp/src/ UI files', () => {
  const uiFiles = [
    '../src/generation/bundle/BuildSettingsUI.js',
    '../src/generation/flutter/FlutterBuildManager.js',
    '../src/generation/flutter/FlutterSettingsUI.js',
    '../src/generation/flutter/FlutterPreviewUI.js',
    '../src/generation/project/uiComponents.js',
    '../src/preview/ui/toolbar/PreviewSettingsModal.js',
    '../src/reusable/CustomSelect.js',
    '../src/reusable/CustomRadio.js',
  ];
  for (const rel of uiFiles) {
    const src = fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
    // Ignore comments mentioning <select> / <input type="radio">
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(codeOnly, /<select\b/i, `${rel} must not use native <select>`);
    assert.doesNotMatch(codeOnly, /type\s*=\s*["']radio["']/i, `${rel} must not use native radio inputs`);
  }

  const flutterSetupSrc = fs.readFileSync(
    new URL('../src/generation/flutter/flutterSetupUI.js', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(flutterSetupSrc, /--no-check-certificate/, 'flutterSetupUI must use strict TLS');
  assert.match(flutterSetupSrc, /https:\/\/\*\)/, 'flutterSetupUI must reject non-HTTPS URLs');

  const previewUiSrc = fs.readFileSync(
    new URL('../src/preview/ui/LayoutPreviewUI.js', import.meta.url),
    'utf8'
  );
  assert.match(previewUiSrc, /bindInteractions\(/, 'LayoutPreviewUI must bind Shadow-DOM-safe xhlp interactions');
  assert.match(previewUiSrc, /destroyInteractions\(/, 'LayoutPreviewUI must clean up interactions to prevent leaks');

  const stylesSrc = fs.readFileSync(new URL('../src/styles/styles.js', import.meta.url), 'utf8');
  assert.match(stylesSrc, /import\s+\{\s*customSelectStyles\s*\}\s+from\s+'\.\/customSelectStyles\.js'/, 'styles.js must import customSelectStyles');
  assert.match(stylesSrc, /export const pageStyles = .*\+ customSelectStyles/, 'pageStyles must include customSelectStyles so New Project selects stay styled');

  const ccsSrc = fs.readFileSync(new URL('../src/styles/customSelectStyles.js', import.meta.url), 'utf8');
  assert.match(ccsSrc, /\.andro-config-page \.xcs-trigger/, 'New Project flat underline select style must be preserved');

  const toolbarSrc = fs.readFileSync(new URL('../src/preview/ui/toolbar/ToolbarControls.js', import.meta.url), 'utf8');
  assert.doesNotMatch(toolbarSrc, /\balert\s*\(/, 'ToolbarControls must not use blocking alert()');
  assert.doesNotMatch(toolbarSrc, /Settings panel coming soon/, 'ToolbarControls must open real preview settings modal');

  assert.match(previewUiSrc, /_cleanupPreviousScreen\(/, 'LayoutPreviewUI must safely clean up stale EditorFile instances');
  assert.match(previewUiSrc, /files\.includes\(prev\)/, 'LayoutPreviewUI must skip remove() on already-closed EditorFile');
  assert.match(previewUiSrc, /window\.XHLP_PREVIEW_SCREEN = null/, 'LayoutPreviewUI must clear stale singleton ref');
  assert.match(previewUiSrc, /this\.manualRefresh\(\);[\s\S]*Engine Initialized successfully/, 'LayoutPreviewUI must trigger initial render immediately after mount');

  const commandsSrc = fs.readFileSync(new URL('../src/commands/commands.js', import.meta.url), 'utf8');
  const autoImportSrc = fs.readFileSync(new URL('../src/services/autoImport.js', import.meta.url), 'utf8');
  assert.doesNotMatch(commandsSrc, /Ctrl-Alt-f'/, 'openAndroidFeatureStore must not conflict with Acode formatCode (Mod-Alt-f)');
  assert.doesNotMatch(autoImportSrc, /Ctrl-Alt-I'/, 'xhlpAutoImport must not conflict with openAndroidBuilder (Ctrl-Alt-i)');
});
