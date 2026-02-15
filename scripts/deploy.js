import hre from "hardhat";
import fs from "fs";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deploying contracts with account: ${deployer.address}`);

  // 1. Deploy GoldToken
  console.log("\n1. Deploying GoldToken...");
  const GoldToken = await hre.ethers.getContractFactory("GoldToken");
  const initialReserve = hre.ethers.utils.parseEther("10000"); // 10,000 grams
  const goldToken = await GoldToken.deploy(
    "Gold Token",
    "gGLD",
    initialReserve
  );
  await goldToken.deployed();
  console.log(`   GoldToken deployed at: ${goldToken.address}`);

  // 2. Deploy ZKVerifier
  console.log("\n2. Deploying ZKVerifier...");
  const ZKVerifier = await hre.ethers.getContractFactory("ZKVerifier");
  const zkVerifier = await ZKVerifier.deploy();
  await zkVerifier.deployed();
  console.log(`   ZKVerifier deployed at: ${zkVerifier.address}`);

  // 3. Deploy PriceFeedOracle
  console.log("\n3. Deploying PriceFeedOracle...");
  const PriceFeedOracle = await hre.ethers.getContractFactory("PriceFeedOracle");
  const priceOracle = await PriceFeedOracle.deploy(
    hre.ethers.constants.AddressZero, // gold price feed (will be set later)
    hre.ethers.constants.AddressZero  // usd price feed (will be set later)
  );
  await priceOracle.deployed();
  console.log(`   PriceFeedOracle deployed at: ${priceOracle.address}`);

  // 4. Deploy StakingPool
  console.log("\n4. Deploying StakingPool...");
  const StakingPool = await hre.ethers.getContractFactory("StakingPool");
  const apr = 1000; // 10% APR (basis points)
  const stakingPool = await StakingPool.deploy(
    goldToken.address,
    zkVerifier.address,
    apr
  );
  await stakingPool.deployed();
  console.log(`   StakingPool deployed at: ${stakingPool.address}`);

  // 5. Deploy LendingPool
  console.log("\n5. Deploying LendingPool...");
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
  console.log(`   LendingPool deployed at: ${lendingPool.address}`);

  // 6. Mint initial gGLD to deployer and pools
  console.log("\n6. Minting initial gGLD tokens...");
  const mintAmount = hre.ethers.utils.parseEther("1000");
  await goldToken.mintGold(deployer.address, mintAmount, mintAmount);
  console.log(`   Minted 1000 gGLD to deployer`);

  const poolFunding = hre.ethers.utils.parseEther("5000");
  await goldToken.mintGold(lendingPool.address, poolFunding, poolFunding);
  console.log(`   Minted 5000 gGLD to LendingPool`);

  // 7. Save deployment addresses
  const deploymentAddresses = {
    goldToken: goldToken.address,
    zkVerifier: zkVerifier.address,
    priceOracle: priceOracle.address,
    stakingPool: stakingPool.address,
    lendingPool: lendingPool.address,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  fs.writeFileSync(
    "./deployment-addresses.json",
    JSON.stringify(deploymentAddresses, null, 2)
  );

  console.log("\n✅ Deployment complete!");
  console.log("\nDeployment Addresses:");
  console.log(JSON.stringify(deploymentAddresses, null, 2));
  console.log("\nAddresses saved to ./deployment-addresses.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
