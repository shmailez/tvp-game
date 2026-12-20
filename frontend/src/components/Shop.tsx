import { useState, useEffect } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { formatUnits } from 'viem';
import { tapMatchAbi } from '../abi/tapMatchAbi';

interface ShopProps {
  contractAddress: `0x${string}`;
  gemBalance: bigint;
  tapLevel: number;
  energyCapLevel: number;
  nextTapCost: bigint;
  nextCapacityCost: bigint;
  isConnected: boolean;
  onUpgraded: () => void;
}

export function Shop({
  contractAddress,
  gemBalance,
  tapLevel,
  energyCapLevel,
  nextTapCost,
  nextCapacityCost,
  isConnected,
  onUpgraded,
}: ShopProps) {
  const [activeUpgrade, setActiveUpgrade] = useState<'tap' | 'capacity' | null>(
    null
  );

  const {
    data: txHash,
    writeContract,
    isPending: isWalletPromptOpen,
    error: writeError,
    reset,
  } = useWriteContract();

  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Как только блок с транзакцией подтвержден — обновляем данные игрока в App.tsx
  useEffect(() => {
    if (isConfirmed) {
      setActiveUpgrade(null);
      onUpgraded();
      reset();
    }
  }, [isConfirmed, onUpgraded, reset]);

  const isBusy = isWalletPromptOpen || isConfirming;
  const canAffordTap = gemBalance >= nextTapCost;
  const canAffordCapacity = gemBalance >= nextCapacityCost;

  const handleUpgradeTap = () => {
    if (!isConnected || !canAffordTap || isBusy) return;
    setActiveUpgrade('tap');
    writeContract({
      address: contractAddress,
      abi: tapMatchAbi,
      functionName: 'upgradeTap',
    });
  };

  const handleUpgradeCapacity = () => {
    if (!isConnected || !canAffordCapacity || isBusy) return;
    setActiveUpgrade('capacity');
    writeContract({
      address: contractAddress,
      abi: tapMatchAbi,
      functionName: 'upgradeCapacity',
    });
  };

  const currentMaxEnergy = 100 + (energyCapLevel - 1) * 50;
  const errorMessage = writeError?.message || receiptError?.message;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <h2 style={{ margin: 0 }}>Магазин улучшений</h2>

      {!isConnected && (
        <p style={{ color: '#b45309', margin: 0 }}>
          Подключите кошелек в шапке экрана, чтобы покупать улучшения за GEM.
        </p>
      )}

      {/* Карточка 1: Мощный клик */}
      <div
        style={{
          padding: '1rem',
          border: '1px solid #ccc',
          borderRadius: '10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 style={{ margin: '0 0 0.35rem 0' }}>
            Мощный клик (Уровень {tapLevel})
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#4b5563' }}>
            Текущая добыча: <strong>+{tapLevel}</strong> энергии за тап → станет{' '}
            <strong>+{tapLevel + 1}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleUpgradeTap}
          disabled={!isConnected || !canAffordTap || isBusy}
          style={{
            padding: '0.65rem 1rem',
            fontWeight: 'bold',
            borderRadius: '8px',
            border: 'none',
            cursor:
              !isConnected || !canAffordTap || isBusy
                ? 'not-allowed'
                : 'pointer',
            backgroundColor:
              isConnected && canAffordTap ? '#2563eb' : '#e5e7eb',
            color: isConnected && canAffordTap ? '#ffffff' : '#6b7280',
          }}
        >
          {isBusy && activeUpgrade === 'tap'
            ? 'Loading...'
            : `Улучшить (${formatUnits(nextTapCost, 18)} GEM)`}
        </button>
      </div>

      {/* Карточка 2: Емкий аккумулятор */}
      <div
        style={{
          padding: '1rem',
          border: '1px solid #ccc',
          borderRadius: '10px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 style={{ margin: '0 0 0.35rem 0' }}>
            Емкий аккумулятор (Уровень {energyCapLevel})
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#4b5563' }}>
            Текущий лимит: <strong>{currentMaxEnergy}</strong> энергии → станет{' '}
            <strong>{currentMaxEnergy + 50}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleUpgradeCapacity}
          disabled={!isConnected || !canAffordCapacity || isBusy}
          style={{
            padding: '0.65rem 1rem',
            fontWeight: 'bold',
            borderRadius: '8px',
            border: 'none',
            cursor:
              !isConnected || !canAffordCapacity || isBusy
                ? 'not-allowed'
                : 'pointer',
            backgroundColor:
              isConnected && canAffordCapacity ? '#2563eb' : '#e5e7eb',
            color: isConnected && canAffordCapacity ? '#ffffff' : '#6b7280',
          }}
        >
          {isBusy && activeUpgrade === 'capacity'
            ? 'Loading...'
            : `Улучшить (${formatUnits(nextCapacityCost, 18)} GEM)`}
        </button>
      </div>

      {/* Вывод ошибки блокчейна, если транзакция была отклонена */}
      {errorMessage && (
        <div
          role="alert"
          style={{
            padding: '0.75rem',
            borderRadius: '8px',
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            fontSize: '0.85rem',
            wordBreak: 'break-word',
          }}
        >
          Ошибка транзакции: {errorMessage.split('\n')[0]}
        </div>
      )}
    </div>
  );
}
