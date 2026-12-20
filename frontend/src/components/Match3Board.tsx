import { useState, useEffect } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { tapMatchAbi } from '../abi/tapMatchAbi';

interface Match3BoardProps {
  contractAddress: `0x${string}`;
  energy: number;
  entryCost: number;
  isConnected: boolean;
  onConsumeEnergy: () => boolean;
  onRewardClaimed: () => void;
}

const GRID_SIZE = 6;
const TOTAL_CELLS = GRID_SIZE * GRID_SIZE;
const MAX_MOVES = 10;

// 4 стихии из ТЗ
const GEMS = [
  { id: 0, label: '🔥', bg: '#fee2e2', border: '#ef4444' }, // Огонь
  { id: 1, label: '💧', bg: '#dbeafe', border: '#3b82f6' }, // Вода
  { id: 2, label: '🌿', bg: '#dcfce7', border: '#22c55e' }, // Земля
  { id: 3, label: '💨', bg: '#f3e8ff', border: '#a855f7' }, // Воздух
] as const;

type Board = (number | null)[];

// Генерация поля 6x6 без готовых комбинаций из 3+ фишек на старте
function createInitialBoard(): Board {
  const board: number[] = new Array(TOTAL_CELLS).fill(0);

  for (let i = 0; i < TOTAL_CELLS; i++) {
    const row = Math.floor(i / GRID_SIZE);
    const col = i % GRID_SIZE;
    const forbidden = new Set<number>();

    // Проверяем две клетки слева
    if (col >= 2 && board[i - 1] === board[i - 2]) {
      forbidden.add(board[i - 1]);
    }
    // Проверяем две клетки сверху
    if (row >= 2 && board[i - GRID_SIZE] === board[i - 2 * GRID_SIZE]) {
      forbidden.add(board[i - GRID_SIZE]);
    }

    const candidates = [0, 1, 2, 3].filter((id) => !forbidden.has(id));
    board[i] = candidates[Math.floor(Math.random() * candidates.length)];
  }

  return board;
}

// Поиск всех совпадений от 3 в ряд (по горизонтали и вертикали) и расчет очков
function findMatches(board: Board): {
  matchedIndices: Set<number>;
  basePoints: number;
} {
  const matchedIndices = new Set<number>();
  let basePoints = 0;

  const calcPoints = (length: number) => {
    if (length === 3) return 10;
    if (length === 4) return 25;
    return 50; // 5 и более фишек
  };

  // Горизонтальный проход
  for (let r = 0; r < GRID_SIZE; r++) {
    let c = 0;
    while (c < GRID_SIZE) {
      const val = board[r * GRID_SIZE + c];
      if (val === null) {
        c++;
        continue;
      }
      let len = 1;
      while (c + len < GRID_SIZE && board[r * GRID_SIZE + c + len] === val) {
        len++;
      }
      if (len >= 3) {
        basePoints += calcPoints(len);
        for (let k = 0; k < len; k++) {
          matchedIndices.add(r * GRID_SIZE + c + k);
        }
      }
      c += len;
    }
  }

  // Вертикальный проход
  for (let c = 0; c < GRID_SIZE; c++) {
    let r = 0;
    while (r < GRID_SIZE) {
      const val = board[r * GRID_SIZE + c];
      if (val === null) {
        r++;
        continue;
      }
      let len = 1;
      while (r + len < GRID_SIZE && board[(r + len) * GRID_SIZE + c] === val) {
        len++;
      }
      if (len >= 3) {
        basePoints += calcPoints(len);
        for (let k = 0; k < len; k++) {
          matchedIndices.add((r + k) * GRID_SIZE + c);
        }
      }
      r += len;
    }
  }

  return { matchedIndices, basePoints };
}

// Падение верхних фишек вниз и заполнение пустых клеток новыми случайными стихиями
function applyGravityAndRefill(board: Board): Board {
  const nextBoard: Board = [...board];

  for (let c = 0; c < GRID_SIZE; c++) {
    const columnGems: number[] = [];
    for (let r = GRID_SIZE - 1; r >= 0; r--) {
      const val = nextBoard[r * GRID_SIZE + c];
      if (val !== null) {
        columnGems.push(val);
      }
    }

    for (let r = GRID_SIZE - 1; r >= 0; r--) {
      const idx = GRID_SIZE - 1 - r;
      if (idx < columnGems.length) {
        nextBoard[r * GRID_SIZE + c] = columnGems[idx];
      } else {
        nextBoard[r * GRID_SIZE + c] = Math.floor(Math.random() * GEMS.length);
      }
    }
  }

  return nextBoard;
}

