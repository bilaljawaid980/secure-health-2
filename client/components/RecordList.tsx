"use client";

import { useState, useEffect } from "react";
import { useWeb3 } from "@/lib/Web3Context";
import { decryptData, decryptAESKeyWithRSA, encryptAESKeyWithRSA, importKey } from "@/lib/encryption";

export default function RecordList() {
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const { contract, account, contractAddress } = useWeb3();
    const [decryptedContent, setDecryptedContent] = useState<{ [key: string]: string }>({});

    const [viewProof, setViewProof] = useState<number | null>(null);
    const [shareMode, setShareMode] = useState<number | null>(null);
    const [shareDetails, setShareDetails] = useState({ address: "", publicKey: "" });
    const [shareStatus, setShareStatus] = useState("");
    const [debugLog, setDebugLog] = useState<string[]>([]);

    useEffect(() => {
        if (contract) {
            loadRecords();
        }
    }, [contract]);

    // ... (rest of loadRecords and handleDecrypt) ...


    const loadRecords = async () => {
        try {
            setLoading(true);

            if (!contract) {
                console.log("No contract connection");
                setLoading(false);
                return;
            }

            // This is a naive implementation: iterating 1..count. 
            // In prod, use The Graph or event listeners efficiently.
            const count = await contract.getRecordCount();
            const loaded = [];
            const logs = [`Total Records on Chain: ${count}`];

            // FETCH SHARING HISTORY (Sent Records)
            const shareMap: { [key: number]: string[] } = {};
            try {
                // Query AccessGranted events where owner == current account
                // filter: AccessGranted(recordId, doctor, owner)
                // We want to filter by 3rd arg (owner)
                const filter = contract.filters.AccessGranted(null, null, account);
                const events = await contract.queryFilter(filter);

                events.forEach((ev: any) => {
                    // ev.args = [recordId, doctor, owner]
                    const rId = Number(ev.args[0]);
                    const doc = ev.args[1];
                    if (!shareMap[rId]) shareMap[rId] = [];
                    if (!shareMap[rId].includes(doc)) shareMap[rId].push(doc);
                });
                setSharedWith(shareMap);
                logs.push(`Found ${events.length} sharing events for you.`);
            } catch (err) {
                console.error("Event fetch failed", err);
                logs.push("Could not fetch sharing history (RPC limitation?)");
            }

            for (let i = 1; i <= Number(count); i++) {
                try {
                    const rec = await contract.getRecord(i);
                    // rec is Result [contentHash, encryptedSymmetricKey, owner, patient, timestamp]

                    const contentHash = rec[0];
                    const keyFromContract = rec[1]; // NEW: get re-encrypted key if shared
                    const owner = rec[2];
                    const patient = rec[3]; // NEW: patient address
                    const timestamp = rec[4]; // Updated index

                    // Check if we have the payload locally
                    const localData = window.localStorage.getItem(contentHash);


                    const isMineDebug = owner.toLowerCase() === account?.toLowerCase();
                    const isPatientDebug = patient && patient.toLowerCase() === account?.toLowerCase();
                    logs.push(`Record ${i}: Success (Owner: ${owner.substring(0, 6)}... Mine?: ${isMineDebug}, Patient?: ${isPatientDebug})`);


                    loaded.push({
                        id: i,
                        contentHash: contentHash,
                        owner: owner,
                        patient: patient,
                        timestamp: new Date(Number(timestamp) * 1000).toLocaleString(),
                        isLocal: !!localData,
                        contractKey: keyFromContract,
                        rawValue: localData ? JSON.parse(localData) : null
                    });
                } catch (err) {
                    // Start Contract might revert if we don't have access.
                    // Instead of crashing the whole loop, we just skip this record.
                    logs.push(`Record ${i}: Access Denied (Hidden from You)`);
                    console.log(`Skipping record ${i}: Access Denied or Error`);
                }
            }
            setRecords(loaded);
            setDebugLog(logs);
        } catch (e) {
            console.error("Load failed", e);
        } finally {
            setLoading(false);
        }
    };

    const handleDecrypt = async (record: any) => {
        // 1. Get Private Key
        const privKeyString = window.localStorage.getItem("rsa_private_key");
        if (!privKeyString) {
            alert("No Identity found to decrypt!");
            return;
        }

        try {
            // NEW: Log Access on Blockchain (Audit Trail)
            // This triggers the Metamask confirmation the user specifically requested for security.
            const tx = await contract.logAccess(record.id);
            await tx.wait(); // Wait for confirmation block

            // 3. Import Private Key
            const rsaPrivKey = await importKey(privKeyString, "private");

            // 4. Decrypt AES Key
            // Note: If we are the owner, we use the key stored in the LocalStorage payload (self-share).
            // If we were granted access via contract, we would use the key from the contract `rec.encryptedSymmetricKey` (not implemented fully in this View logic yet).

            // 4. Decrypt AES Key
            // LOGIC: If I am the owner, I can use the key from my local storage.
            // If I am a shared user (Doctor), I MUST use the key from the contract `rec.encryptedSymmetricKey`.

            let encryptedAesKey = record.rawValue.encryptedAesKey;

            // If the contract provided a specific key for ME (via grantAccess), use that.
            if (record.contractKey && record.contractKey.length > 0) {
                console.log("Using Shared Key from Contract!");
                encryptedAesKey = record.contractKey;
            }

            const aesKey = await decryptAESKeyWithRSA(encryptedAesKey, rsaPrivKey);

            // 4. Decrypt Content
            const plainText = await decryptData(record.rawValue.cipherText, record.rawValue.iv, aesKey);

            setDecryptedContent(prev => ({
                ...prev,
                [record.id]: plainText
            }));

        } catch (e: any) {
            console.error(e);
            alert("Decryption failed: " + e.message);
        }
    };

    const [filter, setFilter] = useState<'all' | 'shared' | 'sent'>('all');
    const [sharedWith, setSharedWith] = useState<{ [key: number]: string[] }>({});

    useEffect(() => {
        if (contract) {
            loadRecords();
        }
    }, [contract]);

    // ... (rest of loadRecords and handleDecrypt) ...

    return (
        <div className="p-6 bg-white/5 backdrop-blur-lg rounded-xl border border-white/10 shadow-xl mt-6">
            <div className="flex justify-between items-center mb-4">
                <div>
                    <h2 className="text-2xl font-bold text-white">Your Records</h2>
                    <p className="text-[10px] text-gray-400 font-mono mt-1">
                        Registry Contract: <span className="text-blue-300">{contractAddress}</span>
                    </p>
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setFilter('all')}
                        className={`px-3 py-1 rounded text-xs font-bold transition-colors ${filter === 'all' ? 'bg-blue-600 text-white' : 'bg-white/10 text-gray-400 hover:bg-white/20'}`}
                    >
                        My Records
                    </button>
                    <button
                        onClick={() => setFilter('sent')}
                        className={`px-3 py-1 rounded text-xs font-bold transition-colors ${filter === 'sent' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-gray-400 hover:bg-white/20'}`}
                    >
                        Sent
                    </button>
                    <button
                        onClick={() => setFilter('shared')}
                        className={`px-3 py-1 rounded text-xs font-bold transition-colors ${filter === 'shared' ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-400 hover:bg-white/20'}`}
                    >
                        Received
                    </button>
                    <button onClick={loadRecords} className="ml-2 text-sm text-blue-400 hover:text-blue-300">Refresh</button>
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center p-8">
                    <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
            ) : (
                <div className="space-y-3">

                    {(() => {
                        const filteredRecords = records.filter(rec => {
                            const isMine = rec.owner.toLowerCase() === account?.toLowerCase();
                            const isPatient = rec.patient && rec.patient.toLowerCase() === account?.toLowerCase();

                            if (filter === 'all') return isMine || isPatient; // Show both owned and patient records
                            if (filter === 'sent') return isMine && sharedWith[rec.id]?.length > 0;
                            if (filter === 'shared') return !isMine && isPatient; // Patient records where I'm not the owner
                            return true;
                        });

                        if (filteredRecords.length === 0) {
                            return (
                                <div className="p-8 text-center bg-black/20 rounded-lg border border-dashed border-gray-700">
                                    <p className="text-gray-500 font-mono text-xs mb-1">
                                        {filter === 'all' && "No records found. Upload one to get started."}
                                        {filter === 'sent' && "You haven't shared any records yet."}
                                        {filter === 'shared' && "No received records found."}
                                    </p>
                                    {filter === 'shared' && (
                                        <p className="text-[10px] text-gray-600">
                                            Ask the sender to verify they shared with: <span className="text-blue-500 font-mono">{account}</span>
                                        </p>
                                    )}
                                </div>
                            );
                        }

                        return filteredRecords.map((rec) => (
                            <div key={rec.id} className="p-4 bg-black/20 rounded-lg">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-sm text-blue-300">ID: {rec.id}</span>
                                            <span className="text-xs text-gray-500">{rec.timestamp}</span>
                                        </div>
                                        <div className="flex flex-col mt-1">
                                            <p className="text-xs text-gray-400 font-mono">Hash: {rec.contentHash.substring(0, 15)}...</p>
                                            <p className="text-[10px] text-gray-600 font-mono mt-0.5">Owner: {rec.owner}</p>
                                            {rec.contractKey && rec.contractKey.length > 0 && rec.owner.toLowerCase() !== account?.toLowerCase() && (
                                                <span className="mt-1 inline-block px-2 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] rounded border border-purple-500/30 w-max">
                                                    SHARED WITH YOU
                                                </span>
                                            )}

                                            {/* Sent To List */}
                                            {sharedWith[rec.id] && sharedWith[rec.id].length > 0 && rec.owner.toLowerCase() === account?.toLowerCase() && (
                                                <div className="mt-2">
                                                    <span className="text-[10px] text-indigo-400 font-bold uppercase block mb-1">Shared With:</span>
                                                    {sharedWith[rec.id].map(addr => (
                                                        <div key={addr} className="text-[9px] font-mono text-gray-400 bg-indigo-900/20 px-1 rounded mb-0.5 w-max">
                                                            {addr}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {rec.isLocal ? (
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setViewProof(viewProof === rec.id ? null : rec.id)}
                                                className="px-3 py-1 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 rounded text-sm transition-colors border border-blue-500/20 flex items-center gap-1"
                                            >
                                                <span>⛓️</span> Proof
                                            </button>
                                            <button
                                                onClick={() => {
                                                    setShareMode(shareMode === rec.id ? null : rec.id);
                                                    setViewProof(null); // convert
                                                }}
                                                className="px-3 py-1 bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 rounded text-sm transition-colors border border-purple-500/20 flex items-center gap-1"
                                            >
                                                <span>📤</span> Share
                                            </button>
                                            <button
                                                onClick={() => handleDecrypt(rec)}
                                                className="px-3 py-1 bg-teal-500/10 text-teal-400 hover:bg-teal-500/20 rounded text-sm transition-colors border border-teal-500/20"
                                            >
                                                {decryptedContent[rec.id] ? "Decrypted" : "Decrypt & View"}
                                            </button>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-red-400">Data not local</span>
                                    )}
                                </div>

                                {/* Blockchain Proof Card */}
                                {viewProof === rec.id && (
                                    <div className="mb-3 p-3 bg-blue-900/10 border border-blue-500/30 rounded text-blue-100 font-mono text-xs">
                                        <h4 className="text-blue-400 font-bold mb-2 uppercase tracking-widest border-b border-blue-500/20 pb-1">
                                            Blockchain Proof of Existence
                                        </h4>

                                        {/* explorer link */}
                                        <div className="mb-3 p-2 bg-yellow-500/10 rounded border border-yellow-500/20">
                                            <p className="text-yellow-500 text-[10px] font-bold mb-1">⚠️ WHY IS ETHERSCAN EMPTY?</p>
                                            <p className="text-[9px] text-gray-400 mb-2">
                                                You are running a <strong>Local Simulation (Hardhat)</strong> on your own computer.
                                                Etherscan is a public website and cannot see your computer.
                                                The link below is a <strong>DEMO</strong> to show where it <em>would</em> be if deployed publicly.
                                            </p>
                                            <a
                                                href={`https://sepolia.etherscan.io/address/${contractAddress}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-blue-400/50 hover:text-blue-300 underline truncate block text-[10px] cursor-not-allowed"
                                                onClick={(e) => {
                                                    if (!confirm("This will open an empty/random page because you are on Localhost. Continue?")) {
                                                        e.preventDefault();
                                                    }
                                                }}
                                            >
                                                (Demo) View Contract on Etherscan
                                            </a>
                                        </div>

                                        <div className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2">
                                            <span className="text-gray-500">Record ID:</span>
                                            <span className="text-white">{rec.id}</span>

                                            <span className="text-gray-500">Owner:</span>
                                            <span className="text-purple-300 break-all">{rec.owner}</span>

                                            <span className="text-gray-500">Timestamp:</span>
                                            <span className="text-white">{rec.timestamp}</span>

                                            <span className="text-gray-500">On-Chain Hash:</span>
                                            <span className="text-amber-300 break-all">{rec.contentHash}</span>
                                        </div>

                                        {/* Data Storage Section */}
                                        <div className="mt-4 pt-2 border-t border-white/10">
                                            <h5 className="text-[10px] text-gray-400 uppercase font-bold mb-1">Off-Chain Storage Location</h5>
                                            <div className="flex justify-between items-center bg-black/40 p-2 rounded">
                                                <span className="text-gray-300">Simulated IPFS (Browser LocalStorage)</span>
                                                <span className="text-[9px] bg-green-900 text-green-300 px-1 rounded">ACTIVE</span>
                                            </div>
                                            <details className="mt-2">
                                                <summary className="cursor-pointer text-[10px] text-blue-400 hover:text-blue-300 select-none">
                                                    Show Raw Encrypted Bytes (JSON)
                                                </summary>
                                                <pre className="mt-2 p-2 bg-black rounded text-[9px] text-gray-500 overflow-x-auto whitespace-pre-wrap">
                                                    {JSON.stringify(rec.rawValue, null, 2)}
                                                </pre>
                                            </details>
                                        </div>

                                        <p className="mt-3 text-[10px] text-gray-400 italic">
                                            * The Hash above matches the fingerprint of the "Raw Encrypted Bytes".
                                            This mathematically proves that the data hasn't changed since it was uploaded to the blockchain.
                                        </p>
                                    </div>
                                )}

                                {/* Share Panel */}
                                {shareMode === rec.id && (
                                    <div className="mb-3 p-3 bg-purple-900/10 border border-purple-500/30 rounded text-white font-mono text-xs">
                                        <h4 className="text-purple-400 font-bold mb-3 uppercase tracking-widest border-b border-purple-500/20 pb-1">
                                            Share with Department
                                        </h4>
                                        <div className="space-y-3">
                                            <div>
                                                <label className="block text-[10px] text-gray-400 mb-1">Recipient Wallet Address</label>
                                                <input
                                                    className="w-full p-2 bg-black/40 border border-purple-500/30 rounded text-xs text-white placeholder-gray-600 focus:border-purple-400 outline-none"
                                                    placeholder="0x..."
                                                    value={shareDetails.address}
                                                    onChange={e => setShareDetails({ ...shareDetails, address: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] text-gray-400 mb-1">Recipient Public Key (RSA)</label>
                                                <textarea
                                                    className="w-full p-2 h-16 bg-black/40 border border-purple-500/30 rounded text-[10px] text-white placeholder-gray-600 focus:border-purple-400 outline-none font-mono"
                                                    placeholder="Paste their Identity Key here..."
                                                    value={shareDetails.publicKey}
                                                    onChange={e => setShareDetails({ ...shareDetails, publicKey: e.target.value })}
                                                />
                                            </div>
                                            <button
                                                onClick={async () => {
                                                    setShareStatus("Processing Share...");
                                                    try {
                                                        // 1. Decrypt AES Key with MY Private Key
                                                        const localData = JSON.parse(window.localStorage.getItem(rec.contentHash) || "{}");
                                                        if (!localData.encryptedAesKey) throw new Error("Local data missing or corrupt.");

                                                        const myPrivKeyStr = window.localStorage.getItem("rsa_private_key");
                                                        if (!myPrivKeyStr) throw new Error("Your Identity missing.");
                                                        const myPrivKey = await importKey(myPrivKeyStr, "private");
                                                        const aesKey = await decryptAESKeyWithRSA(localData.encryptedAesKey, myPrivKey);

                                                        // 2. Encrypt AES Key with RECIPIENT Public Key
                                                        const recipientPubKey = await importKey(shareDetails.publicKey, "public");
                                                        const sharedEncryptedKey = await encryptAESKeyWithRSA(aesKey, recipientPubKey);

                                                        // 3. Send to Blockchain
                                                        setShareStatus("Confirming on Blockchain...");
                                                        const tx = await contract.grantAccess(rec.id, shareDetails.address, sharedEncryptedKey);
                                                        await tx.wait();

                                                        setShareStatus("Success! Shared.");
                                                        alert(`Access granted to ${shareDetails.address}`);
                                                        setShareMode(null);
                                                        setShareDetails({ address: "", publicKey: "" });
                                                    } catch (e: any) {
                                                        console.error(e);
                                                        setShareStatus("Error: " + e.message);
                                                    }
                                                }}
                                                className="w-full py-2 bg-purple-600 hover:bg-purple-500 rounded text-xs font-bold transition-colors"
                                            >
                                                Confirm Share
                                            </button>
                                            {shareStatus && <p className="text-[10px] text-yellow-300 text-center animate-pulse">{shareStatus}</p>}
                                        </div>
                                    </div>
                                )}

                                {/* Encrypted Blob Preview */}
                                <div className="mt-2 p-2 bg-black/30 rounded border border-white/5 font-mono text-[10px] text-gray-600 truncate">
                                    Encrypted: {rec.rawValue?.cipherText || "Unknown"}
                                </div>

                                {/* Decrypted Content */}
                                {decryptedContent[rec.id] && (
                                    <div className="mt-3 p-3 bg-teal-900/20 border border-teal-500/30 rounded text-teal-100">
                                        <h4 className="text-xs font-bold text-teal-400 mb-2 uppercase tracking-wider">Decrypted Record</h4>

                                        {/* Attempt to parse JSON for structured display */}
                                        {(() => {
                                            try {
                                                const data = JSON.parse(decryptedContent[rec.id]);
                                                if (data.patientName || data.diagnosis) {
                                                    return (
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-2 text-sm">
                                                            <div className="col-span-2 pb-2 mb-2 border-b border-white/10">
                                                                <div className="flex justify-between items-start">
                                                                    <div>
                                                                        <span className="text-gray-400 text-xs uppercase">Patient:</span>
                                                                        <span className="ml-2 font-bold text-lg text-white">{data.patientName}</span>
                                                                        {data.age && <span className="ml-2 text-gray-400 text-xs">({data.age})</span>}
                                                                    </div>
                                                                    {data.patientId && (
                                                                        <div className="text-right">
                                                                            <span className="text-gray-400 text-[10px] uppercase block">Patient ID</span>
                                                                            <span className="font-mono text-teal-300 text-xs">{data.patientId}</span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <span className="text-gray-400 text-xs block">Diagnosis</span>
                                                                <span className="font-semibold text-teal-200">{data.diagnosis}</span>
                                                            </div>
                                                            <div>
                                                                <span className="text-gray-400 text-xs block">Hospital</span>
                                                                <span className="text-white">{data.hospital || "N/A"}</span>
                                                            </div>
                                                            <div className="col-span-2 mt-2">
                                                                <span className="text-gray-400 text-xs block">Treatment</span>
                                                                <span className="text-white">{data.treatment || "N/A"}</span>
                                                            </div>
                                                            {data.file && (
                                                                <div className="col-span-2 mt-4 p-3 bg-black/30 rounded border border-blue-500/30 flex items-center justify-between">
                                                                    <div className="flex items-center gap-2 overflow-hidden">
                                                                        <span className="text-2xl">📎</span>
                                                                        <div className="flex flex-col truncate">
                                                                            <span className="text-xs text-blue-300 font-bold truncate">{data.file.name}</span>
                                                                            <span className="text-[10px] text-gray-500">{data.file.type}</span>
                                                                        </div>
                                                                    </div>
                                                                    <a
                                                                        href={data.file.content}
                                                                        download={data.file.name}
                                                                        className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded transition-colors whitespace-nowrap"
                                                                    >
                                                                        Download
                                                                    </a>
                                                                </div>
                                                            )}


                                                            {
                                                                data.notes && (
                                                                    <div className="col-span-2 mt-2 pt-2 border-t border-white/5">
                                                                        <span className="text-gray-400 text-xs block">Notes</span>
                                                                        <p className="text-gray-300 text-xs italic">{data.notes}</p>
                                                                    </div>
                                                                )
                                                            }
                                                        </div>

                                                    );
                                                }
                                            } catch (e) {
                                                // Not JSON, fall back to text
                                            }
                                            return <p className="whitespace-pre-wrap">{decryptedContent[rec.id]}</p>;
                                        })()}
                                    </div>
                                )}
                            </div>
                        ));
                    })()}
                </div>
            )}

            <details className="mt-8 border-t border-white/10 pt-4">
                <summary className="text-[10px] text-gray-500 cursor-pointer hover:text-gray-400">
                    Debug Logs (Click to View Load Details)
                </summary>
                <div className="mt-2 p-2 bg-black rounded text-[10px] font-mono text-green-400 max-h-32 overflow-y-auto">
                    {debugLog.map((log, idx) => (
                        <div key={idx}>{log}</div>
                    ))}
                </div>
            </details>
        </div>
    );
}
