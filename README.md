# Gold Staking & Lending Pool with zk-Proofs & Chainlink

A decentralized staking and lending protocol for gold-backed tokens using **zk-proofs** (circom + snarkjs) and **Chainlink services** (Data Feeds, VRF, Automation) on the **Chainlink Runtime Environment (CRE)**.

## 🚀 Features

- **GoldToken (gGLD)**: ERC-20 token backed 1:1 by physical gold
- **Staking Pool**: Earn APR by staking gGLD; privacy via zk-commitments
- **Lending Pool**: Borrow against staked collateral using zk-proofs for privacy
- **zk-Proofs**: Circom circuits verify collateral & stake ownership without revealing amounts
- **Chainlink Data Feeds**: Real-time gold prices for accurate LTV calculations
- **Chainlink VRF**: Cryptographically fair random selection for reward distributions
- **Chainlink Automation**: Automated liquidation monitoring and execution
- **CRE Settlement**: Decentralized settlement orchestration across all pools

## 📁 Project Structure

```
gold-staking-pool/
├── contracts/
│   ├── GoldToken.sol              # ERC-20 backed by physical gold
│   ├── StakingPool.sol            # Staking with zk-commitments
│   ├── LendingPool.sol            # Lending with zk-collateral proofs
│   ├── ZKVerifier.sol             # Verifies circom proofs
│   ├── IZKVerifier.sol            # Interface for proof verifier
│   ├── PriceFeedOracle.sol        # ⭐ Chainlink Data Feeds integration
│   ├── RewardDistributor.sol      # ⭐ Chainlink VRF reward selection
│   ├── AutomationKeeper.sol       # ⭐ Chainlink Automation liquidations
│   └── CRESettlementEngine.sol    # ⭐ CRE settlement orchestrator
├── circuits/
│   ├── StakeCommitment.circom     # Proves stake amount knowledge
│   ├── CollateralProof.circom     # Proves collateral sufficiency
│   └── LoanRepayment.circom       # Proves valid repayment
├── test/
│   ├── test.js                    # Core contract tests
│   └── chainlink-integration.test.js # ⭐ Chainlink integration tests
├── scripts/
│   ├── deploy.js                  # Basic deployment
│   └── deploy-chainlink.js        # ⭐ Full Chainlink deployment
├──🚀 Quick Start

### Installation

```bash
cd gold-staking-pool
npm install
```

### Environment Setup

Copy `.env.example` to `.env` and fill in your details:

```bash
cp .env.example .env
```

### Compile & Test

```bash
# Compile contracts
npm run compile

# Run all tests (core + Chainlink)
npm run test:all

# Run only Chainlink integration tests
npm run test:chainlink
```

### Deploy (Local Development)

Start local node in one terminal:

```bash
npm run node
```

In another terminal, deploy all contracts:

```bash
npm run deploy:chainlink
```

This deploys:
- GoldToken, ZKVerifier, StakingPool, LendingPool
- **PriceFeedOracle** (Chainlink Data Feeds ready)
- **RewardDistributor** (VRF ready)
- **AutomationKeeper** (Chainlink Automation ready)
- **CRESettlementEngine** (CRE orchestrator)

Addresses saved to `deployment-config.json`
In another terminal, deploy:

```bash
npm run deploy
```

Deployment addresses are saved to `deployment-addresses.json`.

## Usage Example

### 1. Stake gGLD

```javascript
// Generate zk-commitment off-chain
const stakeAmount = ethers.utils.parseEther("100");
const salt = ethers.utils.randomBytes(32);
const commitment = ethers.utils.keccak256(
  ethers.utils.solidityPack(["uint256", "bytes32"], [stakeAmount, salt])
);

// Deposit to staking pool
await stakingPool.deposit(stakeAmount, commitment);
```

### 2. Generate Collateral Proof

```javascript
// Compile circuit & generate proof using snarkjs
const witness = await generateWitness(
  {
    stakeAmount: 100,
    minCollateralAmount: 50,
    salt: salt,
    commitmentHash: commitment,
  },
  wasmPath
);

const { proof, publicSignals } = await groth16.prove(
  zkeyPath,
  witness
);
```

### 3. Borrow Using zk-Proof

```javascript
// Verify proof on-chain before issuing loan
// Proof hides actual stake amount – only proves it's ≥ minimum
await lendingPool.borrowWithZKProof(
  proof,
  publicSignals,
  loanAmount,
  durationDays
);
```

## Smart Contracts

### GoldToken
- `mintGold()` – Mint tokens backed by physical gold
- `burnGold()` – Burn tokens and reduce reserve
- `updateReserve()` – Update reserve after audits

### StakingPool
- `deposit(amount, commitmentHash)` – Stake gGLD with zk-commitment
- `withdraw()` – Unstake and claim rewards
- `calculateReward(user)` – View accrued staking rewards
- `setAPR(newAPR)` – Owner sets annual percentage rate

### LendingPool
- `borrowWithZKProof(proof, inputs, amount, duration)` – Borrow against collateral
- `repayLoan(loanID)` – Repay loan + accrued interest
- `calculateInterest(loanID)` – View accrued interest
- `setLTV(newLTV)` – Owner sets loan-to-value ratio

### ZKVerifier
- `verifyCollateralProof()` – Verify collateral sufficiency proof
- `verifyStakeProof()` – Verify stake ownership proof

## Circom Circuits

### StakeCommitment
**Purpose**: Prove knowledge of stake amount without revealing it.  
**Inputs** (Private):
- `stakeAmount` – User's stake (hidden)
- `salt` – Random salt for commitment

**Outputs** (Public):
- `commitmentHash` – Poseidon hash of (amount, salt)

### CollateralProof
**Purpose**: Prove collateral ≥ minimum threshold without revealing exact amount.  
**Inputs** (Private):
- `stakeAmount` – User's stake (hidden)
- `salt` – Salt matching commitment

**Inputs** (Public):
- `⛓️ Chainlink Integration Guide

