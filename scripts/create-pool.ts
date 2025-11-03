/**
 * Create a new liquidity pool
 *
 * Usage:
 *   ts-node scripts/create-pool.ts <TOKEN_A_MINT> <TOKEN_B_MINT>
 *
 * Example:
 *   ts-node scripts/create-pool.ts EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v So11111111111111111111111111111111111111112
 */

import { PublicKey, SystemProgram, Keypair } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { getProgram, derivePoolAddresses, confirmTransaction } from "./utils";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error("❌ Error: Missing required arguments");
    console.log("\nUsage:");
    console.log("  ts-node scripts/create-pool.ts <TOKEN_A_MINT> <TOKEN_B_MINT>");
    console.log("\nExample:");
    console.log(
      "  ts-node scripts/create-pool.ts EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v So11111111111111111111111111111111111111112"
    );
    process.exit(1);
  }

  const tokenAMint = new PublicKey(args[0]);
  const tokenBMint = new PublicKey(args[1]);

  console.log("🏊 Creating Liquidity Pool");
  console.log("========================\n");
  console.log(`Token A: ${tokenAMint.toBase58()}`);
  console.log(`Token B: ${tokenBMint.toBase58()}\n`);

  const program = await getProgram();
  const provider = program.provider as any;

  // Derive PDAs
  const { poolPda, lpMintPda } = derivePoolAddresses(
    program.programId,
    tokenAMint,
    tokenBMint
  );

  // Create pool token accounts
  const poolTokenA = Keypair.generate();
  const poolTokenB = Keypair.generate();

  console.log("📍 Pool Addresses:");
  console.log(`   Pool PDA: ${poolPda.toBase58()}`);
  console.log(`   LP Mint: ${lpMintPda.toBase58()}`);
  console.log(`   Pool Token A: ${poolTokenA.publicKey.toBase58()}`);
  console.log(`   Pool Token B: ${poolTokenB.publicKey.toBase58()}\n`);

  try {
    // Check if pool already exists
    try {
      await program.account.pool.fetch(poolPda);
      console.log("⚠️  Pool already exists!");
      process.exit(0);
    } catch (err) {
      // Pool doesn't exist, continue
    }

    console.log("🚀 Initializing pool...\n");

    const tx = await program.methods
      .initializePool()
      .accounts({
        pool: poolPda,
        tokenAMint: tokenAMint,
        tokenBMint: tokenBMint,
        lpMint: lpMintPda,
        poolTokenA: poolTokenA.publicKey,
        poolTokenB: poolTokenB.publicKey,
        payer: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: SystemProgram.programId,
      })
      .signers([poolTokenA, poolTokenB])
      .rpc();

    await confirmTransaction(provider.connection, tx);

    console.log("✅ Pool created successfully!\n");
    console.log("Save these addresses for future interactions:");
    console.log(`   Pool: ${poolPda.toBase58()}`);
    console.log(`   LP Mint: ${lpMintPda.toBase58()}`);

  } catch (error) {
    console.error("❌ Error creating pool:", error);
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
