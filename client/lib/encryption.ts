
// Utility for converting Buffers to Base64 and vice-versa
export const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
};

export const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
    const binary_string = window.atob(base64);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes.buffer;
};

// Generate an AES-GCM key
export async function generateAESKey(): Promise<CryptoKey> {
    return window.crypto.subtle.generateKey(
        {
            name: "AES-GCM",
            length: 256
        },
        true,
        ["encrypt", "decrypt"]
    );
}

// Generate RSA Key Pair
export async function generateRSAKeyPair(): Promise<CryptoKeyPair> {
    return window.crypto.subtle.generateKey(
        {
            name: "RSA-OAEP",
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: "SHA-256"
        },
        true,
        ["encrypt", "decrypt", "wrapKey", "unwrapKey"]
    );
}

// Encrypt data with AES-GCM
export async function encryptData(data: string, key: CryptoKey): Promise<{ cipherText: string; iv: string }> {
    const encoded = new TextEncoder().encode(data);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    const cipherBuffer = await window.crypto.subtle.encrypt(
        {
            name: "AES-GCM",
            iv: iv
        },
        key,
        encoded
    );

    return {
        cipherText: arrayBufferToBase64(cipherBuffer),
        iv: arrayBufferToBase64(iv.buffer)
    };
}

// Decrypt data with AES-GCM
export async function decryptData(cipherText: string, iv: string, key: CryptoKey): Promise<string> {
    const cipherBuffer = base64ToArrayBuffer(cipherText);
    const ivBuffer = base64ToArrayBuffer(iv);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
        {
            name: "AES-GCM",
            iv: ivBuffer
        },
        key,
        cipherBuffer
    );

    return new TextDecoder().decode(decryptedBuffer);
}

// Export Key
export async function exportKey(key: CryptoKey): Promise<string> {
    const exported = await window.crypto.subtle.exportKey(
        key.type === "public" ? "spki" : "pkcs8",
        key
    );
    return arrayBufferToBase64(exported);
}

// Import Key
export async function importKey(keyData: string, type: "public" | "private" | "secret"): Promise<CryptoKey> {
    const buffer = base64ToArrayBuffer(keyData);
    if (type === "secret") {
        return window.crypto.subtle.importKey(
            "raw",
            buffer,
            "AES-GCM",
            true,
            ["encrypt", "decrypt"]
        );
    }
    return window.crypto.subtle.importKey(
        type === "public" ? "spki" : "pkcs8",
        buffer,
        {
            name: "RSA-OAEP",
            hash: "SHA-256"
        },
        true,
        type === "public" ? ["encrypt", "wrapKey"] : ["decrypt", "unwrapKey"]
    );
}

// Wrap (encrypt) AES key with valid generic RSA Public Key
// BUT wait, we typically "encrypt" the exported AES bytes with RSA.
// Web Crypto has wrapKey but let's stick to encrypt(AB) for simplicity if we can export raw.
export async function encryptAESKeyWithRSA(aesKey: CryptoKey, rsaPublicKey: CryptoKey): Promise<string> {
    const rawKey = await window.crypto.subtle.exportKey("raw", aesKey);
    const encryptedKeyBuffer = await window.crypto.subtle.encrypt(
        {
            name: "RSA-OAEP"
        },
        rsaPublicKey,
        rawKey
    );
    return arrayBufferToBase64(encryptedKeyBuffer);
}

// Decrypt AES key with RSA Private Key
export async function decryptAESKeyWithRSA(encryptedAESKey: string, rsaPrivateKey: CryptoKey): Promise<CryptoKey> {
    const buffer = base64ToArrayBuffer(encryptedAESKey);
    const decryptedRawKey = await window.crypto.subtle.decrypt(
        {
            name: "RSA-OAEP"
        },
        rsaPrivateKey,
        buffer
    );

    return window.crypto.subtle.importKey(
        "raw",
        decryptedRawKey,
        "AES-GCM",
        true,
        ["encrypt", "decrypt"]
    );
}
