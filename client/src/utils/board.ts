/**
 * 前端棋盘输入、边标识与历史回放计算。
 *
 * 结构：
 * - parseBoardSpec 校验 m*n 输入；
 * - edgeId 统一构造边 ID；
 * - buildReplaySnapshot 从历史落子序列还原指定步骤的边和盒子。
 *
 * 这些函数无 React 状态和网络依赖，可直接单元测试。
 */
import { MAX_BOARD_SIZE, MIN_BOARD_SIZE } from '../config/runtime';
import type { PlayerSymbol, RoundHistoryItem } from '../types/game';

export function edgeId(orientation: 'h' | 'v', row: number, col: number): string {
  return `${orientation}-${row}-${col}`;
}

export function parseBoardSpec(spec: string): { rows: number; cols: number } | null {
  const matched = spec.trim().match(/^(\d+)\s*[xX*]\s*(\d+)$/);
  if (!matched) {
    return null;
  }
  const rows = Number(matched[1]);
  const cols = Number(matched[2]);
  const valid =
    Number.isInteger(rows) &&
    Number.isInteger(cols) &&
    rows >= MIN_BOARD_SIZE &&
    rows <= MAX_BOARD_SIZE &&
    cols >= MIN_BOARD_SIZE &&
    cols <= MAX_BOARD_SIZE;
  return valid ? { rows, cols } : null;
}

export function buildReplaySnapshot(round: RoundHistoryItem, step: number): {
  edges: Record<string, PlayerSymbol>;
  boxes: Record<string, PlayerSymbol>;
} {
  const sequence = (round.moveOrder ?? []).slice(0, step);
  const edges: Record<string, PlayerSymbol> = {};
  sequence.forEach((id) => {
    const owner = round.finalClaimedEdges[id];
    if (owner) {
      edges[id] = owner;
    }
  });

  const boxes: Record<string, PlayerSymbol> = {};
  Object.entries(round.finalClaimedBoxes).forEach(([boxKey, fallbackOwner]) => {
    const [row, col] = boxKey.split('-').map(Number);
    const surrounding = [
      `h-${row}-${col}`,
      `h-${row + 1}-${col}`,
      `v-${row}-${col}`,
      `v-${row}-${col + 1}`,
    ];
    const indexes = surrounding.map((id) => sequence.indexOf(id));
    if (indexes.every((index) => index >= 0)) {
      const lastIndex = Math.max(...indexes);
      boxes[boxKey] = round.finalClaimedEdges[surrounding[indexes.indexOf(lastIndex)]] ?? fallbackOwner;
    }
  });
  return { edges, boxes };
}
