'use client';

import { WalletConnect } from '@/components/WalletConnect';
import { OrderList } from '@/components/OrderList';
import Link from 'next/link';
import { useAccount } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import OrdersPageSkeleton from '@/components/skeletons/OrdersPageSkeleton';

export default function OrdersPage() {
  const { isConnected, status } = useAccount();
  const isMounted = useIsMounted();

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return <OrdersPageSkeleton />;
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-gray-50">
        <WalletConnect />
        <div className="mx-auto max-w-4xl p-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">My Orders</h1>
            <p className="text-gray-600 mb-6">Please connect your wallet to view your orders</p>
            <Link 
              href="/" 
              className="inline-block bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
            >
              Go to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <WalletConnect />
      
      <div className="mx-auto max-w-6xl p-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Orders</h1>
            <p className="text-gray-600 mt-2">View and manage your delivery orders</p>
          </div>
          <Link 
            href="/" 
            className="bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
          >
            Create New Order
          </Link>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <OrderList />
        </div>
      </div>
    </main>
  );
}

