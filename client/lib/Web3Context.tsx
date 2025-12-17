"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { ethers } from 'ethers';
// We will import the ABI later, for now we need the context structure

declare global {
    interface Window {
        ethereum: any;
    }
}

interface Web3ContextType {
    account: string | null;
    connectWallet: () => Promise<void>;
    disconnectWallet: () => void;
    switchAccount: () => Promise<void>;
    provider: any;
    contract: any;
    chainId: number | null;
    contractAddress: string | null;
}

const Web3Context = createContext<Web3ContextType>({
    account: null,
    connectWallet: async () => { },
    disconnectWallet: () => { },
    switchAccount: async () => { },
    provider: null,
    contract: null,
    chainId: null,
    contractAddress: null,
});

export const useWeb3 = () => useContext(Web3Context);

export const Web3Provider = ({ children }: { children: React.ReactNode }) => {
    const [account, setAccount] = useState<string | null>(null);
    const [contract, setContract] = useState<any>(null);
    const [provider, setProvider] = useState<any>(null);
    const [chainId, setChainId] = useState<number | null>(null);

    const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

    // Load ABI from a local constant or file (we'll fetch this from the JSON)
    const [abi, setAbi] = useState<any>(null);

    useEffect(() => {
        // Load ABI asynchronously if needed or just import it 
        // For now we'll assume it's passed or loaded
        import('../lib/HealthcareRecords.json').then(mod => {
            setAbi(mod.default.abi);
        }).catch(err => console.error("ABI missing", err));
    }, []);

    const connectWallet = async () => {
        if (typeof window.ethereum !== 'undefined') {
            try {
                // Remove explicit disconnect flag if connecting manually
                window.localStorage.removeItem("wallet_disconnected");

                const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
                setAccount(accounts[0]);

                const browserProvider = new ethers.BrowserProvider(window.ethereum);
                setProvider(browserProvider);

                const network = await browserProvider.getNetwork();
                setChainId(Number(network.chainId));

                if (abi) {
                    const signer = await browserProvider.getSigner();
                    const contractInstance = new ethers.Contract(CONTRACT_ADDRESS, abi, signer);
                    setContract(contractInstance);
                }

                // Check Network
                // Allow Localhost (1337) OR Sepolia (11155111)
                if (Number(network.chainId) !== 1337 && Number(network.chainId) !== 11155111) {
                    try {
                        await window.ethereum.request({
                            method: 'wallet_switchEthereumChain',
                            params: [{ chainId: '0x539' }], // 1337 in hex
                        });
                        window.location.reload();
                    } catch (switchError: any) {
                        // This error code indicates that the chain has not been added to MetaMask.
                        if (switchError.code === 4902) {
                            await window.ethereum.request({
                                method: 'wallet_addEthereumChain',
                                params: [
                                    {
                                        chainId: '0x539',
                                        chainName: 'Localhost Hardhat',
                                        rpcUrls: ['http://127.0.0.1:8545'],
                                        nativeCurrency: {
                                            name: 'ETH',
                                            symbol: 'ETH',
                                            decimals: 18
                                        }
                                    }
                                ]
                            });
                        }
                    }
                }

                // Listen for changes
                // RELOAD page on account change to ensure Signer/Contract are updated correctly
                window.ethereum.on('accountsChanged', () => window.location.reload());
                window.ethereum.on('chainChanged', () => window.location.reload());

            } catch (error) {
                console.error("Connection failed", error);
            }
        } else {
            alert("Please install Metamask!");
        }
    };

    const disconnectWallet = () => {
        setAccount(null);
        setContract(null);
        setProvider(null);
        setChainId(null);
        // Explicitly FLAG that user wanted to disconnect, so we don't auto-reconnect on reload
        window.localStorage.setItem("wallet_disconnected", "true");
    };

    const switchAccount = async () => {
        try {
            // Forces Metamask to open the account selection modal
            await window.ethereum.request({
                method: 'wallet_requestPermissions',
                params: [{ eth_accounts: {} }]
            });
            // After permission change, accountsChanged event will fire and reload the page
            // Or we can manually connect:
            connectWallet();
        } catch (error) {
            console.error("Switch account failed", error);
        }
    };

    // Re-connect on load if trusted
    useEffect(() => {
        if (typeof window.ethereum !== 'undefined' && abi) {
            // Check if user explicitly disconnected previously
            if (window.localStorage.getItem("wallet_disconnected")) {
                return; // Do not auto-connect
            }

            // Check connection status
            window.ethereum.request({ method: 'eth_accounts' }).then(async (accounts: string[]) => {
                if (accounts.length > 0) {
                    // We found an authorized account, but let's make sure we call connect logic cleanly
                    // Reuse connectWallet logic but avoid the popup if already authorized? 
                    // connectWallet() calls eth_requestAccounts which is fine if authorized.
                    connectWallet();
                }
            });
        }
    }, [abi]);

    return (
        <Web3Context.Provider value={{ account, connectWallet, disconnectWallet, switchAccount, provider, contract, chainId, contractAddress: CONTRACT_ADDRESS }}>
            {children}
        </Web3Context.Provider>
    );
};
