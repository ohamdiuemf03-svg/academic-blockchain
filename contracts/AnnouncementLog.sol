// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./interfaces/IRoleManager.sol";

/// @title AnnouncementLog
/// @notice Stores on-chain announcements with content hash only (not full content).
///         Professors publish announcements targeting specific student groups.
/// @dev Uses IRoleManager for access control. Only stores metadata + contentHash.
contract AnnouncementLog {

    IRoleManager public roleManager;

    /// @notice Fee required to publish an announcement (0.001 ETH).
    uint256 public constant PUBLISH_FEE = 0.001 ether;

    address public owner;

    /// @dev Announcement structure — stores only hash, not full content.
    struct Announcement {
        uint256 id;
        address professor;
        string category;
        string targetGroup;
        bytes32 contentHash;
        uint256 timestamp;
    }

    uint256 public announcementCount;
    mapping(uint256 => Announcement) public announcements;

    event AnnouncementPublished(
        uint256 indexed id,
        address indexed professor,
        string category,
        string targetGroup,
        bytes32 indexed contentHash,
        uint256 timestamp
    );

    error OnlyProfessor();
    error InvalidFee();
    error EmptyCategory();
    error EmptyTargetGroup();
    error AnnouncementNotFound();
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

    /// @notice Publish a new announcement on-chain.
    /// @param category Category of the announcement (e.g., "exam", "general").
    /// @param targetGroup Target student group (e.g., "MF1", "all").
    /// @param contentHash keccak256 hash of the full announcement content.
    function publishAnnouncement(
        string calldata category,
        string calldata targetGroup,
        bytes32 contentHash
    ) external payable onlyProfessor {
        if (msg.value != PUBLISH_FEE) revert InvalidFee();
        if (bytes(category).length == 0) revert EmptyCategory();
        if (bytes(targetGroup).length == 0) revert EmptyTargetGroup();
        if (contentHash == bytes32(0)) revert InvalidFee();

        unchecked { ++announcementCount; }

        announcements[announcementCount] = Announcement({
            id: announcementCount,
            professor: msg.sender,
            category: category,
            targetGroup: targetGroup,
            contentHash: contentHash,
            timestamp: block.timestamp
        });

        emit AnnouncementPublished(
            announcementCount,
            msg.sender,
            category,
            targetGroup,
            contentHash,
            block.timestamp
        );
    }

    /// @notice Withdraw accumulated fees to the owner.
    function withdrawFees() external onlyOwner {
        (bool sent, ) = payable(owner).call{value: address(this).balance}("");
        if (!sent) revert TransferFailed();
    }

    /// @notice Get full announcement data by ID.
    /// @param id The announcement ID (1-based).
    /// @return The Announcement struct.
    function getAnnouncement(uint256 id) external view returns (Announcement memory) {
        if (id == 0 || id > announcementCount) revert AnnouncementNotFound();
        return announcements[id];
    }

    /// @notice Get the target group of an announcement.
    /// @param id The announcement ID.
    /// @return The target group string.
    function getTargetGroup(uint256 id) external view returns (string memory) {
        if (id == 0 || id > announcementCount) revert AnnouncementNotFound();
        return announcements[id].targetGroup;
    }

    /// @notice Verify content integrity against stored hash.
    /// @param id The announcement ID.
    /// @param contentHash The claimed content hash to verify.
    /// @return True if the hash matches.
    function verify(uint256 id, bytes32 contentHash) external view returns (bool) {
        if (id == 0 || id > announcementCount) revert AnnouncementNotFound();
        return announcements[id].contentHash == contentHash;
    }

    /// @notice Get total number of announcements.
    /// @return The announcement count.
    function getAnnouncementCount() external view returns (uint256) {
        return announcementCount;
    }
}
