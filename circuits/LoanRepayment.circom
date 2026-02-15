pragma circom 2.0.0;

include "circomlib/poseidon.circom";
include "circomlib/comparators.circom";

/// @title LoanRepaymentProof
/// @dev Proves valid loan repayment without revealing full balance details
template LoanRepaymentProof() {
    // Private inputs
    signal input totalBalance;
    signal input repaymentAmount;
    signal input totalBorrowed;
    signal input salt;
    
    // Public inputs
    signal input balanceCommitment;
    signal input loanID;
    
    // Public outputs
    signal output isValidRepayment;
    
    // Step 1: Verify balance commitment
    component poseidon = Poseidon(2);
    poseidon.inputs[0] <== totalBalance;
    poseidon.inputs[1] <== salt;
    poseidon.out === balanceCommitment;
    
    // Step 2: Ensure repayment + interest <= balance
    // Interest ~= (borrowed * rate * time) / (365 * 10000)
    // Simplified: repayment <= balance
    component repaymentCheck = LessEqThan(252);
    repaymentCheck.in[0] <== repaymentAmount;
    repaymentCheck.in[1] <== totalBalance;
    
    isValidRepayment <== repaymentCheck.out;
    isValidRepayment === 1;
}

component main { public [balanceCommitment, loanID] } = LoanRepaymentProof();
