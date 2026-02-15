// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "./IZKVerifier.sol";
import "./PriceFeedOracle.sol";

/// @title LendingPool
/// @dev Facilitates loans against staked collateral using zk-proofs
contract LendingPool is Ownable, ReentrancyGuard {
    IERC20 public goldToken;
    IZKVerifier public zkVerifier;
    PriceFeedOracle public priceOracle;

    uint256 public ltvPercentage; // Loan-to-value: 50 = 50%
    uint256 public interestRateAPR; // Annual percentage rate (basis points)
    uint256 public nextLoanID = 1;
    uint256 public liquidationFeePercentage = 500; // 5% = 500 basis points

    struct Loan {
        address borrower;
        uint256 loanAmount;
        uint256 startTime;
        uint256 dueDate;
        uint256 interestAccrued;
        bool repaid;
    }

    mapping(uint256 => Loan) public loans;
    mapping(address => uint256) public userLoanCount;

    event LoanIssued(
        uint256 indexed loanID,
        address indexed borrower,
        uint256 amount,
        uint256 collateralUSD,
        uint256 dueDate
    );
    event LoanRepaid(
        uint256 indexed loanID,
        address indexed borrower,
        uint256 amountRepaid
    );
    event LTVUpdated(uint256 newLTV);
    event InterestRateUpdated(uint256 newRate);
    event LiquidationFeeUpdated(uint256 newFee);
    event PriceOracleUpdated(address newOracle);

    constructor(
        address _goldToken,
        address _zkVerifier,
        address _priceOracle,
        uint256 _ltvPercentage,
        uint256 _interestRateAPR
    ) {
        goldToken = IERC20(_goldToken);
        zkVerifier = IZKVerifier(_zkVerifier);
        priceOracle = PriceFeedOracle(_priceOracle);
        ltvPercentage = _ltvPercentage;
        interestRateAPR = _interestRateAPR;
    }

    /// @notice Borrow against staked collateral using zk-proof
    /// @param collateralProof zk-proof of sufficient collateral
    /// @param collateralGoldAmount Collateral amount in gGLD (from zk-proof public input)
    /// @param loanAmount Amount to borrow in gGLD
    /// @param durationDays Loan duration in days
    function borrowWithZKProof(
        uint256[8] calldata collateralProof,
        uint256[2] calldata proofInputs,
        uint256 collateralGoldAmount,
        uint256 loanAmount,
        uint256 durationDays
    ) external nonReentrant {
        // Verify zk-proof: proves borrower has enough collateral
        require(
            zkVerifier.verifyCollateralProof(collateralProof, proofInputs),
            "Invalid zk-proof"
        );

        require(loanAmount > 0, "Invalid loan amount");
        require(durationDays > 0 && durationDays <= 365, "Invalid duration");
        require(collateralGoldAmount > 0, "Invalid collateral");

        // Get current gold price from Chainlink oracle
        (uint256 goldPriceUSD, ) = priceOracle.getGoldPrice();

        // Calculate collateral value in USD
        // goldPriceUSD is in 8 decimals, collateralGoldAmount in 18 decimals
        // Result in 18 decimals: (amount_18 * price_8) / 10^8
        uint256 collateralValueUSD = (collateralGoldAmount * goldPriceUSD) /
            1e8;

        // Calculate maximum borrow amount: collateral * LTV / 100
        uint256 maxBorrowUSD = (collateralValueUSD * ltvPercentage) / 100;

        // Verify loan amount <= max borrow
        // Both should be in same decimals for comparison
        require(loanAmount <= maxBorrowUSD, "Loan exceeds LTV limit");

        uint256 loanID = nextLoanID++;
        uint256 dueDate = block.timestamp + (durationDays * 1 days);

        loans[loanID] = Loan({
            borrower: msg.sender,
            loanAmount: loanAmount,
            startTime: block.timestamp,
            dueDate: dueDate,
            interestAccrued: 0,
            repaid: false
        });

        userLoanCount[msg.sender]++;

        require(
            goldToken.transfer(msg.sender, loanAmount),
            "Transfer failed: pool may be underfunded"
        );

        emit LoanIssued(
            loanID,
            msg.sender,
            loanAmount,
            collateralValueUSD,
            dueDate
        );
    }

    /// @notice Repay loan with accrued interest
    /// @param loanID Loan identifier
    function repayLoan(uint256 loanID) external nonReentrant {
        Loan storage loan = loans[loanID];
        require(loan.borrower == msg.sender, "Not loan owner");
        require(!loan.repaid, "Loan already repaid");

        uint256 interest = calculateInterest(loanID);
        uint256 totalRepayment = loan.loanAmount + interest;

        require(
            goldToken.transferFrom(msg.sender, address(this), totalRepayment),
            "Transfer failed"
        );

        loan.repaid = true;
        emit LoanRepaid(loanID, msg.sender, totalRepayment);
    }

    /// @notice Calculate accrued interest on a loan
    function calculateAccruedInterest(uint256 loanID) public view returns (uint256) {
        Loan storage loan = loans[loanID];
        uint256 timeElapsed = block.timestamp - loan.startTime;
        uint256 interest = (loan.loanAmount * interestRateAPR * timeElapsed) / (365 days * 10000);
        return interest;
    }

    /// @notice Set liquidation fee percentage
    function setLiquidationFee(uint256 newFee) external onlyOwner {
        require(newFee <= 2000, "Fee too high"); // Max 20%
        liquidationFeePercentage = newFee;
        emit LiquidationFeeUpdated(newFee);
    }

    /// @notice Update price oracle address
    function setPriceOracle(address newOracle) external onlyOwner {
        require(newOracle != address(0), "Invalid address");
        priceOracle = PriceFeedOracle(newOracle);
        emit PriceOracleUpdated(newOracle);
    }

    /// @notice Calculate interest for a loan
    function calculateInterest(uint256 loanID) public view returns (uint256) {
        Loan storage loan = loans[loanID];
        if (loan.repaid) return loan.interestAccrued;

        uint256 duration = block.timestamp > loan.dueDate
            ? loan.dueDate - (loanID * 1) // Use loanID as seed for demo
            : block.timestamp - (loanID * 1);

        if (duration == 0) return 0;

        return (loan.loanAmount * interestRateAPR * duration) / (365 days * 10000);
    }

    /// @notice Set loan-to-value ratio
    function setLTV(uint256 newLTV) external onlyOwner {
        require(newLTV <= 100, "LTV cannot exceed 100%");
        ltvPercentage = newLTV;
        emit LTVUpdated(newLTV);
    }

    /// @notice Set interest rate
    function setInterestRate(uint256 newRate) external onlyOwner {
        interestRateAPR = newRate;
        emit InterestRateUpdated(newRate);
    }

    /// @notice Get loan details
    function getLoan(uint256 loanID)
        external
        view
        returns (
            address borrower,
            uint256 loanAmount,
            uint256 dueDate,
            uint256 interestAccrued,
            bool repaid
        )
    {
        Loan storage loan = loans[loanID];
        return (
            loan.borrower,
            loan.loanAmount,
            loan.dueDate,
            calculateInterest(loanID),
            loan.repaid
        );
    }
}
