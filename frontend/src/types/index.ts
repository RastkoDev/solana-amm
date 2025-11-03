import { PublicKey } from '@solana/web3.js';

export type Pool = {
  address: PublicKey;
  tokenAMint: PublicKey;
  tokenBMint: PublicKey;
  tokenAAccount: PublicKey;
  tokenBAccount: PublicKey;
  lpMint: PublicKey;
  bump: number;
  lpMintBump: number;
}

export type PoolInfo = Pool & {
  reserveA: bigint;
  reserveB: bigint;
  lpSupply: bigint;
  priceAtoB: number;
  priceBtoA: number;
}

export type TokenInfo = {
  mint: PublicKey;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
}

export type UserPosition = {
  pool: PublicKey;
  lpBalance: bigint;
  sharePercentage: number;
  tokenAAmount: bigint;
  tokenBAmount: bigint;
}

export type SwapQuote = {
  amountIn: bigint;
  amountOut: bigint;
  priceImpact: number;
  fee: bigint;
  minimumAmountOut: bigint;
}

export type Transaction = {
  signature: string;
  type: 'swap' | 'add_liquidity' | 'remove_liquidity';
  timestamp: number;
  status: 'pending' | 'confirmed' | 'failed';
}

export type PoolStats = {
  volume24h: number;
  fees24h: number;
  tvl: number;
  apy: number;
}
