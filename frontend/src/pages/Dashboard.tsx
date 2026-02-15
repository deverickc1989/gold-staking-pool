import React, { useState, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatGold, formatUSD } from '../config/contracts';

const Dashboard: React.FC = () => {
  const { contracts, account } = useWeb3();
  const [goldPrice, setGoldPrice] = useState<string>('0');
  const [userBalance, setUserBalance] = useState<string>('0');
  const [totalStaked, setTotalStaked] = useState<string>('0');
  const [userStake, setUserStake] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      if (!contracts.priceOracle || !contracts.goldToken || !contracts.stakingPool || !account) {
        setLoading(false);
        return;
      }

      try {
        // Get gold price
        const price = await contracts.priceOracle.getGoldPriceCached();
        setGoldPrice(price.toString());

        // Get user balance
        const balance = await contracts.goldToken.balanceOf(account);
        setUserBalance(balance.toString());

        // Get user stake
        const stake = await contracts.stakingPool.getStake(account);
        setUserStake(stake);

        // Get total staked (this might need a different method)
        // For now, we'll show user stake as example

        setLoading(false);
      } catch (error) {
        console.error('Error loading dashboard data:', error);
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [contracts, account]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-400"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-yellow-400 mb-4">
          Gold Staking & Lending Pool
        </h1>
        <p className="text-xl text-gray-300 max-w-3xl mx-auto">
          Earn rewards by staking gold-backed tokens with zk-proof privacy,
          or borrow against your collateral with Chainlink-powered price feeds.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Gold Price</p>
              <p className="text-2xl font-bold text-yellow-400">
                ${formatUSD(goldPrice)}
              </p>
            </div>
            <div className="text-3xl">📈</div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Your Balance</p>
              <p className="text-2xl font-bold text-white">
                {formatGold(userBalance)} gGLD
              </p>
            </div>
            <div className="text-3xl">💰</div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Your Stake</p>
              <p className="text-2xl font-bold text-green-400">
                {userStake?.active ? `${formatGold(userStake.amount)} gGLD` : 'No stake'}
              </p>
            </div>
            <div className="text-3xl">🔒</div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">LTV Ratio</p>
              <p className="text-2xl font-bold text-blue-400">
                50%
              </p>
            </div>
            <div className="text-3xl">📊</div>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-2xl mb-4">🔐</div>
          <h3 className="text-xl font-bold text-white mb-2">zk-Proof Privacy</h3>
          <p className="text-gray-300">
            Stake amounts are protected with zero-knowledge proofs, ensuring
            complete privacy while maintaining system integrity.
          </p>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-2xl mb-4">⛓️</div>
          <h3 className="text-xl font-bold text-white mb-2">Chainlink Integration</h3>
          <p className="text-gray-300">
            Real-time gold price feeds, automated liquidations, and decentralized
            settlement orchestration powered by Chainlink.
          </p>
        </div>

        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <div className="text-2xl mb-4">🏆</div>
          <h3 className="text-xl font-bold text-white mb-2">Reward System</h3>
          <p className="text-gray-300">
            Earn competitive yields on your staked gold tokens with VRF-powered
            fair reward distribution.
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h3 className="text-xl font-bold text-white mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <a
            href="/staking"
            className="bg-yellow-600 hover:bg-yellow-700 text-white font-medium py-3 px-4 rounded-md text-center transition-colors"
          >
            Start Staking
          </a>
          <a
            href="/lending"
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-md text-center transition-colors"
          >
            Borrow Assets
          </a>
          <a
            href="/rewards"
            className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-md text-center transition-colors"
          >
            Claim Rewards
          </a>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;