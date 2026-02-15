import { expect } from "chai";
import hardhat from "hardhat";

const { ethers } = hardhat;

describe("GoldToken", () => {
  let goldToken;
  let owner, addr1, addr2;

  beforeEach(async () => {
    [owner, addr1, addr2] = await ethers.getSigners();
    const GoldToken = await ethers.getContractFactory("GoldToken");
    const initialReserve = ethers.utils.parseEther("10000");
    goldToken = await GoldToken.deploy("Gold Token", "gGLD", initialReserve);
    await goldToken.deployed();
  });

  it("Should deploy with correct name and symbol", async () => {
    expect(await goldToken.name()).to.equal("Gold Token");
    expect(await goldToken.symbol()).to.equal("gGLD");
  });

  it("Should have 18 decimals", async () => {
    expect(await goldToken.decimals()).to.equal(18);
  });

  it("Should mint tokens correctly", async () => {
    const amount = ethers.utils.parseEther("100");
    await goldToken.mintGold(addr1.address, amount, amount);
    expect(await goldToken.balanceOf(addr1.address)).to.equal(amount);
    expect(await goldToken.totalGoldReserve()).to.equal(
      ethers.utils.parseEther("10100")
    );
  });

  it("Should burn tokens correctly", async () => {
    const amount = ethers.utils.parseEther("100");
    await goldToken.mintGold(addr1.address, amount, amount);
    await goldToken.connect(addr1).burnGold(amount);
    expect(await goldToken.balanceOf(addr1.address)).to.equal(0);
  });

  it("Should pause and unpause transfers", async () => {
    const amount = ethers.utils.parseEther("100");
    await goldToken.mintGold(addr1.address, amount, amount);
    await goldToken.pause();

    await expect(
      goldToken.connect(addr1).transfer(addr2.address, amount)
    ).to.be.revertedWith("Pausable: paused");

    await goldToken.unpause();
    await goldToken.connect(addr1).transfer(addr2.address, amount);
    expect(await goldToken.balanceOf(addr2.address)).to.equal(amount);
  });
});

describe("StakingPool", () => {
  let goldToken, zkVerifier, stakingPool;
  let owner, addr1, addr2;

  beforeEach(async () => {
    [owner, addr1, addr2] = await ethers.getSigners();

    const GoldToken = await ethers.getContractFactory("GoldToken");
    const initialReserve = ethers.utils.parseEther("10000");
    goldToken = await GoldToken.deploy("Gold Token", "gGLD", initialReserve);
    await goldToken.deployed();

    const ZKVerifier = await ethers.getContractFactory("ZKVerifier");
    zkVerifier = await ZKVerifier.deploy();
    await zkVerifier.deployed();

    const StakingPool = await ethers.getContractFactory("StakingPool");
    const apr = 1000; // 10% APR
    stakingPool = await StakingPool.deploy(
      goldToken.address,
      zkVerifier.address,
      apr
    );
    await stakingPool.deployed();

    // Mint tokens to addr1
    const amount = ethers.utils.parseEther("1000");
    await goldToken.mintGold(addr1.address, amount, amount);
    await goldToken.connect(addr1).approve(stakingPool.address, amount);
  });

  it("Should allow users to stake gGLD", async () => {
    const stakeAmount = ethers.utils.parseEther("100");
    const commitmentHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("test-commitment")
    );

    await stakingPool
      .connect(addr1)
      .deposit(stakeAmount, commitmentHash);

    const stake = await stakingPool.getStake(addr1.address);
    expect(stake.amount).to.equal(stakeAmount);
    expect(stake.active).to.be.true;
  });

  it("Should calculate rewards correctly", async () => {
    const stakeAmount = ethers.utils.parseEther("100");
    const commitmentHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("test-commitment")
    );

    await stakingPool
      .connect(addr1)
      .deposit(stakeAmount, commitmentHash);

    // Fast-forward 365 days
    await ethers.provider.send("hardhat_mine", ["0x15180"]); // ~365 days in blocks

    const reward = await stakingPool.calculateReward(addr1.address);
    expect(reward).to.be.gt(0);
  });

  it("Should prevent duplicate commitments", async () => {
    const stakeAmount = ethers.utils.parseEther("100");
    const commitmentHash = ethers.utils.keccak256(
      ethers.utils.toUtf8Bytes("test-commitment")
    );

    await stakingPool
      .connect(addr1)
      .deposit(stakeAmount, commitmentHash);

    // Mint more to addr1
    const amount = ethers.utils.parseEther("500");
    await goldToken.mintGold(addr1.address, amount, amount);
    await goldToken
      .connect(addr1)
      .approve(stakingPool.address, amount);

    // Try to use same commitment again
    await expect(
      stakingPool
        .connect(addr1)
        .deposit(stakeAmount, commitmentHash)
    ).to.be.revertedWith("Commitment already used");
  });
});

describe("LendingPool", () => {
  let goldToken, zkVerifier, lendingPool;
  let owner, addr1;

  beforeEach(async () => {
    [owner, addr1] = await ethers.getSigners();

    const GoldToken = await ethers.getContractFactory("GoldToken");
    const initialReserve = ethers.utils.parseEther("10000");
    goldToken = await GoldToken.deploy("Gold Token", "gGLD", initialReserve);
    await goldToken.deployed();

    const ZKVerifier = await ethers.getContractFactory("ZKVerifier");
    zkVerifier = await ZKVerifier.deploy();
    await zkVerifier.deployed();

    const PriceFeedOracle = await ethers.getContractFactory("PriceFeedOracle");
    const priceOracle = await PriceFeedOracle.deploy(
      ethers.constants.AddressZero,
      ethers.constants.AddressZero
    );
    await priceOracle.deployed();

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

    // Fund lending pool
    const fundAmount = ethers.utils.parseEther("5000");
    await goldToken.mintGold(lendingPool.address, fundAmount, fundAmount);
  });

  it("Should set LTV correctly", async () => {
    const newLTV = 60;
    await lendingPool.setLTV(newLTV);
    expect(await lendingPool.ltvPercentage()).to.equal(newLTV);
  });

  it("Should reject LTV > 100%", async () => {
    await expect(lendingPool.setLTV(101)).to.be.revertedWith(
      "LTV cannot exceed 100%"
    );
  });

  it("Should set interest rate", async () => {
    const newRate = 1000; // 10% APR
    await lendingPool.setInterestRate(newRate);
    expect(await lendingPool.interestRateAPR()).to.equal(newRate);
  });
});
