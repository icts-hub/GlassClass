/* GlassClass Module: AES-256-GCM PBKDF2 Encrypted Backup Envelope */
(function (GC) {
  'use strict';

  var MAGIC = 'GLASSCLASS_ENC_V1';
  var ITERATIONS = 120000;

  function getSubtle() {
    var c = (typeof globalThis !== 'undefined' && globalThis.crypto) || (typeof window !== 'undefined' && window.crypto);
    return (c && c.subtle) ? { crypto: c, subtle: c.subtle } : null;
  }

  function toBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    if (typeof btoa === 'function') return btoa(bin);
    return Buffer.from(bytes).toString('base64');
  }

  function fromBase64(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return new Uint8Array(Buffer.from(String(str), 'utf8'));
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function isEncryptedBackup(rawText) {
    try {
      var obj = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
      return !!(obj && obj.magic === MAGIC && obj.salt && obj.iv && obj.ct);
    } catch (e) {
      return false;
    }
  }

  async function deriveAesKey(api, passphrase, salt) {
    var baseKey = await api.subtle.importKey('raw', utf8Encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return api.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: ITERATIONS, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBackup(plainObj, passphrase) {
    var pass = String(passphrase || '');
    if (pass.length < 4) throw new Error('加密口令至少需要 4 位字符');
    var api = getSubtle();
    if (!api) throw new Error('当前环境不支持 WebCrypto AES-GCM 加密');
    var salt = api.crypto.getRandomValues(new Uint8Array(16));
    var iv = api.crypto.getRandomValues(new Uint8Array(12));
    var key = await deriveAesKey(api, pass, salt);
    var plainBytes = utf8Encode(typeof plainObj === 'string' ? plainObj : JSON.stringify(plainObj));
    var ctBuf = await api.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plainBytes);
    return JSON.stringify({
      magic: MAGIC,
      kdf: 'PBKDF2-SHA256',
      iter: ITERATIONS,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ct: toBase64(new Uint8Array(ctBuf))
    }, null, 2);
  }

  async function decryptBackup(rawText, passphrase) {
    var obj = typeof rawText === 'string' ? JSON.parse(rawText) : rawText;
    if (!obj || obj.magic !== MAGIC) return obj;
    var pass = String(passphrase || '');
    if (!pass) throw new Error('此备份已加密，请输入导出时设置的口令');
    var api = getSubtle();
    if (!api) throw new Error('当前环境不支持 WebCrypto AES-GCM 解密');
    try {
      var salt = fromBase64(obj.salt);
      var iv = fromBase64(obj.iv);
      var ct = fromBase64(obj.ct);
      var key = await deriveAesKey(api, pass, salt);
      var plainBuf = await api.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
      return JSON.parse(utf8Decode(new Uint8Array(plainBuf)));
    } catch (e) {
      throw new Error('口令错误或加密备份文件已损坏');
    }
  }

  GC.CryptoBackup = {
    MAGIC: MAGIC,
    isEncryptedBackup: isEncryptedBackup,
    encryptBackup: encryptBackup,
    decryptBackup: decryptBackup
  };
})(window.GC = window.GC || {});
