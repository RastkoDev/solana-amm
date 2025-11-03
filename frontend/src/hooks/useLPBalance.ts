import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, getAccount } from '@solana/spl-token';
import { useAmmProgram } from './useAmmProgram';
import { orderTokenMints } from '../utils/calculations';

export function useLPBalance(tokenAMint?: PublicKey, tokenBMint?: PublicKey) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const program = useAmmProgram();
  const [balance, setBalance] = useState<bigint>(0n);
  const [loading, setLoading] = useState(false);

  const tokenAStr = tokenAMint?.toBase58();
  const tokenBStr = tokenBMint?.toBase58();
  const walletStr = publicKey?.toBase58();

  useEffect(() => {
    if (!publicKey || !tokenAMint || !tokenBMint || !program || !walletStr || !tokenAStr || !tokenBStr) {
      setBalance(0n);
      return;
    }

    let cancelled = false;

    async function fetchBalance() {
      setLoading(true);
      try {
        // Order tokens consistently
        const [orderedTokenA, orderedTokenB] = orderTokenMints(tokenAMint, tokenBMint);

        // Derive LP mint PDA
        const [lpMintPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('lp_mint'), orderedTokenA.toBuffer(), orderedTokenB.toBuffer()],
          program.programId
        );

        // Get user's LP token account
        const userLpAccount = getAssociatedTokenAddressSync(lpMintPda, publicKey, false);
        const accountInfo = await getAccount(connection, userLpAccount);

        if (!cancelled) {
          setBalance(accountInfo.amount);
        }
      } catch (error) {
        if (!cancelled) {
          setBalance(0n);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchBalance();

    return () => {
      cancelled = true;
    };
  }, [tokenAStr, tokenBStr, walletStr]);

  return { balance, loading };
}
