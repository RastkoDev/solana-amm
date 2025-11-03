# Complete Setup Guide

This guide will help you get the entire Solana AMM project running, including both the smart contract and the frontend.

## Prerequisites

- **Rust** 1.75.0 or higher
- **Solana CLI** 1.17.0 or higher
- **Anchor CLI** 0.29.0 or higher
- **Node.js** 16+ and npm/yarn
- **Git**

## Part 1: Smart Contract Setup

### 1. Install Solana and Anchor

```bash
# Install Solana CLI
sh -c "$(curl -sSfL https://release.solana.com/v1.17.0/install)"

# Install Anchor
cargo install --git https://github.com/coral-xyz/anchor avm --locked --force
avm install 0.29.0
avm use 0.29.0
```

### 2. Create Solana Wallet

```bash
solana-keygen new --outfile ~/.config/solana/id.json
```

### 3. Configure for Localnet

```bash
solana config set --url localhost
```

### 4. Build the Program

```bash
# Install dependencies
yarn install

# Build
anchor build

# This will generate:
# - target/deploy/solana_amm.so (compiled program)
# - target/idl/solana_amm.json (IDL file)
```

### 5. Get Program ID

```bash
solana address -k target/deploy/solana_amm-keypair.json
```

### 6. Update Program ID

Update the program ID in:
- `Anchor.toml`
- `programs/solana-amm/src/lib.rs` (in `declare_id!()`)

Then rebuild:

```bash
anchor build
```

### 7. Start Local Validator

In a **separate terminal**, start the local validator:

```bash
solana-test-validator
```

Keep this running!

### 8. Deploy the Program

In your main terminal:

```bash
anchor deploy
```

### 9. Run Tests

```bash
anchor test --skip-local-validator
```

If all tests pass, your smart contract is working!

## Part 2: Frontend Setup

### 1. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

The default `.env` should work for localnet:

```env
VITE_NETWORK=localnet
```

### 3. Update Frontend Configuration

Edit `frontend/src/config/constants.ts`:

```typescript
// Replace with your deployed program ID
export const PROGRAM_ID = new PublicKey('YOUR_PROGRAM_ID_HERE');
```

### 4. Start Frontend

```bash
npm run dev
```

The frontend will be available at `http://localhost:3000`

## Part 3: Testing the Complete System

### 1. Create Test Tokens (Localnet)

You'll need to create SPL tokens for testing. Here's a quick script:

```bash
# Create Token A
spl-token create-token
# Save this address as TOKEN_A_MINT

# Create Token B
spl-token create-token
# Save this address as TOKEN_B_MINT

# Create token accounts
spl-token create-account <TOKEN_A_MINT>
spl-token create-account <TOKEN_B_MINT>

# Mint some tokens
spl-token mint <TOKEN_A_MINT> 10000
spl-token mint <TOKEN_B_MINT> 20000
```

### 2. Create a Pool

Using the CLI scripts:

```bash
cd ..
ts-node scripts/create-pool.ts <TOKEN_A_MINT> <TOKEN_B_MINT>
```

### 3. Add Liquidity

```bash
ts-node scripts/add-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> 100 200 1.0
```

### 4. Test Swap

```bash
ts-node scripts/swap.ts <TOKEN_A_MINT> <TOKEN_B_MINT> 10 0.5
```

### 5. Use the Frontend

1. Open `http://localhost:3000`
2. Click "Select Wallet" and choose your wallet (Phantom, Solflare)
3. Approve the connection
4. Try swapping tokens!

## Part 4: Development Workflow

### Making Changes to Smart Contract

1. Edit `programs/solana-amm/src/lib.rs`
2. Rebuild: `anchor build`
3. Redeploy: `anchor deploy`
4. Test: `anchor test --skip-local-validator`

### Making Changes to Frontend

The dev server has hot reload, so just edit files in `frontend/src/` and see changes instantly!

## Part 5: Deploying to Devnet

### 1. Configure Devnet

```bash
solana config set --url devnet
```

### 2. Get Devnet SOL

```bash
solana airdrop 2
```

You may need to run this multiple times or use https://faucet.solana.com/

### 3. Deploy to Devnet

```bash
anchor deploy --provider.cluster devnet
```

### 4. Update Frontend for Devnet

Edit `frontend/.env`:

```env
VITE_NETWORK=devnet
```

And update the program ID in `frontend/src/config/constants.ts`

### 5. Restart Frontend

```bash
cd frontend
npm run dev
```

## Troubleshooting

### "Program not deployed" error

- Make sure local validator is running
- Ensure you deployed with `anchor deploy`
- Check program ID matches in all files

### Wallet connection issues

- Install Phantom or Solflare wallet extension
- Make sure wallet is unlocked
- Try refreshing the page

### Transaction failures

- Check you have sufficient SOL for fees
- Verify token balances
- Check slippage settings

### "Pool not found" error

- Create a pool first using the create-pool script
- Ensure token mints are correct

### Frontend build errors

- Run `npm install` in frontend directory
- Check that `../target/idl/solana_amm.json` exists
- Verify all TypeScript types are correct

## Project Structure

```
solana-amm/
├── programs/
│   └── solana-amm/
│       └── src/
│           └── lib.rs          # Smart contract
├── frontend/
│   ├── src/
│   │   ├── components/         # UI components
│   │   ├── pages/             # Main pages
│   │   ├── hooks/             # React hooks for blockchain
│   │   ├── utils/             # Helper functions
│   │   └── config/            # Configuration
│   └── package.json
├── tests/
│   └── solana-amm.ts          # Smart contract tests
├── scripts/
│   ├── create-pool.ts
│   ├── add-liquidity.ts
│   ├── swap.ts
│   └── remove-liquidity.ts
├── Anchor.toml
└── package.json
```

## Next Steps

1. **Test thoroughly** on localnet
2. **Deploy to devnet** for public testing
3. **Get an audit** before mainnet
4. **Add monitoring** and error tracking
5. **Document** your custom implementations
6. **Set up CI/CD** for automated testing

## Resources

- [Solana Documentation](https://docs.solana.com/)
- [Anchor Framework](https://www.anchor-lang.com/)
- [React Documentation](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)

## Support

For issues or questions:
- Check the README files in each directory
- Review the inline code documentation
- Open an issue on GitHub
- Join Solana Discord

## Security Notice

⚠️ **Important**: This is a development version. Never use real funds without:
1. Comprehensive testing
2. Professional security audit
3. Thorough code review
4. Proper monitoring setup

Happy building! 🚀
