export const tapMatchAbi = [
  // =========================================================================
  // ИГРОВЫЕ МЕТОДЫ ЧТЕНИЯ (VIEW)
  // =========================================================================
  {
    type: 'function',
    name: 'getPlayerState',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [
      { name: 'gemBalance', type: 'uint256' },
      { name: 'currentTapLevel', type: 'uint256' },
      { name: 'currentEnergyCapLevel', type: 'uint256' },
      { name: 'nextTapCost', type: 'uint256' },
      { name: 'nextCapacityCost', type: 'uint256' },
      { name: 'nextClaimBlock', type: 'uint256' },
    ],
  },
  {
    type: 'function',
    name: 'tapLevel',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'energyCapLevel',
    stateMutability: 'view',
    inputs: [{ name: 'player', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'lastClaimBlock',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },

  // =========================================================================
  // ИГРОВЫЕ ТРАНЗАКЦИИ (WRITE)
  // =========================================================================
  {
    type: 'function',
    name: 'claimReward',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'score', type: 'uint256' }],
    outputs: [],
  },
  {
    type: 'function',
    name: 'upgradeTap',
    stateMutability: 'nonpayable',
    inputs: [],
    outputs: [],
  },
  {
    type: 'function',
    name: 'upgradeCapacity',
    stateMutability: 'nonpayable',
    inputs: [],
    outputs: [],
  },

  // =========================================================================
  // СТАНДАРТНЫЕ МЕТОДЫ ERC-20
  // =========================================================================
  {
    type: 'function',
    name: 'name',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'symbol',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'string' }],
  },
  {
    type: 'function',
    name: 'decimals',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint8' }],
  },
  {
    type: 'function',
    name: 'totalSupply',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'balanceOf',
    stateMutability: 'view',
    inputs: [{ name: '', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'allowance',
    stateMutability: 'view',
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'address' },
    ],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'transfer',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'approve',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
  {
    type: 'function',
    name: 'transferFrom',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'from', type: 'address' },
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },

  // =========================================================================
  // СОБЫТИЯ (EVENTS)
  // =========================================================================
  {
    type: 'event',
    name: 'RewardClaimed',
    inputs: [
      { name: 'player', type: 'address', indexed: true },
      { name: 'score', type: 'uint256', indexed: false },
      { name: 'gemAmount', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'TapUpgraded',
    inputs: [
      { name: 'player', type: 'address', indexed: true },
      { name: 'newLevel', type: 'uint256', indexed: false },
      { name: 'cost', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'CapacityUpgraded',
    inputs: [
      { name: 'player', type: 'address', indexed: true },
      { name: 'newLevel', type: 'uint256', indexed: false },
      { name: 'cost', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'Transfer',
    inputs: [
      { name: 'from', type: 'address', indexed: true },
      { name: 'to', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
  },
  {
    type: 'event',
    name: 'Approval',
    inputs: [
      { name: 'owner', type: 'address', indexed: true },
      { name: 'spender', type: 'address', indexed: true },
      { name: 'value', type: 'uint256', indexed: false },
    ],
  },

  // =========================================================================
  // КАСТОМНЫЕ ОШИБКИ (ДЛЯ ПОНЯТНЫХ УВЕДОМЛЕНИЙ В VIEM)
  // =========================================================================
  { type: 'error', name: 'ZeroAddress', inputs: [] },
  {
    type: 'error',
    name: 'InsufficientBalance',
    inputs: [
      { name: 'available', type: 'uint256' },
      { name: 'required', type: 'uint256' },
    ],
  },
  {
    type: 'error',
    name: 'InsufficientAllowance',
    inputs: [
      { name: 'available', type: 'uint256' },
      { name: 'required', type: 'uint256' },
    ],
  },
  {
    type: 'error',
    name: 'InvalidScore',
    inputs: [
      { name: 'score', type: 'uint256' },
      { name: 'maxAllowed', type: 'uint256' },
    ],
  },
  {
    type: 'error',
    name: 'ClaimTooSoon',
    inputs: [
      { name: 'currentBlock', type: 'uint256' },
      { name: 'nextAllowedBlock', type: 'uint256' },
    ],
  },
] as const;