### 1. PriceFeedOracle (Chainlink Data Feeds)

**Purpose**: Real-time gold price feeds for accurate LTV calculations

```javascript
// Get current gold price from Chainlink
const goldPrice = await priceOracle.getGoldPrice(); // Returns (price, timestamp)

// Calculate collateral value in USD
const collateralValueUSD = await priceOracle.goldToUSD(goldAmount);

// Borrow respects LTV limits based on real-time prices
const maxBorrow = (collateralValueUSD * ltvPercentage) / 100;
```

**Mainnet Integration (Sepolia Testnet)**:
- **Gold Price Feed (XAU/USD)**: `0xC5981F461d74cecD1c7DcF7D4842767B4Bc46e3b`
- **Feed Timeout**: 3 hours (staleness protection)
- **Fallback Mechanism**: Manual price setting by owner if feed fails

**Setup**:
```bash
# Deploy with real Chainlink feeds
npm run deploy:sepolia
```

### 2. RewardDistributor (Chainlink VRF)

**Purpose**: Cryptographically fair random selection for staking rewards

```javascript
// Random winner selection every 7 days
await rewardDistributor.distributeRewardVRF(rewardAmount);

// Callback receives random number and selects staker deterministically
function fulfillRandomWords(uint256 requestId, uint256[] memory randomWords) {
  uint256 selectedIndex = randomWords[0] % stakers.length;
  address winner = stakers[selectedIndex];
  // Transfer reward...
}
```

**Setup Steps**:

