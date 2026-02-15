// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/automation/AutomationCompatible.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./LendingPool.sol";
import "./PriceFeedOracle.sol";

/// @title AutomationKeeper
/// @dev Uses Chainlink Automation to monitor and execute liquidati, ReentrancyGuardons
contract AutomationKeeper is AutomationCompatibleInterface, Ownable, ReentrancyGuard {
    LendingPool public lendingPool;
    PriceFeedOracle public priceOracle;

    // Liquidation parameters
    uint256 public liquidationThresholdLTV; // 150% = 150 (50% higher than base LTV)
    uint256 public liquidationIncentive; // 105 = 5% bonus to liquidator
    uint256 public lastCheckTime;
    uint256 public checkInterval = 1 hours;

    // Liquidation tracking
    uint256 public totalLiquidations;
    mapping(uint256 => bool) public liquidatedLoans;

    struct LiquidationEvent {
        uint256 loanID;
        address borrower;
        uint256 collateralSeized;
        address liquidator;
        uint256 timestamp;
    }

    LiquidationEvent[] public liquidationHistory;

    event LiquidationTriggered(
        uint256 indexed loanID,
        address indexed borrower,
        uint256 collateralAmount
    );
    event LiquidationThresholdUpdated(uint256 newThreshold);
    event CheckIntervalUpdated(uint256 newInterval);
    event AutomationExecuted(
        uint256 loanCount,
        uint256 liquidationCount,
        uint256 timestamp
    );

    constructor(
        address _lendingPool,
        address _priceOracle,
        uint256 _liquidationThresholdLTV
    ) {
        lendingPool = LendingPool(_lendingPool);
        priceOracle = PriceFeedOracle(_priceOracle);
        liquidationThresholdLTV = _liquidationThresholdLTV;
        lastCheckTime = block.timestamp;
    }

    /// @notice Check if automation condition is met (required by Chainlink Automation)
    /// @return upkeepNeeded Whether upkeep should be performed
    /// @return performData Encoded data for performUpkeep
    function checkUpkeep(bytes calldata)
        external
        view
        override
        returns (bool upkeepNeeded, bytes memory performData)
    {
        // Check if enough time has passed
        if (block.timestamp - lastCheckTime < checkInterval) {
            return (false, bytes(""));
        }

        // Simple optimization: check at regular intervals
        upkeepNeeded = true;
        performData = abi.encode(block.timestamp);
        return (upkeepNeeded, performData);
    }

    /// @notice Execute automation task (called by Chainlink Keeper)
    /// @param performData Encoded data from checkUpkeep
    function performUpkeep(bytes calldata performData) external override {
        // Verify automation conditions
        require(block.timestamp - lastCheckTime >= checkInterval, "Too early");

        // Scan loans for underwater positions
        _scanAndLiquidate();

        lastCheckTime = block.timestamp;
        emit AutomationExecuted(0, 0, block.timestamp); // Placeholder counts
    }

    /// @notice Scan loans and trigger liquidations if needed
    function _scanAndLiquidate() internal {
        // TODO: Integrate with LendingPool to iterate loans and check:
        // 1. Current collateral value via price oracle
        // 2. Compare to liquidation threshold
        // 3. Trigger liquidation if underwater

        // For now, placeholder for liquidation logic
    }

    /// @notice Manually trigger liquidation (for testing/emergency)
    /// @param loanID Loan to liquidate
    function liquidateLoan(uint256 loanID) external nonReentrant {
        require(!liquidatedLoans[loanID], "Loan already liquidated");

        // TODO: Implement liquidation logic:
        // 1. Verify loan is underwater
        // 2. Seize collateral
        // 3. Distribute to creditors
        // 4. Award liquidation incentive to caller

        liquidatedLoans[loanID] = true;
        totalLiquidations++;

        emit LiquidationTriggered(loanID, msg.sender, 0); // Placeholder
    }

    /// @notice Set liquidation threshold LTV
    /// @param newThreshold New threshold (150 = 150%)
    function setLiquidationThreshold(uint256 newThreshold)
        external
        onlyOwner
    {
        require(newThreshold > 100, "Threshold must exceed 100%");
        liquidationThresholdLTV = newThreshold;
        emit LiquidationThresholdUpdated(newThreshold);
    }

    /// @notice Set check interval
    /// @param newInterval New interval in seconds
    function setCheckInterval(uint256 newInterval) external onlyOwner {
        require(newInterval > 0, "Invalid interval");
        checkInterval = newInterval;
        emit CheckIntervalUpdated(newInterval);
    }

    /// @notice Get liquidation history
    /// @return history Array of liquidation events
    function getLiquidationHistory()
        external
        view
        returns (LiquidationEvent[] memory history)
    {
        return liquidationHistory;
    }

    /// @notice Check if loan is liquidatable
    /// @param loanID Loan ID to check
    /// @return liquidatable Whether loan can be liquidated
    function isLiquidatable(uint256 loanID)
        external
        view
        returns (bool liquidatable)
    {
        // Placeholder: would query LendingPool for loan details
        // and PriceFeedOracle for current collateral value
        return false;
    }
}
