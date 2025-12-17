
import { encryptData, decryptData, generateAESKey, generateRSAKeyPair, encryptAESKeyWithRSA, decryptAESKeyWithRSA, exportKey, importKey } from './encryption';

async function testEncryption() {
    console.log("Starting Encryption Tests...");

    try {
        // 1. Test AES Data Encryption/Decryption
        console.log("Test 1: AES Data Encryption");
        const aesKey = await generateAESKey();
        const message = "Patient Diagnosis: Stable";
        const { cipherText, iv } = await encryptData(message, aesKey);
        console.log("Encrypted:", cipherText);

        const decrypted = await decryptData(cipherText, iv, aesKey);
        if (decrypted === message) {
            console.log("PASS: AES Decryption matches original.");
        } else {
            console.error("FAIL: AES Decryption mismatch.");
        }

        // 2. Test RSA Key Wrapping (Key Sharing)
        console.log("Test 2: RSA Key Exchange");
        const rsaKeys = await generateRSAKeyPair();
        const rsaPubKey = rsaKeys.publicKey;
        const rsaPrivKey = rsaKeys.privateKey;

        // Encrypt AES key with RSA Public Key
        const encryptedAESKey = await encryptAESKeyWithRSA(aesKey, rsaPubKey);
        console.log("Encrypted AES Key:", encryptedAESKey);

        // Decrypt AES key with RSA Private Key
        const decryptedAESKey = await decryptAESKeyWithRSA(encryptedAESKey, rsaPrivKey);

        // Verify by encrypting/decrypting data with the restored key
        const { cipherText: c2, iv: iv2 } = await encryptData("Test Message", decryptedAESKey);
        const d2 = await decryptData(c2, iv2, decryptedAESKey);

        if (d2 === "Test Message") {
            console.log("PASS: RSA Key Exchange successful.");
        } else {
            console.error("FAIL: RSA Key Exchange failed.");
        }

        console.log("All Tests Completed.");

    } catch (e) {
        console.error("Test Failed:", e);
    }
}

// Creating a simple runner for Node.js environment if needed,
// but this uses Web Crypto so it needs Node 16+ or browser.
// We can just run this file with ts-node or similar if setup.
