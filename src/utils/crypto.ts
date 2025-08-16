// utils/crypto.ts

import CryptoJS from 'crypto-js';

/**
 * Override do gerador de bytes aleatórios do CryptoJS para usar Math.random().
 * Isso evita erros de "Native crypto module" no React Native.
 */
CryptoJS.lib.WordArray.random = function (nBytes: number): CryptoJS.lib.WordArray {
  const words: number[] = [];
  for (let i = 0; i < nBytes; i += 4) {
    words.push((Math.random() * 0x100000000) | 0);
  }
  return CryptoJS.lib.WordArray.create(words, nBytes);
};

/** Salt fixo para derivar a chave (deve ser conhecido também na decriptação) */
const STATIC_SALT = CryptoJS.enc.Utf8.parse('static-salt-v1');

/** Cache da key derivada, para não recalcular PBKDF2 toda vez */
let cachedKey: CryptoJS.lib.WordArray | null = null;

/**
 * Deriva (e cacheia) a chave AES-256 a partir de userId + STATIC_SALT.
 */
function getCachedKey(userId: string): CryptoJS.lib.WordArray {
  if (!cachedKey) {
    cachedKey = CryptoJS.PBKDF2(userId, STATIC_SALT, {
      keySize: 256 / 32,          // 256 bits
      iterations: 20_000,         // menos iterações para velocidade
      hasher: CryptoJS.algo.SHA256,
    });
  }
  return cachedKey;
}

/**
 * Encripta um objeto JSON com AES-CBC + PKCS7, retornando Base64(iv ∥ ciphertext).
 *
 * @param data    Qualquer objeto serializável em JSON
 * @param userId  Usado como passphrase para derivar a key
 * @returns       Base64 contendo IV + ciphertext
 */
export function encryptDataWithCryptoJS<T>(data: T, userId: string): string {
  // 1) Serializa em UTF-8
  const plaintextWA = CryptoJS.enc.Utf8.parse(JSON.stringify(data));

  // 2) Obtém (ou deriva) a key em cache
  const key = getCachedKey(userId);

  // 3) Gera IV aleatório (16 bytes)
  const iv = CryptoJS.lib.WordArray.random(16);

  // 4) Executa AES-CBC + PKCS7
  const encrypted = CryptoJS.AES.encrypt(plaintextWA, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  // 5) Concatena IV + ciphertext
  const transit = iv.clone().concat(encrypted.ciphertext);

  // 6) Retorna Base64 final
  return transit.toString(CryptoJS.enc.Base64);
}

export function decryptDataWithCryptoJS<T>(
  encryptedBase64: string,
  userId: string
): T {
  // 1) parse Base64 em WordArray
  const transitWA = CryptoJS.enc.Base64.parse(encryptedBase64);

  // 2) extrai IV (16 bytes = 4 words)
  const ivWA = CryptoJS.lib.WordArray.create(
    transitWA.words.slice(0, 4),
    16
  );

  // 3) extrai ciphertext (o resto)
  const ctWA = CryptoJS.lib.WordArray.create(
    transitWA.words.slice(4),
    transitWA.sigBytes - 16
  );

  // 4) deriva key do userId (mesmo STATIC_SALT usado no encrypt)
  const key = getCachedKey(userId);

  // 5) decripta com AES-CBC + PKCS7
  const decryptedWA = CryptoJS.AES.decrypt(
    { ciphertext: ctWA },
    key,
    { iv: ivWA, mode: CryptoJS.mode.CBC, padding: CryptoJS.pad.Pkcs7 }
  );

  // 6) converte UTF-8 e faz JSON.parse
  const plaintext = decryptedWA.toString(CryptoJS.enc.Utf8);
  if (!plaintext) {
    throw new Error('Failed to decrypt data (empty result)');
  }
  return JSON.parse(plaintext) as T;
}