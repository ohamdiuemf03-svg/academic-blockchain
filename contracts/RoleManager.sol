// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";

/// @title RoleManager
/// @notice Manages roles (Admin, Professor, Student) and student groups.
/// @dev Extends OpenZeppelin AccessControl for role-based access.
///      Groups are stored as strings (e.g., "MF1", "MF2").
contract RoleManager is AccessControl {

    /// @notice Role identifier for professors.
    bytes32 public constant PROFESSOR_ROLE = keccak256("PROFESSOR_ROLE");
    /// @notice Role identifier for students.
    bytes32 public constant STUDENT_ROLE = keccak256("STUDENT_ROLE");
    /// @notice Role identifier for admins.
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    /// @notice Enum representing the available roles.
    enum Role { None, Student, Professor, Admin }

    /// @dev Mapping address => group (e.g., "MF1", "MF2").
    mapping(address => string) private groups;

    event RoleAssigned(address indexed user, bytes32 indexed role);
    event RoleRevoked(address indexed user, bytes32 indexed role);
    event GroupAssigned(address indexed user, string group);

    /// @dev Initializes the contract: deployer gets DEFAULT_ADMIN and ADMIN roles.
    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
    }

    /// @notice Get the profile of a user — role and group.
    /// @param user The address to query.
    /// @return role The role as a Role enum.
    /// @return group The group string (empty if not set).
    function getUserProfile(address user) external view returns (Role role, string memory group) {
        if (hasRole(PROFESSOR_ROLE, user)) return (Role.Professor, groups[user]);
        if (hasRole(STUDENT_ROLE, user)) return (Role.Student, groups[user]);
        if (hasRole(ADMIN_ROLE, user)) return (Role.Admin, groups[user]);
        return (Role.None, groups[user]);
    }

    /// @notice Assign a role to a user.
    /// @param user The address to assign the role to.
    /// @param role The role bytes32 identifier.
    function assignRole(address user, bytes32 role) external onlyRole(ADMIN_ROLE) {
        _grantRole(role, user);
        emit RoleAssigned(user, role);
    }

    /// @notice Revoke a role from a user.
    /// @param user The address to revoke the role from.
    /// @param role The role bytes32 identifier.
    function revokeRoleCustom(address user, bytes32 role) external onlyRole(ADMIN_ROLE) {
        _revokeRole(role, user);
        emit RoleRevoked(user, role);
    }

    /// @notice Assign a group to a user.
    /// @param user The address to assign the group to.
    /// @param group The group string (e.g., "MF1", "MF2").
    function assignGroup(address user, string memory group) external onlyRole(ADMIN_ROLE) {
        groups[user] = group;
        emit GroupAssigned(user, group);
    }

    /// @notice Get the group of a user.
    /// @param user The address to query.
    /// @return The group string.
    function getGroup(address user) external view returns (string memory) {
        return groups[user];
    }

    /// @notice Check if an address has the Professor role.
    /// @param user The address to check.
    /// @return True if professor.
    function isProfessor(address user) external view returns (bool) {
        return hasRole(PROFESSOR_ROLE, user);
    }

    /// @notice Check if an address has the Student role.
    /// @param user The address to check.
    /// @return True if student.
    function isStudent(address user) external view returns (bool) {
        return hasRole(STUDENT_ROLE, user);
    }

    /// @notice Get the numeric role for a user.
    /// @param user The address to query.
    /// @return The Role enum value.
    function getRole(address user) external view returns (Role) {
        if (hasRole(PROFESSOR_ROLE, user)) return Role.Professor;
        if (hasRole(STUDENT_ROLE, user)) return Role.Student;
        if (hasRole(ADMIN_ROLE, user)) return Role.Admin;
        return Role.None;
    }
}
