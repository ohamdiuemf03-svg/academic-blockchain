// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./interfaces/IRoleManager.sol";

/// @title DocumentRegistry
/// @notice Registers document hashes (SHA-256) on-chain for integrity verification.
///         Professors can register documents; students can verify them.
/// @dev Only stores file hash and metadata, not the actual file content.
contract DocumentRegistry {

    IRoleManager public roleManager;

    /// @notice Fee required to register a document (0.001 ETH).
    uint256 public constant REGISTER_FEE = 0.001 ether;

    address public owner;

    /// @dev Document structure.
    struct Document {
        uint256 id;
        address professor;
        string fileName;
        bytes32 fileHash;
        string targetGroup;
        uint256 timestamp;
    }

    uint256 public documentCount;
    mapping(uint256 => Document) public documents;

    event DocumentRegistered(
        uint256 indexed id,
        address indexed professor,
        string fileName,
        bytes32 indexed fileHash,
        string targetGroup,
        uint256 timestamp
    );

    error OnlyProfessor();
    error InvalidFee();
    error EmptyFileName();
    error InvalidHash();
    error DocumentNotFound();
    error TransferFailed();

    modifier onlyProfessor() {
        if (!roleManager.isProfessor(msg.sender)) revert OnlyProfessor();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyProfessor();
        _;
    }

    constructor(address _roleManager) {
        roleManager = IRoleManager(_roleManager);
        owner = msg.sender;
    }

    /// @notice Register a new document hash on-chain.
    /// @param fileName Name of the document file.
    /// @param fileHash SHA-256 hash of the document (as bytes32).
    /// @param targetGroup Target student group (e.g., "MF1", "all").
    function registerDocument(
        string calldata fileName,
        bytes32 fileHash,
        string calldata targetGroup
    ) external payable onlyProfessor {
        if (msg.value != REGISTER_FEE) revert InvalidFee();
        if (bytes(fileName).length == 0) revert EmptyFileName();
        if (fileHash == bytes32(0)) revert InvalidHash();
        if (bytes(targetGroup).length == 0) revert EmptyFileName();

        unchecked { ++documentCount; }

        documents[documentCount] = Document({
            id: documentCount,
            professor: msg.sender,
            fileName: fileName,
            fileHash: fileHash,
            targetGroup: targetGroup,
            timestamp: block.timestamp
        });

        emit DocumentRegistered(
            documentCount,
            msg.sender,
            fileName,
            fileHash,
            targetGroup,
            block.timestamp
        );
    }

    /// @notice Withdraw accumulated fees to the owner.
    function withdrawFees() external onlyOwner {
        (bool sent, ) = payable(owner).call{value: address(this).balance}("");
        if (!sent) revert TransferFailed();
    }

    /// @notice Get document data by ID.
    /// @param id The document ID (1-based).
    /// @return The Document struct.
    function getDocument(uint256 id) external view returns (Document memory) {
        if (id == 0 || id > documentCount) revert DocumentNotFound();
        return documents[id];
    }

    /// @notice Verify document integrity by comparing hash.
    /// @param id The document ID.
    /// @param fileHash The claimed file hash to verify.
    /// @return True if the hash matches.
    function verifyDocument(uint256 id, bytes32 fileHash) external view returns (bool) {
        if (id == 0 || id > documentCount) revert DocumentNotFound();
        return documents[id].fileHash == fileHash;
    }

    /// @notice Get total number of registered documents.
    /// @return The document count.
    function getDocumentCount() external view returns (uint256) {
        return documentCount;
    }
}
