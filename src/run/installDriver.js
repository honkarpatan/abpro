/**
 * P1: Install + Launch driver abstraction.
 * - Parses `aapt2 dump badging` output to recover packageName & launchable activity.
 * - HandoffDriver: gates strictly on `typeof system.launchAppWithFile === 'function'`
 *   (Acode v1.13.11 lacks REQUEST_INSTALL_PACKAGES in its manifest).
 * - ShareDriver: fallback using `fileAction` SEND intent or copy-to-Download guidance.
 * - AdbDriver: optional loopback-only (`127.0.0.1` / `localhost`) wireless ADB driver.
 */

export function parseAapt2Badging(output) {
  const text = String(output || '');
  const pkgMatch = text.match(/package:\s+name='([^']+)'(?:\s+versionCode='([^']*)')?(?:\s+versionName='([^']*)')?/);
  const actMatch = text.match(/launchable-activity:\s+name='([^']+)'/);
  if (!pkgMatch) {
    return null;
  }
  return {
    packageName: pkgMatch[1],
    versionCode: pkgMatch[2] || '',
    versionName: pkgMatch[3] || '',
    launchableActivity: actMatch ? actMatch[1] : null,
  };
}

export function isLoopbackHost(host) {
  const normalized = String(host || '').trim().toLowerCase();
  return normalized === '127.0.0.1' || normalized === 'localhost' || normalized === '::1';
}

export function formatLaunchComponent(packageName, launchableActivity) {
  if (!packageName || !launchableActivity) return null;
  if (launchableActivity.startsWith('.')) {
    return `${packageName}/${launchableActivity}`;
  }
  if (launchableActivity.includes('/')) return launchableActivity;
  return `${packageName}/${launchableActivity}`;
}

export class HandoffDriver {
  constructor(systemApi = typeof globalThis !== 'undefined' ? globalThis.system : null) {
    this.system = systemApi;
    this.name = 'handoff';
  }

  canInstall() {
    return Boolean(this.system && typeof this.system.launchAppWithFile === 'function');
  }

  canLaunch() {
    return Boolean(this.system && typeof this.system.launchApp === 'function');
  }

  async install(apkPath) {
    if (!this.canInstall()) {
      return {
        ok: false,
        driver: this.name,
        code: 'API_UNAVAILABLE',
        message: 'Acode build does not expose system.launchAppWithFile; save the APK to Downloads and tap it manually.',
      };
    }
    try {
      const url = apkPath.startsWith('file://') ? apkPath : `file://${apkPath}`;
      await this.system.launchAppWithFile(url, 'application/vnd.android.package-archive');
      return {
        ok: true,
        driver: this.name,
        message: 'Handed APK to Android package installer.',
      };
    } catch (err) {
      return {
        ok: false,
        driver: this.name,
        code: 'HANDOFF_FAILED',
        message: `Installer handoff failed: ${err?.message || err}`,
      };
    }
  }

  async launch(packageName, activity = null) {
    if (!this.canLaunch()) {
      return {
        ok: false,
        driver: this.name,
        code: 'API_UNAVAILABLE',
        message: 'Acode build does not expose system.launchApp; open the installed app from your launcher.',
      };
    }
    if (!packageName) {
      return {
        ok: false,
        driver: this.name,
        code: 'MISSING_PACKAGE',
        message: 'Package name could not be determined from APK metadata.',
      };
    }
    try {
      await this.system.launchApp(packageName, activity || undefined);
      return {
        ok: true,
        driver: this.name,
        message: `Launch requested for ${packageName}${activity ? `/${activity}` : ''}.`,
      };
    } catch (err) {
      return {
        ok: false,
        driver: this.name,
        code: 'LAUNCH_FAILED',
        message: `Could not launch ${packageName}: ${err?.message || err}`,
      };
    }
  }
}

export class ShareDriver {
  constructor(systemApi = typeof globalThis !== 'undefined' ? globalThis.system : null) {
    this.system = systemApi;
    this.name = 'share';
  }

  canInstall() {
    return Boolean(this.system && typeof this.system.fileAction === 'function');
  }

