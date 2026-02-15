// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/vrf/interfaces/VRFCoordinatorV2Interface.sol";
import "@chainlink/contracts/src/v0.8/vrf/VRFConsumerBaseV2.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/// @title RewardDistributor
/// @dev Distributes staking rewards using Chainlink VRF for fair randomization
contract RewardDistributor is VRFConsumerBaseV2, Ownable, ReentrancyGuard {
    VRFCoordinatorV2Interface vrfCoordinator;

    // VRF subscription details
    uint64 public subscriptionId;
    bytes32 public keyHash;
    uint32 public callbackGasLimit = 100000;
    uint16 public requestConfirmations = 3;
    uint32 public numWords = 1;

    // Reward tracking
    uint256 public totalRewardsDistributed;
    uint256 public rewardPoolBalance;
    uint256 public nextDistributionTime;
    uint256 public distributionInterval = 7 days; // Weekly distributions

    // Staker list for VRF selection
    address[] public stakers;
    mapping(address => bool) public isStaker;
    mapping(address => uint256) public stakerIndices;

    // VRF request tracking
    mapping(uint256 => address) public requestIdToStaker;
    mapping(uint256 => uint256) public requestIdToRewardAmount;

    struct RewardDistributionEvent {
        uint256 timestamp;
        address selectedStaker;
        uint256 rewardAmount;
        bool distributed;
    }

    RewardDistributionEvent[] public distributionHistory;

    event RewardPoolFunded(uint256 amount, uint256 newBalance);
    event RewardClaimed(
        address indexed staker,
        uint256 amount,
        uint256 timestamp
    );
    event DistributionScheduled(uint256 nextTime);
    event VRFRequestCreated(
        uint256 indexed requestId,
        uint256 rewardAmount,
        uint256 stakerCount
    );
    event RewardDistributed(
        address indexed staker,
        uint256 amount,
        uint256 timestamp
    );
    event StakerAdded(address indexed staker);
    event StakerRemoved(address indexed staker);

    constructor(
        address vrfCoordinatorAddress,
        uint64 _subscriptionId,
        bytes32 _keyHash
    ) VRFConsumerBaseV2(vrfCoordinatorAddress) {
        vrfCoordinator = VRFCoordinatorV2Interface(vrfCoordinatorAddress);
        subscriptionId = _subscriptionId;
        keyHash = _keyHash;
    }

    /// @notice Add reward pool funding
    /// @param amount Amount to add to reward pool
    function fundRewardPool(uint256 amount) external onlyOwner {
        require(amount > 0, "Amount must be positive");
        rewardPoolBalance += amount;
        emit RewardPoolFunded(amount, rewardPoolBalance);
    }

    /// @notice Add a staker to eligible list
    /// @param staker Address of staker
    function addStaker(address staker) external onlyOwner {
        require(staker != address(0), "Invalid address");
        require(!isStaker[staker], "Staker already added");

        isStaker[staker] = true;
        stakerIndices[staker] = stakers.length;
        stakers.push(staker);

        emit StakerAdded(staker);
    }

    /// @notice Remove staker from eligible list
    /// @param staker Address of staker
    function removeStaker(address staker) external onlyOwner {
        require(isStaker[staker], "Staker not found");

        // Swap-and-pop to remove from array
        uint256 index = stakerIndices[staker];
        address lastStaker = stakers[stakers.length - 1];

        stakers[index] = lastStaker;
        stakerIndices[lastStaker] = index;

        stakers.pop();
        isStaker[staker] = false;

        emit StakerRemoved(staker);
    }

    /// @notice Trigger random reward distribution via VRF
    /// @param rewardAmount Amount to distribute
    function distributeRewardVRF(uint256 rewardAmount)
        external
        onlyOwner
        nonReentrant
    {
        require(block.timestamp >= nextDistributionTime, "Too early for distribution");
        require(rewardAmount <= rewardPoolBalance, "Insufficient reward pool");
        require(stakers.length > 0, "No stakers eligible");

        // Request random number from Chainlink VRF
        uint256 requestId = vrfCoordinator.requestRandomWords(
            keyHash,
            subscriptionId,
            requestConfirmations,
            callbackGasLimit,
            numWords
        );

        requestIdToRewardAmount[requestId] = rewardAmount;
        emit VRFRequestCreated(requestId, rewardAmount, stakers.length);
    }

    /// @notice Callback function for VRF (called by VRF Coordinator)
    /// @param requestId Request ID from VRF
    /// @param randomWords Array of random words from VRF
    function fulfillRandomWords(uint256 requestId, uint256[] memory randomWords)
        internal
        override
    {
        require(requestIdToRewardAmount[requestId] > 0, "Invalid request");

        uint256 rewardAmount = requestIdToRewardAmount[requestId];
        uint256 selectedIndex = randomWords[0] % stakers.length;
        address selectedStaker = stakers[selectedIndex];

        // Distribute reward
        rewardPoolBalance -= rewardAmount;
        totalRewardsDistributed += rewardAmount;

        // Record distribution
        RewardDistributionEvent memory event_ = RewardDistributionEvent({
            timestamp: block.timestamp,
            selectedStaker: selectedStaker,
            rewardAmount: rewardAmount,
            distributed: true
        });
        distributionHistory.push(event_);

        // Schedule next distribution
        nextDistributionTime = block.timestamp + distributionInterval;

        emit RewardDistributed(selectedStaker, rewardAmount, block.timestamp);
        emit DistributionScheduled(nextDistributionTime);

        // Clean up request
        delete requestIdToRewardAmount[requestId];
    }

    /// @notice Get list of eligible stakers
    /// @return stakersArray Current staker addresses
    function getStakers() external view returns (address[] memory stakersArray) {
        return stakers;
    }

    /// @notice Get staker count
    /// @return count Number of eligible stakers
    function getStakerCount() external view returns (uint256 count) {
        return stakers.length;
    }

    /// @notice Get reward distribution history
    /// @return history Array of distribution events
    function getDistributionHistory()
        external
        view
        returns (RewardDistributionEvent[] memory history)
    {
        return distributionHistory;
    }

    /// @notice Set distribution interval
    /// @param newInterval New interval in seconds
    function setDistributionInterval(uint256 newInterval) external onlyOwner {
        require(newInterval > 0, "Invalid interval");
        distributionInterval = newInterval;
    }

    /// @notice Set VRF callback gas limit
    /// @param newLimit New gas limit
    function setCallbackGasLimit(uint32 newLimit) external onlyOwner {
        callbackGasLimit = newLimit;
    }

    /// @notice Withdraw excess funds from reward pool (emergency)
    /// @param amount Amount to withdraw
    function withdrawRewardPool(uint256 amount) external onlyOwner {
        require(amount <= rewardPoolBalance, "Exceeds available balance");
        rewardPoolBalance -= amount;
        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "Transfer failed");
    }
}
