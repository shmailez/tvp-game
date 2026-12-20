// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/TapMatchGame.sol";

interface Vm {
    function startBroadcast() external;
    function stopBroadcast() external;
}

contract DeployScript {
    Vm private constant vm =
        Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (TapMatchGame game) {
        vm.startBroadcast();
        game = new TapMatchGame();
        vm.stopBroadcast();
    }
}
