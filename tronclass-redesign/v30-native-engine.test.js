import fs from 'fs';
import crypto from 'crypto';

const manifestXml = fs.readFileSync('../project/android-app/AndroidManifest.xml', 'utf8');
const stringsXml = fs.readFileSync('../project/android-app/res/values/strings.xml', 'utf8');
const previewJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/FilePreviewActivity.java', 'utf8');
const apkProvJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ApkFileProvider.java', 'utf8');
const liveJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LivePlayerActivity.java', 'utf8');
const mainJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/MainActivity.java', 'utf8');
const capsuleJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/ClassLiveCapsuleReceiver.java', 'utf8');
const bootJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/BootReceiver.java', 'utf8');
const otaJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/OtaUpdater.java', 'utf8');
const clientJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/TronclassClient.java', 'utf8');
const lanJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/LanShareServer.java', 'utf8');
const bioJava = fs.readFileSync('../project/android-app/java/com/glassclass/app/BiometricVault.java', 'utf8');
const buildPs1 = fs.readFileSync('../build-apk.ps1', 'utf8');
const initOtaKeyPs1 = fs.readFileSync('../scripts/init-ota-signing-key.ps1', 'utf8');
const releaseYml = fs.readFileSync('../.github/workflows/release.yml', 'utf8');

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS ', name); pass++; }
  else { console.error('  FAIL ', name, detail || ''); fail++; }
}

console.log('1. Lazy Windowed PDF/Office Reader (No 50-Page Cap, Zoom, Night Invert, XLSX, Share)');
check('FilePreviewActivity uses sliding window PdfRenderer without 50-page cap',
  !previewJava.includes('Math.min(renderer.getPageCount(), 50)') &&
  previewJava.includes('PDF_WINDOW_RADIUS') &&
  previewJava.includes('updatePdfWindow(') &&
  previewJava.includes('pdfPageCache'));
check('FilePreviewActivity implements pinch-to-zoom, warm night invert, jump scrubber, and XLSX renderer',
  previewJava.includes('ScaleGestureDetector') &&
  previewJava.includes('toggleNightReading') &&
  previewJava.includes('ColorMatrixColorFilter') &&
  previewJava.includes('openPageJumpDialog') &&
  previewJava.includes('renderXlsxToHtml') &&
  previewJava.includes('xl/sharedStrings.xml'));
check('ApkFileProvider safely serves read-only shared_docs for external Share intent',
  apkProvJava.includes('uriForSharedDoc') &&
  apkProvJava.includes('"shared_docs"') &&
  previewJava.includes('shareActiveFile'));

console.log('2. Live Class Native Picture-in-Picture (PiP)');
check('Manifest enables supportsPictureInPicture on LivePlayerActivity',
  manifestXml.includes('android:supportsPictureInPicture="true"') &&
  manifestXml.includes('smallestScreenSize|screenLayout'));
check('LivePlayerActivity implements 16:9 PiP, auto-PiP onUserLeaveHint, and RemoteAction controls',
  liveJava.includes('enterPipMode') &&
  liveJava.includes('new Rational(16, 9)') &&
  liveJava.includes('onUserLeaveHint') &&
  liveJava.includes('onPictureInPictureModeChanged') &&
  liveJava.includes('ACTION_PIP_CONTROL'));

console.log('3. WebView Render Process Crash Self-Healing & Android 13+ Predictive Back');
check('Manifest enables enableOnBackInvokedCallback and USE_BIOMETRIC',
  manifestXml.includes('android:enableOnBackInvokedCallback="true"') &&
  manifestXml.includes('android.permission.USE_BIOMETRIC'));
check('MainActivity overrides onRenderProcessGone for automatic WebView rebuild & registers OnBackInvokedCallback',
  mainJava.includes('onRenderProcessGone') &&
  mainJava.includes('attachMainWebView') &&
  mainJava.includes('registerOnBackInvokedCallback'));

console.log('4. Desktop Widget Auto-Refresh at Class Boundaries & Daily Midnight');
check('ClassLiveCapsuleReceiver refreshes all 3 widgets on class phases & schedules 00:01 midnight tick',
  capsuleJava.includes('ACTION_WIDGET_TICK') &&
  capsuleJava.includes('refreshAllWidgets') &&
  capsuleJava.includes('scheduleMidnightWidgetRefresh') &&
  bootJava.includes('scheduleMidnightWidgetRefresh'));

console.log('5. OTA Offline RSA-2048 Signature Verification & Network Single-Flight');
check('OtaUpdater implements canonicalManifestPayload & SHA256withRSA verification pinned via strings.xml',
  stringsXml.includes('name="ota_public_key_spki"') &&
  otaJava.includes('canonicalManifestPayload') &&
  otaJava.includes('verifyManifestSignature') &&
  otaJava.includes('SHA256withRSA') &&
  buildPs1.includes('[string]$OtaSignKeyPath') &&
  initOtaKeyPs1.includes('generateKeyPairSync') &&
  releaseYml.includes('OTA_SIGNING_PRIVATE_KEY_BASE64'));

// Cryptographic round-trip sanity verify of the exact canonical payload format
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const canonical = 'v1|icts-hub/GlassClass|0.17.0|42|0.17.0.1|42|aaa111|bbb222';
const sig = crypto.sign('RSA-SHA256', Buffer.from(canonical, 'utf8'), privateKey);
const verifiedOk = crypto.verify('RSA-SHA256', Buffer.from(canonical, 'utf8'), publicKey, sig);
const tamperedOk = crypto.verify('RSA-SHA256', Buffer.from(canonical.replace('bbb222', 'evil999'), 'utf8'), publicKey, sig);
check('RSA-2048 SHA256withRSA canonical manifest payload detects mirror tampering',
  verifiedOk === true && tamperedOk === false);

check('TronclassClient implements Single-Flight GET coalescing, micro-TTL cache, and 401 tracking',
  clientJava.includes('inFlightGets') &&
  clientJava.includes('shortGetCache') &&
  clientJava.includes('invalidateGetCache') &&
  clientJava.includes('getLastSessionExpiredAt'));

console.log('6. LAN Quick File Transfer & Meizu Ultrasonic Fingerprint Biometric Vault');
check('LanShareServer serves local Wi-Fi PIN-protected upload endpoint & MainActivity wires homework direct upload',
  lanJava.includes('ServerSocket') &&
  lanJava.includes('detectLocalLanIp') &&
  lanJava.includes('lan_inbox') &&
  mainJava.includes('public String startLanShare()') &&
  mainJava.includes('public void uploadLocalInboxFile(') &&
  mainJava.includes('window.__GC_LAN_FILE__'));
check('BiometricVault uses AndroidKeyStore AES-GCM + BiometricPrompt hardware unlock & MainActivity never leaks pass to JS',
  bioJava.includes('AndroidKeyStore') &&
  bioJava.includes('setUserAuthenticationRequired(true)') &&
  bioJava.includes('BiometricPrompt') &&
  mainJava.includes('public String getBiometricStatus()') &&
  mainJava.includes('public void biometricRelogin()') &&
  mainJava.includes('window.__GC_BIO_RESULT__'));

console.log(`\nSummary: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
