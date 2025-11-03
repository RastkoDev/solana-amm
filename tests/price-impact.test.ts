import * as anchor from "@coral-xyz/anchor";
import { getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { expect } from "chai";
import { TestContext } from "./helpers/test-utils";

export function priceImpactTests(ctx: () => TestContext) {
  describe("Price Impact Verification", () => {
    it("Verifies constant product formula is maintained", async () => {
      const context = ctx();

      const poolTokenAAccount = await getAccount(
        context.provider.connection,
        context.poolTokenA
      );
      const poolTokenBAccount = await getAccount(
        context.provider.connection,
        context.poolTokenB
      );

      const kBefore =
        Number(poolTokenAAccount.amount) * Number(poolTokenBAccount.amount);

      const swapAmount = 1_000_000_000; // 1 token
      await context.program.methods
        .swap(new anchor.BN(swapAmount), new anchor.BN(1))
        .accounts({
          pool: context.poolPda,
          poolTokenIn: context.poolTokenA,
          poolTokenOut: context.poolTokenB,
          userTokenIn: context.userTokenA,
          userTokenOut: context.userTokenB,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      const poolTokenAAccountAfter = await getAccount(
        context.provider.connection,
        context.poolTokenA
      );
      const poolTokenBAccountAfter = await getAccount(
        context.provider.connection,
        context.poolTokenB
      );

      const kAfter =
        Number(poolTokenAAccountAfter.amount) *
        Number(poolTokenBAccountAfter.amount);

      expect(kAfter).to.be.at.least(kBefore);
    });
  });
}
