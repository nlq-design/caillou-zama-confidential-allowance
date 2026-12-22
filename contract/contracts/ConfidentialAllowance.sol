// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {FHE, externalEuint64, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {CoprocessorConfig} from "@fhevm/solidity/lib/Impl.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Test-only policy receipt demonstration. Does not hold or move assets.
contract ConfidentialAllowance {
    error WrongNetwork();
    error NotOperator();
    error InvalidReceiptReader();
    error MissingPolicy();
    error PolicyAlreadySet();
    error DuplicateRequest();

    address public immutable operator;
    address public immutable receiptReader;
    bool public initialized;
    euint64 private remaining;
    mapping(bytes32 => bool) private recorded;
    mapping(bytes32 => ebool) private decisions;

    constructor(address reader) {
        if (reader == address(0) || reader == msg.sender) revert InvalidReceiptReader();
        operator = msg.sender;
        receiptReader = reader;
        if (block.chainid == 31337) {
            FHE.setCoprocessor(ZamaConfig.getEthereumCoprocessorConfig());
        } else if (block.chainid == 97) {
            // Zama protocol stack: testnet/bnb_smart_chain_testnet.
            FHE.setCoprocessor(CoprocessorConfig({
                ACLAddress: 0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
                CoprocessorAddress: 0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
                KMSVerifierAddress: 0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
            }));
        } else {
            revert WrongNetwork();
        }
    }

    modifier onlyOperator() {
        if (msg.sender != operator) revert NotOperator();
        _;
    }

    /// @dev The operator knows the initial amount and proves its encrypted input.
    function setPolicy(externalEuint64 input, bytes calldata proof) external onlyOperator {
        if (initialized) revert PolicyAlreadySet();
        remaining = FHE.fromExternal(input, proof);
        FHE.allowThis(remaining);
        initialized = true;
    }

    function evaluate(bytes32 id, externalEuint64 input, bytes calldata proof) external onlyOperator {
        if (!initialized) revert MissingPolicy();
        if (recorded[id]) revert DuplicateRequest();
        euint64 amount = FHE.fromExternal(input, proof);
        euint64 zero = FHE.asEuint64(0);
        ebool decision = FHE.and(FHE.gt(amount, zero), FHE.le(amount, remaining));
        // Subtract only the selected accepted amount: no underflow and no
        // cleartext branch on the private decision.
        remaining = FHE.sub(remaining, FHE.select(decision, amount, zero));
        FHE.allowThis(remaining);
        FHE.allowThis(decision);
        FHE.allow(decision, receiptReader);
        recorded[id] = true;
        decisions[id] = decision;
    }

    /// @notice Anyone can read a handle; only the assigned reader may decrypt it.
    function receipt(bytes32 id) external view returns (bool exists, ebool encryptedDecision) {
        return (recorded[id], decisions[id]);
    }

    /// @notice The handle is not an entitlement to decrypt.
    function remainingHandle() external view returns (euint64) {
        return remaining;
    }
}
