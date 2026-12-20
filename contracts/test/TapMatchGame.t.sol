// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/TapMatchGame.sol";

contract TapMatchGameTest {
    function testDeploys() public {
        TapMatchGame game = new TapMatchGame();
        require(address(game) != address(0), "deployment failed");
    }
}
