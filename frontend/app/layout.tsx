import './globals.css';
import type { Metadata } from 'next';
import { Web3Provider } from '@/components/providers/Web3Provider';
import { EventProvider } from '@/components/providers/EventProvider';
import { ToastProvider } from '@/components/providers/ToastProvider';

export const metadata: Metadata = {
  title: 'Delivery3 DApp',
  description: 'Decentralized ordering and delivery platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900">
        <Web3Provider>
          <ToastProvider>
            <EventProvider>
              {children}
            </EventProvider>
          </ToastProvider>
        </Web3Provider>
      </body>
    </html>
  );
}


