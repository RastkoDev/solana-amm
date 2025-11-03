import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddress, getAccount } from "@solana/spl-token";

const TARGET_WALLET = new PublicKey("EvVGg11Y4c3wkvTFBZMHzBumHu15bLBNxT9nBFFsGCmq");

const TOKENS = [
  { symbol: "TKA", mint: "6P52g8wRcYG3duKPgzftzkEDx2Hg54tHDRAg95wxWQsJ" },
  { symbol: "TKB", mint: "91L4PFXVXvDG1N3AgDjxuckUL3xGn5RCyyP8snX1631z" },
  { symbol: "TKC", mint: "HrrnL8NdizMiRKEL5CpHikiwu3kAK5d1P5kzsqTYdCWD" },
];

async function main() {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");

  console.log(`Checking balances for wallet: ${TARGET_WALLET.toString()}\n`);

  for (const token of TOKENS) {
    try {
      const mintPubkey = new PublicKey(token.mint);
      const ata = await getAssociatedTokenAddress(mintPubkey, TARGET_WALLET);

      console.log(`${token.symbol}:`);
      console.log(`  Mint: ${token.mint}`);
      console.log(`  ATA: ${ata.toString()}`);

      try {
        const accountInfo = await getAccount(connection, ata);
        const balance = Number(accountInfo.amount) / 1e9; // 9 decimals
        console.log(`  Balance: ${balance} ${token.symbol}`);
      } catch (error) {
        console.log(`  Balance: Account does not exist yet`);
      }

      console.log();
    } catch (error) {
      console.error(`Error checking ${token.symbol}:`, error);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
