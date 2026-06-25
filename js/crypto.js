/**
 * Aether Cryptography Utilities
 * Provides secure client-side PBKDF2 key derivation and AES-GCM 256-bit encryption.
 */

// Helper to convert Uint8Array to Hex string
function bufToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// Helper to convert Hex string to Uint8Array
function hexToBuf(hexString) {
  if (hexString.length % 2 !== 0) {
    throw new Error("Invalid hex string length");
  }
  const view = new Uint8Array(hexString.length / 2);
  for (let i = 0; i < view.length; i++) {
    view[i] = parseInt(hexString.substr(i * 2, 2), 16);
  }
  return view;
}

/**
 * Derives a cryptographic AES-GCM 256-bit key from a passphrase using PBKDF2.
 * @param {string} passphrase 
 * @param {Uint8Array} salt 
 * @returns {Promise<CryptoKey>}
 */
async function deriveKeyFromPassphrase(passphrase, salt) {
  const cryptoProvider = typeof window !== 'undefined' ? window.crypto : globalThis.crypto;
  if (!cryptoProvider || !cryptoProvider.subtle) {
    throw new Error("Web Crypto API is not available. Please run in a secure context (localhost or HTTPS).");
  }

  const encoder = new TextEncoder();
  const passphraseBytes = encoder.encode(passphrase);

  // Import the raw passphrase bytes as a key for PBKDF2 derivation
  const baseKey = await cryptoProvider.subtle.importKey(
    "raw",
    passphraseBytes,
    { name: "PBKDF2" },
    false,
    ["deriveBits", "deriveKey"]
  );

  // Derive an AES-GCM key from the base key
  return await cryptoProvider.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: 100000,
      hash: "SHA-256"
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts standard plain text string using AES-GCM 256-bit.
 * @param {string} plainText 
 * @param {string} passphrase 
 * @returns {Promise<{ciphertext: string, salt: string, iv: string}>}
 */
async function encryptData(plainText, passphrase) {
  const cryptoProvider = typeof window !== 'undefined' ? window.crypto : globalThis.crypto;
  if (!cryptoProvider || !cryptoProvider.subtle) {
    throw new Error("Web Crypto API is not available. Please run in a secure context.");
  }

  const salt = cryptoProvider.getRandomValues(new Uint8Array(16));
  const iv = cryptoProvider.getRandomValues(new Uint8Array(12));
  
  const key = await deriveKeyFromPassphrase(passphrase, salt);
  const encoder = new TextEncoder();
  const plainTextBytes = encoder.encode(plainText);

  const ciphertextBuffer = await cryptoProvider.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv
    },
    key,
    plainTextBytes
  );

  return {
    ciphertext: bufToHex(ciphertextBuffer),
    salt: bufToHex(salt),
    iv: bufToHex(iv)
  };
}

/**
 * Decrypts hex-encoded encrypted data object back to original string.
 * Throws an error if passphrase or derivation fails.
 * @param {{ciphertext: string, salt: string, iv: string}} encryptedObj 
 * @param {string} passphrase 
 * @returns {Promise<string>}
 */
async function decryptData(encryptedObj, passphrase) {
  const cryptoProvider = typeof window !== 'undefined' ? window.crypto : globalThis.crypto;
  if (!cryptoProvider || !cryptoProvider.subtle) {
    throw new Error("Web Crypto API is not available. Please run in a secure context.");
  }

  const ciphertext = hexToBuf(encryptedObj.ciphertext);
  const salt = hexToBuf(encryptedObj.salt);
  const iv = hexToBuf(encryptedObj.iv);

  const key = await deriveKeyFromPassphrase(passphrase, salt);
  
  try {
    const decryptedBuffer = await cryptoProvider.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv
      },
      key,
      ciphertext
    );

    const decoder = new TextDecoder();
    return decoder.decode(decryptedBuffer);
  } catch (error) {
    throw new Error("Decryption failed. Incorrect passphrase or corrupted payload.");
  }
}

// Export functions if running in Node.js (for testing purposes)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    deriveKeyFromPassphrase,
    encryptData,
    decryptData,
    bufToHex,
    hexToBuf
  };
}
