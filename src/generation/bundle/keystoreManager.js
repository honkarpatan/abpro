import { writeShared } from '../../services/terminalManager.js';
import { getResolvedPaths } from '../../services/pathManager.js';
import { shellQuote } from './buildScriptHelper.js';
import { diagnosticLogger } from '../../services/diagnosticLogger.js';

const fs = acode.require('fs');

function toBase64(text) {
    const bytes = new TextEncoder().encode(String(text ?? ''));
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

/**
 * Build a POSIX shell command that writes keystore/key passwords to ephemeral 0600 files
 * (never exposed in CLI arguments / ps / shell history) and removes them on exit.
 */
export function buildKeytoolScript({ keytoolPath, fullPath, alias, storePass, keyPass, dname }) {
    const storeB64 = toBase64(storePass);
    const keyB64 = toBase64(keyPass);
    const dnameStr = `CN=${dname.cn}, OU=${dname.ou}, O=${dname.o}, L=${dname.l}, ST=${dname.st}, C=${dname.c}`;
    return `#!/bin/sh
set -eu
umask 077
SP_FILE=$(mktemp)
KP_FILE=$(mktemp)
cleanup() {
  rm -f "$SP_FILE" "$KP_FILE"
}
trap cleanup EXIT INT TERM
printf '%s' ${shellQuote(storeB64)} | base64 -d > "$SP_FILE"
printf '%s' ${shellQuote(keyB64)} | base64 -d > "$KP_FILE"
${shellQuote(keytoolPath)} -genkeypair -v -keystore ${shellQuote(fullPath)} -storepass:file "$SP_FILE" -alias ${shellQuote(alias)} -keypass:file "$KP_FILE" -keyalg RSA -keysize 2048 -validity 10000 -dname ${shellQuote(dnameStr)}
`;
}

export function buildApksignerScript({ javaBin, apksignerJar, ksPath, alias, storePass, keyPass, signedPath, unsignedPath }) {
    const storeB64 = toBase64(storePass);
    const keyB64 = toBase64(keyPass);
    return `#!/bin/sh
set -eu
umask 077
SP_FILE=$(mktemp)
KP_FILE=$(mktemp)
cleanup() {
  rm -f "$SP_FILE" "$KP_FILE"
}
trap cleanup EXIT INT TERM
printf '%s' ${shellQuote(storeB64)} | base64 -d > "$SP_FILE"
printf '%s' ${shellQuote(keyB64)} | base64 -d > "$KP_FILE"
${shellQuote(javaBin)} -jar ${shellQuote(apksignerJar)} sign --ks ${shellQuote(ksPath)} --ks-pass "file:$SP_FILE" --ks-key-alias ${shellQuote(alias)} --key-pass "file:$KP_FILE" --out ${shellQuote(signedPath)} ${shellQuote(unsignedPath)}
`;
}

export class KeystoreManager {
    getSanitizedPath(rawPath) {
        let path = String(rawPath || '');
        if (path.includes('content://')) {
            const decoded = decodeURIComponent(path);
            if (decoded.includes('primary:')) {
                path = '/sdcard/' + decoded.split('primary:').pop();
            }
        } else if (path.startsWith('file://')) {
            path = path.replace('file://', '');
        }

        if (path.match(/\.(java|kt|xml|gradle|json)$/i)) {
            path = path.substring(0, path.lastIndexOf('/'));
            if (path.includes('/app/src')) path = path.split('/app/src')[0];
        }

        return path;
    }

    async _runEphemeralScript(scriptContent) {
        const tmpScript = `${window.ANDRO_HOME}/.xhlp-cache/ks_${Date.now()}.sh`;
        const b64 = toBase64(scriptContent);
        const cmd = `umask 077 && mkdir -p ${shellQuote(`${window.ANDRO_HOME}/.xhlp-cache`)} && printf '%s' ${shellQuote(b64)} | base64 -d > ${shellQuote(tmpScript)} && chmod 700 ${shellQuote(tmpScript)} && sh ${shellQuote(tmpScript)}; RC=$?; rm -f ${shellQuote(tmpScript)}; exit $RC\r`;
        await writeShared(cmd);
    }

    async createKeystore(info, onComplete) {
        const cleanRootPath = this.getSanitizedPath(info.path);
        const filename = info.filename || 'release.jks';
        const fullPath = `${cleanRootPath}/${filename}`;
        const checkUrl = `file://${fullPath}`;

        const paths = getResolvedPaths();
        const cleanPath = (p) => (p ? p.replace('file://', '') : '');
        const javaBin = cleanPath(paths.java.path);
        const keytoolPath = javaBin.replace(/\/java$/, '/keytool');

        const script = buildKeytoolScript({
            keytoolPath,
            fullPath,
            alias: info.alias,
            storePass: info.password,
            keyPass: info.aliasPass,
            dname: info.dname,
        });

        diagnosticLogger.info('Keystore', `Generating keystore at ${fullPath} using pass-files`);
        window.toast('Generating Keystore...', 3000);
        await this._runEphemeralScript(script);

        let attempts = 0;
        const checkInterval = setInterval(async () => {
            attempts++;
            try {
                if (await fs(checkUrl).exists()) {
                    clearInterval(checkInterval);
                    window.toast('Keystore Created! ✅', 3000);
                    if (onComplete) onComplete(fullPath);
                    return;
                }
            } catch (err) {
                diagnosticLogger.debug('Keystore', 'Existence poll error', err?.message || err);
            }

            if (attempts > 30) {
                clearInterval(checkInterval);
                window.toast('Check terminal for errors.', 4000);
            }
        }, 500);
    }

    async signApk(unsignedApkPath, keystoreInfo, onSigned) {
        const paths = getResolvedPaths();
        const cleanPath = (p) => (p ? p.replace('file://', '') : '');

        const buildToolsDir = paths.buildTools
            ? cleanPath(paths.buildTools.path)
            : `${window.ANDRO_HOME}/build-tools/34.0.0`;
        const apksignerJar = `${buildToolsDir}/lib/apksigner.jar`;
        const javaBin = cleanPath(paths.java.path);

        const rawUnsignedPath = unsignedApkPath.replace('file://', '');
        const rawSignedPath = rawUnsignedPath.endsWith('-unsigned.apk')
            ? rawUnsignedPath.replace('-unsigned.apk', '.apk')
            : rawUnsignedPath.replace('.apk', '-signed.apk');

        let rawKsPath = String(keystoreInfo.path || '');
        if (rawKsPath.includes('content://')) {
            rawKsPath = this.getSanitizedPath(rawKsPath);
        } else {
            rawKsPath = rawKsPath.replace('file://', '');
        }

        const checkSignedUrl = `file://${rawSignedPath}`;
        const script = buildApksignerScript({
            javaBin,
            apksignerJar,
            ksPath: rawKsPath,
            alias: keystoreInfo.alias,
            storePass: keystoreInfo.password,
            keyPass: keystoreInfo.aliasPass,
            signedPath: rawSignedPath,
            unsignedPath: rawUnsignedPath,
        });

        diagnosticLogger.info('Keystore', `Signing APK ${rawUnsignedPath} using pass-files`);
        window.toast('Signing APK...', 2000);
        await this._runEphemeralScript(script);

        let attempts = 0;
        const checkInterval = setInterval(async () => {
            attempts++;
            try {
                if (await fs(checkSignedUrl).exists()) {
                    clearInterval(checkInterval);
                    if (onSigned) onSigned(checkSignedUrl);
                    return;
                }
            } catch (err) {
                diagnosticLogger.debug('Keystore', 'Signed APK poll error', err?.message || err);
            }

            if (attempts > 40) {
                clearInterval(checkInterval);
                try {
                    if (await fs(checkSignedUrl).exists()) {
                        if (onSigned) onSigned(checkSignedUrl);
                        return;
                    }
                } catch (err) {
                    diagnosticLogger.warn('Keystore', 'Final signed APK check failed', err?.message || err);
                }
                if (onSigned) onSigned(null);
            }
        }, 500);
    }
}

export const keystoreManager = new KeystoreManager();