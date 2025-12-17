"use client";

import { useState } from "react";
import { encryptData, generateAESKey, encryptAESKeyWithRSA, importKey } from "@/lib/encryption";
import { useWeb3 } from "@/lib/Web3Context";

export default function UploadRecord() {
    const [formData, setFormData] = useState({
        patientName: "",
        patientId: "",
        age: "",
        diagnosis: "",
        treatment: "",
        hospital: "",
        notes: ""
    });
    const [patientDetails, setPatientDetails] = useState({
        address: "",
        publicKey: ""
    });
    const [status, setStatus] = useState("");
    const [fileData, setFileData] = useState<{ name: string; type: string; content: string } | null>(null);
    const { contract, account } = useWeb3();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Check file size (2MB limit for localStorage)
            const maxSize = 2 * 1024 * 1024; // 2MB in bytes
            if (file.size > maxSize) {
                alert(`File too large! Maximum size is 2MB. Your file is ${(file.size / 1024 / 1024).toFixed(2)}MB.\n\nPlease use a smaller file or compress it.`);
                e.target.value = ''; // Clear the input
                return;
            }

            const reader = new FileReader();
            reader.onloadend = () => {
                setFileData({
                    name: file.name,
                    type: file.type,
                    content: reader.result as string
                });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleUpload = async () => {
        if (!contract) {
            setStatus("Please connect wallet first.");
            return;
        }

        // Validate basic fields
        if (!formData.patientName || !formData.diagnosis || !formData.patientId) {
            setStatus("Please fill in Patient Name, Patient ID, and Diagnosis.");
            return;
        }

        // Prepare content as JSON string
        const structuredData = JSON.stringify({
            ...formData,
            file: fileData // Include base64 file in payload
        });

        // Check for local identity
        const pubKeyString = window.localStorage.getItem("rsa_public_key");
        if (!pubKeyString) {
            setStatus("No Identity found. Please Create Identity above.");
            return;
        }

        try {
            setStatus("Encrypting...");

            // 1. Generate AES Key and Encrypt Data
            const aesKey = await generateAESKey();
            const { cipherText, iv } = await encryptData(structuredData, aesKey);

            // 2. Encrypt AES Key with User's RSA Public Key (Self-Access)
            const rsaPubKey = await importKey(pubKeyString, "public");
            const encryptedAesKey = await encryptAESKeyWithRSA(aesKey, rsaPubKey);

            // 3. Prepare Patient Access (if patient details provided)
            let patientAddress = "0x0000000000000000000000000000000000000000"; // Zero address = no patient
            let patientEncryptedKey = "";

            if (patientDetails.address && patientDetails.publicKey) {
                try {
                    const patientPubKey = await importKey(patientDetails.publicKey, "public");
                    patientEncryptedKey = await encryptAESKeyWithRSA(aesKey, patientPubKey);
                    patientAddress = patientDetails.address;
                    console.log("Patient access configured for:", patientAddress);
                } catch (keyError) {
                    console.error("Invalid patient public key", keyError);
                    alert("Invalid Patient Public Key. Record will be saved without patient access.");
                }
            }

            // 4. Store Encrypted Blob in LocalStorage (Simulating IPFS)
            const contentId = "rec_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);

            const payload = {
                id: contentId,
                cipherText,
                iv,
                encryptedAesKey
            };

            try {
                window.localStorage.setItem(contentId, JSON.stringify(payload));
                console.log("Stored locally:", contentId, payload);
            } catch (storageError: any) {
                if (storageError.name === 'QuotaExceededError' || storageError.message.includes('quota')) {
                    setStatus("Storage full! Please clear old records or use a smaller file.");
                    alert("Browser storage is full!\n\nTo fix this:\n1. Go to 'My Records' and delete old records\n2. Or use a smaller file (max 2MB recommended)\n3. Or clear browser data for this site\n\nTip: You can view localStorage usage in DevTools > Application > Local Storage");
                    return;
                }
                throw storageError; // Re-throw if it's a different error
            }

            // 5. Send Hash/ID to Blockchain with Patient Access
            setStatus("Waiting for transaction confirmation...");
            const tx = await contract.addRecord(contentId, patientAddress, patientEncryptedKey, { gasLimit: 500000 });
            await tx.wait();

            setStatus("Success! Record secured on Blockchain.");
            alert(`Transaction Confirmed!\n\nTx Hash: ${tx.hash}\n\nBlock Number: ${tx.blockNumber}\n\nThis proof is now immutable on the blockchain.`);

            // Reset form
            setFormData({
                patientName: "",
                patientId: "",
                age: "",
                diagnosis: "",
                treatment: "",
                hospital: "",
                notes: ""
            });
            setFileData(null);
        } catch (e: any) {
            console.error(e);
            setStatus("Error: " + e.message);
        }
    };

    return (
        <div className="p-6 bg-white/5 backdrop-blur-lg rounded-xl border border-white/10 shadow-xl">
            <h2 className="text-2xl font-bold mb-6 bg-gradient-to-r from-blue-400 to-teal-400 bg-clip-text text-transparent">
                New Hospital Entry
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Patient Name</label>
                    <input
                        name="patientName"
                        value={formData.patientName}
                        onChange={handleChange}
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                        placeholder="e.g. John Doe"
                    />
                </div>
                <div>
                    <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Patient ID</label>
                    <input
                        name="patientId"
                        value={formData.patientId}
                        onChange={handleChange}
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                        placeholder="e.g. PID-12345"
                    />
                </div>
                <div>
                    <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Age / DOB</label>
                    <input
                        name="age"
                        value={formData.age}
                        onChange={handleChange}
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                        placeholder="e.g. 34 or 1990-01-01"
                    />
                </div>
                <div>
                    <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Diagnosis</label>
                    <input
                        name="diagnosis"
                        value={formData.diagnosis}
                        onChange={handleChange}
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                        placeholder="e.g. Acute Bronchitis"
                    />
                </div>
                <div>
                    <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Hospital / Clinic</label>
                    <input
                        name="hospital"
                        value={formData.hospital}
                        onChange={handleChange}
                        className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                        placeholder="e.g. General Hospital"
                    />
                </div>
            </div>

            {/* Patient Access Section */}
            <details className="mb-6 p-4 bg-purple-900/10 border border-purple-500/20 rounded-lg">
                <summary className="cursor-pointer text-sm font-bold text-purple-400 uppercase tracking-wider mb-2 hover:text-purple-300">
                    📋 Grant Patient Access (Optional)
                </summary>
                <p className="text-xs text-gray-400 mb-3">
                    If you want the patient to access this record, enter their wallet address and public key below.
                </p>
                <div className="space-y-3">
                    <div>
                        <label className="block text-xs text-purple-300 uppercase font-bold mb-1">Patient Wallet Address</label>
                        <input
                            value={patientDetails.address}
                            onChange={e => setPatientDetails({ ...patientDetails, address: e.target.value })}
                            className="w-full p-2 bg-black/20 rounded border border-purple-500/30 text-white focus:border-purple-400 outline-none text-sm font-mono"
                            placeholder="0x..."
                        />
                    </div>
                    <div>
                        <label className="block text-xs text-purple-300 uppercase font-bold mb-1">Patient Public Key (RSA)</label>
                        <textarea
                            value={patientDetails.publicKey}
                            onChange={e => setPatientDetails({ ...patientDetails, publicKey: e.target.value })}
                            className="w-full p-2 h-20 bg-black/20 rounded border border-purple-500/30 text-white focus:border-purple-400 outline-none text-xs font-mono"
                            placeholder="Paste patient's identity key here..."
                        />
                    </div>
                </div>
            </details>

            <div className="mb-4">
                <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Treatment Plan</label>
                <input
                    name="treatment"
                    value={formData.treatment}
                    onChange={handleChange}
                    className="w-full p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                    placeholder="e.g. Prescribed antibiotics for 7 days"
                />
            </div>

            <div className="mb-4">
                <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Doctor's Notes</label>
                <textarea
                    name="notes"
                    value={formData.notes}
                    onChange={handleChange}
                    className="w-full h-24 p-2 bg-black/20 rounded border border-white/10 text-white focus:border-blue-500 outline-none"
                    placeholder="Additional observations..."
                />
            </div>

            <div className="mb-6">
                <label className="block text-xs text-blue-300 uppercase font-bold mb-1">Attach File (Image/PDF)</label>
                <div className="flex items-center gap-2">
                    <input
                        type="file"
                        onChange={handleFileChange}
                        className="block w-full text-sm text-gray-400
                        file:mr-4 file:py-2 file:px-4
                        file:rounded-full file:border-0
                        file:text-sm file:font-semibold
                        file:bg-blue-50 file:text-blue-700
                        hover:file:bg-blue-100
                        cursor-pointer"
                    />
                    {fileData && (
                        <span className="text-xs text-green-400">Attached: {fileData.name}</span>
                    )}
                </div>
            </div>

            <button
                onClick={handleUpload}
                className="w-full mt-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-teal-600 rounded-lg font-bold hover:from-blue-500 hover:to-teal-500 transition-all transform active:scale-95 text-white shadow-lg shadow-blue-500/20"
            >
                Encrypt & Save Record
            </button>
            {status && <p className="mt-4 text-center text-sm text-yellow-300 animate-pulse">{status}</p>}
        </div>
    );
}
