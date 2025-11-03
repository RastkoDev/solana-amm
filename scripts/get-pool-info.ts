/**
 * Get pool information and statistics
 *
 * Usage:
 *   ts-node scripts/get-pool-info.ts <TOKEN_A_MINT> <TOKEN_B_MINT>
 *
 * Example:
 *   ts-node scripts/get-pool-info.ts EPj... So1...
 */

import { PublicKey } from "@solana/web3.js";
import {
  getProgram,
  derivePoolAddresses,
  formatAmount,
  getTokenBalance,
} from "./utils";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.error("❌ Error: Missing required arguments");
    console.log("\nUsage:");
    console.log("  ts-node scripts/get-pool-info.ts <TOKEN_A_MINT> <TOKEN_B_MINT>");
    console.log("\nExample:");
    console.log(
      "  ts-node scripts/get-pool-info.ts EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v So11111111111111111111111111111111111111112"
    );
    process.exit(1);
  }

  const tokenAMint = new PublicKey(args[0]);
  const tokenBMint = new PublicKey(args[1]);

  console.log("📊 Pool Information");
  console.log("===================\n");

  const program = await getProgram();
  const provider = program.provider as any;

  // Derive addresses
  const { poolPda, lpMintPda } = derivePoolAddresses(
    program.programId,
    tokenAMint,
    tokenBMint
  );

  try {
    // Fetch pool
    const pool = await program.account.pool.fetch(poolPda);

    console.log("🏊 Pool Details:");
    console.log(`   Address: ${poolPda.toBase58()}`);
    console.log(`   Token A: ${pool.tokenAMint.toBase58()}`);
    console.log(`   Token B: ${pool.tokenBMint.toBase58()}`);
    console.log(`   LP Mint: ${pool.lpMint.toBase58()}\n`);

    // Get reserves
    const reserveA = await getTokenBalance(
      provider.connection,
      pool.tokenAAccount
    );
    const reserveB = await getTokenBalance(
      provider.connection,
      pool.tokenBAccount
    );

    // Get LP supply
    const lpMintInfo = await provider.connection.getTokenSupply(lpMintPda);
    const lpSupply = BigInt(lpMintInfo.value.amount);

    console.log("💰 Reserves:");
    console.log(`   Token A: ${formatAmount(reserveA)}`);
    console.log(`   Token B: ${formatAmount(reserveB)}`);
    console.log(`   K (constant product): ${formatAmount(reserveA * reserveB / BigInt(1e9))}\n`);

    console.log("🎫 LP Tokens:");
    console.log(`   Total Supply: ${formatAmount(lpSupply)}\n`);

    // Calculate prices
    if (reserveA > 0n && reserveB > 0n) {
      const priceAinB = Number(reserveB) / Number(reserveA);
      const priceBinA = Number(reserveA) / Number(reserveB);

      console.log("💱 Prices:");
      console.log(`   1 Token A = ${priceAinB.toFixed(6)} Token B`);
      console.log(`   1 Token B = ${priceBinA.toFixed(6)} Token A\n`);

      // Calculate TVL (Total Value Locked) - in Token A terms
      const tvlInA = Number(reserveA) + Number(reserveB) * priceBinA;

      console.log("📈 Metrics:");
      console.log(`   TVL (in Token A): ${formatAmount(BigInt(Math.floor(tvlInA)))}`);
      console.log(`   Fee Tier: 0.3%`);
    }

    // Check if user has LP tokens
    try {
      const userLpAccount = await provider.connection.getTokenAccountsByOwner(
        provider.wallet.publicKey,
        { mint: lpMintPda }
      );

      if (userLpAccount.value.length > 0) {
        const userLpBalance = await getTokenBalance(
          provider.connection,
          userLpAccount.value[0].pubkey
        );

        if (userLpBalance > 0n) {
          const sharePercent = (Number(userLpBalance) / Number(lpSupply)) * 100;
          const userReserveA = (userLpBalance * reserveA) / lpSupply;
          const userReserveB = (userLpBalance * reserveB) / lpSupply;

          console.log("\n👤 Your Position:");
          console.log(`   LP Tokens: ${formatAmount(userLpBalance)}`);
          console.log(`   Pool Share: ${sharePercent.toFixed(4)}%`);
          console.log(`   Your Token A: ${formatAmount(userReserveA)}`);
          console.log(`   Your Token B: ${formatAmount(userReserveB)}`);
        }
      }
    } catch (err) {
      // User doesn't have LP tokens
    }

  } catch (error) {
    if (error.message?.includes("Account does not exist")) {
      console.error("❌ Pool does not exist");
      console.log("\nCreate a pool first using:");
      console.log(`  ts-node scripts/create-pool.ts ${tokenAMint.toBase58()} ${tokenBMint.toBase58()}`);
    } else {
      console.error("❌ Error fetching pool info:", error);
      throw error;
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
