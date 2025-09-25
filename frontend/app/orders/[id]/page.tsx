'use client';

import { WalletConnect } from '@/components/WalletConnect';
import { OrderDetails } from '@/components/OrderDetails';
import Link from 'next/link';
import { useAccount } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import OrderDetailsPageSkeleton from '@/components/skeletons/OrderDetailsPageSkeleton';

interface OrderPageProps {
  params: {
    id: string;
  };
}

export default function OrderPage({ params }: OrderPageProps) {
  const { isConnected, status } = useAccount();
  const isMounted = useIsMounted();
  const orderId = params.id;

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return <OrderDetailsPageSkeleton />;
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-gray-50">
        <WalletConnect />
        <div className="mx-auto max-w-4xl p-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Order Details</h1>
            <p className="text-gray-600 mb-6">Please connect your wallet to view order details</p>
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
            <h1 className="text-3xl font-bold text-gray-900">Order #{orderId}</h1>
            <p className="text-gray-600 mt-2">Track your delivery order</p>
          </div>
          <Link 
            href="/orders" 
            className="bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
          >
            Back to Orders
          </Link>
        </div>

        <OrderDetails orderId={BigInt(orderId)} />
      </div>
    </main>
  );
}
