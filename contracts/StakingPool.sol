// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./IZKVerifier.sol";

/// @title StakingPool
/// @dev Receives gGLD tokens, tracks stakes via zk-commitments
contract StakingPool is Ownable, ReentrancyGuard {
    IERC20 public goldToken;
    IZKVerifier public zkVerifier;

    uint256 public totalStaked;
    uint256 public apr; // Annual percentage rate (basis points: 1000 = 10%)
    uint256 public constant MIN_STAKE = 1e18; // 1 gGLD

    struct Stake {
        uint256 amount;
        uint256 startTime;
        uint256 commitmentHash; // zk-commitment of stakes
        bool active;
    }

    mapping(address => Stake) public stakes;
    mapping(uint256 => bool) public usedCommitments; // Prevent double-spending

    event Staked(address indexed user, uint256 amount, uint256 commitmentHash);
    event Unstaked(address indexed user, uint256 amount, uint256 reward);
    event RewardsClaimed(address indexed user, uint256 rewardAmount);
    event APRUpdated(uint256 newAPR);

    constructor(address _goldToken, address _zkVerifier, uint256 initialAPR) {
        goldToken = IERC20(_goldToken);
        zkVerifier = IZKVerifier(_zkVerifier);
        apr = initialAPR;
    }

    /// @notice Deposit gGLD and create stake commitment
    /// @param amount Amount of gGLD to stake
    /// @param commitmentHash zk-commitment hash (user-generated)
    function deposit(uint256 amount, uint256 commitmentHash)
        external
        nonReentrant
    {
        require(amount >= MIN_STAKE, "Amount below minimum");
        require(!usedCommitments[commitmentHash], "Commitment already used");
        require(
            goldToken.transferFrom(msg.sender, address(this), amount),
            "Transfer failed"
        );

        stakes[msg.sender] = Stake({
            amount: amount,
            startTime: block.timestamp,
            commitmentHash: commitmentHash,
            active: true
        });

        usedCommitments[commitmentHash] = true;
        totalStaked += amount;

        emit Staked(msg.sender, amount, commitmentHash);
    }

    /// @notice Withdraw stake and claim accrued rewards
    function withdraw() external nonReentrant {
        Stake storage userStake = stakes[msg.sender];
        require(userStake.active, "No active stake");

        uint256 rewardAmount = calculateReward(msg.sender);
        uint256 totalWithdraw = userStake.amount + rewardAmount;

        userStake.active = false;
        totalStaked -= userStake.amount;

        require(goldToken.transfer(msg.sender, totalWithdraw), "Transfer failed");

        emit Unstaked(msg.sender, userStake.amount, rewardAmount);
    }

    /// @notice Calculate accrued staking rewards
    /// @param user User address
    /// @return Reward amount
    function calculateReward(address user) public view returns (uint256) {
        Stake storage userStake = stakes[user];
        if (!userStake.active) return 0;

        uint256 duration = block.timestamp - userStake.startTime;
        return (userStake.amount * apr * duration) / (365 days * 10000);
    }

    /// @notice Update annual percentage rate
    /// @param newAPR New APR in basis points
    function setAPR(uint256 newAPR) external onlyOwner {
        apr = newAPR;
        emit APRUpdated(newAPR);
    }

    /// @notice Get user's stake details
    function getStake(address user)
        external
        view
        returns (
            uint256 amount,
            uint256 startTime,
            uint256 reward,
            bool active
        )
    {
        Stake storage userStake = stakes[user];
        return (
            userStake.amount,
            userStake.startTime,
            calculateReward(user),
            userStake.active
        );
    }
}
