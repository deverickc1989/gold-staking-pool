import React, { useState, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatGold } from '../config/contracts';

const Rewards: React.FC = () => {
  const { contracts, account } = useWeb3();
  const [pendingRewards, setPendingRewards] = useState<string>('0');
  const [totalRewards, setTotalRewards] = useState<string>('0');
  const [userStake, setUserStake] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [rewardHistory, setRewardHistory] = useState<any[]>([]);

  useEffect(() => {
    const loadRewardsData = async () => {
      if (!contracts.rewardDistributor || !contracts.stakingPool || !account) return;

      try {
        // Get user stake info
        const stake = await contracts.stakingPool.getStake(account);
        setUserStake(stake);

        // Calculate pending rewards (simplified for demo)
        if (stake.active) {
          const stakeTime = Date.now() / 1000 - stake.timestamp; // Approximate
          const apr = 1000; // 10% APR in basis points
          const rewards = (parseFloat(formatGold(stake.amount)) * apr * stakeTime) / (365 * 24 * 3600 * 10000);
          setPendingRewards(rewards.toFixed(4));
        }

        // Mock reward history
        setRewardHistory([
          { amount: '1.25', date: '2024-02-10', txHash: '0x...' },
          { amount: '0.85', date: '2024-02-03', txHash: '0x...' },
          { amount: '1.42', date: '2024-01-27', txHash: '0x...' },
        ]);

      } catch (error) {
        console.error('Error loading rewards data:', error);
      }
    };

    loadRewardsData();
  }, [contracts, account]);

  const handleClaimRewards = async () => {
    if (!contracts.rewardDistributor) return;

    setLoading(true);
    try {
      // This would claim rewards from the reward distributor
      // For demo purposes, we'll simulate the claim
      alert('Reward claim functionality would be implemented here!');

      // Reset pending rewards
      setPendingRewards('0');

    } catch (error: any) {
      console.error('Claim error:', error);
      alert(`Claim failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-green-400 mb-4">
          Staking Rewards
        </h1>
        <p className="text-gray-300">
          Claim your earned rewards from staking gold tokens with VRF-powered fair distribution.
        </p>
      </div>

      {/* Rewards Overview */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Your Rewards</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Pending Rewards</p>
            <p className="text-2xl font-bold text-green-400">
              {pendingRewards} gGLD
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Total Claimed</p>
            <p className="text-2xl font-bold text-white">
              {totalRewards} gGLD
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Current APR</p>
            <p className="text-2xl font-bold text-yellow-400">10%</p>
          </div>
        </div>
      </div>

      {/* Claim Section */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Claim Rewards</h2>

        {parseFloat(pendingRewards) > 0 ? (
          <div className="space-y-4">
            <div className="bg-green-900 border border-green-700 rounded-md p-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-green-400 font-medium">Available to Claim</p>
                  <p className="text-2xl font-bold text-white">{pendingRewards} gGLD</p>
                </div>
                <button
                  onClick={handleClaimRewards}
                  disabled={loading}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-2 px-6 rounded-md transition-colors"
                >
                  {loading ? 'Claiming...' : 'Claim Rewards'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">🎁</div>
            <p className="text-gray-400">No pending rewards available</p>
            <p className="text-sm text-gray-500 mt-2">
              Stake tokens to start earning rewards
            </p>
          </div>
        )}
      </div>

      {/* Reward History */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Reward History</h2>

        {rewardHistory.length > 0 ? (
          <div className="space-y-3">
            {rewardHistory.map((reward, index) => (
              <div key={index} className="flex justify-between items-center bg-gray-700 rounded-md p-4">
                <div>
                  <p className="text-white font-medium">{reward.amount} gGLD</p>
                  <p className="text-gray-400 text-sm">{reward.date}</p>
                </div>
                <a
                  href={`https://etherscan.io/tx/${reward.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:text-blue-300 text-sm"
                >
                  View TX →
                </a>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-400">No reward history yet</p>
          </div>
        )}
      </div>

      {/* How Rewards Work */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">How Rewards Work</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-medium text-white mb-2">🎲 VRF-Powered Selection</h3>
            <p className="text-gray-300 text-sm">
              Chainlink VRF ensures fair and unpredictable reward distribution
              among all stakers, preventing manipulation.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">⏰ Time-Based Rewards</h3>
            <p className="text-gray-300 text-sm">
              Rewards accumulate over time based on your stake amount and the
              current APR, calculated continuously.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">🔄 Automated Distribution</h3>
            <p className="text-gray-300 text-sm">
              Chainlink Automation handles reward distribution on a regular
              schedule, ensuring timely payouts.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">📊 Transparent Tracking</h3>
            <p className="text-gray-300 text-sm">
              All reward calculations and distributions are recorded on-chain
              for complete transparency.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Rewards;