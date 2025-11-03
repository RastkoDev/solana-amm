import { useState, useCallback } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import { useAmmProgram } from './useAmmProgram';
import { calculateSwapOutput, calculatePriceImpact } from '../utils/calculations';
import type { SwapQuote } from '../types';
import { BN } from '@coral-xyz/anchor';

export function useSwap() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const program = useAmmProgram();
  const [loading, setLoading] = useState(false);

  const getSwapQuote = useCallback(
    async (
      tokenInMint: PublicKey,
      tokenOutMint: PublicKey,
      amountIn: bigint,
      poolAddress: PublicKey,
      reserveIn: bigint,
      reserveOut: bigint
    ): Promise<SwapQuote> => {
      const amountOut = calculateSwapOutput(amountIn, reserveIn, reserveOut);
      const priceImpact = calculatePriceImpact(amountIn, reserveIn, reserveOut);
      const fee = (amountIn * 3n) / 1000n;

      return {
        amountIn,
        amountOut,
        priceImpact,
        fee,
        minimumAmountOut: amountOut, // Will be adjusted by slippage in swap
      };
    },
    []
  );

  const executeSwap = useCallback(
    async (
      tokenInMint: PublicKey,
      tokenOutMint: PublicKey,
      amountIn: bigint,
      minimumAmountOut: bigint,
      poolAddress: PublicKey,
      poolTokenIn: PublicKey,
      poolTokenOut: PublicKey
    ): Promise<string> => {
      if (!program || !publicKey) {
        throw new Error('Wallet not connected');
      }

      setLoading(true);

      try {
        const userTokenIn = await getAssociatedTokenAddress(
          tokenInMint,
          publicKey
        );

        const userTokenOut = await getAssociatedTokenAddress(
          tokenOutMint,
          publicKey
        );

        const tx = await program.methods
          .swap(new BN(amountIn.toString()), new BN(minimumAmountOut.toString()))
          .accounts({
            pool: poolAddress,
            poolTokenIn,
            poolTokenOut,
            userTokenIn,
            userTokenOut,
            user: publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        return tx;
      } catch (error) {
        console.error('Swap error:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [program, publicKey]
  );

  return {
    getSwapQuote,
    executeSwap,
    loading,
  };
}
