"use client";
import { useState } from "react";
import { useWeb3 } from "@/lib/Web3Context";
import { decryptAESKeyWithRSA, encryptAESKeyWithRSA, importKey } from "@/lib/encryption";

export default function GrantAccess() {
    const [doctorAddress, setDoctorAddress] = useState("");
    const [doctorPublicKey, setDoctorPublicKey] = useState("");
    const [recordId, setRecordId] = useState("");
    const [status, setStatus] = useState("");
    const { contract } = useWeb3();

    const handleGrant = async () => {
        if (!contract) return setStatus("Please connect wallet.");
        setStatus("Processing Grant...");

        try {
            // 1. Get the local record to find the encrypted AES key
            // In a real app, we might fetch this from chain/IPFS if not local.
            // For now, we search local storage for the file with this ID?
            // Actually, the RecordList has the mapping ID -> ContentHash.
            // We need the ContentHash to find the blob.
            // Let's assume the user picks from a list or we fetch the record from chain first.

            const rec = await contract.getRecord(recordId);
            const contentHash = rec[0]; // contentHash

            const localDataString = window.localStorage.getItem(contentHash);
            if (!localDataString) {
                throw new Error("Record data not found locally. Cannot share what you don't have.");
            }

            const localData = JSON.parse(localDataString);

            // 2. Decrypt AES Key with MY Private Key
            const myPrivKeyStr = window.localStorage.getItem("rsa_private_key");
            if (!myPrivKeyStr) throw new Error("Your Identity missing.");

            const myPrivKey = await importKey(myPrivKeyStr, "private");
            const aesKey = await decryptAESKeyWithRSA(localData.encryptedAesKey, myPrivKey);

            // 3. Encrypt AES Key with DOCTOR'S Public Key
            const doctorPubKey = await importKey(doctorPublicKey, "public");
            const sharedEncryptedKey = await encryptAESKeyWithRSA(aesKey, doctorPubKey);

            // 4. Send to Blockchain
            setStatus("Sending permission to Blockchain...");
            const tx = await contract.grantAccess(
                recordId,
                doctorAddress,
                sharedEncryptedKey // This allows the doctor to unlock the file
            );
            await tx.wait();

            setStatus("Success! Access granted on-chain.");
            alert("Secure Access Granted!");
        } catch (e: any) {
            console.error(e);
            setStatus("Error: " + e.message);
        }
    };

    return (
        <div className="p-6 bg-white/5 backdrop-blur-lg rounded-xl border border-white/10 shadow-xl mt-6">
            <h2 className="text-2xl font-bold mb-4 text-white">Share Record Access</h2>
            <div className="space-y-4">
                <div>
                    <label className="block text-xs text-gray-400 mb-1">Record ID to Share</label>
                    <input
                        type="text"
                        placeholder="e.g. 1"
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-purple-500 outline-none"
                        value={recordId}
                        onChange={(e) => setRecordId(e.target.value)}
                    />
                </div>

                <div>
                    <label className="block text-xs text-gray-400 mb-1">Doctor's Wallet Address</label>
                    <input
                        type="text"
                        placeholder="0x..."
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-purple-500 outline-none"
                        value={doctorAddress}
                        onChange={(e) => setDoctorAddress(e.target.value)}
                    />
                </div>

                <div>
                    <label className="block text-xs text-gray-400 mb-1">Doctor's Public Key (RSA)</label>
                    <textarea
                        placeholder="Ask doctor for their Public Key string..."
                        className="w-full h-24 p-2 bg-black/20 rounded border border-white/10 text-white text-[10px] font-mono focus:border-purple-500 outline-none"
                        value={doctorPublicKey}
                        onChange={(e) => setDoctorPublicKey(e.target.value)}
                    />
                </div>

                <button
                    onClick={handleGrant}
                    className="w-full px-6 py-2 bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg font-semibold hover:from-purple-500 hover:to-pink-500 transition-all text-white shadow-lg shadow-purple-500/20"
                >
                    Grant Permission On-Chain
                </button>
                {status && <p className="text-sm text-yellow-300 animate-pulse">{status}</p>}
            </div>
        </div>
    );
}
