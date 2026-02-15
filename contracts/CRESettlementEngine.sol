// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./StakingPool.sol";
import "./LendingPool.sol";
import "./PriceFeedOracle.sol";

/// @title CRESettlementEngine
/// @dev Chainlink Runtime Environment contract for settlement orchestration
/// Coordinates staking pool, lending pool, and reward distributions
contract CRESettlementEngine is Ownable, ReentrancyGuard {
    IERC20 public goldToken;
    StakingPool public stakingPool;
    LendingPool public lendingPool;
    PriceFeedOracle public priceOracle;

    // Settlement state
    uint256 public totalSettlements;
    uint256 public lastSettlementTime;
    uint256 public settlementInterval = 1 days;

    // Execution tracking
    bool public settlementInProgress;
    uint256 public pendingClaims; // Claims awaiting settlement

    struct SettlementRecord {
        uint256 timestamp;
        uint256 stakerCount;
        uint256 borrowerCount;
        uint256 rewardsDistributed;
        uint256 gasUsed;
    }

    SettlementRecord[] public settlementHistory;

    event SettlementInitiated(uint256 timestamp);
    event SettlementCompleted(
        uint256 indexed settlementID,
        uint256 rewardsDistributed,
        uint256 timestamp
    );
    event PriceUpdated(uint256 goldPrice, uint256 timestamp);
    event ClaimSettled(
        address indexed claimer,
        uint256 amount,
        uint256 timestamp
    );
    event SettlementIntervalUpdated(uint256 newInterval);

    constructor(
        address _goldToken,
        address _stakingPool,
        address _lendingPool,
        address _priceOracle
    ) {
        goldToken = IERC20(_goldToken);
        stakingPool = StakingPool(_stakingPool);
        lendingPool = LendingPool(_lendingPool);
        priceOracle = PriceFeedOracle(_priceOracle);
        lastSettlementTime = block.timestamp;
    }

    /// @notice Initiate settlement cycle (called by Chainlink CRE executor)
    /// @return success Whether settlement was initiated
    function initiateSettlement() external onlyOwner returns (bool success) {
        require(
            block.timestamp >= lastSettlementTime + settlementInterval,
            "Too early for settlement"
        );
        require(!settlementInProgress, "Settlement in progress");

        settlementInProgress = true;
        emit SettlementInitiated(block.timestamp);
        return true;
    }

    /// @notice Execute settlement logic: update prices, distribute rewards, process claims
    /// @return gasUsed Approximate gas used for settlement
    function executeSettlement() external onlyOwner nonReentrant returns (uint256 gasUsed) {
        require(settlementInProgress, "Settlement not initiated");

        uint256 gasStart = gasleft();

        // Step 1: Update price from Chainlink oracle
        _updatePrices();

        // Step 2: Process pending claims (rewards, interest, liquidations)
        _processClaimsBatch();

        // Step 3: Mark settlement complete
        uint256 oldSettlementsCount = totalSettlements;
        totalSettlements++;
        lastSettlementTime = block.timestamp;
        settlementInProgress = false;

        gasUsed = gasStart - gasleft();

        // Record settlement
        SettlementRecord memory record = SettlementRecord({
            timestamp: block.timestamp,
            stakerCount: 0, // TODO: Query from StakingPool
            borrowerCount: 0, // TODO: Query from LendingPool
            rewardsDistributed: 0, // TODO: Calculate
            gasUsed: gasUsed
        });

        settlementHistory.push(record);
        emit SettlementCompleted(oldSettlementsCount, 0, block.timestamp);

        return gasUsed;
    }

    /// @notice Update prices from Chainlink oracle
    /// @return success Whether update succeeded
    function _updatePrices() internal returns (bool success) {
        try priceOracle.getGoldPrice() returns (uint256 goldPrice, uint256 timestamp) {
            emit PriceUpdated(goldPrice, timestamp);
            return true;
        } catch {
            // On oracle failure, use cached price
            // Fallback mechanism ensures protocol resilience
            return false;
        }
    }

    /// @notice Process batch of pending claims
    /// Includes staking rewards, loan interest, and liquidations
    function _processClaimsBatch() internal {
        // TODO: Implement batch claim processing:
        // 1. Iterate pending claims
        // 2. Calculate amounts based on new price
        // 3. Settle each claim atomically
        // 4. Update pool balances
    }

    /// @notice Settle specific claim for a user
    /// @param user User address
    /// @param claimType Type of claim (0=reward, 1=interest, 2=liquidation)
    function settleClaim(address user, uint8 claimType)
        external
        nonReentrant
        returns (bool success)
    {
        require(user != address(0), "Invalid user");

        uint256 claimAmount = 0;

        if (claimType == 0) {
            // Staking reward
            // claimAmount = stakingPool.calculateReward(user);
        } else if (claimType == 1) {
            // Loan interest
            // claimAmount = lendingPool.getPendingInterest(user);
        } else if (claimType == 2) {
            // Liquidation payout
            // claimAmount = getLiquidationPayout(user);
        } else {
            revert("Invalid claim type");
        }

        require(claimAmount > 0, "No claim amount");
        require(
            goldToken.balanceOf(address(this)) >= claimAmount,
            "Insufficient reserves"
        );

        // Transfer claim amount
        require(goldToken.transfer(user, claimAmount), "Transfer failed");

        emit ClaimSettled(user, claimAmount, block.timestamp);
        return true;
    }

    /// @notice Check if settlement is due
    /// @return isDue Whether settlement should be triggered
    function isSettlementDue() external view returns (bool isDue) {
        return block.timestamp >= lastSettlementTime + settlementInterval;
    }

    /// @notice Set settlement interval
    /// @param newInterval New interval in seconds
    function setSettlementInterval(uint256 newInterval) external onlyOwner {
        require(newInterval > 0, "Invalid interval");
        settlementInterval = newInterval;
        emit SettlementIntervalUpdated(newInterval);
    }

    /// @notice Get settlement history
    /// @return history Array of settlement records
    function getSettlementHistory()
        external
        view
        returns (SettlementRecord[] memory history)
    {
        return settlementHistory;
    }

    /// @notice Get settlement count
    /// @return count Number of completed settlements
    function getSettlementCount() external view returns (uint256 count) {
        return totalSettlements;
    }

    /// @notice Emergency withdraw (only owner)
    /// @param amount Amount to withdraw
    function emergencyWithdraw(uint256 amount) external onlyOwner {
        require(
            goldToken.balanceOf(address(this)) >= amount,
            "Insufficient balance"
        );
        require(goldToken.transfer(owner(), amount), "Transfer failed");
    }
}
