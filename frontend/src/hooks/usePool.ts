import { useState, useEffect } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getAccount } from '@solana/spl-token';
import { useAmmProgram } from './useAmmProgram';
import type { PoolInfo } from '../types';
import { orderTokenMints } from '../utils/calculations';

export function usePool(tokenAMint?: PublicKey, tokenBMint?: PublicKey) {
  const { connection } = useConnection();
  const program = useAmmProgram();
  const [poolInfo, setPoolInfo] = useState<PoolInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const tokenAStr = tokenAMint?.toString();
  const tokenBStr = tokenBMint?.toString();

  useEffect(() => {
    if (!program || !tokenAMint || !tokenBMint || !tokenAStr || !tokenBStr) {
      setPoolInfo(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchPoolInfo = async () => {
      setLoading(true);
      setError(null);

      try {
        // Order tokens consistently to find the right pool
        const [orderedTokenA, orderedTokenB] = orderTokenMints(tokenAMint, tokenBMint);

        // Derive pool PDA
        const [poolPda] = PublicKey.findProgramAddressSync(
          [
            Buffer.from('pool'),
            orderedTokenA.toBuffer(),
            orderedTokenB.toBuffer(),
          ],
          program.programId
        );

        // Check if pool account exists first
        const poolAccountInfo = await connection.getAccountInfo(poolPda);
        console.log('Pool account check:', {
          pda: poolPda.toString().slice(0, 8),
          exists: !!poolAccountInfo,
          tokens: [orderedTokenA.toString().slice(0, 8), orderedTokenB.toString().slice(0, 8)]
        });

        if (!poolAccountInfo) {
          // Pool doesn't exist
          console.log('Pool does NOT exist');
          if (!cancelled) {
            setPoolInfo(null);
            setError(null);
            setLoading(false);
          }
          return;
        }

        console.log('Pool EXISTS, fetching details...');

        // Fetch pool account
        const pool = await program.account.pool.fetch(poolPda) as any;

        // Fetch reserves
        const tokenAAccount = await getAccount(connection, pool.tokenAAccount);
        const tokenBAccount = await getAccount(connection, pool.tokenBAccount);

        // Fetch LP supply
        const lpMintInfo = await connection.getTokenSupply(pool.lpMint);

        const reserveA = BigInt(tokenAAccount.amount.toString());
        const reserveB = BigInt(tokenBAccount.amount.toString());
        const lpSupply = BigInt(lpMintInfo.value.amount);

        const priceAtoB = reserveB > 0n ? Number(reserveB) / Number(reserveA) : 0;
        const priceBtoA = reserveA > 0n ? Number(reserveA) / Number(reserveB) : 0;

        if (!cancelled) {
          console.log('Setting pool info successfully');
          setPoolInfo({
            address: poolPda,
            tokenAMint: pool.tokenAMint,
            tokenBMint: pool.tokenBMint,
            tokenAAccount: pool.tokenAAccount,
            tokenBAccount: pool.tokenBAccount,
            lpMint: pool.lpMint,
            bump: pool.bump,
            lpMintBump: pool.lpMintBump,
            reserveA,
            reserveB,
            lpSupply,
            priceAtoB,
            priceBtoA,
          });
        } else {
          console.log('Fetch was cancelled, not setting pool info');
        }
      } catch (err) {
        console.error('Error fetching pool info:', err);
        if (!cancelled) {
          setError(err as Error);
          setPoolInfo(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchPoolInfo();

    return () => {
      cancelled = true;
    };
  }, [program, connection, tokenAStr, tokenBStr]);

  return {
    poolInfo,
    loading,
    error,
  };
}
