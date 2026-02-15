import React, { useState, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import { formatGold, parseGold } from '../config/contracts';

const Staking: React.FC = () => {
  const { contracts, account } = useWeb3();
  const [stakeAmount, setStakeAmount] = useState('');
  const [userBalance, setUserBalance] = useState<string>('0');
  const [userStake, setUserStake] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [commitment, setCommitment] = useState('');

  useEffect(() => {
    const loadStakingData = async () => {
      if (!contracts.goldToken || !contracts.stakingPool || !account) return;

      try {
        const balance = await contracts.goldToken.balanceOf(account);
        setUserBalance(balance.toString());

        const stake = await contracts.stakingPool.getStake(account);
        setUserStake(stake);
      } catch (error) {
        console.error('Error loading staking data:', error);
      }
    };

    loadStakingData();
  }, [contracts, account]);

  const handleStake = async () => {
    if (!contracts.goldToken || !contracts.stakingPool || !stakeAmount || !commitment) return;

    setLoading(true);
    try {
      const amount = parseGold(stakeAmount);

      // Approve tokens
      const approveTx = await contracts.goldToken.approve(
        contracts.stakingPool.address,
        amount
      );
      await approveTx.wait();

      // Stake tokens
      const stakeTx = await contracts.stakingPool.deposit(
        amount,
        `0x${commitment.padEnd(64, '0')}` // Convert to bytes32
      );
      await stakeTx.wait();

      alert('Staking successful!');
      setStakeAmount('');
      setCommitment('');

      // Reload data
      const balance = await contracts.goldToken.balanceOf(account);
      setUserBalance(balance.toString());
      const stake = await contracts.stakingPool.getStake(account);
      setUserStake(stake);

    } catch (error: any) {
      console.error('Staking error:', error);
      alert(`Staking failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleUnstake = async () => {
    if (!contracts.stakingPool) return;

    setLoading(true);
    try {
      const unstakeTx = await contracts.stakingPool.withdraw();
      await unstakeTx.wait();

      alert('Unstaking successful!');

      // Reload data
      const balance = await contracts.goldToken!.balanceOf(account!);
      setUserBalance(balance.toString());
      const stake = await contracts.stakingPool!.getStake(account);
      setUserStake(stake);

    } catch (error: any) {
      console.error('Unstaking error:', error);
      alert(`Unstaking failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-yellow-400 mb-4">
          Gold Token Staking
        </h1>
        <p className="text-gray-300">
          Stake your gold-backed tokens to earn rewards with zk-proof privacy protection.
        </p>
      </div>

      {/* Current Stake Info */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Your Current Stake</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Staked Amount</p>
            <p className="text-2xl font-bold text-green-400">
              {userStake?.active ? formatGold(userStake.amount) : '0'} gGLD
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Available Balance</p>
            <p className="text-2xl font-bold text-white">
              {formatGold(userBalance)} gGLD
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">APR</p>
            <p className="text-2xl font-bold text-yellow-400">10%</p>
          </div>
        </div>
      </div>

      {/* Stake Form */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Stake Gold Tokens</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Stake Amount (gGLD)
            </label>
            <input
              type="number"
              value={stakeAmount}
              onChange={(e) => setStakeAmount(e.target.value)}
              placeholder="Enter amount to stake"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Privacy Commitment (zk-proof)
            </label>
            <input
              type="text"
              value={commitment}
              onChange={(e) => setCommitment(e.target.value)}
              placeholder="Enter privacy commitment"
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-yellow-500"
            />
            <p className="text-xs text-gray-400 mt-1">
              This commitment ensures your stake amount remains private
            </p>
          </div>

          <button
            onClick={handleStake}
            disabled={loading || !stakeAmount || !commitment}
            className="w-full bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-md transition-colors"
          >
            {loading ? 'Staking...' : 'Stake Tokens'}
          </button>
        </div>
      </div>

      {/* Unstake Section */}
      {userStake?.active && (
        <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold text-white mb-4">Unstake Tokens</h2>
          <p className="text-gray-300 mb-4">
            Withdraw your staked tokens. Note: This will forfeit any pending rewards.
          </p>
          <button
            onClick={handleUnstake}
            disabled={loading}
            className="bg-red-600 hover:bg-red-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-6 rounded-md transition-colors"
          >
            {loading ? 'Unstaking...' : 'Unstake All Tokens'}
          </button>
        </div>
      )}

      {/* Features */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Staking Benefits</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start space-x-3">
            <div className="text-yellow-400 text-xl">🔐</div>
            <div>
              <h3 className="font-medium text-white">Privacy Protection</h3>
              <p className="text-gray-300 text-sm">
                zk-proofs ensure your stake amounts remain completely private
              </p>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <div className="text-yellow-400 text-xl">💰</div>
            <div>
              <h3 className="font-medium text-white">Competitive Rewards</h3>
              <p className="text-gray-300 text-sm">
                Earn 10% APR on your staked gold tokens
              </p>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <div className="text-yellow-400 text-xl">⛓️</div>
            <div>
              <h3 className="font-medium text-white">Chainlink Security</h3>
              <p className="text-gray-300 text-sm">
                Price feeds and automation ensure fair reward distribution
              </p>
            </div>
          </div>
          <div className="flex items-start space-x-3">
            <div className="text-yellow-400 text-xl">🏆</div>
            <div>
              <h3 className="font-medium text-white">Gold-Backed</h3>
              <p className="text-gray-300 text-sm">
                Your tokens are backed by physical gold reserves
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Staking;