  async install(apkPath) {
    if (!this.canInstall()) {
      return {
        ok: false,
        driver: this.name,
        code: 'API_UNAVAILABLE',
        message: 'No system installer or share API available. Save APK to Download folder and open it from Files.',
      };
    }
    try {
      const url = apkPath.startsWith('file://') ? apkPath : `file://${apkPath}`;
      await this.system.fileAction(url, 'application/vnd.android.package-archive', 'SEND');
      return {
        ok: true,
        driver: this.name,
        message: 'Opened Android share sheet for APK.',
      };
    } catch (err) {
      return {
        ok: false,
        driver: this.name,
        code: 'SHARE_FAILED',
        message: `Share handoff failed: ${err?.message || err}`,
      };
    }
  }

  async launch() {
    return {
      ok: false,
      driver: this.name,
      code: 'UNSUPPORTED',
      message: 'Direct app launch requires HandoffDriver (system.launchApp) or AdbDriver.',
    };
  }
}

export class AdbDriver {
  constructor({ host = '127.0.0.1', port = 5555, exec = null } = {}) {
    this.host = host;
    this.port = Number(port) || 5555;
    this.exec = exec;
    this.name = 'adb';
  }

  get serial() {
    return `${this.host}:${this.port}`;
  }

  validateConfig() {
    if (!isLoopbackHost(this.host)) {
      return {
        ok: false,
        code: 'ADB_NON_LOOPBACK',
        message: `Refusing non-loopback ADB host "${this.host}". Use 127.0.0.1 (on-device Wireless Debugging).`,
      };
    }
    if (this.port < 1 || this.port > 65535) {
      return {
        ok: false,
        code: 'ADB_BAD_PORT',
        message: `Invalid ADB port: ${this.port}`,
      };
    }
    return { ok: true };
  }

  async install(apkPath) {
    const check = this.validateConfig();
    if (!check.ok) return { ...check, driver: this.name };
    if (typeof this.exec !== 'function') {
      return {
        ok: false,
        driver: this.name,
        code: 'ADB_EXEC_MISSING',
        message: 'ADB shell executor is not configured in this environment.',
      };
    }
    try {
      const clean = String(apkPath).replace(/^file:\/\//, '');
      const out = await this.exec(['adb', '-s', this.serial, 'install', '-r', clean]);
      const ok = /\bSuccess\b/.test(String(out || ''));
      return {
        ok,
        driver: this.name,
        code: ok ? 'OK' : 'ADB_INSTALL_FAILED',
        message: ok ? `Installed via ADB (${this.serial}).` : String(out || 'ADB install did not report Success.'),
      };
    } catch (err) {
      return {
        ok: false,
        driver: this.name,
        code: 'ADB_INSTALL_ERROR',
        message: `ADB install error: ${err?.message || err}`,
      };
    }
  }

  async launch(packageName, launchableActivity = null) {
    const check = this.validateConfig();
    if (!check.ok) return { ...check, driver: this.name };
    if (typeof this.exec !== 'function') {
      return {
        ok: false,
        driver: this.name,
        code: 'ADB_EXEC_MISSING',
        message: 'ADB shell executor is not configured in this environment.',
      };
    }
    const component = formatLaunchComponent(packageName, launchableActivity);
    if (!component) {
      return {
        ok: false,
        driver: this.name,
        code: 'MISSING_ACTIVITY',
        message: 'Package name and launchable activity are required for ADB launch.',
      };
    }
    try {
      const out = await this.exec(['adb', '-s', this.serial, 'shell', 'am', 'start', '-n', component]);
      const failed = /Error|Exception/i.test(String(out || ''));
      return {
        ok: !failed,
        driver: this.name,
        code: failed ? 'ADB_LAUNCH_FAILED' : 'OK',
        message: failed ? String(out) : `Launched ${component} via ADB.`,
      };
    } catch (err) {
      return {
        ok: false,
        driver: this.name,
        code: 'ADB_LAUNCH_ERROR',
        message: `ADB launch error: ${err?.message || err}`,
      };
    }
  }
}

export function createInstallDriver({ mode = 'auto', systemApi, adbConfig } = {}) {
  if (mode === 'adb') {
    return new AdbDriver(adbConfig);
  }
  const handoff = new HandoffDriver(systemApi);
  if (handoff.canInstall()) return handoff;
  return new ShareDriver(systemApi);
}
