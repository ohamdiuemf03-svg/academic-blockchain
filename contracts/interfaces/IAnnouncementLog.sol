// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/// @title IAnnouncementLog
/// @notice Interface for AnnouncementLog used by AcknowledgmentLog.
interface IAnnouncementLog {
    /// @notice Get the target group of an announcement.
    /// @param id The announcement ID.
    /// @return The target group string.
    function getTargetGroup(uint256 id) external view returns (string memory);
}
