// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./interfaces/IRoleManager.sol";
import "./interfaces/IAnnouncementLog.sol";

/// @title AcknowledgmentLog
/// @notice Records non-repudiable read receipts for announcements.
///         Students acknowledge announcements; proof is stored on-chain.
/// @dev Uses group-based access control — students can only acknowledge
///      announcements for their own group or "all".
contract AcknowledgmentLog {

    IRoleManager public roleManager;
    IAnnouncementLog public announcementLog;

    /// @notice Fee required to acknowledge an announcement (0.0005 ETH).
    uint256 public constant ACKNOWLEDGE_FEE = 0.0005 ether;

    address public owner;

    /// @dev Acknowledgment structure.
    struct Acknowledgment {
        uint256 announcementId;
        address student;
        string studentGroup;
        uint256 timestamp;
    }

    /// @dev student => announcementId => acknowledged?
    mapping(address => mapping(uint256 => bool)) public hasAcknowledged;

    /// @dev Array of all acknowledgments.
    Acknowledgment[] public acknowledgments;

    /// @dev announcementId => array of acknowledgment indices.
    mapping(uint256 => uint256[]) private acknowledgmentsByAnnouncement;

    event AnnouncementAcknowledged(
        uint256 indexed announcementId,
        address indexed student,
        string studentGroup,
        uint256 timestamp
    );

    error OnlyStudent();
    error InvalidFee();
    error AlreadyAcknowledged();
    error AnnouncementDoesNotExist();
    error WrongGroup();
    error TransferFailed();

    modifier onlyStudent() {
        if (!roleManager.isStudent(msg.sender)) revert OnlyStudent();
        _;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyStudent();
        _;
    }

    constructor(address _roleManager, address _announcementLog) {
        roleManager = IRoleManager(_roleManager);
        announcementLog = IAnnouncementLog(_announcementLog);
        owner = msg.sender;
    }

    /// @dev Compare two strings using keccak256.
    function _compareStrings(string memory a, string memory b) internal pure returns (bool) {
        return keccak256(abi.encodePacked(a)) == keccak256(abi.encodePacked(b));
    }

    /// @notice Acknowledge an announcement (mark as read).
    /// @param announcementId The ID of the announcement to acknowledge.
    function acknowledge(uint256 announcementId) external payable onlyStudent {
        if (msg.value != ACKNOWLEDGE_FEE) revert InvalidFee();
        if (hasAcknowledged[msg.sender][announcementId]) revert AlreadyAcknowledged();

        // Verify announcement exists by checking targetGroup
        string memory targetGroup;
        try announcementLog.getTargetGroup(announcementId) returns (string memory tg) {
            targetGroup = tg;
        } catch {
            revert AnnouncementDoesNotExist();
        }

        string memory studentGroup = roleManager.getGroup(msg.sender);

        if (!_compareStrings(targetGroup, "all") && !_compareStrings(targetGroup, studentGroup)) {
            revert WrongGroup();
        }

        hasAcknowledged[msg.sender][announcementId] = true;

        acknowledgments.push(Acknowledgment({
            announcementId: announcementId,
            student: msg.sender,
            studentGroup: studentGroup,
            timestamp: block.timestamp
        }));

        uint256 index = acknowledgments.length - 1;
        acknowledgmentsByAnnouncement[announcementId].push(index);

        emit AnnouncementAcknowledged(
            announcementId,
            msg.sender,
            studentGroup,
            block.timestamp
        );
    }

    /// @notice Withdraw accumulated fees to the owner.
    function withdrawFees() external onlyOwner {
        (bool sent, ) = payable(owner).call{value: address(this).balance}("");
        if (!sent) revert TransferFailed();
    }

    /// @notice Check if a student has acknowledged an announcement.
    /// @param student The student's address.
    /// @param announcementId The announcement ID.
    /// @return True if acknowledged.
    function hasStudentAcknowledged(
        address student,
        uint256 announcementId
    ) external view returns (bool) {
        return hasAcknowledged[student][announcementId];
    }

    /// @notice Get total number of acknowledgments.
    /// @return The acknowledgment count.
    function getTotalAcknowledgments() external view returns (uint256) {
        return acknowledgments.length;
    }

    /// @notice Get all acknowledgments for a specific announcement.
    /// @param announcementId The announcement ID.
    /// @return An array of Acknowledgment structs.
    function getAcknowledgmentsByAnnouncement(
        uint256 announcementId
    ) external view returns (Acknowledgment[] memory) {
        uint256[] storage indices = acknowledgmentsByAnnouncement[announcementId];
        uint256 len = indices.length;
        Acknowledgment[] memory result = new Acknowledgment[](len);
        for (uint256 i = 0; i < len;) {
            result[i] = acknowledgments[indices[i]];
            unchecked { ++i; }
        }
        return result;
    }
}
