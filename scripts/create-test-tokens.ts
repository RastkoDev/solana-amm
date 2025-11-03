import * as anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import * as fs from "fs";

const TARGET_WALLET = new PublicKey("EvVGg11Y4c3wkvTFBZMHzBumHu15bLBNxT9nBFFsGCmq");
const MINT_AMOUNT = 100;

async function main() {
  // Connect to devnet
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");

  // Load wallet
  const wallet = anchor.Wallet.local();
  console.log("Using wallet:", wallet.publicKey.toString());

  // Token configurations
  const tokens = [
    { symbol: "TKA", name: "Token A", decimals: 9 },
    { symbol: "TKB", name: "Token B", decimals: 9 },
    { symbol: "TKC", name: "Token C", decimals: 9 },
  ];

  const createdTokens = [];

  for (const tokenConfig of tokens) {
    console.log(`\n--- Creating ${tokenConfig.symbol} (${tokenConfig.name}) ---`);

    // Create mint
    const mint = await createMint(
      connection,
      wallet.payer,
      wallet.publicKey,
      null,
      tokenConfig.decimals
    );
    console.log(`✓ Mint created: ${mint.toString()}`);

    // Get or create associated token account for target wallet
    const tokenAccount = await getOrCreateAssociatedTokenAccount(
      connection,
      wallet.payer,
      mint,
      TARGET_WALLET
    );
    console.log(`✓ Token account: ${tokenAccount.address.toString()}`);

    // Mint tokens to target wallet
    const mintAmount = MINT_AMOUNT * Math.pow(10, tokenConfig.decimals);
    await mintTo(
      connection,
      wallet.payer,
      mint,
      tokenAccount.address,
      wallet.publicKey,
      mintAmount
    );
    console.log(`✓ Minted ${MINT_AMOUNT} ${tokenConfig.symbol} to ${TARGET_WALLET.toString()}`);

    createdTokens.push({
      symbol: tokenConfig.symbol,
      name: tokenConfig.name,
      mint: mint.toString(),
      decimals: tokenConfig.decimals,
    });
  }

  // Save token info to a file
  const outputPath = "./token-addresses.json";
  fs.writeFileSync(outputPath, JSON.stringify(createdTokens, null, 2));
  console.log(`\n✓ Token addresses saved to ${outputPath}`);

  console.log("\n=== Summary ===");
  createdTokens.forEach((token) => {
    console.log(`${token.symbol}: ${token.mint}`);
  });
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
