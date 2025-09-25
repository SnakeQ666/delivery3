import { formatEther } from 'viem';
import { SUPPORTED_TOKENS } from './web3';

export function formatTokenAmount(amount: bigint, tokenAddress: string): { amount: string; symbol: string } {
  // Check if it's native ETH (address(0))
  if (tokenAddress === '0x0000000000000000000000000000000000000000') {
    return {
      amount: formatEther(amount),
      symbol: 'ETH'
    };
  }
  
  // Check if it's USDC
  if (tokenAddress === SUPPORTED_TOKENS.USDC.address) {
    const usdcAmount = Number(amount) / Math.pow(10, SUPPORTED_TOKENS.USDC.decimals);
    return {
      amount: usdcAmount.toFixed(6),
      symbol: 'USDC'
    };
  }
  
  // Fallback for other tokens (shouldn't happen in current implementation)
  return {
    amount: formatEther(amount),
    symbol: 'Unknown'
  };
}

export function getTokenSymbol(tokenAddress: string): string {
  if (tokenAddress === '0x0000000000000000000000000000000000000000') {
    return 'ETH';
  }
  
  if (tokenAddress === SUPPORTED_TOKENS.USDC.address) {
    return 'USDC';
  }
  
  return 'Unknown';
}
