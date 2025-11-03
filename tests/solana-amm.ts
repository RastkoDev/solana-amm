import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaAmm } from "../target/types/solana_amm";
import { PublicKey } from "@solana/web3.js";
import {
  PROGRAM_ID,
  setupTokens,
  derivePdas,
  TestContext,
} from "./helpers/test-utils";
import { poolInitializationTests } from "./pool-initialization.test";
import { liquidityManagementTests } from "./liquidity-management.test";
import { swapFunctionalityTests } from "./swap-functionality.test";
import { priceImpactTests } from "./price-impact.test";

describe("Solana AMM - Uniswap V2 Style", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const payer = provider.wallet as anchor.Wallet;
  let context: TestContext;

  before(async () => {
    const program = await Program.at<SolanaAmm>(PROGRAM_ID, provider);

    // Setup tokens and mint to user
    const { tokenAMint, tokenBMint, userTokenA, userTokenB } = await setupTokens(
      provider,
      payer
    );

    // Derive PDAs for pool and LP mint
    const { poolPda, lpMintPda } = derivePdas(program, tokenAMint, tokenBMint);

    // Initialize test context
    context = {
      program,
      provider,
      payer,
      tokenAMint,
      tokenBMint,
      userTokenA,
      userTokenB,
      poolPda,
      lpMintPda,
      poolTokenA: PublicKey.default,
      poolTokenB: PublicKey.default,
      userLpAccount: PublicKey.default,
      poolLpAccount: PublicKey.default,
    };
  });

  // Helper function to get context
  const getContext = () => context;

  // Run all test suites
  poolInitializationTests(getContext);
  liquidityManagementTests(getContext);
  swapFunctionalityTests(getContext);
  priceImpactTests(getContext);
});