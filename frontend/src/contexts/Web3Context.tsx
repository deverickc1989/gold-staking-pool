import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ethers } from 'ethers';
import { getContract } from '../config/contracts';

interface Web3ContextType {
  provider: ethers.BrowserProvider | null;
  signer: ethers.Signer | null;
  account: string | null;
  chainId: number | null;
  isConnected: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  switchNetwork: (chainId: number) => Promise<void>;
  contracts: {
    goldToken: ethers.Contract | null;
    priceOracle: ethers.Contract | null;
    stakingPool: ethers.Contract | null;
    lendingPool: ethers.Contract | null;
    rewardDistributor: ethers.Contract | null;
    automationKeeper: ethers.Contract | null;
    creSettlement: ethers.Contract | null;
  };
}

const Web3Context = createContext<Web3ContextType | undefined>(undefined);

interface Web3ProviderProps {
  children: ReactNode;
}

export const Web3Provider: React.FC<Web3ProviderProps> = ({ children }) => {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const [contracts, setContracts] = useState<{
    goldToken: ethers.Contract | null;
    priceOracle: ethers.Contract | null;
    stakingPool: ethers.Contract | null;
    lendingPool: ethers.Contract | null;
    rewardDistributor: ethers.Contract | null;
    automationKeeper: ethers.Contract | null;
    creSettlement: ethers.Contract | null;
  }>({
    goldToken: null,
    priceOracle: null,
    stakingPool: null,
    lendingPool: null,
    rewardDistributor: null,
    automationKeeper: null,
    creSettlement: null,
  });

  const connectWallet = async () => {
    console.log('connectWallet called');
    console.log('window.ethereum:', window.ethereum);
    console.log('typeof window.ethereum:', typeof window.ethereum);

    // Check for multiple wallet extensions
    if (window.ethereum && window.ethereum.providers) {
      console.log('Multiple providers found:', window.ethereum.providers.length);
      // Use the first provider (usually MetaMask)
      window.ethereum = window.ethereum.providers[0];
      console.log('Using first provider');
    }

    if (!window.ethereum) {
      console.log('No window.ethereum found');
      alert('Please install MetaMask or another Web3 wallet. You can download MetaMask from https://metamask.io/');
      return;
    }

    console.log('window.ethereum found, proceeding...');

    // Check if MetaMask is unlocked
    try {
      console.log('Checking if wallet is unlocked...');
      await window.ethereum._metamask.isUnlocked();
      console.log('Wallet appears to be unlocked');
    } catch (unlockError) {
      console.log('Wallet might be locked or unavailable:', unlockError);
    }

    try {
      console.log('Requesting accounts...');
      const web3Provider = new ethers.BrowserProvider(window.ethereum);

      // Check current network
      const network = await web3Provider.getNetwork();
      const expectedChainId = 31337;

      console.log('Current network:', network.chainId, 'Expected:', expectedChainId);

      if (Number(network.chainId) !== expectedChainId) {
        console.log('Network mismatch, attempting to switch...');
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: `0x${expectedChainId.toString(16)}` }],
          });
          console.log('Successfully switched to network');
          alert('Switched to localhost network. Please click "Connect Wallet" again.');
          return;
        } catch (switchError: any) {
          console.log('Switch network error:', switchError);
          // This error code indicates that the chain has not been added to MetaMask
          if (switchError.code === 4902) {
            console.log('Network not found, attempting to add it...');
            try {
              await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                  chainId: `0x${expectedChainId.toString(16)}`,
                  chainName: 'Hardhat',
                  rpcUrls: ['http://127.0.0.1:8545'],
                  nativeCurrency: {
                    name: 'Hardhat',
                    symbol: 'HARDHAT',
                    decimals: 18,
                  },
                  blockExplorerUrls: [],
                }],
              });
              console.log('Successfully added network');
              alert('Localhost network added to MetaMask. Please click "Connect Wallet" again.');
              return;
            } catch (addError) {
              console.error('Error adding network:', addError);
              alert('Failed to add localhost network to MetaMask. Please add it manually.');
              return;
            }
          } else {
            console.error('Error switching network:', switchError);
            alert('Failed to switch to localhost network. Please switch manually in MetaMask.');
            return;
          }
        }
      }

      // If we get here, we're on the right network
      console.log('Requesting accounts using send method...');
      try {
        // Try the older send method first
        const accounts = await window.ethereum.send('eth_requestAccounts');
        console.log('Accounts from send method:', accounts);
      } catch (sendError) {
        console.log('Send method failed, trying request method...');
        try {
          // Fall back to request method
          await window.ethereum.request({ method: 'eth_requestAccounts' });
          console.log('Request method succeeded');
        } catch (requestError) {
          console.error('Both send and request methods failed:', requestError);
          alert('Failed to connect wallet. Please try refreshing the page and ensuring MetaMask is unlocked.');
          return;
        }
      }

      console.log('Getting signer...');
      const web3Signer = await web3Provider.getSigner();
      const userAddress = await web3Signer.getAddress();

      console.log('User address:', userAddress);

      console.log('Setting state...');
      setProvider(web3Provider);
      setSigner(web3Signer);
      setAccount(userAddress);
      setChainId(Number(network.chainId));
      setIsConnected(true);

      // Initialize contracts
      console.log('Initializing contracts...');
      try {
        const contractInstances: any = {};

        // Only initialize contracts that have valid addresses
        const contractNames = ['GoldToken', 'PriceFeedOracle', 'ZKVerifier', 'StakingPool', 'LendingPool', 'RewardDistributor', 'AutomationKeeper', 'CRESettlementEngine'];

        for (const contractName of contractNames) {
          try {
            const contract = getContract(contractName, web3Signer);
            contractInstances[contractName.toLowerCase()] = contract;
            console.log(`${contractName} initialized`);
          } catch (error) {
            console.warn(`Failed to initialize ${contractName}:`, error);
            contractInstances[contractName.toLowerCase()] = null;
          }
        }

        setContracts(contractInstances);
        console.log('Contracts initialization completed');
        console.log('Wallet connected successfully');
      } catch (contractError) {
        console.error('Error initializing contracts:', contractError);
        alert('Wallet connected but some contracts failed to initialize. The app may have limited functionality.');
        // Still set connected state even if some contracts fail
      }

    } catch (error) {
      console.error('Error connecting wallet:', error);
      alert('Failed to connect wallet. Please make sure MetaMask is unlocked and try again.');
    }
  };

  const disconnectWallet = () => {
    setProvider(null);
    setSigner(null);
    setAccount(null);
    setChainId(null);
    setIsConnected(false);
    setContracts({
      goldToken: null,
      priceOracle: null,
      stakingPool: null,
      lendingPool: null,
      rewardDistributor: null,
      automationKeeper: null,
      creSettlement: null,
    });
  };

  const switchNetwork = async (targetChainId: number) => {
    if (!window.ethereum) return;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: `0x${targetChainId.toString(16)}` }],
      });
    } catch (error: any) {
      if (error.code === 4902) {
        // Network not added to wallet
        alert('Please add the network to your wallet manually');
      } else {
        console.error('Error switching network:', error);
      }
    }
  };

  useEffect(() => {
    // Check if wallet is already connected
    const checkConnection = async () => {
      if (window.ethereum) {
        const web3Provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await web3Provider.listAccounts();

        if (accounts.length > 0) {
          const web3Signer = await web3Provider.getSigner();
          const network = await web3Provider.getNetwork();

          setProvider(web3Provider);
          setSigner(web3Signer);
          const address = await web3Signer.getAddress();
          setAccount(address);
          setChainId(Number(network.chainId));
          setIsConnected(true);
        }
      }
    };

    checkConnection();

    // Listen for account changes
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        } else {
          disconnectWallet();
        }
      });

      window.ethereum.on('chainChanged', (chainId: string) => {
        setChainId(parseInt(chainId, 16));
        window.location.reload();
      });
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeListener('accountsChanged', () => {});
        window.ethereum.removeListener('chainChanged', () => {});
      }
    };
  }, []);

  const value: Web3ContextType = {
    provider,
    signer,
    account,
    chainId,
    isConnected,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    contracts,
  };

  return (
    <Web3Context.Provider value={value}>
      {children}
    </Web3Context.Provider>
  );
};

export const useWeb3 = () => {
  const context = useContext(Web3Context);
  if (context === undefined) {
    throw new Error('useWeb3 must be used within a Web3Provider');
  }
  return context;
};

// Extend window.ethereum type
declare global {
  interface Window {
    ethereum?: any;
  }
}