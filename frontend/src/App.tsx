import { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  WagmiProvider,
  useAccount,
  useConnect,
  useDisconnect,
  useReadContract,
} from 'wagmi';
import { formatUnits } from 'viem';
import { wagmiConfig } from './wagmi';
import { tapMatchAbi } from './abi/tapMatchAbi';
import { Clicker } from './components/Clicker';
import { Match3Board } from './components/Match3Board';
import { Shop } from './components/Shop';

const queryClient = new QueryClient();

// Адрес контракта берется из frontend/.env.local (VITE_CONTRACT_ADDRESS=0x...)
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;

const tabs = ['Шахта', 'Переработка', 'Магазин', 'Правила'] as const;
type Tab = (typeof tabs)[number];

const MATCH3_ENTRY_COST = 50;

function GameScreen() {
  const [activeTab, setActiveTab] = useState<Tab>('Шахта');
  const [energy, setEnergy] = useState<number>(0);

  const { address, isConnected } = useAccount();
  const { connectors, connect } = useConnect();
  const { disconnect } = useDisconnect();

  // Читаем все данные игрока из контракта за один RPC-запрос
  const { data: playerState, refetch: refetchPlayerState } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: tapMatchAbi,
    chainId: 31337,
    functionName: 'getPlayerState',
    args: address ? [address] : undefined,
    query: {
      enabled: Boolean(isConnected && address && CONTRACT_ADDRESS),
    },
  });

  // Распаковываем кортеж, который возвращает getPlayerState в TapMatchGame.sol
  const gemBalance = playerState ? playerState[0] : 0n;
  const tapLevel = playerState ? Number(playerState[1]) : 1;
  const energyCapLevel = playerState ? Number(playerState[2]) : 1;
  const nextTapCost = playerState ? playerState[3] : 10n * 10n ** 18n;
  const nextCapacityCost = playerState ? playerState[4] : 15n * 10n ** 18n;

  // Лимит энергии по ТЗ: 100 на 1-м уровне + 50 за каждый следующий уровень
  const maxEnergy = 100 + (energyCapLevel - 1) * 50;

  // Пассивная регенерация: +1 энергия каждые 3 секунды до maxEnergy
  useEffect(() => {
    const timer = setInterval(() => {
      setEnergy((prev) => (prev < maxEnergy ? prev + 1 : prev));
    }, 3000);

    return () => clearInterval(timer);
  }, [maxEnergy]);

  const handleMineTap = () => {
    setEnergy((prev) => Math.min(maxEnergy, prev + tapLevel));
  };

  const handleStartMatch3 = () => {
    if (energy < MATCH3_ENTRY_COST) return false;
    setEnergy((prev) => prev - MATCH3_ENTRY_COST);
    return true;
  };

  const formattedGems = Number(formatUnits(gemBalance, 18)).toFixed(2);

  return (
    <main style={{ maxWidth: '640px', margin: '0 auto', padding: '1rem' }}>
      {/* Шапка: Кошелек, баланс GEM и шкала Энергии */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          paddingBottom: '1rem',
          borderBottom: '1px solid #ccc',
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Tap Match</h1>
          {isConnected && address && (
            <small>
              Кошелек: {address.slice(0, 6)}...{address.slice(-4)}
            </small>
          )}
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span>
            <strong>GEM:</strong> {formattedGems}
          </span>
          <span>
            <strong>Энергия:</strong> {energy} / {maxEnergy}
          </span>

          {isConnected ? (
            <button type="button" onClick={() => disconnect()}>
              Отключить
            </button>
          ) : (
            connectors.map((connector) => (
              <button
                key={connector.uid}
                type="button"
                onClick={() => connect({ connector })}
              >
                Подключить ({connector.name})
              </button>
            ))
          )}
        </div>
      </header>

      {/* Навигация по разделам игры */}
      <nav
        aria-label="Основная навигация"
        style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            style={{
              fontWeight: activeTab === tab ? 'bold' : 'normal',
            }}
          >
            {tab}
          </button>
        ))}
      </nav>

      {/* Основная рабочая область */}
      <section aria-live="polite">
        {activeTab === 'Шахта' && (
          <Clicker
            energy={energy}
            maxEnergy={maxEnergy}
            tapPower={tapLevel}
            entryCost={MATCH3_ENTRY_COST}
            onTap={handleMineTap}
            onGoToMatch3={() => setActiveTab('Переработка')}
          />
        )}

        {activeTab === 'Переработка' && (
          <Match3Board
            contractAddress={CONTRACT_ADDRESS}
            energy={energy}
            entryCost={MATCH3_ENTRY_COST}
            isConnected={isConnected}
            onConsumeEnergy={handleStartMatch3}
            onRewardClaimed={() => refetchPlayerState()}
          />
        )}

        {activeTab === 'Магазин' && (
          <Shop
            contractAddress={CONTRACT_ADDRESS}
            gemBalance={gemBalance}
            tapLevel={tapLevel}
            energyCapLevel={energyCapLevel}
            nextTapCost={nextTapCost}
            nextCapacityCost={nextCapacityCost}
            isConnected={isConnected}
            onUpgraded={() => refetchPlayerState()}
          />
        )}

        {activeTab === 'Правила' && (
          <div>
            <h2>Правила игры</h2>
            <ul>
              <li>
                <strong>1. Шахта:</strong> Тапайте по руде, чтобы копить
                Энергию (+{tapLevel} за тап, +1 каждые 3 сек).
              </li>
              <li>
                <strong>2. Переработка:</strong> Потратьте {MATCH3_ENTRY_COST}{' '}
                Энергии на раунд «три в ряд» (10 ходов).
              </li>
              <li>
                <strong>3. Награда:</strong> Обменяйте набранные очки в
                блокчейн по курсу 10 очков = 1 GEM.
              </li>
              <li>
                <strong>4. Магазин:</strong> Сжигайте GEM, чтобы усилить клик и
                увеличить запас энергии.
              </li>
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}

export default function App() {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <GameScreen />
      </QueryClientProvider>
    </WagmiProvider>
  );
}
