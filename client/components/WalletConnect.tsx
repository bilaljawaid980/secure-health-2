"use client";

import { useWeb3 } from "@/lib/Web3Context";
import { useState, useEffect } from "react";
import { ethers } from "ethers";

export default function WalletConnect() {
    const { account, connectWallet, disconnectWallet, switchAccount, provider } = useWeb3();
    const [balance, setBalance] = useState<string>("0");
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (account && provider) {
            provider.getBalance(account).then((bal: bigint) => {
                setBalance(ethers.formatEther(bal));
            });
        }
    }, [account, provider]);

    if (account) {
        return (
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full border border-white/20">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <div className="flex flex-col text-right">
                        <span className="text-sm font-mono text-blue-200">
                            {account.substring(0, 6)}...{account.substring(account.length - 4)}
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(account);
                                    setCopied(true);
                                    setTimeout(() => setCopied(false), 1500);
                                }}
                                className="ml-2 text-[10px] text-gray-400 hover:text-white transition-colors"
                            >
                                {copied ? "✅" : "📋"}
                            </button>
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-green-300">
                                {parseFloat(balance).toFixed(2)} ETH
                            </span>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col gap-1 items-end">
                    <button
                        onClick={disconnectWallet}
                        className="text-xs text-red-400 hover:text-red-300 underline"
                    >
                        Disconnect
                    </button>
                    <button
                        onClick={switchAccount}
                        className="text-xs text-blue-400 hover:text-blue-300 underline"
                    >
                        Switch Account
                    </button>
                </div>
            </div>
        );
    }

    return (
        <button
            onClick={connectWallet}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-full font-semibold transition-colors text-sm shadow-lg shadow-blue-500/30"
        >
            Connect Wallet
        </button>
    );
}
