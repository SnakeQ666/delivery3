'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract, usePublicClient } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import { CONTRACT_ADDRESSES, SUPPORTED_TOKENS } from '@/lib/web3';
import SuccessModal from '../SuccessModal';
import { keccak256, stringToBytes } from 'viem';
import { MapPicker } from '@/components/MapPicker';

const createOrderSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  amount: z.string().min(1, 'Amount is required'),
  tip: z.string().optional(),
  originAddress: z.string().min(1, 'Origin address is required'),
  destinationAddress: z.string().min(1, 'Destination address is required'),
  expireAt: z.string().min(1, 'Expiration time is required'),
});

type CreateOrderFormData = z.infer<typeof createOrderSchema>;

interface CreateOrderFormProps {
  onOrderCreated?: () => void;
}

export function CreateOrderForm({ onOrderCreated }: CreateOrderFormProps) {
  const { address, isConnected, status } = useAccount();
  const isMounted = useIsMounted();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<CreateOrderFormData>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      expireAt: (() => {
        const now = new Date();
        // Set default time to 1 hour later to avoid immediate expiration
        now.setHours(now.getHours() + 1);
        return now.toISOString().slice(0, 16);
      })(),
    },
  });

  const { writeContract, data: hash, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });
  
  // Track if we're in approve mode
  const [isApproveMode, setIsApproveMode] = useState(false);
  const publicClient = usePublicClient();

  // ERC20 helpers
  const erc20Abi = [
    { inputs: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }], name: 'allowance', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
    { inputs: [{ name: 'account', type: 'address' }], name: 'balanceOf', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
    { inputs: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }], name: 'approve', outputs: [{ name: '', type: 'bool' }], stateMutability: 'nonpayable', type: 'function' },
  ] as const;

  const [isApproving, setIsApproving] = useState(false);
  const [approveMsg, setApproveMsg] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<'approve' | 'create' | null>(null);

  // Read platform fee bps for preview
  const { data: feeBps } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      { inputs: [], name: 'platformFeeBps', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
    ],
    functionName: 'platformFeeBps',
  });

  // Track selected token
  const selectedToken = watch && (watch as any)('token');
  const isUSDC = selectedToken === 'USDC';

  // Read USDC balance and allowance using Wagmi hooks
  const { data: erc20Balance, refetch: refetchBalance } = useReadContract({
    address: isUSDC ? SUPPORTED_TOKENS.USDC.address as `0x${string}` : undefined,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: isUSDC && address ? [address as `0x${string}`] : undefined,
    query: {
      enabled: isUSDC && !!address,
    },
  });
  
  const { data: erc20Allowance, refetch: refetchAllowance } = useReadContract({
    address: isUSDC ? SUPPORTED_TOKENS.USDC.address as `0x${string}` : undefined,
    abi: erc20Abi,
    functionName: 'allowance',
    args: isUSDC && address ? [address as `0x${string}`, CONTRACT_ADDRESSES.orderManager as `0x${string}`] : undefined,
    query: {
      enabled: isUSDC && !!address,
    },
  });
  console.log('erc20Balance', erc20Balance);
  console.log('erc20Allowance', erc20Allowance);
  console.log('isUSDC', isUSDC);
  console.log('address', address);
  console.log('CONTRACT_ADDRESSES.orderManager', CONTRACT_ADDRESSES.orderManager);

  // Handle approve transaction success
  useEffect(() => {
    if (isSuccess && isApproveMode && lastAction === 'approve') {
      setApproveMsg('Approve successful');
      refetchAllowance();
      setIsApproving(false);
      setIsApproveMode(false);
    }
  }, [isSuccess, isApproveMode, lastAction, refetchAllowance]);

  const onSubmit = async (data: CreateOrderFormData) => {
    if (!isConnected || !address) {
      setErrorMessage('Please connect your wallet first');
      setShowErrorModal(true);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setOrderId(null);
    try {
      const token = SUPPORTED_TOKENS[data.token as keyof typeof SUPPORTED_TOKENS];
      const amountInWei = BigInt(parseFloat(data.amount) * Math.pow(10, token.decimals));
      
      // Convert expiration time to uint64 (Unix timestamp)
      const expireDate = new Date(data.expireAt);
      const expireAt = BigInt(Math.floor(expireDate.getTime() / 1000));
      
      // Validate that expiration time is in the future
      const now = Math.floor(Date.now() / 1000);
      if (expireAt <= BigInt(now)) {
        setError('Expiration time must be in the future');
        setIsSubmitting(false);
        return;
      }

      // Compute location hashes from user-friendly addresses
      const normalizedOrigin = data.originAddress.trim();
      const normalizedDestination = data.destinationAddress.trim();
      const originHash = keccak256(stringToBytes(normalizedOrigin));
      const destinationHash = keccak256(stringToBytes(normalizedDestination));

      // Check if using ETH (native token)
      if (data.token === 'ETH') {
        // Debug logging
        console.log('Creating order with ETH:');
        console.log('Amount input:', data.amount);
        console.log('Amount in wei:', amountInWei.toString());
        console.log('Origin hash:', originHash);
        console.log('Destination hash:', destinationHash);
        console.log('Expire at:', expireAt.toString());
        console.log('Current timestamp:', Math.floor(Date.now() / 1000));
        
        // Validate amount
        if (amountInWei === BigInt(0)) {
          setError('Amount must be greater than 0');
          setIsSubmitting(false);
          return;
        }
        const tipInput = (data as any).tip ? parseFloat((data as any).tip) : 0;
        const tipWei = BigInt(Math.floor(tipInput * 1e18));

        setLastAction('create');
        writeContract({
          address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
          abi: [
            {
              inputs: [
                { name: 'originHash', type: 'bytes32' },
                { name: 'destinationHash', type: 'bytes32' },
                { name: 'expireAt', type: 'uint64' },
                { name: 'tip', type: 'uint256' },
              ],
              name: 'createOrderWithETHAndTip',
              outputs: [{ name: '', type: 'uint256' }],
              stateMutability: 'payable',
              type: 'function',
            },
          ],
          functionName: 'createOrderWithETHAndTip',
          args: [
            originHash as `0x${string}`,
            destinationHash as `0x${string}`,
            expireAt,
            tipWei,
          ],
          value: amountInWei + tipWei,
        });
      } else {
        // ERC20 token path requires prior approval and sufficient balance
        const spender = CONTRACT_ADDRESSES.orderManager as `0x${string}`;
        if (!publicClient) throw new Error('No public client');

        if (erc20Balance !== undefined && erc20Balance < amountInWei) {
          setError('Insufficient token balance');
          setIsSubmitting(false);
          return;
        }

        if (erc20Allowance !== undefined && erc20Allowance < amountInWei) {
          setError('Please approve token first');
          setIsSubmitting(false);
          return;
        }

        setLastAction('create');
        console.log('Creating order with args:', {
          token: token.address,
          amount: amountInWei.toString(),
          originHash,
          destinationHash,
          expireAt: expireAt.toString()
        });
        
        writeContract({
          address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
          abi: [
            {
              inputs: [
                { name: 'token', type: 'address' },
                { name: 'amount', type: 'uint256' },
                { name: 'originHash', type: 'bytes32' },
                { name: 'destinationHash', type: 'bytes32' },
                { name: 'expireAt', type: 'uint64' },
              ],
              name: 'createOrder',
              outputs: [{ name: '', type: 'uint256' }],
              stateMutability: 'nonpayable',
              type: 'function',
            },
          ],
          functionName: 'createOrder',
          args: [
            token.address as `0x${string}`,
            amountInWei,
            originHash as `0x${string}`,
            destinationHash as `0x${string}`,
            expireAt,
          ],
        });
      }
      // Note: isSubmitting will be reset in useEffect when transaction completes or fails
    } catch (error) {
      console.error('Error creating order:', error);
      setError('Failed to create order. Please try again.');
      setIsSubmitting(false);
    }
  };

  // Handle transaction success
  useEffect(() => {
    if (isSuccess) {
      // Try to extract order ID from logs if receipt is available
      if (receipt) {
        const orderCreatedEvent = receipt.logs.find(log => {
          // Look for OrderCreated event
          return log.topics[0] === '0x...'; // You'd need the actual event signature
        });
        
        if (orderCreatedEvent) {
          // Extract order ID from event data
          const orderIdHex = orderCreatedEvent.data.slice(2, 66); // First 32 bytes
          const orderIdNum = BigInt('0x' + orderIdHex).toString();
          setOrderId(orderIdNum);
        }
      }

      // Trigger order list refresh immediately when transaction is successful
      if (onOrderCreated) {
        onOrderCreated();
      }
      
      // Reset submitting state
      setIsSubmitting(false);
    }
  }, [isSuccess, receipt, onOrderCreated]);

  // Handle write errors
  useEffect(() => {
    if (writeError) {
      let errorMessage = `Transaction failed: ${writeError.message}`;
      
      // Handle specific nonce errors
      if (writeError.message.includes('Nonce too low')) {
        if (retryCount < 2) {
          // Auto-retry for nonce errors
          setRetryCount(prev => prev + 1);
          setError(`Nonce error detected. Retrying... (${retryCount + 1}/2)`);
          setTimeout(() => {
            // Trigger a re-render to retry the transaction
            window.location.reload();
          }, 2000);
          return;
        } else {
          errorMessage = `Transaction failed: Nonce too low after retries. Please reset your wallet nonce in MetaMask (Settings → Advanced → Reset Account) and try again.`;
        }
      } else if (writeError.message.includes('nonce')) {
        errorMessage = `Transaction failed: Nonce error. Please reset your wallet in MetaMask and try again.`;
      }
      
      setError(errorMessage);
      setIsSubmitting(false);
    }
  }, [writeError, retryCount]);

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return (
      <div className="p-6" />
    );
  }

  if (!isConnected) {
    return (
      <div className="text-center p-6">
        <p className="text-gray-600">Please connect your wallet to create an order</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <h2 className="text-2xl font-bold mb-6 text-center">Create Delivery Order</h2>
      
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Payment Token
          </label>
          <select {...register('token')} className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white">
            <option value="ETH">ETH - Ethereum (Native)</option>
            <option value="USDC">USDC - USD Coin (Mock)</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Amount
          </label>
          <input
            type="number"
            step="0.01"
            {...register('amount')}
            placeholder="0.00"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.amount && (
            <p className="text-red-500 text-sm mt-1">{errors.amount.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tip (optional)
          </label>
          <input
            type="number"
            step="0.01"
            {...register('tip')}
            placeholder="0.00"
            disabled={(watch && watch('token')) !== 'ETH'}
            className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${((watch && watch('token')) !== 'ETH') ? 'bg-gray-100 cursor-not-allowed' : ''}`}
          />
          {((watch && watch('token')) !== 'ETH') && (
            <p className="text-xs text-gray-500 mt-1">Tip is only supported for ETH orders.</p>
          )}
        </div>

        {/* Preview settlement */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm bg-gray-50 border border-gray-200 rounded p-3">
          <div>
            <p className="text-gray-600">Platform Fee</p>
            <p className="font-medium">
              {(() => {
                const amt = Number((watch && watch('amount')) || 0);
                const bps = feeBps ? Number(feeBps) : 0;
                const fee = Math.max(0, (amt * bps) / 10000);
                const sym = (watch && watch('token')) === 'USDC' ? 'USDC' : 'ETH';
                return `${fee.toFixed(6)} ${sym} (${bps / 100}%)`;
              })()}
            </p>
          </div>
          <div>
            <p className="text-gray-600">Tip</p>
            <p className="font-medium">
              {(() => {
                const token = (watch && watch('token')) || 'ETH';
                const tip = token === 'ETH' ? Number((watch && (watch as any)('tip')) || 0) : 0;
                const sym = token === 'USDC' ? 'USDC' : 'ETH';
                return `${tip.toFixed(6)} ${sym}`;
              })()}
            </p>
          </div>
          <div>
            <p className="text-gray-600">Courier Receive (est.)</p>
            <p className="font-medium">
              {(() => {
                const token = (watch && watch('token')) || 'ETH';
                const amt = Number((watch && watch('amount')) || 0);
                const tip = token === 'ETH' ? Number((watch && (watch as any)('tip')) || 0) : 0;
                const bps = feeBps ? Number(feeBps) : 0;
                const fee = Math.max(0, (amt * bps) / 10000);
                const receive = Math.max(0, amt - fee + tip);
                const sym = token === 'USDC' ? 'USDC' : 'ETH';
                return `${receive.toFixed(6)} ${sym}`;
              })()}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Origin Address
          </label>
          <input
            type="text"
            {...register('originAddress')}
            placeholder="e.g. 123 Main St, City"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.originAddress && (
            <p className="text-red-500 text-sm mt-1">{errors.originAddress.message}</p>
          )}
          <div className="mt-2">
            <MapPicker
              label="Pick origin on map"
              onAddress={(addr) => setValue('originAddress', addr, { shouldValidate: true })}
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Destination Address
          </label>
          <input
            type="text"
            {...register('destinationAddress')}
            placeholder="e.g. 456 Market Rd, City"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.destinationAddress && (
            <p className="text-red-500 text-sm mt-1">{errors.destinationAddress.message}</p>
          )}
          <div className="mt-2">
            <MapPicker
              label="Pick destination on map"
              onAddress={(addr) => setValue('destinationAddress', addr, { shouldValidate: true })}
            />
          </div>
        </div>

        {/* Preview computed hashes (optional) */}
        <div className="text-xs text-gray-500 space-y-2">
          <div className="flex items-center gap-2">
            <span className="shrink-0">Origin Hash:</span>
            <span className="truncate">{(() => {
              const v = (watch && watch('originAddress')) || '';
              return v ? keccak256(stringToBytes(v.trim())) : '—';
            })()}</span>
            {(() => {
              const v = (watch && watch('originAddress')) || '';
              const h = v ? keccak256(stringToBytes(v.trim())) : '';
              return h ? (
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(h)}
                  className="ml-auto px-2 py-1 border rounded hover:bg-gray-50"
                >
                  Copy
                </button>
              ) : null;
            })()}
          </div>
          <div className="flex items-center gap-2">
            <span className="shrink-0">Destination Hash:</span>
            <span className="truncate">{(() => {
              const v = (watch && watch('destinationAddress')) || '';
              return v ? keccak256(stringToBytes(v.trim())) : '—';
            })()}</span>
            {(() => {
              const v = (watch && watch('destinationAddress')) || '';
              const h = v ? keccak256(stringToBytes(v.trim())) : '';
              return h ? (
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(h)}
                  className="ml-auto px-2 py-1 border rounded hover:bg-gray-50"
                >
                  Copy
                </button>
              ) : null;
            })()}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Expiration Time
          </label>
          <input
            type="datetime-local"
            {...register('expireAt')}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {errors.expireAt && (
            <p className="text-red-500 text-sm mt-1">{errors.expireAt.message}</p>
          )}
        </div>

        {/* Action buttons depend on token, balance and allowance */}
        {(() => {
          const tokenKey = (watch && (watch as any)('token')) || 'ETH';
          const amountStr = (watch && (watch as any)('amount')) || '0';
          const token = SUPPORTED_TOKENS[tokenKey as keyof typeof SUPPORTED_TOKENS];
          const decimals = token.decimals;
          const toUnits = (val: string) => {
            const n = parseFloat(val || '0');
            if (!Number.isFinite(n) || n <= 0) return 0n;
            return BigInt(Math.floor(n * Math.pow(10, decimals)));
          };
          const want = toUnits(amountStr);

          // ETH: single create button
          if (tokenKey === 'ETH') {
            return (
              <button
                type="submit"
                disabled={isSubmitting || isConfirming}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2"
              >
                {(isSubmitting || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {isSubmitting ? 'Creating Order...' : isConfirming ? 'Confirming Transaction...' : 'Create Order'}
              </button>
            );
          }

          // USDC: show balance/allowance and drive Approve/Create flow
          const hasAmount = want > 0n;
          const insufficientBalance = hasAmount && erc20Balance !== undefined && want > erc20Balance;
          const insufficientAllowance = hasAmount && erc20Allowance !== undefined && want > erc20Allowance;
          
          console.log('USDC button logic:', {
            want: want.toString(),
            erc20Balance: erc20Balance?.toString(),
            erc20Allowance: erc20Allowance?.toString(),
            hasAmount,
            insufficientBalance,
            insufficientAllowance
          });

          return (
            <div className="space-y-2">
              <div className="text-xs text-gray-600 flex gap-4">
                <span>Balance: {erc20Balance !== undefined ? (Number(erc20Balance) / Math.pow(10, decimals)).toFixed(6) : '—'} {token.symbol}</span>
                <span>Allowance: {erc20Allowance !== undefined ? (Number(erc20Allowance) / Math.pow(10, decimals)).toFixed(6) : '—'} {token.symbol}</span>
              </div>
              {(insufficientBalance) && (
                <div className="p-2 bg-red-50 border border-red-200 rounded text-red-700 text-xs">Insufficient balance</div>
              )}
              {!hasAmount ? (
                <button
                  type="button"
                  disabled={true}
                  className="w-full bg-gray-400 text-white py-3 px-4 rounded-md cursor-not-allowed"
                >
                  Please enter amount
                </button>
              ) : insufficientBalance ? (
                <button
                  type="button"
                  disabled={true}
                  className="w-full bg-gray-400 text-white py-3 px-4 rounded-md cursor-not-allowed"
                >
                  Insufficient Balance
                </button>
              ) : insufficientAllowance ? (
                <button
                  type="button"
                  disabled={isApproving || (isConfirming && isApproveMode)}
                  onClick={async () => {
                    try {
                      setApproveMsg(null);
                      setIsApproving(true);
                      setLastAction('approve');
                      setIsApproveMode(true);
                      const spender = CONTRACT_ADDRESSES.orderManager as `0x${string}`;
                      writeContract({
                        address: SUPPORTED_TOKENS.USDC.address as `0x${string}`,
                        abi: erc20Abi,
                        functionName: 'approve',
                        args: [spender, want],
                      });
                      // Note: We'll handle success in useEffect when transaction is confirmed
                    } catch (e: any) {
                      setApproveMsg(`Approve failed: ${e?.message || ''}`);
                      setIsApproving(false);
                    }
                  }}
                  className="w-full bg-amber-600 text-white py-3 px-4 rounded-md hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  {isApproving ? 'Approving...' : (isConfirming && isApproveMode) ? 'Confirming...' : 'Approve USDC'}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting || isConfirming || insufficientBalance}
                  className="w-full bg-blue-600 text-white py-3 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  {isSubmitting ? 'Creating Order...' : isConfirming ? 'Confirming Transaction...' : 'Create Order'}
                </button>
              )}
              {approveMsg && (
                <div className="text-xs mt-1 {approveMsg.includes('failed') ? 'text-red-700' : 'text-green-700'}">{approveMsg}</div>
              )}
            </div>
          );
        })()}
      </form>

      {error && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800 text-sm">{error}</p>
        </div>
      )}

      {hash && !isSuccess && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
          <p className="text-yellow-800 text-sm">
            Transaction submitted! Waiting for confirmation...
          </p>
          <p className="text-yellow-600 text-xs mt-1">
            Hash: {hash.slice(0, 10)}...
          </p>
        </div>
      )}

      {isSuccess && lastAction === 'approve' && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-800 text-sm font-medium">
            ✅ USDC approved successfully!
          </p>
          <p className="text-green-600 text-xs mt-1">
            You can now create your order
          </p>
        </div>
      )}

      {isSuccess && lastAction === 'create' && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-800 text-sm font-medium">
            ✅ Order created successfully!
          </p>
          {orderId && (
            <p className="text-green-700 text-sm mt-1">
              Order ID: #{orderId}
            </p>
          )}
          <p className="text-green-600 text-xs mt-1">
            Transaction confirmed on blockchain
          </p>
          <div className="mt-3 flex gap-2">
            <a 
              href="/orders" 
              className="inline-block bg-blue-600 text-white text-xs py-1 px-3 rounded hover:bg-blue-700 transition-colors"
            >
              View My Orders
            </a>
            <a 
              href="/courier" 
              className="inline-block bg-green-600 text-white text-xs py-1 px-3 rounded hover:bg-green-700 transition-colors"
            >
              Courier Center
            </a>
          </div>
        </div>
      )}
      
      {/* Error Modal */}
      <SuccessModal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title={lastAction === 'approve' ? 'Approve Failed' : 'Failed to Create Order'}
        message={approveMsg && lastAction === 'approve' ? approveMsg : errorMessage}
        buttonText="OK"
      />
    </div>
  );
}
