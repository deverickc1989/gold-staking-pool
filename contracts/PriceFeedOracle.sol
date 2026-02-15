// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title PriceFeedOracle
/// @dev Manages Chainlink price feeds for gold and other assets
contract PriceFeedOracle is Ownable {
    // Chainlink aggregators for asset prices
    AggregatorV3Interface public goldPriceFeed;
    AggregatorV3Interface public usdPriceFeed;

    // Price feed parameters
    uint256 public constant FEED_TIMEOUT = 3 hours;
    uint256 public constant DECIMALS = 8; // Chainlink uses 8 decimals

    // Historical prices for emergency fallback
    uint256 public lastValidGoldPrice;
    uint256 public lastPriceUpdateTime;

    event PriceFeedUpdated(
        address indexed feed,
        string feedType,
        address newAddress
    );
    event PriceSnapshot(uint256 goldPrice, uint256 timestamp);

    constructor(
        address initialGoldPriceFeed,
        address initialUsdPriceFeed
    ) {
        goldPriceFeed = AggregatorV3Interface(initialGoldPriceFeed);
        usdPriceFeed = AggregatorV3Interface(initialUsdPriceFeed);
        lastValidGoldPrice = 200000000000; // 2000 USD per gram (8 decimals)
    }

    /// @notice Get current gold price in USD
    /// @return price Gold price in USD with 8 decimal places
    /// @return timestamp Last update timestamp
    function getGoldPrice() external returns (uint256 price, uint256 timestamp) {
        (
            uint80 roundID,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        ) = goldPriceFeed.latestRoundData();

        require(answer > 0, "Invalid price data");
        require(block.timestamp - updatedAt <= FEED_TIMEOUT, "Price feed stale");
        require(answeredInRound >= roundID, "Price data incomplete");

        uint256 goldPrice = uint256(answer);

        // Update fallback price
        lastValidGoldPrice = goldPrice;
        lastPriceUpdateTime = updatedAt;

        emit PriceSnapshot(goldPrice, updatedAt);
        return (goldPrice, updatedAt);
    }

    /// @notice Get gold price from cache (no external call)
    /// @return price Last valid gold price
    function getGoldPriceCached() external view returns (uint256 price) {
        require(
            block.timestamp - lastPriceUpdateTime <= FEED_TIMEOUT,
            "Cached price expired"
        );
        return lastValidGoldPrice;
    }

    /// @notice Get USD price (for rate conversions)
    /// @return price USD price with 8 decimals
    function getUSDPrice() external view returns (uint256 price) {
        (, int256 answer, , uint256 updatedAt, ) = usdPriceFeed
            .latestRoundData();

        require(answer > 0, "Invalid USD price data");
        require(block.timestamp - updatedAt <= FEED_TIMEOUT, "USD feed stale");

        return uint256(answer);
    }

    /// @notice Calculate collateral value in USD
    /// @param goldAmount Amount of gold in grams (18 decimals)
    /// @return usdValue Value in USD (18 decimals)
    function goldToUSD(uint256 goldAmount) external view returns (uint256 usdValue) {
        uint256 goldPrice = this.getGoldPriceCached();

        // goldPrice is in 8 decimals, goldAmount in 18 decimals
        // Result should be in 18 decimals
        // (amount_18 * price_8) / 10^8 = result_18
        return (goldAmount * goldPrice) / 1e8;
    }

    /// @notice Update gold price feed address
    /// @param newFeedAddress New Chainlink aggregator address
    function setGoldPriceFeed(address newFeedAddress) external onlyOwner {
        require(newFeedAddress != address(0), "Invalid address");
        goldPriceFeed = AggregatorV3Interface(newFeedAddress);
        emit PriceFeedUpdated(newFeedAddress, "GOLD", newFeedAddress);
    }

    /// @notice Update USD price feed address
    /// @param newFeedAddress New Chainlink aggregator address
    function setUSDPriceFeed(address newFeedAddress) external onlyOwner {
        require(newFeedAddress != address(0), "Invalid address");
        usdPriceFeed = AggregatorV3Interface(newFeedAddress);
        emit PriceFeedUpdated(newFeedAddress, "USD", newFeedAddress);
    }

    /// @notice Get current round ID (for monitoring)
    /// @return roundID Current round ID
    function getCurrentRound() external view returns (uint80 roundID) {
        (roundID, , , , ) = goldPriceFeed.latestRoundData();
        return roundID;
    }

    /// @notice Fallback: manually set price (emergency only)
    /// @param price Price in USD (8 decimals)
    function setFallbackPrice(uint256 price) external onlyOwner {
        require(price > 0, "Invalid price");
        lastValidGoldPrice = price;
        lastPriceUpdateTime = block.timestamp;
        emit PriceSnapshot(price, block.timestamp);
    }
}
