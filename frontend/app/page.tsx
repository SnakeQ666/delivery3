'use client';

import { WalletConnect } from '@/components/WalletConnect';
import { CreateOrderForm } from '@/components/forms/CreateOrderForm';
import { UserRoleDisplay } from '@/components/UserRoleDisplay';
import { CourierRegistration } from '@/components/CourierRegistration';
import Link from 'next/link';
import { useAccount, useReadContract } from 'wagmi';
import { useUserRole } from '@/hooks/useUserRole';
import { CONTRACT_ADDRESSES } from '@/lib/web3';

export default function HomePage() {
  const { isConnected, address } = useAccount();
  const { role, isCourier } = useUserRole();

  // Check if user is admin (contract owner)
  const { data: owner } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [],
        name: 'owner',
        outputs: [{ name: '', type: 'address' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'owner',
  });

  const isAdmin = owner && address && owner.toLowerCase() === address.toLowerCase();

  return (
    <main className="min-h-screen bg-gray-50">
      <WalletConnect />

      <div className="mx-auto max-w-6xl p-6">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Delivery3</h1>
          <p className="text-xl text-gray-600">
            Decentralized Ordering & Delivery Platform
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            {isConnected && (
              <UserRoleDisplay />
            )}
            
            {isConnected && !isCourier && (
              <CourierRegistration />
            )}
            
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-semibold mb-4">How It Works</h2>
              <div className="space-y-3 text-gray-600">
                <div className="flex items-start space-x-3">
                  <div className="bg-blue-100 text-blue-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-semibold">1</div>
                  <p>Connect your wallet and create a delivery order</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="bg-blue-100 text-blue-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-semibold">2</div>
                  <p>Couriers can accept and fulfill your order</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="bg-blue-100 text-blue-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-semibold">3</div>
                  <p>Payment is held in escrow until delivery is confirmed</p>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="bg-blue-100 text-blue-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-semibold">4</div>
                  <p>Funds are automatically released upon completion</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-semibold mb-4">Quick Actions</h2>
              <div className="space-y-3">
                {isConnected ? (
                  <>
                    <Link 
                      href="/orders" 
                      className="block w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 text-center transition-colors"
                    >
                      My Orders
                    </Link>
                    <Link 
                      href="/courier" 
                      className="block w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 text-center transition-colors"
                    >
                      Accept Orders
                    </Link>
                    {isAdmin && (
                      <Link 
                        href="/admin/disputes" 
                        className="block w-full bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 text-center transition-colors"
                      >
                        Admin Panel
                      </Link>
                    )}
                  </>
                ) : (
                  <p className="text-gray-500 text-center">Connect wallet to access features</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-semibold mb-4">Features</h2>
              <ul className="space-y-2 text-gray-600">
                <li>• Secure escrow payments</li>
                <li>• Transparent order tracking</li>
                <li>• Decentralized dispute resolution</li>
                <li>• Multi-chain support</li>
                <li>• Gas-optimized smart contracts</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-md p-6">
              <CreateOrderForm />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}


