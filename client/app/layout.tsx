import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Web3Provider } from '@/lib/Web3Context'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'SecureHealth - Blockchain EHR',
  description: 'HIPAA-compliant records on Ethereum',
}

import StorageViewer from "@/components/StorageViewer";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Web3Provider>
          <div className="min-h-screen bg-gradient-to-br from-gray-900 to-black text-white">
            <div className="container mx-auto px-4 py-8">
              {children}
            </div>
            <StorageViewer />

            <footer className="w-full py-6 text-center border-t border-white/10 mt-12 bg-black/20 backdrop-blur">
              <p className="text-xs text-gray-400 font-mono">
                Project created by <span className="text-blue-400 font-bold">Bilal Jawaid</span>
              </p>
              <p className="text-[10px] text-gray-600 uppercase tracking-widest mt-1">
                Information Security Course • Supervised by Sir Owais
              </p>
            </footer>

          </div>
        </Web3Provider>
      </body>
    </html>
  );
}
