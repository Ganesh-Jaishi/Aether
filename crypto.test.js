/**
 * Aether Cryptography Test Suite
 * Verifies PBKDF2 derivation and AES-GCM encryption/decryption routines.
 * Run using: node crypto.test.js
 */

const assert = require('assert').strict;

// Mock window context and inject Node.js Web Crypto API
globalThis.crypto = require('crypto').webcrypto;

// Import the crypto utilities
const cryptoUtils = require('./js/crypto.js');

async function runTests() {
  console.log("=========================================");
  console.log(" Running Cryptography Verification Tests ");
  console.log("=========================================\n");

  let passed = 0;
  let failed = 0;

  // Helper to log test status
  const runTest = async (name, fn) => {
    try {
      await fn();
      console.log(`✅ PASSED: ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ FAILED: ${name}`);
      console.error(e);
      failed++;
    }
  };

  // Test 1: Key Derivation
  await runTest("deriveKeyFromPassphrase returns valid CryptoKey object", async () => {
    const salt = new Uint8Array(16);
    crypto.getRandomValues(salt);
    const key = await cryptoUtils.deriveKeyFromPassphrase("testPassphrase123", salt);
    
    assert.ok(key, "Derived key should not be null/undefined");
    assert.equal(key.algorithm.name, "AES-GCM", "Derived key algorithm should be AES-GCM");
    assert.equal(key.usages.length, 2, "Key should have 2 usages");
    assert.ok(key.usages.includes("encrypt"), "Key should support encryption");
    assert.ok(key.usages.includes("decrypt"), "Key should support decryption");
  });

  // Test 2: Successful Encryption & Decryption
  await runTest("encryptData and decryptData with matching passphrases", async () => {
    const originalText = "TopSecretNote: The password is hunter2";
    const passphrase = "MasterPassphrase!@#";

    const encrypted = await cryptoUtils.encryptData(originalText, passphrase);

    assert.ok(encrypted.ciphertext, "Should contain ciphertext");
    assert.ok(encrypted.salt, "Should contain salt");
    assert.ok(encrypted.iv, "Should contain IV");

    // Ensure they are hex strings
    assert.ok(/^[0-9a-fA-F]+$/.test(encrypted.ciphertext), "Ciphertext should be hex string");
    assert.ok(/^[0-9a-fA-F]+$/.test(encrypted.salt), "Salt should be hex string");
    assert.ok(/^[0-9a-fA-F]+$/.test(encrypted.iv), "IV should be hex string");

    const decryptedText = await cryptoUtils.decryptData(encrypted, passphrase);
    assert.equal(decryptedText, originalText, "Decrypted text must match the original plaintext");
  });

  // Test 3: Rejection on Incorrect Passphrase
  await runTest("decryptData throws error with incorrect passphrase", async () => {
    const originalText = "Sensitive financial records.";
    const passphrase = "CorrectPassphrase123";
    const wrongPassphrase = "WrongPassphrase123";

    const encrypted = await cryptoUtils.encryptData(originalText, passphrase);

    await assert.rejects(
      async () => {
        await cryptoUtils.decryptData(encrypted, wrongPassphrase);
      },
      /Decryption failed/,
      "Should reject with incorrect password error message"
    );
  });

  // Test 4: Hex conversions
  await runTest("bufToHex and hexToBuf translations", async () => {
    const bytes = new Uint8Array([0, 15, 255, 128]);
    const hex = cryptoUtils.bufToHex(bytes.buffer);
    assert.equal(hex, "000fff80", "Should correctly translate bytes to hex string");

    const decoded = cryptoUtils.hexToBuf(hex);
    assert.deepEqual(decoded, bytes, "Should correctly translate hex string back to Uint8Array");
  });

  console.log("\n=========================================");
  console.log(` Result: ${passed} Passed | ${failed} Failed`);
  console.log("=========================================");

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
