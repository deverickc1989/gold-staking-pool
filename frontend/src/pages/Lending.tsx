import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { useWeb3 } from '../contexts/Web3Context';
import { formatGold, formatUSD } from '../config/contracts';

const Lending: React.FC = () => {
  const { contracts, account } = useWeb3();
  const [borrowAmount, setBorrowAmount] = useState('');
  const [collateralValue, setCollateralValue] = useState<string>('0');
  const [goldPrice, setGoldPrice] = useState<string>('0');
  const [ltv, setLtv] = useState<string>('50');
  const [interestRate, setInterestRate] = useState<string>('8');
  const [userStake, setUserStake] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadLendingData = async () => {
      if (!contracts.priceOracle || !contracts.lendingPool || !contracts.stakingPool || !account) return;

      try {
        // Get gold price
        const price = await contracts.priceOracle.getGoldPriceCached();
        setGoldPrice(price.toString());

        // Get user stake for collateral
        const stake = await contracts.stakingPool.getStake(account);
        setUserStake(stake);

        if (stake.active) {
          const collateralUSD = await contracts.priceOracle.goldToUSD(stake.amount);
          setCollateralValue(collateralUSD.toString());
        }

        // Get LTV and interest rate
        const ltvValue = await contracts.lendingPool.ltv();
        const interestValue = await contracts.lendingPool.interestRate();
        setLtv(ltvValue.toString());
        setInterestRate(interestValue.toString());

      } catch (error) {
        console.error('Error loading lending data:', error);
      }
    };

    loadLendingData();
  }, [contracts, account]);

  const calculateMaxBorrow = () => {
    const collateralUSD = parseFloat(formatUSD(collateralValue));
    const ltvPercent = parseFloat(ltv) / 100;
    return collateralUSD * ltvPercent;
  };

  const handleBorrow = async () => {
    if (!contracts.lendingPool || !borrowAmount) return;

    const maxBorrow = calculateMaxBorrow();
    const requestedBorrow = parseFloat(borrowAmount);

    if (requestedBorrow > maxBorrow) {
      alert(`Borrow amount exceeds maximum allowed: $${maxBorrow.toFixed(2)}`);
      return;
    }

    setLoading(true);
    try {
      // For demo purposes, we'll mint tokens to the lending pool first
      // In production, this would be funded by liquidity providers

      const borrowTx = await contracts.lendingPool.borrow(
        ethers.parseEther(borrowAmount)
      );
      await borrowTx.wait();

      alert('Borrow successful!');
      setBorrowAmount('');

    } catch (error: any) {
      console.error('Borrow error:', error);
      alert(`Borrow failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRepay = async () => {
    if (!contracts.lendingPool) return;

    setLoading(true);
    try {
      // This would repay the loan - implementation depends on contract
      alert('Repay functionality coming soon!');

    } catch (error: any) {
      console.error('Repay error:', error);
      alert(`Repay failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-blue-400 mb-4">
          Gold-Backed Lending
        </h1>
        <p className="text-gray-300">
          Borrow against your staked gold tokens with real-time price monitoring.
        </p>
      </div>

      {/* Collateral Info */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Your Collateral</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Staked Gold</p>
            <p className="text-2xl font-bold text-yellow-400">
              {userStake?.active ? formatGold(userStake.amount) : '0'} gGLD
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Collateral Value</p>
            <p className="text-2xl font-bold text-green-400">
              {formatUSD(collateralValue)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Gold Price</p>
            <p className="text-2xl font-bold text-white">
              ${formatUSD(goldPrice)}
            </p>
          </div>
        </div>
      </div>

      {/* Lending Terms */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Lending Terms</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Loan-to-Value (LTV)</p>
            <p className="text-2xl font-bold text-blue-400">{ltv}%</p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Interest Rate</p>
            <p className="text-2xl font-bold text-red-400">{Number(interestRate) / 100}% APR</p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Max Borrow</p>
            <p className="text-2xl font-bold text-green-400">
              ${calculateMaxBorrow().toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Borrow Form */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Borrow Against Collateral</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Borrow Amount (USD)
            </label>
            <input
              type="number"
              value={borrowAmount}
              onChange={(e) => setBorrowAmount(e.target.value)}
              placeholder={`Max: $${calculateMaxBorrow().toFixed(2)}`}
              className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="bg-gray-700 rounded-md p-4">
            <h3 className="font-medium text-white mb-2">Borrow Summary</h3>
            <div className="space-y-1 text-sm text-gray-300">
              <div className="flex justify-between">
                <span>Requested Amount:</span>
                <span>${borrowAmount || '0'}</span>
              </div>
              <div className="flex justify-between">
                <span>Interest Rate:</span>
                <span>{Number(interestRate) / 100}% APR</span>
              </div>
              <div className="flex justify-between">
                <span>Collateral Required:</span>
                <span>{borrowAmount ? (parseFloat(borrowAmount) / calculateMaxBorrow() * 100).toFixed(1) : '0'}%</span>
              </div>
            </div>
          </div>

          <button
            onClick={handleBorrow}
            disabled={loading || !borrowAmount || !userStake?.active}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-md transition-colors"
          >
            {loading ? 'Borrowing...' : 'Borrow Tokens'}
          </button>

          {!userStake?.active && (
            <p className="text-yellow-400 text-sm text-center">
              You need to stake tokens first to use them as collateral
            </p>
          )}
        </div>
      </div>

      {/* Repay Section */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Repay Loan</h2>
        <p className="text-gray-300 mb-4">
          Repay your outstanding loans to free up collateral.
        </p>
        <button
          onClick={handleRepay}
          className="bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-6 rounded-md transition-colors"
        >
          Repay Loan
        </button>
      </div>

      {/* Risk Warning */}
      <div className="bg-red-900 border border-red-700 rounded-lg p-6">
        <h2 className="text-xl font-bold text-white mb-4 flex items-center">
          <span className="text-2xl mr-2">⚠️</span>
          Risk Warning
        </h2>
        <div className="space-y-2 text-gray-300">
          <p>• Borrowing against gold collateral carries liquidation risk if gold prices fall</p>
          <p>• Maintain sufficient collateral to avoid automatic liquidation</p>
          <p>• Chainlink price feeds ensure fair and transparent liquidation triggers</p>
          <p>• Automated keepers monitor positions 24/7 for risk management</p>
        </div>
      </div>
    </div>
  );
};

export default Lending;