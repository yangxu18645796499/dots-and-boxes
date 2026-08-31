/**
 * 点格棋棋盘规则。
 *
 * 结构：
 * - getAllEdges 与 totalEdges 描述合法边集合；
 * - getBoxEdges 描述一个盒子的四条边；
 * - claimCompletedBoxes 在落子后认领新完成的盒子并计分。
 *
 * 本文件只处理棋盘，不负责房间、连接或回合阶段，方便独立验证规则 Bug。
 */
import type { PlayerSymbol, RoomState } from './types';

export function getAllEdges(rows: number, cols: number): Set<string> {
  const edges = new Set<string>();
  for (let row = 0; row <= rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      edges.add(`h-${row}-${col}`);
    }
  }
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col <= cols; col += 1) {
      edges.add(`v-${row}-${col}`);
    }
  }
  return edges;
}

export function getBoxEdges(row: number, col: number): string[] {
  return [`h-${row}-${col}`, `h-${row + 1}-${col}`, `v-${row}-${col}`, `v-${row}-${col + 1}`];
}

export function totalEdges(rows: number, cols: number): number {
  return (rows + 1) * cols + rows * (cols + 1);
}

export function claimCompletedBoxes(room: RoomState, symbol: PlayerSymbol): number {
  let completedCount = 0;
  for (let row = 0; row < room.boardRows; row += 1) {
    for (let col = 0; col < room.boardCols; col += 1) {
      const boxKey = `${row}-${col}`;
      if (room.claimedBoxes[boxKey]) {
        continue;
      }
      const completed = getBoxEdges(row, col).every((edge) => Boolean(room.claimedEdges[edge]));
      if (completed) {
        room.claimedBoxes[boxKey] = symbol;
        room.scores[symbol] += 1;
        completedCount += 1;
      }
    }
  }
  return completedCount;
}
