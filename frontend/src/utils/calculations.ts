import { FEE_NUMERATOR, FEE_DENOMINATOR } from '../config/constants';
import { PublicKey } from '@solana/web3.js';

/**
 * Order two token mints consistently (lexicographically)
 * This ensures the same pool PDA is derived regardless of token selection order
 */
export function orderTokenMints(mintA: PublicKey, mintB: PublicKey): [PublicKey, PublicKey] {
  const comparison = Buffer.compare(mintA.toBuffer(), mintB.toBuffer());
  return comparison <= 0 ? [mintA, mintB] : [mintB, mintA];
}

/**
 * Calculate output amount for a swap with 0.3% fee
 */
export function calculateSwapOutput(
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint
): bigint {
  if (amountIn === 0n || reserveIn === 0n || reserveOut === 0n) {
    return 0n;
  }

  const amountInWithFee = amountIn * BigInt(FEE_DENOMINATOR - FEE_NUMERATOR);
  const numerator = amountInWithFee * reserveOut;
  const denominator = reserveIn * BigInt(FEE_DENOMINATOR) + amountInWithFee;

  return numerator / denominator;
}

/**
 * Calculate price impact percentage
 */
export function calculatePriceImpact(
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint
): number {
  if (reserveIn === 0n || reserveOut === 0n) return 0;

  const spotPrice = Number(reserveOut) / Number(reserveIn);
  const amountOut = calculateSwapOutput(amountIn, reserveIn, reserveOut);

  if (amountOut === 0n) return 0;

  const executionPrice = Number(amountOut) / Number(amountIn);
  const impact = ((executionPrice - spotPrice) / spotPrice) * 100;

  return Math.abs(impact);
}

/**
 * Calculate optimal amounts for adding liquidity
 */
export function calculateOptimalLiquidity(
  desiredA: bigint,
  desiredB: bigint,
  reserveA: bigint,
  reserveB: bigint
): { amountA: bigint; amountB: bigint } {
  if (reserveA === 0n && reserveB === 0n) {
    return { amountA: desiredA, amountB: desiredB };
  }

  const optimalB = (desiredA * reserveB) / reserveA;

  if (optimalB <= desiredB) {
    return { amountA: desiredA, amountB: optimalB };
  } else {
    const optimalA = (desiredB * reserveA) / reserveB;
    return { amountA: optimalA, amountB: desiredB };
  }
}

/**
 * Calculate LP tokens to be minted for liquidity provision
 */
export function calculateLPTokens(
  amountA: bigint,
  amountB: bigint,
  reserveA: bigint,
  reserveB: bigint,
  lpSupply: bigint
): bigint {
  if (lpSupply === 0n) {
    // First deposit: sqrt(amountA * amountB) - MINIMUM_LIQUIDITY
    return sqrt(amountA * amountB) - 1000n;
  }

  const liquidityA = (amountA * lpSupply) / reserveA;
  const liquidityB = (amountB * lpSupply) / reserveB;

  return liquidityA < liquidityB ? liquidityA : liquidityB;
}

/**
 * Calculate tokens received when removing liquidity
 */
export function calculateRemoveLiquidity(
  lpAmount: bigint,
  reserveA: bigint,
  reserveB: bigint,
  lpSupply: bigint
): { amountA: bigint; amountB: bigint } {
  const amountA = (lpAmount * reserveA) / lpSupply;
  const amountB = (lpAmount * reserveB) / lpSupply;

  return { amountA, amountB };
}

/**
 * Integer square root using Newton's method
 */
function sqrt(value: bigint): bigint {
  if (value < 0n) {
    throw new Error('Square root of negative number');
  }
  if (value < 2n) {
    return value;
  }

  let x = value;
  let y = (x + 1n) / 2n;

  while (y < x) {
    x = y;
    y = (x + value / x) / 2n;
  }

  return x;
}

/**
 * Format token amount with decimals
 */
export function formatTokenAmount(amount: bigint, decimals: number = 9): string {
  const divisor = BigInt(10 ** decimals);
  const whole = amount / divisor;
  const fraction = amount % divisor;

  const fractionStr = fraction.toString().padStart(decimals, '0');
  const trimmedFraction = fractionStr.replace(/0+$/, '');

  if (trimmedFraction === '') {
    return whole.toString();
  }

  return `${whole}.${trimmedFraction}`;
}

/**
 * Parse token amount string to bigint with decimals
 */
export function parseTokenAmount(amount: string, decimals: number = 9): bigint {
  const parts = amount.split('.');
  const whole = parts[0] || '0';
  const fraction = (parts[1] || '').padEnd(decimals, '0').slice(0, decimals);

  return BigInt(whole + fraction);
}
