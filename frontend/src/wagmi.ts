import { createConfig, http } from 'wagmi';
import { foundry, baseSepolia } from 'wagmi/chains';
import { injected, mock } from 'wagmi/connectors';

const mockAccount = import.meta.env.VITE_MOCK_ACCOUNT as `0x${string}` | undefined;

export const wagmiConfig = createConfig({
  chains: [foundry, baseSepolia],
  connectors: [
    injected(),
    mock({
      accounts: ['0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266'],
    }),
  ],
  transports: {
    [foundry.id]: http('http://127.0.0.1:8545'),
    [baseSepolia.id]: http(),
  },
});
