/**
 * 浏览器端使用的游戏状态与消息类型。
 *
 * 结构：
 * - RoomState 是服务端 room_state 快照的客户端视图；
 * - Player、RoundHistoryItem 和 ChatMessage 是页面各功能共享的数据；
 * - SessionState 与 PlayerIdentity 只用于浏览器会话恢复。
 *
 * 本文件只定义数据形状，不保存状态、不发请求，便于核对前后端协议字段。
 */
export type PlayerSymbol = "A" | "B";
export type GameStatus = "waiting" | "rolling" | "playing" | "finished";

export type Player = {
  id: string;
  name: string;
  symbol: PlayerSymbol;
  connected?: boolean;
};

export type BoardProposalState = {
  id: number;
  rows: number;
  cols: number;
  by: PlayerSymbol;
};

export type RoundHistoryItem = {
  roundNumber: number;
  boardRows: number;
  boardCols: number;
  starter: PlayerSymbol | null;
  winner: PlayerSymbol | "draw" | null;
  scores: Record<PlayerSymbol, number>;
  finalClaimedEdges: Record<string, PlayerSymbol>;
  finalClaimedBoxes: Record<string, PlayerSymbol>;
  moveOrder?: string[];
  finishedAt: number;
};

export type ChatMessage = {
  roomId: string;
  senderSymbol: PlayerSymbol;
  senderName: string;
  message: string;
  timestamp: number;
  kind?: "text" | "board-proposal";
  proposal?: {
    id: number;
    rows: number;
    cols: number;
    status: "pending" | "accepted" | "rejected";
  };
};

export type RoomState = {
  roomId: string;
  boardRows: number;
  boardCols: number;
  players: Player[];
  readyBySymbol: Record<PlayerSymbol, boolean>;
  currentTurn: PlayerSymbol;
  starter?: PlayerSymbol | null;
  diceRolls?: Record<PlayerSymbol, number | null>;
  claimedEdges: Record<string, PlayerSymbol>;
  claimedBoxes: Record<string, PlayerSymbol>;
  moveOrder?: string[];
  scores: Record<PlayerSymbol, number>;
  roundNumber: number;
  seriesScore: Record<PlayerSymbol, number>;
  roundHistory: RoundHistoryItem[];
  chatHistory?: ChatMessage[];
  nextRoundVotes?: Record<PlayerSymbol, boolean>;
  boardProposal?: BoardProposalState | null;
  spectators?: { id: string; name: string }[];
  specAgreed?: boolean;
  specAgreedOnce?: boolean;
  status: GameStatus;
  winner: PlayerSymbol | "draw" | null;
};

export type SessionState = {
  roomId: string;
  playerName: string;
  playerToken: string;
  playerSymbol: PlayerSymbol;
};

export type PlayerIdentity = { name: string; token: string };
export type DiceDecisionPayload = {
  starter: PlayerSymbol;
  diceRolls: Record<PlayerSymbol, number | null>;
  message?: string;
};
