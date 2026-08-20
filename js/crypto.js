/* Primitivas de criptografia local (Web Crypto API): derivação de chave a partir de senha
   (PBKDF2) e cifragem/decifragem AES-GCM. Nenhuma chave ou senha sai do navegador. */
const CryptoUtil = (() => {
  const PBKDF2_ITERATIONS = 250000;

  function supported() {
    return !!(window.crypto && window.crypto.subtle);
  }

  function randomBytes(len) {
    return crypto.getRandomValues(new Uint8Array(len));
  }

  function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function newSaltB64() {
    return bufToB64(randomBytes(16));
  }

  async function deriveKey(password, saltB64, iterations = PBKDF2_ITERATIONS) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    const salt = b64ToBuf(saltB64);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptJSON(key, obj) {
    const iv = randomBytes(12);
    const enc = new TextEncoder();
    const data = enc.encode(JSON.stringify(obj));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
    return { iv: bufToB64(iv), data: bufToB64(cipher) };
  }

  async function decryptJSON(key, ivB64, dataB64) {
    const iv = b64ToBuf(ivB64);
    const cipher = b64ToBuf(dataB64);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    const dec = new TextDecoder();
    return JSON.parse(dec.decode(plain));
  }

  return { PBKDF2_ITERATIONS, supported, newSaltB64, deriveKey, encryptJSON, decryptJSON };
})();
