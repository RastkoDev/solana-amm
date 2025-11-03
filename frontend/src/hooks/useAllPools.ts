import { useState, useEffect } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { useAmmProgram } from './useAmmProgram';
import type { PoolInfo } from '../types';

export function useAllPools() {
  const { connection } = useConnection();
  const program = useAmmProgram();
  const [pools, setPools] = useState<PoolInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchPools = async () => {
      if (!program) return;

      setLoading(true);
      setError(null);

      try {
        // Get all pool accounts
        const poolAccounts = await program.account.pool.all();

        const poolInfos: PoolInfo[] = [];

        for (const poolAccount of poolAccounts) {
          try {
            const pool = poolAccount.account as any;

            // Fetch token account balances
            const tokenABalance = await connection.getTokenAccountBalance(pool.tokenAAccount);
            const tokenBBalance = await connection.getTokenAccountBalance(pool.tokenBAccount);
            const lpSupplyInfo = await connection.getTokenSupply(pool.lpMint);

            const reserveA = BigInt(tokenABalance.value.amount);
            const reserveB = BigInt(tokenBBalance.value.amount);
            const lpSupply = BigInt(lpSupplyInfo.value.amount);

            const priceAtoB = reserveB > 0n ? Number(reserveB) / Number(reserveA) : 0;
            const priceBtoA = reserveA > 0n ? Number(reserveA) / Number(reserveB) : 0;

            poolInfos.push({
              address: poolAccount.publicKey,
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
          } catch (err) {
            console.error('Error fetching pool details:', err);
          }
        }

        setPools(poolInfos);
      } catch (err) {
        console.error('Error fetching pools:', err);
        setError(err as Error);
      } finally {
        setLoading(false);
      }
    };

    fetchPools();

    // Refresh every 30 seconds
    const interval = setInterval(fetchPools, 30000);

    return () => clearInterval(interval);
  }, [program, connection]);

  return { pools, loading, error };
}
