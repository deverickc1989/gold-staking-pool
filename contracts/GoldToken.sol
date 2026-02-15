// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

/// @title GoldToken
/// @dev ERC-20 token backed 1:1 by physical gold
contract GoldToken is ERC20, Ownable, Pausable {
    uint8 private constant DECIMALS = 18;
    uint256 public totalGoldReserve; // in grams

    event GoldMinted(address indexed to, uint256 amount, uint256 goldGrams);
    event GoldBurned(address indexed from, uint256 amount, uint256 goldGrams);
    event ReserveUpdated(uint256 newReserve);

    constructor(
        string memory name,
        string memory symbol,
        uint256 initialReserveGrams
    ) ERC20(name, symbol) {
        totalGoldReserve = initialReserveGrams;
    }

    /// @notice Mint gGLD tokens (1 token = 1 gram of gold)
    /// @param to Recipient address
    /// @param amount Amount of tokens to mint
    /// @param goldGrams Physical gold grams backing the mint
    function mintGold(
        address to,
        uint256 amount,
        uint256 goldGrams
    ) external onlyOwner {
        require(goldGrams == amount, "Mismatch: 1 gGLD = 1 gram");
        totalGoldReserve += goldGrams;
        _mint(to, amount);
        emit GoldMinted(to, amount, goldGrams);
    }

    /// @notice Burn gGLD tokens and reduce reserve
    /// @param amount Amount of tokens to burn
    function burnGold(uint256 amount) external {
        require(balanceOf(msg.sender) >= amount, "Insufficient balance");
        totalGoldReserve -= amount;
        _burn(msg.sender, amount);
        emit GoldBurned(msg.sender, amount, amount);
    }

    /// @notice Update total gold reserve (called by vault keeper)
    /// @param newReserve New reserve amount in grams
    function updateReserve(uint256 newReserve) external onlyOwner {
        totalGoldReserve = newReserve;
        emit ReserveUpdated(newReserve);
    }

    /// @notice Pause transfers (emergency)
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause transfers
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Override transfer to enforce pause
    function _beforeTokenTransfer(
        address from,
        address to,
        uint256 amount
    ) internal override whenNotPaused {
        super._beforeTokenTransfer(from, to, amount);
    }

    /// @notice Return decimal places
    function decimals() public pure override returns (uint8) {
        return DECIMALS;
    }
}
