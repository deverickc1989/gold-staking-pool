pragma circom 2.0.0;

include "circomlib/comparators.circom";
include "circomlib/poseidon.circom";

/// @title CollateralProof
/// @dev Proves stake amount >= minimum threshold without revealing actual amount
/// Uses Poseidon for commitment verification + comparison logic
template CollateralProof() {
    // Private inputs
    signal input stakeAmount;
    signal input salt;
    
    // Public inputs
    signal input commitmentHash;      // Public commitment (revealed in staking pool)
    signal input minCollateralAmount; // Threshold amount
    
    // Public outputs
    signal output isValidCollateral;
    
    // Step 1: Verify commitment matches (zero-knowledge proof of amount)
    component poseidon = Poseidon(2);
    poseidon.inputs[0] <== stakeAmount;
    poseidon.inputs[1] <== salt;
    
    // Ensure provided commitment equals computed commitment
    poseidon.out === commitmentHash;
    
    // Step 2: Verify amount >= minimum (without revealing exact amount)
    // Using LessThan comparator: if minCollateral < stakeAmount, output = 1
    component comparator = LessThan(252);
    comparator.in[0] <== minCollateralAmount;
    comparator.in[1] <== stakeAmount;
    
    isValidCollateral <== comparator.out;
    
    // Constraint: must be valid (comparator.out == 1)
    isValidCollateral === 1;
}

component main { public [commitmentHash, minCollateralAmount] } = CollateralProof();
