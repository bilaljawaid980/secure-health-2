"use client";

import { useEffect, useState } from "react";
import { generateRSAKeyPair, exportKey } from "@/lib/encryption";

// Helper to manage a local identity (RSA Keypair) for the browser user
// In a real app, this would be Metamask Encryption (eth_getEncryptionPublicKey) or similar.
export default function IdentityManager() {
    const [hasIdentity, setHasIdentity] = useState(false);
    const [generating, setGenerating] = useState(false);

    useEffect(() => {
        const pub = window.localStorage.getItem("rsa_public_key");
        const priv = window.localStorage.getItem("rsa_private_key");
        if (pub && priv) {
            setHasIdentity(true);
        }
    }, []);

    const createIdentity = async () => {
        setGenerating(true);
        try {
            const keys = await generateRSAKeyPair();
            const exportedPub = await exportKey(keys.publicKey);
            const exportedPriv = await exportKey(keys.privateKey); // WARNING: Storing private key in localStorage is not safe for prod, MVP only.

            window.localStorage.setItem("rsa_public_key", exportedPub);
            window.localStorage.setItem("rsa_private_key", exportedPriv);
            setHasIdentity(true);
            alert("Identity Created! Keys saved locally.");
        } catch (e) {
            console.error(e);
        }
        setGenerating(false);
    };

    if (!hasIdentity) {
        return (
            <div className="mb-8 p-4 bg-yellow-900/20 border border-yellow-500/50 rounded-lg flex justify-between items-center">
                <div>
                    <h3 className="font-bold text-yellow-500">Setup Required</h3>
                    <p className="text-xs text-yellow-200">You need a local Encryption Key to secure your records.</p>
                </div>
                <button
                    onClick={createIdentity}
                    disabled={generating}
                    className="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 text-white text-sm rounded transition-colors"
                >
                    {generating ? "Generating..." : "Create Identity"}
                </button>
            </div>
        );
    }

    return (
        <div className="mb-8 p-4 bg-blue-900/10 border border-blue-500/20 rounded-lg">
            <h3 className="text-sm font-bold text-blue-400 uppercase tracking-widest mb-2">My Digital Identity</h3>
            <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center bg-black/40 p-2 rounded border border-white/5">
                    <span className="text-[10px] text-gray-500 font-mono">PUBLIC KEY (Share this with others)</span>
                    <button
                        onClick={() => {
                            const key = window.localStorage.getItem("rsa_public_key");
                            navigator.clipboard.writeText(key || "");
                            alert("Public Key Copied!");
                        }}
                        className="text-xs text-blue-400 hover:text-white"
                    >
                        Copy to Clipboard
                    </button>
                </div>
                <details className="text-[10px] text-gray-400">
                    <summary className="cursor-pointer hover:text-gray-300">View Full Key String</summary>
                    <p className="mt-1 p-2 bg-black font-mono break-all rounded border border-white/5">
                        {typeof window !== 'undefined' && window.localStorage.getItem("rsa_public_key")}
                    </p>
                </details>
            </div>
        </div>
    );
}
