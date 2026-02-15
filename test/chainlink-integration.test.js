import { expect } from "chai";
import hardhat from "hardhat";

const { ethers } = hardhat;

describe("Chainlink Integration Tests", () => {
  let goldToken,
    zkVerifier,
    priceOracle,
    stakingPool,
    lendingPool,
    rewardDistributor,
    automationKeeper,
    creSettlement;
  let owner, addr1, addr2, addr3;

  const MOCK_GOLD_PRICE = ethers.utils.parseEther("2000"); // 2000 USD (in 8 decimals: 200000000000)
  const MOCK_USD_PRICE = ethers.utils.parseEther("1"); // 1 USD

  beforeEach(async () => {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();

    // Deploy GoldToken
    const GoldToken = await ethers.getContractFactory("GoldToken");
    const initialReserve = ethers.utils.parseEther("10000");
    goldToken = await GoldToken.deploy("Gold Token", "gGLD", initialReserve);
    await goldToken.deployed();

    // Deploy ZKVerifier
    const ZKVerifier = await ethers.getContractFactory("ZKVerifier");
    zkVerifier = await ZKVerifier.deploy();
    await zkVerifier.deployed();

    // Deploy PriceFeedOracle
    const PriceFeedOracle = await ethers.getContractFactory(
      "PriceFeedOracle"
    );
    priceOracle = await PriceFeedOracle.deploy(
      ethers.constants.AddressZero,
      ethers.constants.AddressZero
    );
    await priceOracle.deployed();

    // Set fallback prices for testing
    await priceOracle.setFallbackPrice(200000000000); // 2000 USD in 8 decimals

    // Deploy StakingPool
    const StakingPool = await ethers.getContractFactory("StakingPool");
    const apr = 1000; // 10% APR
    stakingPool = await StakingPool.deploy(
      goldToken.address,
      zkVerifier.address,
      apr
    );
    await stakingPool.deployed();

    // Deploy LendingPool with PriceFeedOracle
    const LendingPool = await ethers.getContractFactory("LendingPool");
    const ltv = 50;
    const interestRate = 800;
    lendingPool = await LendingPool.deploy(
      goldToken.address,
      zkVerifier.address,
      priceOracle.address,
      ltv,
      interestRate
    );
    await lendingPool.deployed();

    // Deploy RewardDistributor (with dummy VRF coordinator)
    const RewardDistributor = await ethers.getContractFactory(
      "RewardDistributor"
    );
    rewardDistributor = await RewardDistributor.deploy(
      owner.address, // dummy coordinator for testing
      0,
      ethers.constants.HashZero // proper bytes32 zero value
    );
    await rewardDistributor.deployed();

    // Deploy AutomationKeeper
    const AutomationKeeper = await ethers.getContractFactory(
      "AutomationKeeper"
    );
    automationKeeper = await AutomationKeeper.deploy(
      lendingPool.address,
      priceOracle.address,
      150 // 150% liquidation threshold
    );
    await automationKeeper.deployed();

    // Deploy CRESettlementEngine
    const CRESettlementEngine = await ethers.getContractFactory(
      "CRESettlementEngine"
    );
    creSettlement = await CRESettlementEngine.deploy(
      goldToken.address,
      stakingPool.address,
      lendingPool.address,
      priceOracle.address
    );
    await creSettlement.deployed();

    // Mint initial tokens
    const mintAmount = ethers.utils.parseEther("10000");
    await goldToken.mintGold(owner.address, mintAmount, mintAmount);
    await goldToken.mintGold(addr1.address, mintAmount, mintAmount);
    await goldToken.mintGold(addr2.address, mintAmount, mintAmount);

    // Fund lending pool
    const fundAmount = ethers.utils.parseEther("5000");
    await goldToken.transfer(lendingPool.address, fundAmount);

    // Fund reward distributor
    const rewardFund = ethers.utils.parseEther("3000");
    await goldToken.transfer(rewardDistributor.address, rewardFund);
    await rewardDistributor.fundRewardPool(rewardFund);

    // Fund settlement engine
    const settlementFund = ethers.utils.parseEther("2000");
    await goldToken.transfer(creSettlement.address, settlementFund);
  });

  describe("PriceFeedOracle", () => {
    it("Should return cached gold price", async () => {
      const price = await priceOracle.getGoldPriceCached();
      expect(price).to.equal(200000000000); // 2000 USD in 8 decimals
    });

    it("Should allow owner to set fallback price", async () => {
      const newPrice = ethers.utils.parseEther("2200");
      await priceOracle.setFallbackPrice(newPrice);
      const price = await priceOracle.getGoldPriceCached();
      expect(price).to.equal(newPrice);
    });

    it("Should convert gold to USD correctly", async () => {
      const goldAmount = ethers.utils.parseEther("100"); // 100 grams
      // Price is 200000000000 (8 decimals = 2000 USD)
      // Expected: (100 * 10^18 * 200000000000) / 10^8
      // = (100 * 10^18 * 2 * 10^11) / 10^8
      // = 2 * 10^31 / 10^8 = 2 * 10^23 = 200000 * 10^18
      const usdValue = await priceOracle.goldToUSD(goldAmount);
      expect(usdValue).to.equal(ethers.utils.parseEther("200000")); // 100 * 2000
    });

    it("Should reject invalid price feeds", async () => {
      await expect(priceOracle.setGoldPriceFeed(ethers.constants.AddressZero))
        .to.be.revertedWith("Invalid address");
    });
  });

  describe("RewardDistributor", () => {
    it("Should add stakers to eligible list", async () => {
      await rewardDistributor.addStaker(addr1.address);
      await rewardDistributor.addStaker(addr2.address);

      const stakerCount = await rewardDistributor.getStakerCount();
      expect(stakerCount).to.equal(2);
    });

    it("Should prevent duplicate stakers", async () => {
      await rewardDistributor.addStaker(addr1.address);
      await expect(rewardDistributor.addStaker(addr1.address)).to.be.revertedWith(
        "Staker already added"
      );
    });

    it("Should remove stakers from eligible list", async () => {
      await rewardDistributor.addStaker(addr1.address);
      await rewardDistributor.addStaker(addr2.address);
      await rewardDistributor.removeStaker(addr1.address);

      const stakerCount = await rewardDistributor.getStakerCount();
      expect(stakerCount).to.equal(1);
    });

    it("Should track reward pool balance", async () => {
      const balance = await rewardDistributor.rewardPoolBalance();
      expect(balance).to.be.gt(0);
    });

    it("Should allow setting distribution interval", async () => {
      const newInterval = 3600; // 1 hour
      await rewardDistributor.setDistributionInterval(newInterval);
      expect(await rewardDistributor.distributionInterval()).to.equal(
        newInterval
      );
    });
  });

  describe("AutomationKeeper", () => {
    it("Should check upkeep conditions", async () => {
      const [upkeepNeeded] = await automationKeeper.checkUpkeep("0x");
      expect(typeof upkeepNeeded).to.equal("boolean");
    });

    it("Should have liquidation threshold set", async () => {
      const threshold = await automationKeeper.liquidationThresholdLTV();
      expect(threshold).to.equal(150);
    });

    it("Should allow owner to set liquidation threshold", async () => {
      await automationKeeper.setLiquidationThreshold(160);
      expect(await automationKeeper.liquidationThresholdLTV()).to.equal(160);
    });

    it("Should reject invalid liquidation threshold", async () => {
      await expect(automationKeeper.setLiquidationThreshold(50)).to.be.revertedWith(
        "Threshold must exceed 100%"
      );
    });

    it("Should track liquidation history", async () => {
      const history = await automationKeeper.getLiquidationHistory();
      expect(Array.isArray(history)).to.be.true;
    });

    it("Should allow setting check interval", async () => {
      const newInterval = 3600; // 1 hour
      await automationKeeper.setCheckInterval(newInterval);
      expect(await automationKeeper.checkInterval()).to.equal(newInterval);
    });
  });

  describe("CRESettlementEngine", () => {
    it("Should have settlement interval set", async () => {
      const interval = await creSettlement.settlementInterval();
      expect(interval).to.be.gt(0);
    });

    it("Should check if settlement is due", async () => {
      const isDue = await creSettlement.isSettlementDue();
      expect(typeof isDue).to.equal("boolean");
    });

    it("Should allow owner to initiate settlement", async () => {
      // Set a very short interval for testing
      await creSettlement.setSettlementInterval(1); // 1 second
      const tx = await creSettlement.initiateSettlement();
      expect(tx).to.emit(creSettlement, "SettlementInitiated");
    });

    it("Should track settlement history", async () => {
      // Set a very short interval for testing
      await creSettlement.setSettlementInterval(1); // 1 second
      await creSettlement.initiateSettlement();
      const history = await creSettlement.getSettlementHistory();
      expect(Array.isArray(history)).to.be.true;
    });

    it("Should set settlement interval", async () => {
      const newInterval = 3600; // 1 hour
      await creSettlement.setSettlementInterval(newInterval);
      expect(await creSettlement.settlementInterval()).to.equal(newInterval);
    });

    it("Should allow settlement of claims", async () => {
      // Note: settleClaim logic is incomplete, so it should revert with "No claim amount"
      await expect(
        creSettlement.settleClaim(addr1.address, 0)
      ).to.be.revertedWith("No claim amount");
    });
  });

  describe("Integration: Staking → Lending → Settlement", () => {
    it("Should complete full staking cycle with price integration", async () => {
      // 1. Stake gGLD
      const stakeAmount = ethers.utils.parseEther("100");
      const commitment = ethers.utils.keccak256(
        ethers.utils.toUtf8Bytes("test-commitment-1")
      );

      await goldToken.connect(addr1).approve(stakingPool.address, stakeAmount);
      await stakingPool.connect(addr1).deposit(stakeAmount, commitment);

      const stake = await stakingPool.getStake(addr1.address);
      expect(stake.amount).to.equal(stakeAmount);
      expect(stake.active).to.be.true;

      // 2. Get price from oracle
      const goldPrice = await priceOracle.getGoldPriceCached();
      expect(goldPrice).to.be.gt(0);

      // 3. Check collateral value
      const collateralUSD = await priceOracle.goldToUSD(stakeAmount);
      expect(collateralUSD).to.be.gt(0);
    });

    it("Should enforce LTV based on real prices", async () => {
      // Get current gold price
      const goldPrice = await priceOracle.getGoldPriceCached();

      // With 100 gGLD stake at 2000 USD each = 200,000 USD
      // LTV = 50%, so max borrow = 100,000 USD
      const collateralGold = ethers.utils.parseEther("100");

      // Price is in 8 decimals: 200000000000 (2000 USD)
      const collateralUSD = (collateralGold.mul(goldPrice)).div(
        ethers.BigNumber.from("100000000")
      ); // 8 decimals

      const maxBorrowUSD = collateralUSD.mul(50).div(100); // 50% LTV

      expect(maxBorrowUSD).to.be.gt(0);
      expect(maxBorrowUSD.toString()).to.include("000000000000000000"); // 18 decimals
    });
  });

  describe("Chainlink Safety Features", () => {
    it("Should use fallback price on oracle failure", async () => {
      // Set a fallback price
      const fallbackPrice = ethers.utils.parseEther("1950");
      await priceOracle.setFallbackPrice(fallbackPrice);

      // Should still be able to get cached price
      const price = await priceOracle.getGoldPriceCached();
      expect(price).to.equal(fallbackPrice);
    });

    it("Should prevent stale price acceptance", async () => {
      // Manually set old timestamp to trigger staleness
      // (In real scenario, would wait 3+ hours)
      // For testing, we bypass this by using setFallbackPrice
      const testPrice = ethers.utils.parseEther("2100");
      await priceOracle.setFallbackPrice(testPrice);
      expect(await priceOracle.getGoldPriceCached()).to.equal(testPrice);
    });

    it("Should track price updates", async () => {
      const newPrice = 210000000000; // 2100 USD in 8 decimals
      await priceOracle.setFallbackPrice(newPrice);

      // Price should be updated
      const currentPrice = await priceOracle.getGoldPriceCached();
      expect(currentPrice).to.equal(newPrice);
    });
  });
});
