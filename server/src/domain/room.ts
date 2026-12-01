/**
 * 房间生命周期与对局阶段规则。
 *
 * 结构：
 * - 创建房间、令牌和规格清洗；
 * - 查找玩家、空缺席位与记录终局；
 * - 重置单局、处理待定规格提议；
 * - reconcileRoomStatus 统一推导 waiting/rolling/playing/finished。
 *
 * Socket 处理器只表达“发生了什么”，所有可复用的房间状态变化集中在这里。
 */
import { DEFAULT_BOARD_SIZE, MAX_BOARD_SIZE, MIN_BOARD_SIZE } from "../config";
import { totalEdges } from "./board";
import type { Player, PlayerSymbol, RoomState } from "./types";

export function createRoomId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id = "";
  for (let index = 0; index < 6; index += 1) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export function createUniqueRoomId(
  existingRooms: ReadonlyMap<string, RoomState>,
): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = createRoomId();
    if (!existingRooms.has(candidate)) {
      return candidate;
    }
  }
  return `${createRoomId()}${Date.now().toString(36).slice(-2).toUpperCase()}`;
}

export function sanitizeSize(size?: number): number {
  if (typeof size !== "number" || Number.isNaN(size)) {
    return DEFAULT_BOARD_SIZE;
  }
  return Math.min(MAX_BOARD_SIZE, Math.max(MIN_BOARD_SIZE, Math.floor(size)));
}

export function createPlayerToken(): string {
  return `p_${Math.random().toString(36).slice(2, 12)}`;
}

export function createRoomState(input: {
  roomId: string;
  boardRows: number;
  boardCols: number;
  playerId: string;
  playerName: string;
  playerToken: string;
  nonce?: string;
}): RoomState {
  return {
    roomId: input.roomId,
    boardRows: input.boardRows,
    boardCols: input.boardCols,
    players: [
      {
        id: input.playerId,
        name: input.playerName || "Player A",
        symbol: "A",
        token: input.playerToken,
        nonce: input.nonce,
        connected: true,
      },
    ],
    readyBySymbol: { A: false, B: false },
    currentTurn: "A",
    starter: null,
    diceRolls: { A: null, B: null },
    claimedEdges: {},
    claimedBoxes: {},
    scores: { A: 0, B: 0 },
    roundNumber: 1,
    seriesScore: { A: 0, B: 0 },
    roundHistory: [],
    chatHistory: [],
    nextRoundVotes: { A: false, B: false },
    boardProposal: null,
    spectators: [],
    moveOrder: [],
    specAgreed: false,
    specAgreedOnce: false,
    status: "waiting",
    winner: null,
  };
}

export function getPlayerSymbol(
  room: RoomState,
  socketId: string,
): PlayerSymbol | null {
  return room.players.find((player) => player.id === socketId)?.symbol ?? null;
}

export function getPlayerBySocket(
  room: RoomState,
  socketId: string,
): Player | null {
  return room.players.find((player) => player.id === socketId) ?? null;
}

export function getVacantSymbol(room: RoomState): PlayerSymbol | null {
  if (!room.players.some((player) => player.symbol === "A")) {
    return "A";
  }
  if (!room.players.some((player) => player.symbol === "B")) {
    return "B";
  }
  return null;
}

export function hasActiveMoves(room: RoomState): boolean {
  return Object.keys(room.claimedEdges).length > 0;
}

export function hasRoundBeenRecorded(room: RoomState): boolean {
  return room.roundHistory.some(
    (item) => item.roundNumber === room.roundNumber,
  );
}

function recordFinishedRound(room: RoomState): void {
  if (room.status !== "finished" || hasRoundBeenRecorded(room)) {
    return;
  }
  room.roundHistory.push({
    roundNumber: room.roundNumber,
    boardRows: room.boardRows,
    boardCols: room.boardCols,
    starter: room.starter,
    winner: room.winner,
    scores: { ...room.scores },
    finalClaimedEdges: { ...room.claimedEdges },
    finalClaimedBoxes: { ...room.claimedBoxes },
    moveOrder: [...room.moveOrder],
    finishedAt: Date.now(),
  });
  if (room.winner === "A" || room.winner === "B") {
    room.seriesScore[room.winner] += 1;
  }
}

export function resetRoundState(room: RoomState): void {
  room.claimedEdges = {};
  room.claimedBoxes = {};
  room.scores = { A: 0, B: 0 };
  room.readyBySymbol = { A: false, B: false };
  room.diceRolls = { A: null, B: null };
  room.nextRoundVotes = { A: false, B: false };
  room.boardProposal = null;
  room.moveOrder = [];
  room.specAgreed = false;
  room.starter = null;
  room.currentTurn = "A";
  room.winner = null;
  room.status = "waiting";
}

export function invalidatePendingProposal(room: RoomState): void {
  if (!room.boardProposal) {
    return;
  }
  room.chatHistory.forEach((message) => {
    if (
      message.kind === "board-proposal" &&
      message.proposal?.status === "pending"
    ) {
      message.proposal.status = "rejected";
    }
  });
  room.boardProposal = null;
}

function updateWinner(room: RoomState): void {
  if (
    Object.keys(room.claimedEdges).length !==
    totalEdges(room.boardRows, room.boardCols)
  ) {
    room.winner = null;
    return;
  }
  room.status = "finished";
  room.winner =
    room.scores.A > room.scores.B
      ? "A"
      : room.scores.B > room.scores.A
        ? "B"
        : "draw";
  recordFinishedRound(room);
}

export function reconcileRoomStatus(room: RoomState): void {
  updateWinner(room);
  if (room.status === "finished") {
    return;
  }
  if (
    room.players.length < 2 ||
    room.players.some((player) => !player.connected)
  ) {
    room.status = "waiting";
    return;
  }
  if (hasActiveMoves(room)) {
    room.status = "playing";
    return;
  }
  if (!room.readyBySymbol.A || !room.readyBySymbol.B) {
    room.status = "waiting";
    return;
  }
  const bothRolled =
    typeof room.diceRolls.A === "number" &&
    typeof room.diceRolls.B === "number";
  if (bothRolled && room.starter) {
    room.status = "playing";
    room.currentTurn = room.starter;
    return;
  }
  room.status = "rolling";
}
