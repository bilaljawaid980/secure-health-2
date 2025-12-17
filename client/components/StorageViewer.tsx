"use client";

import { useState, useEffect } from "react";

export default function StorageViewer() {
    const [items, setItems] = useState<{ key: string; size: number }[]>([]);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        // Poll for storage changes (or just load once)
        const load = () => {
            const list = [];
            for (let i = 0; i < window.localStorage.length; i++) {
                const key = window.localStorage.key(i);
                if (key && key.startsWith("rec_")) {
                    const val = window.localStorage.getItem(key);
                    list.push({ key, size: val ? val.length : 0 });
                }
            }
            setItems(list);
        };
        load();
        const interval = setInterval(load, 2000);
        return () => clearInterval(interval);
    }, []);

    if (!items.length) return null;

    return (
        <div className="fixed bottom-0 right-0 p-4 w-full flex justify-end pointer-events-none">
            <div className="pointer-events-auto bg-black/80 backdrop-blur border border-white/10 rounded-t-xl w-full max-w-md shadow-2xl flex flex-col transition-all duration-300"
                style={{ height: isOpen ? '300px' : '40px' }}
            >
                <div
                    onClick={() => setIsOpen(!isOpen)}
                    className="flex justify-between items-center p-2 px-4 bg-white/5 cursor-pointer hover:bg-white/10"
                >
                    <span className="text-xs font-mono font-bold text-green-400">
                        🟢 Simulated IPFS Database ({items.length} Files)
                    </span>
                    <span className="text-white text-xs">{isOpen ? '▼' : '▲'}</span>
                </div>

                {isOpen && (
                    <div className="flex-1 overflow-auto p-4 space-y-2">
                        <p className="text-[10px] text-gray-400 mb-2">
                            This panel visualizes the "Off-Chain Storage" node.
                            In a production app, these would be files pinned on IPFS or Arweave.
                            Here, they are encrypted JSON blobs in your local browser storage.
                        </p>
                        {items.map(item => (
                            <div key={item.key} className="p-2 bg-white/5 rounded border border-white/5 flex justify-between items-center group">
                                <span className="text-xs font-mono text-gray-300 truncate w-3/4">{item.key}</span>
                                <span className="text-[10px] text-gray-500 font-mono">{(item.size / 1024).toFixed(1)} KB</span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