1. **Create VRF Subscription**:
   - Go to [vrf.chainlink.com](https://vrf.chainlink.com/)
   - Create new subscription
   - Note subscription ID

2. **Configure Deployment**:
   ```yaml
   # In hardhat.config.js or .env:
   VRF_COORDINATOR: "0x8103B0A8A00be2DDC778e6e7eaa21791Cd364625"  # Sepolia
   VRF_KEY_HASH: "0x787d74caea10b61b905d9e8e89c6d1b8fbf4e8e5f6d7e8f9a0b1c2d3e4f5a6b"  # 200 gwei
   SUBSCRIPTION_ID: <your-subscription-id>
   ```

3. **Add Contract as Consumer**:
   - In VRF portal, add RewardDistributor address as consumer
   - Fund subscription with LINK tokens

4. **Deploy**:
   ```bash
   npm run deploy:sepolia
   ```

### 3. AutomationKeeper (Chainlink Automation)

**Purpose**: Monitor loan health and trigger liquidations automatically

```javascript
// Keeper checks every hour if liquidations needed
function checkUpkeep() {
  // Check if any loans are underwater
  // Return (upkeepNeeded, performData)
}

// Execute liquidation if needed
function performUpkeep(bytes calldata performData) {
  // Scan loans, seize collateral, distribute to creditors
}
```

**Setup Steps**:

1. **Register Upkeep**:
   - Go to [automation.chainlink.com](https://automation.chainlink.com/)
   - Click "Register new Upkeep"
   - Select "Custom Logic"

2. **Configure**:
   - **Target Contract**: AutomationKeeper address
   - **Function**: performUpkeep
   - **Trigger**: Time-based (1 hour)
   - **Gas Limit**: 300,000

3. **Fund Upkeep**:
   - Send LINK tokens to upkeep contract

4. **Verify**:
   ```bash
   # Check upkeep execution logs in Chainlink portal
   ```

### 4. CRESettlementEngine (Chainlink Runtime Environment)

**Purpose**: Decentralized settlement orchestration across all pools

```javascript
// Initiate settlement cycle
await creSettlement.initiateSettlement();

// Execute settlement (price updates, reward distributions, claim processing)
await creSettlement.executeSettlement();

// Settle individual claims
await creSettlement.settleClaim(user, claimType); // 0=reward, 1=interest, 2=liquidation
```

**CRE Workflow**:
1. **Price Update**: Read latest gold price from oracle
2. **Reward Distribution**: Trigger VRF for reward selection
3. **Claim Processing**: Settle pending staker/borrower claims
4. **Liquidation Check**: Run keeper upkeep check
5. **Finalize**: Update balances and emit events

## 🧪 Testing

### Unit Tests (Core Contracts)

```bash
npm test
```

### Chainlink Integration Tests

```bash
npm run test:chainlink
```

Tests include:
- ✅ PriceFeedOracle: Price fetching, conversions, fallback
- ✅ RewardDistributor: Staker management, reward distribution
- ✅ AutomationKeeper: Upkeep checks, liquidation triggers
- ✅ CRESettlementEngine: Settlement initiation, claim processing
- ✅ End-to-end: Staking → Lending → Settlement flow

### Full Test Suite

```bash
npm run test:all
```

## 📊 Supported Networks

| Network | Status | Price Feed | VRF | Automation |
|---------|--------|------------|-----|-----------|
| Localhost | ✅ | Mock | Mock | Mock |
| Sepolia | ✅ | XAU/USD | ✅ | ✅ |
| Mainnet | ⏳ | XAU/USD | ✅ | ✅ |
| Arbitrum | ⏳ | XAU/USD | ✅ | ✅ |

## 🏗️ Deployment Instructions

### Local (Testing)

```bash
npm run node &
npm run deploy:chainlink
```

### Sepolia Testnet

```bash
export SEPOLIA_RPC_URL="https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY"
export DEPLOYER_PRIVATE_KEY="0x..."

npm run deploy:sepolia
```

### Mainnet

```bash
export MAINNET_RPC_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"
export DEPLOYER_PRIVATE_KEY="0x..."

npm run deploy:mainnet
```

The deployment script (`deploy-chainlink.js`) will:
1. Deploy all contracts
2. Mint initial tokens
3. Setup Chainlink oracles
4. Print configuration summary
5. Save deployment config to `deployment-config.json`
                    ┌────────────────────┐
                    │  ZKVerifier        │
                    │  Verifies:         │
                    │  • Collateral Proof│
                    │  • Stake Proof     │
                    │  • Repayment Proof │
                    └────────────────────┘
                             ↑
                    ┌────────────────────┐
                    │  Circom + snarkjs  │
                    │  • Circuits        │
                    │  • Proving Keys    │
                    │  • Groth16 Proofs  │
                    └────────────────────┘
```

## 🔐 Privacy & Security

| Aspect | Mechanism |
|--------|-----------|
| **Stake Privacy** | Stored as zk-commitment; amount never revealed publicly |
| **Collateral Privacy** | zk-proof only reveals sufficiency, not exact amount |
| **Proof Verification** | On-chain via pairing checks; no trusted intermediary |
| **Price Accuracy** | Chainlink Data Feeds provide tamper-proof prices |
| **Fair Rewards** | Chainlink VRF ensures cryptographic randomness |
| **Automated Checks** | Chainlink Automation enables decentralized liquidations |
| **Flash Loan Safety** | Proofs tied to block height; time-locks on withdrawals |
| **Oracle Fallback** | PriceFeedOracle maintains fallback prices if feed fails |

## 🔮 Future Enhancements

- [ ] Multi-sig governance for parameter updates
- [ ] Liquidation mechanism with collateral auctions
- [ ] Merkle tree accumulator for scalable zk updates
- [ ] Wrapped gold (wGLD) for cross-chain composability
- [ ] Yield farming with LP tokens
- [ ] Insurance pool for default protection
- [ ] Oracle decentralization (multiple feeds)
- [ ] Dynamic fee adjustments based on utilization
- [ ] Governance token (gSTAKE) for DAO
- [ ] Sub-linear pricing curves for premium features

## 🐛 Troubleshooting

### Chainlink Issues

**Q: "VRF Coordinator not found"**
- A: Ensure subscription is created on [vrf.chainlink.com](https://vrf.chainlink.com)
- Whitelist RewardDistributor as consumer

**Q: "Price feed stale"**
- A: Oracle feed may be down; contract uses fallback price
- Manual fallback: `priceOracle.setFallbackPrice(newPrice)`

**Q: "Automation upkeep not executing"**
- A: Check Chainlink Automation portal for gas/execution logs
- Ensure contract has LINK funding
- Verify target function selector matches

### Testing

**Q: "Mock VRF not working in tests"**
- A: Tests use mock VRF coordinator; real VRF only works on testnet
- Use `testnet:sepolia` for VRF testing

**Q: "Proof verification failing"**
- A: Ensure ZKVerifier is properly initialized
- Verify circuit witness is correctly generated
- Check pairing library includes circomlib

## 📞 Support

- **Documentation**: [README.md](./README.md) (this file)
- **Chainlink Docs**: [docs.chain.link](https://docs.chain.link)
- **circom/snarkjs**: [github.com/iden3/circom](https://github.com/iden3/circom)
- **Issues**: Report in GitHub issues

## Testing

```bash
# Run all tests
npm test

# Run specific test file
npx hardhat test test/test.js

# With gas reporting
REPORT_GAS=true npm test
```

## License

MIT

## Support

For issues or questions:
1. Check documentation in `README.md`
2. Review contract comments for API details
3. Run tests to verify functionality
4. Check Chainlink & circom/snarkjs documentation