// Проверка, являются ли две клетки соседями по горизонтали или вертикали
function areAdjacent(idx1: number, idx2: number): boolean {
  const r1 = Math.floor(idx1 / GRID_SIZE);
  const c1 = idx1 % GRID_SIZE;
  const r2 = Math.floor(idx2 / GRID_SIZE);
  const c2 = idx2 % GRID_SIZE;
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

export function Match3Board({
  contractAddress,
  energy,
  entryCost,
  isConnected,
  onConsumeEnergy,
  onRewardClaimed,
}: Match3BoardProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [movesLeft, setMovesLeft] = useState<number>(MAX_MOVES);
  const [score, setScore] = useState<number>(0);
  const [lastComboInfo, setLastComboInfo] = useState<string>('');
  const [claimedInRound, setClaimedInRound] = useState<boolean>(false);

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

  useEffect(() => {
    if (isConfirmed) {
      setClaimedInRound(true);
      onRewardClaimed();
      reset();
    }
  }, [isConfirmed, onRewardClaimed, reset]);

  const handleStartRound = () => {
    if (!onConsumeEnergy()) return;
    setBoard(createInitialBoard());
    setSelectedIdx(null);
    setMovesLeft(MAX_MOVES);
    setScore(0);
    setLastComboInfo('');
    setClaimedInRound(false);
    reset();
    setIsPlaying(true);
  };

  const handleCellClick = (index: number) => {
    if (!isPlaying || movesLeft <= 0) return;

    if (selectedIdx === null) {
      setSelectedIdx(index);
      return;
    }

    if (selectedIdx === index) {
      setSelectedIdx(null);
      return;
    }

    if (!areAdjacent(selectedIdx, index)) {
      setSelectedIdx(index);
      return;
    }

    const swappedBoard = [...board];
    const temp = swappedBoard[selectedIdx];
    swappedBoard[selectedIdx] = swappedBoard[index];
    swappedBoard[index] = temp;
    setSelectedIdx(null);

    let currentBoard = swappedBoard;
    let { matchedIndices, basePoints } = findMatches(currentBoard);

    if (matchedIndices.size === 0) {
      setLastComboInfo('Нет совпадения — ход не потрачен');
      return;
    }

    let totalTurnPoints = 0;
    let cascadeStep = 0;

    while (matchedIndices.size > 0) {
      const multiplier = cascadeStep === 0 ? 1 : Math.pow(1.5, cascadeStep);
      totalTurnPoints += Math.round(basePoints * multiplier);

      const clearedBoard = currentBoard.map((cell, idx) =>
        matchedIndices.has(idx) ? null : cell
      );
      currentBoard = applyGravityAndRefill(clearedBoard);

      cascadeStep++;
      const nextCheck = findMatches(currentBoard);
      matchedIndices = nextCheck.matchedIndices;
      basePoints = nextCheck.basePoints;
    }

        setBoard(currentBoard);
    setScore((prev) => prev + totalTurnPoints);
    setMovesLeft((prev) => prev - 1);
    setLastComboInfo(
      cascadeStep > 1
        ? `Комбо ×${cascadeStep}! +${totalTurnPoints} очков`
        : `+${totalTurnPoints} очков`
    );
  };

  const handleClaimReward = () => {
    if (!isConnected || score <= 0 || isWalletPromptOpen || isConfirming) return;
    const safeScore = Math.min(score, 5000);
    writeContract({
      address: contractAddress,
      abi: tapMatchAbi,
      functionName: 'claimReward',
      args: [BigInt(safeScore)],
    });
  };

  const isRoundOver = isPlaying && movesLeft === 0;
  const isBusy = isWalletPromptOpen || isConfirming;
  const estimatedGems = (Math.min(score, 5000) / 10).toFixed(1);
  const errorMessage = writeError?.message || receiptError?.message;

  if (!isPlaying) {
    const canStart = energy >= entryCost;
    return (
      <div
        style={{
          padding: '1.5rem',
          border: '1px solid #ccc',
          borderRadius: '12px',
          textAlign: 'center',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Переработка руды (Три в ряд)</h2>
        <p style={{ color: '#4b5563' }}>
          Соберите как можно больше стихий за <strong>{MAX_MOVES} ходов</strong>.
          Каждые <strong>10 очков = 1 GEM</strong>.
        </p>

        <button
          type="button"
          onClick={handleStartRound}
          disabled={!canStart}
          style={{
            padding: '0.85rem 1.5rem',
            fontSize: '1rem',
            fontWeight: 'bold',
            borderRadius: '8px',
            border: 'none',
            cursor: canStart ? 'pointer' : 'not-allowed',
            backgroundColor: canStart ? '#10b981' : '#e5e7eb',
            color: canStart ? '#ffffff' : '#6b7280',
          }}
        >
          {canStart
            ? `Запустить раунд (-${entryCost} Энергии)`
            : `Недостаточно энергии (${energy} / ${entryCost})`}
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1rem',
        padding: '1.25rem',
        border: '1px solid #ccc',
        borderRadius: '12px',
      }}
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '1.05rem',
        }}
      >
        <span>
          Ходов: <strong>{movesLeft}</strong> / {MAX_MOVES}
        </span>
        <span>
          Очки: <strong>{score}</strong> ({estimatedGems} GEM)
        </span>
      </div>

      <div style={{ fontSize: '0.9rem', color: '#059669', minHeight: '1.2rem' }}>
        {lastComboInfo}
      </div>

      <div
        role="grid"
        aria-label="Игровое поле три в ряд"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${GRID_SIZE}, 48px)`,
          gridTemplateRows: `repeat(${GRID_SIZE}, 48px)`,
          gap: '6px',
          padding: '8px',
          backgroundColor: '#f3f4f6',
          borderRadius: '10px',
          opacity: isRoundOver ? 0.6 : 1,
        }}
      >
        {board.map((gemId, idx) => {
          const gem = gemId !== null ? GEMS[gemId] : null;
          const isSelected = selectedIdx === idx;

          return (
            <button
              key={idx}
              type="button"
              disabled={isRoundOver}
              onClick={() => handleCellClick(idx)}
              style={{
                width: '48px',
                height: '48px',
                fontSize: '1.5rem',
                borderRadius: '8px',
                border: isSelected
                  ? '3px solid #111827'
                  : `2px solid ${gem?.border ?? '#ccc'}`,
                backgroundColor: gem?.bg ?? '#fff',
                transform: isSelected ? 'scale(1.08)' : 'scale(1)',
                cursor: isRoundOver ? 'default' : 'pointer',
                transition: 'transform 0.1s ease',
                padding: 0,
              }}
            >
              {gem?.label}
            </button>
          );
        })}
      </div>

      {/* Итоговый блок по завершении 10 ходов */}
      {isRoundOver && (
        <div
          style={{
            width: '100%',
            padding: '1rem',
            borderRadius: '10px',
            backgroundColor: '#f8fafc',
            border: '1px solid #cbd5e1',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.75rem',
          }}
        >
          <h3 style={{ margin: 0 }}>Раунд завершен!</h3>
          <p style={{ margin: 0 }}>
            Набрано <strong>{score}</strong> очков → Награда:{' '}
            <strong>{estimatedGems} GEM</strong>
          </p>

          {!isConnected && (
            <small style={{ color: '#b45309' }}>
              Подключите кошелек в шапке экрана, чтобы забрать GEM в блокчейн.
            </small>
          )}

          {!claimedInRound ? (
            <button
              type="button"
              onClick={handleClaimReward}
              disabled={!isConnected || score === 0 || isBusy}
              style={{
                padding: '0.75rem',
                fontWeight: 'bold',
                borderRadius: '8px',
                border: 'none',
                cursor:
                  !isConnected || score === 0 || isBusy
                    ? 'not-allowed'
                    : 'pointer',
                backgroundColor:
                  isConnected && score > 0 ? '#2563eb' : '#e5e7eb',
                color: isConnected && score > 0 ? '#ffffff' : '#6b7280',
              }}
            >
              {isBusy
                ? 'Loading...'
                : `Забрать награду в блокчейн (${estimatedGems} GEM)`}
            </button>
          ) : (
            <div style={{ color: '#059669', fontWeight: 'bold' }}>
              Награда успешно зачислена на ваш кошелек!
            </div>
          )}

          <button
            type="button"
            onClick={handleStartRound}
            disabled={energy < entryCost || isBusy}
            style={{
              padding: '0.6rem',
              borderRadius: '8px',
              border: '1px solid #9ca3af',
              backgroundColor: '#ffffff',
              cursor: energy < entryCost || isBusy ? 'not-allowed' : 'pointer',
            }}
          >
            {energy >= entryCost
              ? `Сыграть еще раз (-${entryCost} Энергии)`
              : `Вернитесь в Шахту за энергией (${energy}/${entryCost})`}
          </button>

          {errorMessage && (
            <div
              role="alert"
              style={{
                padding: '0.6rem',
                borderRadius: '6px',
                backgroundColor: '#fee2e2',
                color: '#991b1b',
                fontSize: '0.85rem',
                wordBreak: 'break-word',
              }}
            >
              Ошибка: {errorMessage.split('\n')[0]}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
