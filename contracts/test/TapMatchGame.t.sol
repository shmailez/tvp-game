// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/TapMatchGame.sol";

interface Vm {
    function roll(uint256 newHeight) external;
    function prank(address msgSender) external;
    function expectRevert(bytes4 revertData) external;
}

contract TapMatchGameTest {
    Vm private constant vm =
        Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    TapMatchGame private game;
    address private constant PLAYER_1 = address(0x1111);
    address private constant PLAYER_2 = address(0x2222);

    // Функция setUp() автоматически запускается Foundry перед КАЖДЫМ тестом
    function setUp() public {
        game = new TapMatchGame();
        // Устанавливаем стартовый блок (в локальном тесте он равен 1)
        vm.roll(100);
    }

    // 1. Проверка начального состояния контракта и игрока
    function testInitialState() public view {
        require(address(game) != address(0), "deployment failed");
        require(
            keccak256(bytes(game.name())) == keccak256(bytes("GemToken")),
            "wrong name"
        );
        require(
            keccak256(bytes(game.symbol())) == keccak256(bytes("GEM")),
            "wrong symbol"
        );
        require(game.decimals() == 18, "wrong decimals");

        (
            uint256 gemBalance,
            uint256 currentTapLevel,
            uint256 currentEnergyCapLevel,
            uint256 nextTapCost,
            uint256 nextCapacityCost,
            uint256 nextClaimBlock
        ) = game.getPlayerState(PLAYER_1);

        require(gemBalance == 0, "initial balance should be 0");
        require(currentTapLevel == 1, "initial tap level should be 1");
        require(currentEnergyCapLevel == 1, "initial capacity level should be 1");
        require(nextTapCost == 10 * 10 ** 18, "wrong initial tap cost");
        require(nextCapacityCost == 15 * 10 ** 18, "wrong initial capacity cost");
        require(nextClaimBlock == 0, "initial nextClaimBlock should be 0");
    }

    // 2. Начисление награды за игру и проверка дробных долей GEM
    function testClaimReward() public {
        vm.prank(PLAYER_1);
        game.claimReward(155); // 155 очков = 15.5 GEM

        uint256 expectedReward = (155 * 10 ** 18) / 10;
        require(game.balanceOf(PLAYER_1) == expectedReward, "wrong reward minted");
        require(game.totalSupply() == expectedReward, "wrong total supply");
        require(game.lastClaimBlock(PLAYER_1) == 100, "lastClaimBlock not updated");
    }

    // 3. Проверка защиты от спама (кулдаун блоков) и некорректных очков
    function testClaimRestrictions() public {
        // Ошибка при 0 очков
        vm.prank(PLAYER_1);
        vm.expectRevert(TapMatchGame.InvalidScore.selector);
        game.claimReward(0);

        // Ошибка при превышении лимита (5001 > 5000)
        vm.prank(PLAYER_1);
        vm.expectRevert(TapMatchGame.InvalidScore.selector);
        game.claimReward(5001);

        // Успешный первый клейм на блоке 100
        vm.prank(PLAYER_1);
        game.claimReward(100);

        // Попытка забрать награду на блоке 104 (прошло 4 блока из 5) -> должна упасть
        vm.roll(104);
        vm.prank(PLAYER_1);
        vm.expectRevert(TapMatchGame.ClaimTooSoon.selector);
        game.claimReward(100);

        // Перематываем на блок 105 (прошло ровно 5 блоков) -> должно сработать
        vm.roll(105);
        vm.prank(PLAYER_1);
        game.claimReward(100);
        require(game.balanceOf(PLAYER_1) == 20 * 10 ** 18, "second claim failed");
    }

    // 4. Покупка апгрейдов, сжигание токенов и рост стоимости следующего уровня
    function testUpgrades() public {
        // Начисляем игроку 30 GEM (300 очков)
        vm.prank(PLAYER_1);
        game.claimReward(300);

        // Покупаем улучшение клика (стоит 10 GEM)
        vm.prank(PLAYER_1);
        game.upgradeTap();

        require(game.tapLevel(PLAYER_1) == 2, "tap level did not increase");
        require(game.balanceOf(PLAYER_1) == 20 * 10 ** 18, "10 GEM should be burned");
        require(game.totalSupply() == 20 * 10 ** 18, "totalSupply did not decrease");

        // Покупаем улучшение энергии (стоит 15 GEM)
        vm.prank(PLAYER_1);
        game.upgradeCapacity();

        require(game.energyCapLevel(PLAYER_1) == 2, "capacity level did not increase");
        require(game.balanceOf(PLAYER_1) == 5 * 10 ** 18, "15 GEM should be burned");

        // Проверяем, что цена следующего уровня удвоилась, а при нехватке баланса идет отказ
        (, , , uint256 nextTapCost, uint256 nextCapCost, ) = game.getPlayerState(PLAYER_1);
        require(nextTapCost == 20 * 10 ** 18, "next tap cost should double");
        require(nextCapCost == 30 * 10 ** 18, "next cap cost should double");

        vm.prank(PLAYER_1);
        vm.expectRevert(TapMatchGame.InsufficientBalance.selector);
        game.upgradeTap(); // Осталось 5 GEM, а нужно 20 GEM -> отказ
    }

    // 5. Проверка совместимости ERC-20 (переводы и апрувы для кошельков и бирж)
    function testERC20Transfers() public {
        vm.prank(PLAYER_1);
        game.claimReward(500); // 50 GEM

        // Прямой перевод transfer() от PLAYER_1 к PLAYER_2
        vm.prank(PLAYER_1);
        bool okTransfer = game.transfer(PLAYER_2, 20 * 10 ** 18);
        require(okTransfer, "transfer returned false");
        require(game.balanceOf(PLAYER_1) == 30 * 10 ** 18, "sender balance wrong");
        require(game.balanceOf(PLAYER_2) == 20 * 10 ** 18, "receiver balance wrong");

        // Выдача разрешения approve() и списание через transferFrom() (механика DEX)
        vm.prank(PLAYER_1);
        bool okApprove = game.approve(PLAYER_2, 15 * 10 ** 18);
        require(okApprove, "approve returned false");
        require(game.allowance(PLAYER_1, PLAYER_2) == 15 * 10 ** 18, "allowance wrong");

        vm.prank(PLAYER_2);
        bool okTransferFrom = game.transferFrom(PLAYER_1, PLAYER_2, 10 * 10 ** 18);
        require(okTransferFrom, "transferFrom returned false");
        require(game.balanceOf(PLAYER_1) == 20 * 10 ** 18, "balance after transferFrom wrong");
        require(game.balanceOf(PLAYER_2) == 30 * 10 ** 18, "receiver after transferFrom wrong");
        require(game.allowance(PLAYER_1, PLAYER_2) == 5 * 10 ** 18, "remaining allowance wrong");
    }
}

