// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

interface IRoleManager {
    function isProfessor(address user) external view returns (bool);
    function isStudent(address user) external view returns (bool);
    function getGroup(address user) external view returns (string memory);
}
