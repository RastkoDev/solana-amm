import { PublicKey } from '@solana/web3.js';

// Program ID - Updated with devnet deployment
export const PROGRAM_ID = new PublicKey('CidTPS8bZmPexFn1r4JwbtmZ8g51JSY8VaxvA94zYbfC');

// Cluster configuration
export const NETWORK = (import.meta.env.VITE_NETWORK || 'devnet') as 'devnet' | 'mainnet-beta' | 'localnet';

export const RPC_ENDPOINTS = {
  'localnet': 'http://localhost:8899',
  'devnet': 'https://api.devnet.solana.com',
  'mainnet-beta': 'https://api.mainnet-beta.solana.com',
};

export const RPC_ENDPOINT = import.meta.env.VITE_RPC_ENDPOINT || RPC_ENDPOINTS[NETWORK];

// Fee configuration
export const FEE_NUMERATOR = 3;
export const FEE_DENOMINATOR = 1000;
export const FEE_PERCENTAGE = (FEE_NUMERATOR / FEE_DENOMINATOR) * 100; // 0.3%

// Default slippage tolerance (in percentage)
export const DEFAULT_SLIPPAGE = 1.0;

// Token decimals
export const DEFAULT_DECIMALS = 9;

// Minimum liquidity locked
export const MINIMUM_LIQUIDITY = 1000;

// Explorer URLs
export const EXPLORER_URL = 'https://explorer.solana.com';
export const getExplorerUrl = (path: string) => {
  const cluster = NETWORK === 'mainnet-beta' ? '' : `?cluster=${NETWORK}`;
  return `${EXPLORER_URL}${path}${cluster}`;
};
