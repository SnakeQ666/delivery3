'use client';

import { WalletConnect } from '@/components/WalletConnect';
import { CourierOrderList } from '@/components/CourierOrderList';
import { CourierRegistration } from '@/components/CourierRegistration';
import MyAcceptedOrders from '@/components/MyAcceptedOrders';
import CourierProfileCard from '@/components/CourierProfileCard';
import CourierStats from '@/components/CourierStats';
import Link from 'next/link';
import { useAccount } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import { useUserRole } from '@/hooks/useUserRole';

export default function CourierPage() {
  const { isConnected, status } = useAccount();
  const isMounted = useIsMounted();
  const { isCourier, role } = useUserRole();

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return (
      <main className="min-h-screen bg-gray-50" />
    );
  }

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-gray-50">
        <WalletConnect />
        <div className="mx-auto max-w-4xl p-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Courier Center</h1>
            <p className="text-gray-600 mb-6">Please connect your wallet to accept orders</p>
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
            <h1 className="text-3xl font-bold text-gray-900">Courier Center</h1>
            <p className="text-gray-600 mt-2">Accept and manage delivery orders</p>
          </div>
          <Link 
            href="/" 
            className="bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
          >
            Back to Home
          </Link>
        </div>

        {!isCourier ? (
          <div className="max-w-2xl mx-auto">
            <CourierRegistration />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <CourierProfileCard />
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">My Stats</h2>
                <CourierStats />
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Available Orders</h2>
              <CourierOrderList />
            </div>
            
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">My Accepted Orders</h2>
              <MyAcceptedOrders />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

