import hre from "hardhat";

// Chainlink addresses for Sepolia testnet
const CHAINLINK_CONFIG = {
  sepolia: {
    vrfCoordinator: "0x8103B0A8A00be2DDC778e6e7eaa21791Cd364625",
    linkToken: "0x779877A7B0D9C8d3Aacc66661f0Fb22E5D794300",
    goldPriceFeed: "0xC5981F461d74cecD1c7DcF7D4842767B4Bc46e3b", // XAU/USD
    subscriptionManager: "0x044023dcDA9891D9bB89734203ef4ca2dEe56e50",
    keyHash:
      "0x787d74caea10b61b905d9e8e89c6d1b8fbf4e8e5f6d7e8f9a0b1c2d3e4f5a6b", // 200 gwei
  },
  mainnet: {
    vrfCoordinator: "0x271682DEB8C4E0901D1a1550aD2e64D568E69909",
    linkToken: "0x514910771AF9CA656af840dff83E8264EcF986CA",
    goldPriceFeed: "0x214eAB4bDd2a5b13d9f0DC3bF79B1dd9D20e7520", // XAU/USD
    subscriptionManager: "0x6585bc9fcf5b0c19df0146a50fbc938a1b23fbd3",
    keyHash:
      "0x9fe0eeb0e4e7e4ffe61c0a175a58e29f2a0ca35b7322c94ae748b5b7be78d0e1", // 500 gwei
  },
};

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = hre.network.name;

  console.log(`\n🚀 Deploying Gold Staking Pool (Chainlink CRE Version)`);
  console.log(`   Network: ${network}`);
  console.log(`   Deployer: ${deployer.address}\n`);

  // 1. Deploy GoldToken
  console.log("1️⃣  Deploying GoldToken...");
  const GoldToken = await hre.ethers.getContractFactory("GoldToken");
  const initialReserve = hre.ethers.utils.parseEther("10000"); // 10,000 grams
  const goldToken = await GoldToken.deploy(
    "Gold Token",
    "gGLD",
    initialReserve
  );
  await goldToken.deployed();
  console.log(`   ✓ GoldToken: ${goldToken.address}`);

  // 2. Deploy PriceFeedOracle
  console.log("\n2️⃣  Deploying PriceFeedOracle...");
  const PriceFeedOracle = await hre.ethers.getContractFactory(
    "PriceFeedOracle"
  );

  let goldPriceFeed = CHAINLINK_CONFIG[network]?.goldPriceFeed;
  let usdPriceFeed = CHAINLINK_CONFIG[network]?.usdPriceFeed;

  if (!goldPriceFeed) {
    console.log(`   ⚠️  No Chainlink feed for ${network}, using mock address`);
    goldPriceFeed = "0x0000000000000000000000000000000000000001";
    usdPriceFeed = "0x0000000000000000000000000000000000000002";
  }

  const priceOracle = await PriceFeedOracle.deploy(goldPriceFeed, usdPriceFeed);
  await priceOracle.deployed();
  console.log(`   ✓ PriceFeedOracle: ${priceOracle.address}`);

  // 3. Deploy ZKVerifier
  console.log("\n3️⃣  Deploying ZKVerifier...");
  const ZKVerifier = await hre.ethers.getContractFactory("ZKVerifier");
  const zkVerifier = await ZKVerifier.deploy();
  await zkVerifier.deployed();
  console.log(`   ✓ ZKVerifier: ${zkVerifier.address}`);

  // 4. Deploy StakingPool
  console.log("\n4️⃣  Deploying StakingPool...");
  const StakingPool = await hre.ethers.getContractFactory("StakingPool");
  const apr = 1000; // 10% APR (basis points)
  const stakingPool = await StakingPool.deploy(
    goldToken.address,
    zkVerifier.address,
    apr
  );
  await stakingPool.deployed();
  console.log(`   ✓ StakingPool: ${stakingPool.address}`);

  // 5. Deploy LendingPool (now with PriceFeedOracle)
  console.log("\n5️⃣  Deploying LendingPool...");
  const LendingPool = await hre.ethers.getContractFactory("LendingPool");
  const ltv = 50; // 50% LTV
  const interestRate = 800; // 8% APR (basis points)
  const lendingPool = await LendingPool.deploy(
    goldToken.address,
    zkVerifier.address,
    priceOracle.address,
    ltv,
    interestRate
  );
  await lendingPool.deployed();
  console.log(`   ✓ LendingPool: ${lendingPool.address}`);

  // 6. Deploy RewardDistributor (requires VRF subscription setup)
  console.log("\n6️⃣  Deploying RewardDistributor (VRF)...");
  const RewardDistributor = await hre.ethers.getContractFactory(
    "RewardDistributor"
  );

  let vrfCoordinator = CHAINLINK_CONFIG[network]?.vrfCoordinator;
  let subscriptionId = 0; // Must be set manually via Chainlink portal
  let keyHash = CHAINLINK_CONFIG[network]?.keyHash;

  if (!vrfCoordinator) {
    console.log(`   ⚠️  VRF not available for ${network}, using mock address`);
    vrfCoordinator = "0x0000000000000000000000000000000000000001";
    keyHash =
      "0x0000000000000000000000000000000000000000000000000000000000000001";
  }

  const rewardDistributor = await RewardDistributor.deploy(
    vrfCoordinator,
    subscriptionId,
    keyHash
  );
  await rewardDistributor.deployed();
  console.log(`   ✓ RewardDistributor: ${rewardDistributor.address}`);
  console.log(`   ⚠️  Remember: Create VRF subscription & add this contract as consumer!`);

  // 7. Deploy AutomationKeeper
  console.log("\n7️⃣  Deploying AutomationKeeper (Chainlink Automation)...");
  const AutomationKeeper = await hre.ethers.getContractFactory(
    "AutomationKeeper"
  );
  const liquidationThresholdLTV = 150; // 150% of LTV
  const automationKeeper = await AutomationKeeper.deploy(
    lendingPool.address,
    priceOracle.address,
    liquidationThresholdLTV
  );
  await automationKeeper.deployed();
  console.log(`   ✓ AutomationKeeper: ${automationKeeper.address}`);
  console.log(`   ⚠️  Remember: Register keeper upkeep on Chainlink Automation portal!`);

  // 8. Deploy CRESettlementEngine
  console.log("\n8️⃣  Deploying CRESettlementEngine (CRE Orchestrator)...");
  const CRESettlementEngine = await hre.ethers.getContractFactory(
    "CRESettlementEngine"
  );
  const creSettlementEngine = await CRESettlementEngine.deploy(
    goldToken.address,
    stakingPool.address,
    lendingPool.address,
    priceOracle.address
  );
  await creSettlementEngine.deployed();
  console.log(`   ✓ CRESettlementEngine: ${creSettlementEngine.address}`);

  // 9. Mint initial gGLD tokens
  console.log("\n9️⃣  Minting initial gGLD tokens...");
  const mintAmount = hre.ethers.utils.parseEther("1000");
  await goldToken.mintGold(deployer.address, mintAmount, mintAmount);
  console.log(`   ✓ Minted 1000 gGLD to deployer`);

  const poolFunding = hre.ethers.utils.parseEther("5000");
  await goldToken.mintGold(lendingPool.address, poolFunding, poolFunding);
  console.log(`   ✓ Minted 5000 gGLD to LendingPool`);

  const settlementFunding = hre.ethers.utils.parseEther("2000");
  await goldToken.mintGold(
    creSettlementEngine.address,
    settlementFunding,
    settlementFunding
  );
  console.log(`   ✓ Minted 2000 gGLD to CRESettlementEngine`);

  // 10. Setup RewardDistributor
  console.log("\n🔟 Setting up RewardDistributor...");
  const rewardPoolFunding = hre.ethers.utils.parseEther("3000");
  await rewardDistributor.fundRewardPool(rewardPoolFunding);
  console.log(`   ✓ Funded reward pool with 3000 gGLD`);

  // 11. Save deployment addresses
  console.log("\n📝 Saving deployment configuration...");
  const deploymentConfig = {
    network: network,
    timestamp: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      goldToken: goldToken.address,
      priceOracle: priceOracle.address,
      zkVerifier: zkVerifier.address,
      stakingPool: stakingPool.address,
      lendingPool: lendingPool.address,
      rewardDistributor: rewardDistributor.address,
      automationKeeper: automationKeeper.address,
      creSettlementEngine: creSettlementEngine.address,
    },
    chainlink: {
      network: network,
      vrfCoordinator: vrfCoordinator,
      goldPriceFeed: goldPriceFeed,
      usdPriceFeed: usdPriceFeed,
      subscriptionId: subscriptionId,
      keyHash: keyHash,
    },
    initialState: {
      goldTokenSupply: hre.ethers.utils.formatEther(
        await goldToken.balanceOf(deployer.address)
      ),
      stakingPoolAPR: apr / 100 + "%",
      lendingPoolLTV: ltv + "%",
      lendingPoolInterestRate: interestRate / 100 + "%",
      automationLiquidationThreshold: liquidationThresholdLTV + "%",
    },
    instructions: {
      vrf: [
        "1. Go to https://vrf.chainlink.com/",
        "2. Create new subscription",
        "3. Copy subscription ID to deploymentConfig.chainlink.subscriptionId",
        "4. Add RewardDistributor as consumer: " + rewardDistributor.address,
        "5. Fund subscription with LINK tokens",
      ],
      automation: [
        "1. Go to https://automation.chainlink.com/",
        "2. Create new upkeep (Custom Logic)",
        "3. Register contract: " + automationKeeper.address,
        "4. Function: performUpkeep",
        "5. Fund upkeep with LINK tokens",
      ],
      settlement: [
        "1. CRESettlementEngine will orchestrate:",
        "   - Price feed updates",
        "   - Reward distributions",
        "   - Claim settlements",
        "2. Call initiateSettlement() to start cycle",
        "3. Call executeSettlement() to complete",
      ],
    },
  };

  const fs = require("fs");
  fs.writeFileSync(
    "./deployment-config.json",
    JSON.stringify(deploymentConfig, null, 2)
  );

  console.log("   ✓ Saved to ./deployment-config.json");

  // 12. Print summary
  console.log("\n" + "=".repeat(70));
  console.log("✅ DEPLOYMENT COMPLETE!");
  console.log("=".repeat(70));
  console.log("\n📋 Contract Addresses:");
  console.log(`   GoldToken:         ${goldToken.address}`);
  console.log(`   PriceFeedOracle:   ${priceOracle.address}`);
  console.log(`   ZKVerifier:        ${zkVerifier.address}`);
  console.log(`   StakingPool:       ${stakingPool.address}`);
  console.log(`   LendingPool:       ${lendingPool.address}`);
  console.log(`   RewardDistributor: ${rewardDistributor.address}`);
  console.log(`   AutomationKeeper:  ${automationKeeper.address}`);
  console.log(`   CRESettlement:     ${creSettlementEngine.address}`);

  console.log("\n⚙️  Next Steps:");
  console.log("   1. Setup Chainlink VRF subscription (see instructions above)");
  console.log("   2. Register Chainlink Automation upkeep");
  console.log(
    "   3. Update .env with deployment addresses for testing/integration"
  );
  console.log(
    "   4. Run tests: npm test"
  );
  console.log("   5. Deploy to mainnet when ready");

  console.log("\n📚 Documentation:");
  console.log(
    "   - README.md: Complete usage guide"
  );
  console.log(
    "   - deployment-config.json: Full configuration"
  );

  return deploymentConfig;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
