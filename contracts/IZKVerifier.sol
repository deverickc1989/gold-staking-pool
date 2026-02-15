// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/// @title IZKVerifier
/// @dev Interface for verifying zk-proofs
interface IZKVerifier {
    /// @notice Verify a zk-proof for collateral sufficiency
    /// @param proof Serialized proof data
    /// @param inputs Public inputs (commitment hash, threshold)
    /// @return Valid proof or not
    function verifyCollateralProof(
        uint256[8] calldata proof,
        uint256[2] calldata inputs
    ) external view returns (bool);

    /// @notice Verify a zk-proof for stake ownership
    /// @param proof Serialized proof data
    /// @param commitmentHash Public commitment hash
    /// @return Valid proof or not
    function verifyStakeProof(
        uint256[8] calldata proof,
        uint256 commitmentHash
    ) external view returns (bool);
}
