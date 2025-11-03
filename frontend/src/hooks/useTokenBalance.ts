import { useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, getAccount } from '@solana/spl-token';

export function useTokenBalance(mint?: PublicKey) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [balance, setBalance] = useState<bigint>(0n);
  const [loading, setLoading] = useState(false);

  const mintStr = mint?.toBase58();
  const walletStr = publicKey?.toBase58();

  useEffect(() => {
    if (!publicKey || !mint || !walletStr || !mintStr) {
      setBalance(0n);
      return;
    }

    let cancelled = false;

    async function fetchBalance() {
      setLoading(true);
      try {
        const ata = getAssociatedTokenAddressSync(mint, publicKey, false);
        const accountInfo = await getAccount(connection, ata);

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
  }, [mintStr, walletStr]);

  return { balance, loading };
}
