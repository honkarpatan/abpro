import { writeShared } from '../../services/terminalManager.js';
import { BuildUI } from './buildUI.js';
import { copyFile } from '../../operations/fileOperations.js';
import { keystoreManager } from './keystoreManager.js';
import { getResolvedPaths } from '../../services/pathManager.js';
import { getSettings } from '../../services/settings.js';
import { androidGithubBuildManager } from './AndroidGithubBuild.js';
import { diagnosticLogger } from '../../services/diagnosticLogger.js';
import { parseBuildProblems } from '../../run/problemsParser.js';
import { createInstallDriver } from '../../run/installDriver.js';
import {
  STATIC_BUILD_SCRIPT,
  buildInvocationCommand,
  computeLogChunk,
  normalizePosixPath,
  parseXhlpResult,
  shellQuote,
} from './buildScriptHelper.js';

const fs = acode.require('fs');

function toBase64(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class BuildManager {
  constructor() {
    this.ui = new BuildUI();
    this.isBuilding = false;
    this.currentInterval = null;
  }

  async startBuild(currentFileUrl, options = { variant: 'debug', format: 'apk', signingInfo: null }) {
    const mode = (getSettings().androidBuildVia || 'github').toLowerCase();
    if (mode === 'github') {
      return androidGithubBuildManager.startBuild(currentFileUrl, options);
    }

    if (this.currentInterval) clearInterval(this.currentInterval);
    this.isBuilding = false;

    // --- Project Root Detection ---
    let appIndex = currentFileUrl.indexOf('/app/src/main/java');
    if (appIndex === -1) appIndex = currentFileUrl.indexOf('/src/main/java');

    if (appIndex === -1) {
      window.toast('Open a Java/Kotlin file first', 3000);
      return;
    }

    const projectRootUrl = currentFileUrl.substring(0, appIndex);
    let projectRootShell = projectRootUrl;

    if (projectRootUrl.startsWith('file://')) {
      projectRootShell = projectRootUrl.replace('file://', '');
    } else if (projectRootUrl.includes('content://')) {
      const decoded = decodeURIComponent(projectRootUrl);
      if (decoded.includes('primary:')) {
        const pathAfterPrimary = decoded.split('primary:').pop();
        const cleanPath = pathAfterPrimary.startsWith('/') ? pathAfterPrimary.substring(1) : pathAfterPrimary;
        projectRootShell = `/sdcard/${cleanPath}`;
      } else {
        window.toast('Only Internal Storage supported', 4000);
        return;
      }
    }

    // --- Fetch Dynamic Paths ---
    const paths = getResolvedPaths();
    const cleanPath = (p) => normalizePosixPath(p);

    const javaBin = cleanPath(paths.java.path);
    const javaHome = javaBin.replace(/\/bin\/java$/, '');
    const gradleBin = cleanPath(paths.gradle.path);
    const gradleHome = gradleBin.replace(/\/bin\/gradle$/, '');
    const buildToolsDir = paths.buildTools
      ? cleanPath(paths.buildTools.path)
      : `${window.ANDRO_HOME}/build-tools/34.0.0`;
    const aapt2Path = `${buildToolsDir}/aapt2`;

    // B4: Isolate build log inside .xhlp-cache/ instead of polluting project root.
    const cacheDirUrl = `${projectRootUrl}/.xhlp-cache`;
    const logFile = `${cleanPath(projectRootShell)}/.xhlp-cache/build.log`;
    const logUrl = `${cacheDirUrl}/build.log`;
    const wrapperScript = `${cleanPath(window.ANDRO_HOME)}/temp_build_script.sh`;

    this.isBuilding = true;

    this.ui.show(() => {
      this.isBuilding = false;
      if (this.currentInterval) clearInterval(this.currentInterval);
      writeShared('\x03');
      window.toast('Build Cancelled', 2000);
    });

    try {
      this.ui.setBuildMeta?.({
        mode: 'terminal',
        variant: options.variant || 'debug',
        format: options.format || 'apk',
        projectRoot: projectRootShell,
      });
    } catch (metaErr) {
      diagnosticLogger.debug('BuildManager', 'setBuildMeta failed', metaErr);
    }

    try {
      // --- Ensure gradle.properties has absolute aapt2 path ---
      const gradlePropsUrl = `${projectRootUrl}/gradle.properties`;
      const requiredAaptLine = `android.aapt2FromMavenOverride=${aapt2Path}`;

      try {
        if (await fs(gradlePropsUrl).exists()) {
          const currentContent = await fs(gradlePropsUrl).readFile('utf-8');
          if (!currentContent.includes('android.aapt2FromMavenOverride')) {
            await fs(gradlePropsUrl).writeFile(currentContent + '\n' + requiredAaptLine + '\n');
          } else if (!currentContent.includes(aapt2Path)) {
            const updated = currentContent
              .split('\n')
              .map((line) => (line.startsWith('android.aapt2FromMavenOverride') ? requiredAaptLine : line))
              .join('\n');
            await fs(gradlePropsUrl).writeFile(updated);
          }
        } else {
          const defaultProps = [
            '# Optimized by Android Builder',
            'org.gradle.jvmargs=-Xmx1536m -Dfile.encoding=UTF-8 -Dkotlin.compiler.execution.strategy=in-process',
            'org.gradle.parallel=true',
            'org.gradle.daemon=false',
            'android.useAndroidX=true',
            'android.enableJetifier=true',
            'android.nonTransitiveRClass=true',
            'org.gradle.native=false',
            requiredAaptLine,
          ].join('\n');
          await fs(projectRootUrl).createFile('gradle.properties', defaultProps);
        }
      } catch (propErr) {
        diagnosticLogger.warn('BuildManager', 'Gradle props check failed', propErr);
        this.ui.appendLog(`Warning: Gradle Props check failed: ${propErr.message}`);
      }

      // --- Task Selection ---
      const variant = options.variant === 'release' ? 'release' : 'debug';
      const format = options.format === 'aab' ? 'aab' : 'apk';
      const gradleTask =
        format === 'aab'
          ? variant === 'release'
            ? 'bundleRelease'
            : 'bundleDebug'
          : variant === 'release'
            ? 'assembleRelease'
            : 'assembleDebug';

      // S8: Write static script (no interpolation) and invoke with quoted positional args.
      const b64Script = toBase64(STATIC_BUILD_SCRIPT);
      const createScriptCmd = `printf '%s' ${shellQuote(b64Script)} | base64 -d > ${shellQuote(wrapperScript)} && chmod 700 ${shellQuote(wrapperScript)}\r`;
      await writeShared(createScriptCmd);

      // Ensure .xhlp-cache directory & fresh log file exist
      try {
        if (!(await fs(cacheDirUrl).exists())) {
          await fs(projectRootUrl).createDirectory('.xhlp-cache');
        }
        if (await fs(logUrl).exists()) {
          await fs(logUrl).writeFile('Waiting...');
        } else {
          await fs(cacheDirUrl).createFile('build.log', 'Waiting...');
        }
      } catch (logInitErr) {
        diagnosticLogger.warn('BuildManager', 'Failed to pre-create .xhlp-cache/build.log', logInitErr);
      }

      const runCmd = buildInvocationCommand(wrapperScript, {
        projectRoot: projectRootShell,
        androHome: window.ANDRO_HOME,
        javaHome,
        gradleHome,
        aapt2Path,
        logFile,
        gradleTask,
        format,
        variant,
      });

      diagnosticLogger.info('BuildManager', `Launching ${gradleTask} (${format}/${variant})`);
      await writeShared(`${runCmd}\r`);

      this.monitorBuild(logUrl, projectRootUrl, variant, options.signingInfo);
    } catch (e) {
      diagnosticLogger.error('BuildManager', 'Build start failed', e);
      this.ui.appendLog(`Start Error: ${e.message}`);
      this.isBuilding = false;
    }
  }

  monitorBuild(logUrl, projectRootUrl, variant, signingInfo) {
    let lastLength = 0;
    let currentProgress = 0;
    let totalTasksEstimate = 40;
    let completedTasks = 0;
    let consecutivePollErrors = 0;

    if (this.currentInterval) clearInterval(this.currentInterval);

    this.currentInterval = setInterval(async () => {
      try {
        if (!this.isBuilding) {
          clearInterval(this.currentInterval);
          return;
        }
        if (!(await fs(logUrl).exists())) return;

        const content = await fs(logUrl).readFile('utf-8');
        consecutivePollErrors = 0;

        const { chunk: newChunk, nextLength } = computeLogChunk(content, lastLength);
        if (newChunk.length === 0 && nextLength === lastLength) return;
        lastLength = nextLength;

        const taskMatches = newChunk.match(/> Task :app:\w+/g);
        if (taskMatches) {
          completedTasks += taskMatches.length;
          currentProgress = Math.min(90, 10 + Math.floor((completedTasks / totalTasksEstimate) * 80));
        }

        let statusLine = null;
        const lines = newChunk.split('\n').filter((l) => l.trim().length > 0);
        for (let i = lines.length - 1; i >= 0; i--) {
          const line = lines[i];
          if (line.includes('Daemon') || line.includes('experimental')) continue;
          if (line.includes('BUILD_FAILED')) {
            statusLine = 'Build Failed';
            break;
          }
          if (line.includes('Configure project')) {
            statusLine = 'Configuring Project...';
            break;
          }
          if (line.includes('> Task :')) {
            const taskMatch = line.match(/> Task :app:(\w+)/);
            statusLine = taskMatch ? `Running: ${taskMatch[1]}` : line.trim();
            break;
          }
          if (line.includes('Running Gradle')) {
            statusLine = 'Starting Gradle...';
            break;
          }
        }

        let state = 'running';
        if (content.includes('Running Gradle')) {
          state = 'gradle';
          if (currentProgress < 10) currentProgress = 10;
        }
        if (content.includes('Configure project')) {
          state = 'gradle';
          if (currentProgress < 15) currentProgress = 15;
        }

        // B1: Decide outcome strictly from machine-readable XHLP_RESULT line.
        const result = parseXhlpResult(content);
        if (result.found && result.status === 'FAILED') {
          state = 'error';
          currentProgress = 100;
        }

        this.ui.updateProgress(currentProgress, statusLine, newChunk, state);

        if (result.found) {
          clearInterval(this.currentInterval);

          if (result.status === 'SUCCESS' && result.rc === 0 && result.path) {
            const targetApk = result.path.startsWith('file://') ? result.path : `file://${result.path}`;
            if (variant === 'release' && signingInfo) {
              this.ui.updateProgress(95, 'Signing APK...', 'Running apksigner...', 'running');
              keystoreManager.signApk(targetApk.replace('file://', ''), signingInfo, (signedPath) => {
                this.isBuilding = false;
                if (signedPath) {
                  this.ui.updateProgress(100, 'Signed & Ready', null, 'success');
                  this.handleSuccess(signedPath);
                } else {
                  this.ui.updateProgress(100, 'Signing Failed', null, 'error');
                  this.handleFailure(logUrl, content, 'Signing failed (check keystore details and logs).');
                }
              });
            } else {
              this.isBuilding = false;
              this.ui.updateProgress(100, 'Done', null, 'success');
              this.handleSuccess(targetApk);
            }
          } else {
            this.isBuilding = false;
            const reason = result.reason || `exit code ${result.rc}`;
            this.ui.updateProgress(100, `Build Failed (${reason})`, null, 'error');
            this.handleFailure(logUrl, content, `Build failed (${reason})`);
          }
        }
      } catch (e) {
        consecutivePollErrors++;
        diagnosticLogger.warn('BuildManager', `Log poll error #${consecutivePollErrors}`, e);
        if (consecutivePollErrors >= 5) {
          clearInterval(this.currentInterval);
          this.isBuilding = false;
          this.ui.updateProgress(100, 'Log Monitor Error', `Stopped polling: ${e.message}`, 'error');
          this.handleFailure(logUrl, '', `Log monitor failed: ${e.message}`);
        }
      }
    }, 500);
  }

  async handleSuccess(apkUrl) {
    const apkName = apkUrl.split('/').pop();
    const isApk = /\.apk$/i.test(apkName || '');
    const installDriver = createInstallDriver({ mode: 'auto' });

    this.ui.showResult(true, {
      apkName,
      originalPath: apkUrl,
      installLabel: installDriver.name === 'handoff' ? 'Install APK' : 'Share / Install APK',
      onInstall: isApk
        ? async () => {
            const res = await installDriver.install(apkUrl);
            window.toast(res.message, res.ok ? 3000 : 4500);
            if (!res.ok) {
              diagnosticLogger.warn('InstallDriver', res.message);
            }
          }
        : undefined,
      onDownload: async () => {
        const fsApi = acode.require('fs') || acode.require('fsOperation');
        const srcUrl = apkUrl.startsWith('file://') ? apkUrl : 'file://' + apkUrl;
        const roots = [
          'file:///storage/emulated/0/Download',
          'file:///sdcard/Download',
          'file:///storage/emulated/0/Downloads',
          'file:///sdcard/Downloads',
        ];

        const uniqueName = async (root, name) => {
          let dest = name;
          let n = 1;
          const dot = name.lastIndexOf('.');
          const base = dot > 0 ? name.slice(0, dot) : name;
          const ext = dot > 0 ? name.slice(dot) : '';
          while (await fsApi(root + '/' + dest).exists().catch(() => false)) {
            dest = `${base} (${n})${ext}`;
            n++;
          }
          return dest;
        };

        window.toast('Saving to Download…', 2000);

        try {
          let raw = null;
          try {
            raw = await fsApi(srcUrl).readFile('base64');
          } catch (_) {
            raw = await fsApi(srcUrl).readFile();
          }
          let lastErr = null;
          for (const root of roots) {
            try {
              const name = await uniqueName(root, apkName);
              const dest = root + '/' + name;
              if (typeof raw === 'string') {
                try {
                  await fsApi(dest).writeFile(raw, 'base64');
                } catch (_) {
                  await fsApi(root).createFile(name, raw, { encoding: 'base64' });
                }
              } else {
                const u8 =
                  raw instanceof Uint8Array
                    ? raw
                    : raw instanceof ArrayBuffer
                      ? new Uint8Array(raw)
                      : new Uint8Array(raw.buffer || raw);
                try {
                  if (await fsApi(dest).exists().catch(() => false)) await fsApi(dest).writeFile(u8);
                  else await fsApi(root).createFile(name, u8);
                } catch (_) {
                  await fsApi(root).createFile(name, u8, { overwrite: true });
                }
              }
              if (await fsApi(dest).exists().catch(() => false)) {
                window.toast('Saved to Download/' + name, 3500);
                return;
              }
            } catch (e) {
              lastErr = e;
            }
          }
          if (lastErr) throw lastErr;
        } catch (fsErr) {
          diagnosticLogger.warn('BuildManager', 'FS save failed, trying shell cp', fsErr);
        }

        // Fallback: safe quoted shell cp
        try {
          const sourcePath = normalizePosixPath(srcUrl);
          let destFileName = apkName;
          let destPath = `/sdcard/Download/${destFileName}`;
          let counter = 1;
          while (await fsApi(`file://${destPath}`).exists().catch(() => false)) {
            const dot = apkName.lastIndexOf('.');
            const namePart = dot > 0 ? apkName.substring(0, dot) : apkName;
            const extPart = dot > 0 ? apkName.substring(dot) : '';
            destFileName = `${namePart} (${counter})${extPart}`;
            destPath = `/sdcard/Download/${destFileName}`;
            counter++;
          }
          await writeShared(`cp -f ${shellQuote(sourcePath)} ${shellQuote(destPath)}\r`);
          setTimeout(async () => {
            if (await fsApi(`file://${destPath}`).exists().catch(() => false)) {
              window.toast('Saved to Download/' + destFileName, 3500);
            } else {
              window.toast('Save failed — check storage permission', 4000);
            }
          }, 2000);
        } catch (e) {
          diagnosticLogger.error('BuildManager', 'Fallback shell cp failed', e);
          window.toast('Save failed: ' + (e.message || e), 4000);
        }
      },
    });
  }

  async handleFailure(logUrl, logContent = '', summaryMessage = 'Build failed') {
    const problems = parseBuildProblems(logContent);
    const diagnosis =
      problems.length > 0
        ? {
            title: `${problems.length} build problem${problems.length === 1 ? '' : 's'} detected`,
            explanation: `${problems[0].tool}: ${problems[0].message}${problems[0].file ? ` (${problems[0].file}:${problems[0].line})` : ''}`,
          }
        : {
            title: 'Build failed',
            explanation: summaryMessage,
          };

    this.ui.showResult(false, {
      logPath: logUrl.replace('file://', ''),
      problems,
      diagnosis,
      onDownload: async () => {
        try {
          window.toast('Saving Log...', 1000);
          const destUrl = 'file:///storage/emulated/0/Download';
          const fileName = 'build_error.txt';
          const result = await copyFile(logUrl, destUrl, fileName);
          if (result.success) window.toast('Log Saved to Downloads', 3000);
        } catch (e) {
          diagnosticLogger.error('BuildManager', 'Save log failed', e);
          window.toast('Save Failed', 3000);
        }
      },
    });
  }
}

export const buildManager = new BuildManager();