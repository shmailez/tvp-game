import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { wagmiConfig } from './wagmi';

const queryClient = new QueryClient();
const tabs = ['Играть', 'Правила', 'Профиль'] as const;
type Tab = (typeof tabs)[number];

function GameScreen() {
  const [activeTab, setActiveTab] = useState<Tab>('Играть');

  return (
    <main>
      <h1>Tap Match</h1>
      <nav aria-label="Основная навигация">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>
      <section aria-live="polite">
        <h2>{activeTab}</h2>
        <p>Добро пожаловать в Tap Match.</p>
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
