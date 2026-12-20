// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract TapMatchGame {
    // --- Метаданные токена (обязательны для кошельков и DEX) ---
    string public constant name = "GemToken";
    string public constant symbol = "GEM";
    uint8 public constant decimals = 18;

    // --- Игровые константы (по ТЗ) ---
    uint256 public constant MAX_SCORE_PER_GAME = 5000;
    uint256 public constant POINTS_PER_GEM = 10;
    uint256 public constant CLAIM_COOLDOWN_BLOCKS = 5;
    uint256 public constant BASE_TAP_UPGRADE_COST = 10 * 10 ** 18;
    uint256 public constant BASE_CAPACITY_UPGRADE_COST = 15 * 10 ** 18;

    // --- Состояние ERC-20 ---
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    // --- Игровое состояние игроков ---
    // Храним бонусные уровни (0 = старт), а геттеры возвращают реальный уровень (от 1)
    mapping(address => uint256) private _tapUpgrades;
    mapping(address => uint256) private _capacityUpgrades;
    mapping(address => uint256) public lastClaimBlock;

    // --- Обязательные события стандарта EIP-20 ---
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // --- Игровые события (для мгновенного обновления интерфейса в Wagmi) ---
    event RewardClaimed(address indexed player, uint256 score, uint256 gemAmount);
    event TapUpgraded(address indexed player, uint256 newLevel, uint256 cost);
    event CapacityUpgraded(address indexed player, uint256 newLevel, uint256 cost);

    // --- Кастомные ошибки (экономия газа + понятные логи в Viem/Wagmi) ---
    error ZeroAddress();
    error InsufficientBalance(uint256 available, uint256 required);
    error InsufficientAllowance(uint256 available, uint256 required);
    error InvalidScore(uint256 score, uint256 maxAllowed);
    error ClaimTooSoon(uint256 currentBlock, uint256 nextAllowedBlock);

    // =========================================================================
    // ИГРОВАЯ ЛОГИКА (TAP-TO-EARN + MATCH-3)
    // =========================================================================

    /// @notice Возвращает текущий уровень клика игрока (по умолчанию 1)
    function tapLevel(address player) public view returns (uint256) {
        return _tapUpgrades[player] + 1;
    }

    /// @notice Возвращает текущий уровень емкости энергии игрока (по умолчанию 1)
    function energyCapLevel(address player) public view returns (uint256) {
        return _capacityUpgrades[player] + 1;
    }

    /// @notice Удобный геттер для фронтенда: возвращает все данные игрока за один RPC-запрос
    function getPlayerState(address player)
        external
        view
        returns (
            uint256 gemBalance,
            uint256 currentTapLevel,
            uint256 currentEnergyCapLevel,
            uint256 nextTapCost,
            uint256 nextCapacityCost,
            uint256 nextClaimBlock
        )
    {
        currentTapLevel = tapLevel(player);
        currentEnergyCapLevel = energyCapLevel(player);
        gemBalance = balanceOf[player];
        nextTapCost = BASE_TAP_UPGRADE_COST * currentTapLevel;
        nextCapacityCost = BASE_CAPACITY_UPGRADE_COST * currentEnergyCapLevel;

        uint256 lastBlock = lastClaimBlock[player];
        nextClaimBlock = lastBlock == 0 ? 0 : lastBlock + CLAIM_COOLDOWN_BLOCKS;
    }

    /// @notice Начисление токенов GEM за завершенную партию в «три в ряд»
    /// @param score Количество очков, набранных за раунд
    function claimReward(uint256 score) external {
        if (score == 0 || score > MAX_SCORE_PER_GAME) {
            revert InvalidScore(score, MAX_SCORE_PER_GAME);
        }

        uint256 lastBlock = lastClaimBlock[msg.sender];
        if (lastBlock != 0 && block.number < lastBlock + CLAIM_COOLDOWN_BLOCKS) {
            revert ClaimTooSoon(block.number, lastBlock + CLAIM_COOLDOWN_BLOCKS);
        }

        // Конвертация очков в GEM (10 очков = 1 GEM; точные доли также сохраняются)
        uint256 reward = (score * 10 ** decimals) / POINTS_PER_GEM;

        lastClaimBlock[msg.sender] = block.number;
        _mint(msg.sender, reward);

        emit RewardClaimed(msg.sender, score, reward);
    }

    /// @notice Покупка улучшения «Мощный клик» (+1 к силе тапа) за счет сжигания GEM
    function upgradeTap() external {
        uint256 currentLevel = tapLevel(msg.sender);
        uint256 cost = BASE_TAP_UPGRADE_COST * currentLevel;

        _burn(msg.sender, cost);
        unchecked {
            _tapUpgrades[msg.sender] += 1;
        }

        emit TapUpgraded(msg.sender, currentLevel + 1, cost);
    }

    /// @notice Покупка улучшения «Емкий аккумулятор» (+50 к лимиту энергии) за счет сжигания GEM
    function upgradeCapacity() external {
        uint256 currentLevel = energyCapLevel(msg.sender);
        uint256 cost = BASE_CAPACITY_UPGRADE_COST * currentLevel;

        _burn(msg.sender, cost);
        unchecked {
            _capacityUpgrades[msg.sender] += 1;
        }

        emit CapacityUpgraded(msg.sender, currentLevel + 1, cost);
    }

    // =========================================================================
    // СТАНДАРТНЫЕ ПУБЛИЧНЫЕ МЕТОДЫ ERC-20
    // =========================================================================

    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        _approve(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        uint256 currentAllowance = allowance[from][msg.sender];

        // Поддержка бесконечного апрува (type(uint256).max), который используют DEX (Uniswap/Aerodrome)
        if (currentAllowance != type(uint256).max) {
            if (currentAllowance < amount) {
                revert InsufficientAllowance(currentAllowance, amount);
            }
            unchecked {
                _approve(from, msg.sender, currentAllowance - amount);
            }
        }

        _transfer(from, to, amount);
        return true;
    }

    // =========================================================================
    // ВНУТРЕННИЕ БАЗОВЫЕ ФУНКЦИИ ERC-20
    // =========================================================================

    function _transfer(address from, address to, uint256 amount) internal {
        if (from == address(0) || to == address(0)) revert ZeroAddress();

        uint256 fromBalance = balanceOf[from];
        if (fromBalance < amount) {
            revert InsufficientBalance(fromBalance, amount);
        }

        unchecked {
            balanceOf[from] = fromBalance - amount;
            balanceOf[to] += amount;
        }

        emit Transfer(from, to, amount);
    }

    function _approve(address owner, address spender, uint256 amount) internal {
        if (owner == address(0) || spender == address(0)) revert ZeroAddress();

        allowance[owner][spender] = amount;
        emit Approval(owner, spender, amount);
    }

    function _mint(address to, uint256 amount) internal {
        if (to == address(0)) revert ZeroAddress();

        totalSupply += amount;
        unchecked {
            balanceOf[to] += amount;
        }

        emit Transfer(address(0), to, amount);
    }

    function _burn(address from, uint256 amount) internal {
        if (from == address(0)) revert ZeroAddress();

        uint256 accountBalance = balanceOf[from];
        if (accountBalance < amount) {
            revert InsufficientBalance(accountBalance, amount);
        }

        unchecked {
            balanceOf[from] = accountBalance - amount;
            totalSupply -= amount;
        }

        emit Transfer(from, address(0), amount);
    }
}
