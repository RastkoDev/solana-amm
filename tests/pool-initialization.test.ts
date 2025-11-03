import * as anchor from "@coral-xyz/anchor";
import { Keypair, SystemProgram } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { expect } from "chai";
import { TestContext, waitForTransaction } from "./helpers/test-utils";

export function poolInitializationTests(ctx: () => TestContext) {
  describe("Pool Initialization", () => {
    it("Initializes a new liquidity pool", async () => {
      const context = ctx();
      const poolTokenAKeypair = Keypair.generate();
      const poolTokenBKeypair = Keypair.generate();

      // Update context with pool token accounts
      context.poolTokenA = poolTokenAKeypair.publicKey;
      context.poolTokenB = poolTokenBKeypair.publicKey;

      const tx = await context.program.methods
        .initializePool()
        .accounts({
          pool: context.poolPda,
          tokenAMint: context.tokenAMint,
          tokenBMint: context.tokenBMint,
          lpMint: context.lpMintPda,
          poolTokenA: context.poolTokenA,
          poolTokenB: context.poolTokenB,
          payer: context.payer.publicKey,
          systemProgram: SystemProgram.programId,
          tokenProgram: TOKEN_PROGRAM_ID,
          rent: anchor.web3.SYSVAR_RENT_PUBKEY,
        })
        .signers([poolTokenAKeypair, poolTokenBKeypair])
        .rpc();

      await waitForTransaction();

      const pool = await context.program.account.pool.fetch(context.poolPda);
      expect(pool.tokenAMint.toBase58()).to.equal(context.tokenAMint.toBase58());
      expect(pool.tokenBMint.toBase58()).to.equal(context.tokenBMint.toBase58());
      expect(pool.lpMint.toBase58()).to.equal(context.lpMintPda.toBase58());
    });
  });
}
