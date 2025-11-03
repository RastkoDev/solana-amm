# 🚀 Quick Start Guide

Get your Solana AMM running in 5 minutes!

## Prerequisites Check

```bash
# Check versions
solana --version    # Should be 1.17.0+
anchor --version    # Should be 0.29.0+
node --version      # Should be 16+
```

## 1️⃣ Backend (Smart Contract)

```bash
# Install dependencies
yarn install

# Build
anchor build

# Start validator (new terminal - keep it running!)
solana-test-validator

# Deploy
anchor deploy

# Test
anchor test --skip-local-validator
```

✅ If tests pass, your smart contract works!

## 2️⃣ Frontend

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Update program ID in src/config/constants.ts
# (Use the address from: solana address -k ../target/deploy/solana_amm-keypair.json)

# Start dev server
npm run dev
```

✅ Visit http://localhost:3000

## 3️⃣ Test It!

### Option A: Use Frontend
1. Connect Phantom wallet
2. Try swapping (mock tokens)
3. Add liquidity
4. Explore pools

### Option B: Use Scripts

```bash
# Go back to root
cd ..

# Create test tokens (save the addresses!)
spl-token create-token
spl-token create-token

# Create pool
ts-node scripts/create-pool.ts <TOKEN_A> <TOKEN_B>

# Add liquidity
ts-node scripts/add-liquidity.ts <TOKEN_A> <TOKEN_B> 100 200 1.0

# Swap
ts-node scripts/swap.ts <TOKEN_A> <TOKEN_B> 10 0.5
```

## 🎉 Done!

You now have a fully functional AMM running locally!

## Next Steps

- Read SETUP_GUIDE.md for detailed instructions
- Read FRONTEND_GUIDE.md for UI usage
- Deploy to devnet: `solana config set --url devnet`
- Build your own features!

## Need Help?

- Check logs in terminal
- Verify local validator is running
- Ensure wallet has SOL
- Review error messages

## Common First-Time Issues

**"Program not found"**
→ Did you run `anchor deploy`?

**"Transaction failed"**
→ Do you have SOL for fees? Run `solana airdrop 2`

**"Cannot connect wallet"**
→ Is Phantom/Solflare installed and unlocked?

**"Module not found"**
→ Run `npm install` in frontend directory

---

Happy building! 🛠️

For full documentation, see:
- README.md
- SETUP_GUIDE.md
- FRONTEND_GUIDE.md
- docs/ARCHITECTURE.md
