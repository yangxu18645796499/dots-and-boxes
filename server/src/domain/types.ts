/**
 * 游戏服务端的领域模型与 Socket 载荷类型。
 *
 * 结构：
 * - Player、RoomState 等类型描述服务器持有的权威状态；
 * - *Payload 类型描述客户端允许发送的意图；
 * - Ack 是所有需要响应的 Socket 事件共用的回调。
 *
 * 这里不执行任何规则，目的是让状态结构与操作实现分离，便于查找协议不一致问题。
 */
export type PlayerSymbol = "A" | "B";
export type GameStatus = "waiting" | "rolling" | "playing" | "finished";

export type Player = {
  id: string;
  name: string;
  symbol: PlayerSymbol;
  token: string;
  nonce?: string;
  connected: boolean;
};

export type Spectator = { id: string; name: string };

export type RoundHistoryItem = {
  roundNumber: number;
  boardRows: number;
  boardCols: number;
  starter: PlayerSymbol | null;
  winner: PlayerSymbol | "draw" | null;
  scores: Record<PlayerSymbol, number>;
  finalClaimedEdges: Record<string, PlayerSymbol>;
  finalClaimedBoxes: Record<string, PlayerSymbol>;
  moveOrder: string[];
  finishedAt: number;
};

export type BoardProposalMessage = {
  id: number;
  rows: number;
  cols: number;
  status: "pending" | "accepted" | "rejected";
};

export type RoomChatMessage = {
  roomId: string;
  senderSymbol: PlayerSymbol;
  senderName: string;
  message: string;
  timestamp: number;
  kind?: "text" | "board-proposal";
  proposal?: BoardProposalMessage;
};

export type BoardProposal = {
  id: number;
  rows: number;
  cols: number;
  by: PlayerSymbol;
};

export type RoomState = {
  roomId: string;
  boardRows: number;
  boardCols: number;
  players: Player[];
  readyBySymbol: Record<PlayerSymbol, boolean>;
  currentTurn: PlayerSymbol;
  starter: PlayerSymbol | null;
  diceRolls: Record<PlayerSymbol, number | null>;
  claimedEdges: Record<string, PlayerSymbol>;
  claimedBoxes: Record<string, PlayerSymbol>;
  scores: Record<PlayerSymbol, number>;
  roundNumber: number;
  seriesScore: Record<PlayerSymbol, number>;
  roundHistory: RoundHistoryItem[];
  chatHistory: RoomChatMessage[];
  nextRoundVotes: Record<PlayerSymbol, boolean>;
  boardProposal: BoardProposal | null;
  spectators: Spectator[];
  moveOrder: string[];
  specAgreed: boolean;
  specAgreedOnce: boolean;
  status: GameStatus;
  winner: PlayerSymbol | "draw" | null;
};

export type CreateRoomPayload = {
  playerName: string;
  playerToken?: string;
  nonce?: string;
  boardRows?: number;
  boardCols?: number;
  boardSize?: number;
};

export type JoinRoomPayload = {
  roomId: string;
  playerName: string;
  playerToken?: string;
  nonce?: string;
};

export type RejoinRoomPayload = {
  roomId: string;
  playerName?: string;
  playerToken: string;
  nonce?: string;
};

export type LeaveRoomPayload = { roomId?: string };
export type MakeMovePayload = { roomId: string; edgeId: string };
export type ReadyPayload = { roomId: string; ready: boolean };
export type SendChatPayload = { roomId: string; message: string };
export type RollDicePayload = { roomId: string };
export type VoteNextRoundPayload = { roomId: string };
export type ProposeBoardPayload = {
  roomId: string;
  rows: number;
  cols: number;
};
export type RespondBoardPayload = {
  roomId: string;
  proposalId: number;
  accept: boolean;
};
export type ConfirmSpecPayload = { roomId: string };
export type ClearChatPayload = { roomId: string };
export type PresencePingPayload = {
  roomId: string;
  playerToken: string;
  nonce?: string;
};

export type AiRelayPayload = {
  url: string;
  key: string;
  body: Record<string, unknown>;
};

export type Ack = (response: unknown) => void;
