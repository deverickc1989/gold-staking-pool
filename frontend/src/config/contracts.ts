import { ethers } from 'ethers';

// Network configuration
export const NETWORKS = {
  localhost: {
    chainId: 31337,
    name: 'Localhost',
    rpcUrl: 'http://127.0.0.1:8545',
    blockExplorer: null,
  },
  sepolia: {
    chainId: 11155111,
    name: 'Sepolia',
    rpcUrl: 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY',
    blockExplorer: 'https://sepolia.etherscan.io',
  },
  mainnet: {
    chainId: 1,
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
    blockExplorer: 'https://etherscan.io',
  },
};

// Contract addresses (update these after deployment)
export const CONTRACT_ADDRESSES = {
  localhost: {
    GoldToken: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
    PriceFeedOracle: '0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0',
    ZKVerifier: '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512',
    StakingPool: '0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9',
    LendingPool: '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
    RewardDistributor: '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707', // Need to deploy
    AutomationKeeper: '0x0165878A594ca255338adfa4d48449f69242Eb8F', // Need to deploy
    CRESettlementEngine: '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853', // Need to deploy
  },
  sepolia: {
    // Update with deployed addresses
    GoldToken: '',
    PriceFeedOracle: '',
    ZKVerifier: '',
    StakingPool: '',
    LendingPool: '',
    RewardDistributor: '',
    AutomationKeeper: '',
    CRESettlementEngine: '',
  },
};

// Contract ABIs
const GoldTokenABI = require('../contracts/GoldToken.json');
const PriceFeedOracleABI = require('../contracts/PriceFeedOracle.json');
const ZKVerifierABI = require('../contracts/IZKVerifier.json');
const StakingPoolABI = require('../contracts/StakingPool.json');
const LendingPoolABI = require('../contracts/LendingPool.json');
const RewardDistributorABI = require('../contracts/RewardDistributor.json');
const AutomationKeeperABI = require('../contracts/AutomationKeeper.json');
const CRESettlementEngineABI = require('../contracts/CRESettlementEngine.json');

export const CONTRACT_ABIS = {
  GoldToken: GoldTokenABI.abi,
  PriceFeedOracle: PriceFeedOracleABI.abi,
  ZKVerifier: ZKVerifierABI.abi,
  StakingPool: StakingPoolABI.abi,
  LendingPool: LendingPoolABI.abi,
  RewardDistributor: RewardDistributorABI.abi,
  AutomationKeeper: AutomationKeeperABI.abi,
  CRESettlementEngine: CRESettlementEngineABI.abi,
};

// Utility functions
export const getContract = (contractName: string, signerOrProvider: any) => {
  const network = process.env.REACT_APP_NETWORK || 'localhost';
  const address = CONTRACT_ADDRESSES[network as keyof typeof CONTRACT_ADDRESSES]?.[contractName as keyof typeof CONTRACT_ADDRESSES.localhost];

  if (!address) {
    throw new Error(`Contract ${contractName} not found for network ${network}`);
  }

  const abi = CONTRACT_ABIS[contractName as keyof typeof CONTRACT_ABIS];
  return new ethers.Contract(address, abi, signerOrProvider);
};

export const formatGold = (amount: string | bigint) => {
  return ethers.formatEther(amount);
};

export const parseGold = (amount: string) => {
  return ethers.parseEther(amount);
};

export const formatUSD = (amount: string | bigint) => {
  return `$${ethers.formatEther(amount)}`;
};