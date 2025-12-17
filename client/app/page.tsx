"use client";

import Image from "next/image";
import UploadRecord from "../components/UploadRecord";
import RecordList from "../components/RecordList";
import WalletConnect from "../components/WalletConnect";
import IdentityManager from "../components/IdentityManager";
import { useState } from "react";

export default function Home() {
  const [activeTab, setActiveTab] = useState("upload");

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-zinc-900 to-slate-900 text-white selection:bg-blue-500 selection:text-white">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <header className="flex justify-between items-center mb-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-500 to-teal-400 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-xl font-bold">H</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">SecureHealth</h1>
          </div>
          <div className="flex gap-4">
            <WalletConnect />
            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 ring-2 ring-white/10" />
          </div>
        </header>

        {/* Hero Section */}
        <div className="text-center mb-16">
          <h2 className="text-5xl font-extrabold mb-6 bg-gradient-to-r from-blue-400 via-teal-200 to-blue-400 bg-clip-text text-transparent animate-gradient-x">
            Your Health Records, <br /> Secured by Blockchain.
          </h2>
          <p className="text-lg text-gray-400 max-w-2xl mx-auto">
            Store, manage, and share your medical history with complete privacy using AES encryption and Ethereum smart contracts.
          </p>
        </div>

        {/* Main Interface */}
        <div className="max-w-4xl mx-auto">
          <IdentityManager />
          {/* Tabs */}
          <div className="flex gap-4 mb-8 justify-center">
            <button
              onClick={() => setActiveTab("upload")}
              className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${activeTab === "upload"
                ? "bg-white text-black shadow-xl scale-105"
                : "bg-white/5 text-gray-400 hover:bg-white/10"
                }`}
            >
              Upload Record
            </button>
            <button
              onClick={() => setActiveTab("view")}
              className={`px-6 py-2 rounded-full text-sm font-medium transition-all ${activeTab === "view"
                ? "bg-white text-black shadow-xl scale-105"
                : "bg-white/5 text-gray-400 hover:bg-white/10"
                }`}
            >
              My Records
            </button>
          </div>

          {/* Content */}
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-blue-500 to-teal-500 rounded-2xl blur opacity-20 pointer-events-none"></div>
            {activeTab === "upload" ? <UploadRecord /> : <RecordList />}
          </div>
        </div>
      </div>
    </main>
  );
}
