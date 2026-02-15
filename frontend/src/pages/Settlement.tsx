import React, { useState, useEffect } from 'react';
import { useWeb3 } from '../contexts/Web3Context';

const Settlement: React.FC = () => {
  const { contracts, account } = useWeb3();
  const [settlementCount, setSettlementCount] = useState<number>(0);
  const [isSettlementDue, setIsSettlementDue] = useState<boolean>(false);
  const [lastSettlementTime, setLastSettlementTime] = useState<number>(0);
  const [settlementInterval, setSettlementInterval] = useState<number>(86400); // 1 day
  const [settlementHistory, setSettlementHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadSettlementData = async () => {
      if (!contracts.creSettlement) return;

      try {
        const count = await contracts.creSettlement.getSettlementCount();
        setSettlementCount(count.toNumber());

        const due = await contracts.creSettlement.isSettlementDue();
        setIsSettlementDue(due);

        const lastTime = await contracts.creSettlement.lastSettlementTime();
        setLastSettlementTime(lastTime.toNumber());

        const interval = await contracts.creSettlement.settlementInterval();
        setSettlementInterval(interval.toNumber());

        // Load settlement history (simplified)
        const history = [];
        for (let i = Math.max(0, count - 5); i < count; i++) {
          try {
            const record = await contracts.creSettlement.settlementHistory(i);
            history.push({
              id: i,
              timestamp: record.timestamp.toNumber(),
              stakersCount: record.stakerCount.toNumber(),
              rewardsDistributed: record.rewardsDistributed.toString(),
            });
          } catch (error) {
            // Skip if record doesn't exist
          }
        }
        setSettlementHistory(history.reverse());

      } catch (error) {
        console.error('Error loading settlement data:', error);
      }
    };

    loadSettlementData();
  }, [contracts]);

  const handleInitiateSettlement = async () => {
    if (!contracts.creSettlement) return;

    setLoading(true);
    try {
      const tx = await contracts.creSettlement.initiateSettlement();
      await tx.wait();

      alert('Settlement initiated successfully!');

      // Reload data
      const count = await contracts.creSettlement.getSettlementCount();
      setSettlementCount(count.toNumber());

      const due = await contracts.creSettlement.isSettlementDue();
      setIsSettlementDue(due);

    } catch (error: any) {
      console.error('Settlement error:', error);
      alert(`Settlement failed: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const timeUntilNextSettlement = () => {
    const nextSettlement = lastSettlementTime + settlementInterval;
    const now = Math.floor(Date.now() / 1000);
    const timeLeft = nextSettlement - now;

    if (timeLeft <= 0) return 'Due now';

    const hours = Math.floor(timeLeft / 3600);
    const minutes = Math.floor((timeLeft % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-purple-400 mb-4">
          CRE Settlement Engine
        </h1>
        <p className="text-gray-300">
          Chainlink Runtime Environment orchestrates decentralized settlement
          and reward distribution.
        </p>
      </div>

      {/* Settlement Status */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Settlement Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-gray-400 text-sm">Total Settlements</p>
            <p className="text-2xl font-bold text-purple-400">{settlementCount}</p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Next Settlement</p>
            <p className="text-2xl font-bold text-white">{timeUntilNextSettlement()}</p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Settlement Interval</p>
            <p className="text-2xl font-bold text-blue-400">{settlementInterval / 3600}h</p>
          </div>
          <div className="text-center">
            <p className="text-gray-400 text-sm">Status</p>
            <p className={`text-2xl font-bold ${isSettlementDue ? 'text-green-400' : 'text-yellow-400'}`}>
              {isSettlementDue ? 'Ready' : 'Pending'}
            </p>
          </div>
        </div>
      </div>

      {/* Initiate Settlement */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Initiate Settlement</h2>

        {isSettlementDue ? (
          <div className="space-y-4">
            <div className="bg-green-900 border border-green-700 rounded-md p-4">
              <p className="text-green-400 font-medium mb-2">Settlement is due!</p>
              <p className="text-gray-300 text-sm">
                Process staking rewards, update loan positions, and distribute earnings.
              </p>
            </div>
            <button
              onClick={handleInitiateSettlement}
              disabled={loading}
              className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium py-3 px-4 rounded-md transition-colors"
            >
              {loading ? 'Processing Settlement...' : 'Initiate Settlement'}
            </button>
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">⏳</div>
            <p className="text-gray-400">Settlement not yet due</p>
            <p className="text-sm text-gray-500 mt-2">
              Next settlement in {timeUntilNextSettlement()}
            </p>
          </div>
        )}
      </div>

      {/* Settlement History */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">Settlement History</h2>

        {settlementHistory.length > 0 ? (
          <div className="space-y-3">
            {settlementHistory.map((settlement) => (
              <div key={settlement.id} className="bg-gray-700 rounded-md p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-white font-medium">
                      Settlement #{settlement.id}
                    </p>
                    <p className="text-gray-400 text-sm">
                      {formatTime(settlement.timestamp)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-purple-400 font-medium">
                      {settlement.rewardsDistributed} gGLD distributed
                    </p>
                    <p className="text-gray-400 text-sm">
                      {settlement.stakersCount} stakers
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-400">No settlement history yet</p>
          </div>
        )}
      </div>

      {/* CRE Features */}
      <div className="bg-gray-800 rounded-lg p-6 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-4">CRE Orchestration Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-medium text-white mb-2">🔄 Automated Processing</h3>
            <p className="text-gray-300 text-sm">
              Chainlink Automation triggers settlement processes on a regular
              schedule, ensuring consistent reward distribution.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">📊 Price Integration</h3>
            <p className="text-gray-300 text-sm">
              Real-time gold price feeds ensure accurate collateral valuations
              and liquidation triggers during settlement.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">⚖️ Fair Distribution</h3>
            <p className="text-gray-300 text-sm">
              VRF-powered random selection ensures fair reward distribution
              among all eligible stakers.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-white mb-2">🔐 Decentralized</h3>
            <p className="text-gray-300 text-sm">
              All settlement operations are performed by decentralized
              Chainlink oracles, removing single points of failure.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settlement;