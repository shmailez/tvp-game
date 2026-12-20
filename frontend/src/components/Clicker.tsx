interface ClickerProps {
  energy: number;
  maxEnergy: number;
  tapPower: number;
  entryCost: number;
  onTap: () => void;
  onGoToMatch3: () => void;
}

export function Clicker({
  energy,
  maxEnergy,
  tapPower,
  entryCost,
  onTap,
  onGoToMatch3,
}: ClickerProps) {
  const isFull = energy >= maxEnergy;
  const canStartMatch3 = energy >= entryCost;
  const fillPercent = Math.min(100, Math.round((energy / maxEnergy) * 100));

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.25rem',
        padding: '1.5rem',
        border: '1px solid #ccc',
        borderRadius: '12px',
      }}
    >
      <h2 style={{ margin: 0 }}>Шахта руды</h2>

      {/* Визуальный прогресс-бар шкалы энергии */}
      <div style={{ width: '100%' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '0.4rem',
            fontSize: '0.95rem',
          }}
        >
          <span>Запас энергии</span>
          <strong>
            {energy} / {maxEnergy} ({fillPercent}%)
          </strong>
        </div>

        <div
          role="progressbar"
          aria-valuenow={energy}
          aria-valuemin={0}
          aria-valuemax={maxEnergy}
          style={{
            width: '100%',
            height: '18px',
            backgroundColor: '#e5e7eb',
            borderRadius: '9px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${fillPercent}%`,
              height: '100%',
              backgroundColor: canStartMatch3 ? '#10b981' : '#3b82f6',
              transition: 'width 0.15s ease-out',
            }}
          />
        </div>
        <small style={{ color: '#6b7280' }}>
          Автовосстановление: +1 энергия каждые 3 сек.
        </small>
      </div>

      {/* Главная кнопка кликера */}
      <button
        type="button"
        onClick={onTap}
        disabled={isFull}
        style={{
          width: '180px',
          height: '180px',
          borderRadius: '50%',
          fontSize: '1.15rem',
          fontWeight: 'bold',
          cursor: isFull ? 'not-allowed' : 'pointer',
          border: '4px solid #2563eb',
          backgroundColor: isFull ? '#f3f4f6' : '#dbeafe',
          color: isFull ? '#9ca3af' : '#1e3a8a',
          transition: 'transform 0.05s active',
        }}
      >
        {isFull ? 'Шкала полна' : `Добыть (+${tapPower})`}
      </button>

      {/* Кнопка перехода к переработке руды (Match-3) */}
      <div style={{ width: '100%', textAlign: 'center' }}>
        <button
          type="button"
          onClick={onGoToMatch3}
          disabled={!canStartMatch3}
          style={{
            width: '100%',
            padding: '0.85rem',
            fontSize: '1rem',
            fontWeight: 'bold',
            borderRadius: '8px',
            cursor: canStartMatch3 ? 'pointer' : 'not-allowed',
            backgroundColor: canStartMatch3 ? '#10b981' : '#e5e7eb',
            color: canStartMatch3 ? '#ffffff' : '#6b7280',
            border: 'none',
          }}
        >
          {canStartMatch3
            ? `Начать переработку (Стоимость: ${entryCost} Энергии)`
            : `Нужно еще ${entryCost - energy} Энергии для переработки`}
        </button>
      </div>
    </div>
  );
}
