# Frontend User Guide

## Accessing the Application

Visit `http://localhost:3000` (or deployed URL) in your web browser.

## Connecting Your Wallet

1. Click **"Select Wallet"** button in the top right
2. Choose your wallet from the list:
   - Phantom (recommended)
   - Solflare
   - Torus
   - Ledger
3. Approve the connection request in your wallet
4. Your wallet address will appear in the header

## Using the Swap Interface

### Performing a Swap

1. Navigate to **Swap** (home page)
2. Enter the amount you want to swap in the "You Pay" field
3. The "You Receive" amount will update automatically
4. Review the swap details:
   - Current price
   - Price impact (aim for <5%)
   - Fee (0.3%)
   - Minimum received (with slippage)
5. Click **"Swap"** button
6. Approve the transaction in your wallet
7. Wait for confirmation
8. Success! Your tokens have been swapped

### Adjusting Slippage

1. Click the **⚙️ Settings** icon
2. Choose a preset (0.5%, 1%, 2%) or enter custom value
3. Higher slippage = more tolerance for price changes
4. Lower slippage = more protection but higher failure risk

## Managing Liquidity

### Adding Liquidity

1. Navigate to **Liquidity** page
2. Ensure **"Add Liquidity"** tab is selected
3. Enter amounts for both tokens:
   - The second amount will adjust to maintain pool ratio
   - Or enter both and it will optimize
4. Review:
   - Current pool ratio
   - Your expected pool share
   - LP tokens to receive
5. Click **"Add Liquidity"**
6. Approve the transaction
7. You'll receive LP tokens representing your position

### Removing Liquidity

1. Navigate to **Liquidity** page
2. Click **"Remove Liquidity"** tab
3. Enter LP token amount or click percentage buttons:
   - 25% - Remove quarter of position
   - 50% - Remove half
   - 75% - Remove three quarters
   - 100% - Remove all (exit position)
4. Review tokens you'll receive
5. Click **"Remove Liquidity"**
6. Approve the transaction
7. Your LP tokens are burned and you receive both tokens back

## Exploring Pools

### Browsing Pools

1. Navigate to **Pools** page
2. View all available pools with:
   - Total Value Locked (TVL)
   - 24-hour trading volume
   - 24-hour fees collected
   - Current APY
3. Use the search bar to find specific pools
4. Click on a pool to view more details

### Understanding Pool Metrics

- **TVL**: Total value of both tokens locked in the pool
- **Volume**: Amount traded in last 24 hours
- **Fees**: 0.3% fee collected from all swaps
- **APY**: Annual Percentage Yield for liquidity providers

## Analytics Dashboard

### Key Metrics

View real-time protocol statistics:
- Total Value Locked across all pools
- 24-hour trading volume
- Number of transactions
- Active users

### Charts

- **Trading Volume**: 30-day volume trend
- **TVL**: Historical total value locked
- **Top Pools**: Best performing pools by APY

## Tips & Best Practices

### For Swapping

- ✅ Check price impact before swapping
- ✅ Start with small amounts for testing
- ✅ Set appropriate slippage (1% is usually safe)
- ⚠️ Avoid swaps with >5% price impact
- ⚠️ Check you have enough SOL for fees

### For Providing Liquidity

- ✅ Understand impermanent loss
- ✅ Diversify across multiple pools
- ✅ Monitor your positions regularly
- ✅ Consider pool APY vs risk
- ⚠️ Don't provide more than you can afford to lose

### Security

- 🔒 Never share your seed phrase
- 🔒 Always verify transaction details
- 🔒 Use hardware wallets for large amounts
- 🔒 Bookmark the official URL
- 🔒 Check contract addresses

## Understanding Fees

### Trading Fees

- **0.3%** fee on all swaps
- Fees go to liquidity providers
- Automatically added to pool reserves
- Increases LP token value over time

### Transaction Fees

- Solana network fees (~$0.00025 per transaction)
- Paid in SOL
- Required for all blockchain operations
- Keep some SOL in wallet for fees

## Common Issues

### "Insufficient Balance"

- Check you have enough tokens
- Ensure you have SOL for transaction fees
- Verify token account exists

### "Slippage Tolerance Exceeded"

- Price moved too much during transaction
- Increase slippage tolerance
- Try smaller amount
- Wait for less volatile market

### "Transaction Failed"

- Check wallet has enough SOL
- Verify pool has sufficient liquidity
- Try refreshing the page
- Check network status

### Wallet Won't Connect

- Install wallet extension
- Unlock your wallet
- Refresh the page
- Try a different wallet
- Check network setting matches

## Mobile Usage

The app is fully responsive:
- Navigation moves to bottom on mobile
- All features work on mobile browsers
- Use mobile wallet apps when available
- Phantom Mobile recommended

## Keyboard Shortcuts

- `/` - Focus search (on Pools page)
- `Esc` - Close modals
- `Tab` - Navigate between inputs

## Need Help?

- Review transaction on Solana Explorer
- Check browser console for errors
- Verify network and program ID
- Ask in Discord or GitHub

## Coming Soon

- Multi-hop routing
- Limit orders
- Price alerts
- Portfolio tracking
- Historical trade data

Enjoy trading! 🎉
