import { useState, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, getAccount } from '@solana/spl-token';
import { useAmmProgram } from './useAmmProgram';
import { KNOWN_TOKENS } from '../config/tokens';

export interface UserPosition {
  poolAddress: PublicKey;
  tokenAMint: PublicKey;
  tokenBMint: PublicKey;
  tokenASymbol: string;
  tokenBSymbol: string;
  lpBalance: bigint;
  lpSupply: bigint;
  shareOfPool: number;
  reserveA: bigint;
  reserveB: bigint;
}

export function useUserPositions() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const program = useAmmProgram();
  const [positions, setPositions] = useState<UserPosition[]>([]);
  const [loading, setLoading] = useState(false);

  const walletStr = publicKey?.toString();

  useEffect(() => {
    if (!program || !publicKey || !walletStr) {
      setPositions([]);
      return;
    }

    let cancelled = false;

    async function fetchPositions() {
      setLoading(true);
      try {
        // Get all pool accounts
        const poolAccounts = await program.account.pool.all();
        const userPositions: UserPosition[] = [];

        for (const poolAccount of poolAccounts) {
          try {
            const pool = poolAccount.account as any;

            // Get user's LP token account
            const userLpAccount = getAssociatedTokenAddressSync(
              pool.lpMint,
              publicKey,
              false
            );

            // Check if user has LP tokens
            const lpAccountInfo = await getAccount(connection, userLpAccount);
            const lpBalance = lpAccountInfo.amount;

            if (lpBalance > 0n) {
              // Get LP total supply
              const lpSupplyInfo = await connection.getTokenSupply(pool.lpMint);
              const lpSupply = BigInt(lpSupplyInfo.value.amount);

              // Get reserves
              const tokenABalance = await connection.getTokenAccountBalance(pool.tokenAAccount);
              const tokenBBalance = await connection.getTokenAccountBalance(pool.tokenBAccount);
              const reserveA = BigInt(tokenABalance.value.amount);
              const reserveB = BigInt(tokenBBalance.value.amount);

              // Calculate share of pool
              const shareOfPool = lpSupply > 0n ? Number((lpBalance * 10000n) / lpSupply) / 100 : 0;

              // Get token symbols
              const tokenASymbol = KNOWN_TOKENS.find(t => t.mint === pool.tokenAMint.toString())?.symbol || 'Unknown';
              const tokenBSymbol = KNOWN_TOKENS.find(t => t.mint === pool.tokenBMint.toString())?.symbol || 'Unknown';

              userPositions.push({
                poolAddress: poolAccount.publicKey,
                tokenAMint: pool.tokenAMint,
                tokenBMint: pool.tokenBMint,
                tokenASymbol,
                tokenBSymbol,
                lpBalance,
                lpSupply,
                shareOfPool,
                reserveA,
                reserveB,
              });
            }
          } catch (err) {
            // User doesn't have LP tokens for this pool, skip
            continue;
          }
        }

        if (!cancelled) {
          setPositions(userPositions);
        }
      } catch (err) {
        console.error('Error fetching user positions:', err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchPositions();

    // Refresh positions every 10 seconds
    const interval = setInterval(fetchPositions, 10000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [program, connection, walletStr]);

  return { positions, loading };
}
