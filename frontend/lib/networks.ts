// Network configuration for MetaMask
export const LOCALHOST_NETWORK = {
  chainId: '0x7A69', // 31337 in hex
  chainName: 'Hardhat Local',
  nativeCurrency: {
    name: 'Ethereum',
    symbol: 'ETH',
    decimals: 18,
  },
  rpcUrls: ['http://127.0.0.1:8545'],
  blockExplorerUrls: null,
};

// Function to add localhost network to MetaMask
export async function addLocalhostNetwork() {
  if (typeof window !== 'undefined' && window.ethereum) {
    try {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [LOCALHOST_NETWORK],
      });
      console.log('Localhost network added to MetaMask');
    } catch (error) {
      console.error('Failed to add localhost network:', error);
    }
  } else {
    console.error('MetaMask not detected');
  }
}

// Function to switch to localhost network
export async function switchToLocalhostNetwork() {
  if (typeof window !== 'undefined' && window.ethereum) {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: LOCALHOST_NETWORK.chainId }],
      });
      console.log('Switched to localhost network');
    } catch (error: any) {
      // If network doesn't exist, add it
      if (error.code === 4902) {
        await addLocalhostNetwork();
      } else {
        console.error('Failed to switch to localhost network:', error);
      }
    }
  }
}
