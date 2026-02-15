pragma circom 2.0.0;

include "circomlib/poseidon.circom";

/// @title StakeCommitmentProof
/// @dev Proves knowledge of stake amount without revealing it
/// Uses Poseidon hash for commitment
template StakeCommitmentProof() {
    // Private inputs
    signal input stakeAmount;
    signal input salt;
    
    // Public inputs
    signal output commitmentHash;
    
    // Poseidon hasher for commitment
    component poseidon = Poseidon(2);
    poseidon.inputs[0] <== stakeAmount;
    poseidon.inputs[1] <== salt;
    
    commitmentHash <== poseidon.out;
}

component main { public [saltInputCommit] } = StakeCommitmentProof();
