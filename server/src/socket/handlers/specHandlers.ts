/**
 * 每局棋盘规格协商的 Socket 事件。
 *
 * 结构：提出规格、回应提议和提议沿用上一局规格。
 * 无论是首局协商还是后续局次沿用上一局规格，都通过聊天中的提议卡片经对方同意后生效。
 */
import type { Socket } from "socket.io";
import { MAX_BOARD_SIZE, MAX_CHAT_HISTORY, MIN_BOARD_SIZE } from "../../config";
import {
  getPlayerBySocket,
  getPlayerSymbol,
  hasActiveMoves,
  invalidatePendingProposal,
  resetRoundState,
  sanitizeSize,
} from "../../domain/room";
import type {
  Ack,
  ConfirmSpecPayload,
  Player,
  PlayerSymbol,
  ProposeBoardPayload,
  RespondBoardPayload,
  RoomChatMessage,
  RoomState,
} from "../../domain/types";
import type { SocketContext } from "../context";

function pushBoardProposal(
  room: RoomState,
  symbol: PlayerSymbol,
  player: Player,
  rows: number,
  cols: number,
  messageText: string,
): RoomChatMessage {
  invalidatePendingProposal(room);
  const lastMessage = room.chatHistory[room.chatHistory.length - 1];
  const lastTimestamp = lastMessage ? lastMessage.timestamp : 0;
  const proposalId = Math.max(Date.now(), lastTimestamp + 1);
  const chatMessage: RoomChatMessage = {
    roomId: room.roomId,
    senderSymbol: symbol,
    senderName: player.name,
    message: messageText,
    timestamp: proposalId,
    kind: "board-proposal",
    proposal: { id: proposalId, rows, cols, status: "pending" },
  };
  room.boardProposal = { id: proposalId, rows, cols, by: symbol };
  room.chatHistory.push(chatMessage);
  if (room.chatHistory.length > MAX_CHAT_HISTORY) {
    room.chatHistory = room.chatHistory.slice(-MAX_CHAT_HISTORY);
  }
  return chatMessage;
}

export function registerSpecHandlers(
  socket: Socket,
  context: SocketContext,
): void {
  const { io, rooms, emitRoomState } = context;

  socket.on("propose_board", (payload: ProposeBoardPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    const player = getPlayerBySocket(room, socket.id);
    if (!symbol || !player) {
      callback?.({ ok: false, message: "你不在当前房间中" });
      return;
    }
    if (room.status !== "waiting" || hasActiveMoves(room)) {
      callback?.({ ok: false, message: "只能在开局前的准备阶段提议棋盘规格" });
      return;
    }
    const validSize =
      Number.isInteger(payload.rows) &&
      Number.isInteger(payload.cols) &&
      payload.rows >= MIN_BOARD_SIZE &&
      payload.rows <= MAX_BOARD_SIZE &&
      payload.cols >= MIN_BOARD_SIZE &&
      payload.cols <= MAX_BOARD_SIZE;
    if (!validSize) {
      callback?.({
        ok: false,
        message: "棋盘规格须为 2 到 8 的整数，例如 5*4",
      });
      return;
    }

    const chatMessage = pushBoardProposal(
      room,
      symbol,
      player,
      payload.rows,
      payload.cols,
      `提议棋盘规格 ${payload.rows}*${payload.cols}`,
    );
    io.to(room.roomId).emit("chat_message", chatMessage);
    emitRoomState(room.roomId);
    callback?.({ ok: true, proposalId: chatMessage.proposal?.id });
  });

  socket.on("respond_board", (payload: RespondBoardPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    if (!symbol) {
      callback?.({ ok: false, message: "你不在当前房间中" });
      return;
    }
    const proposal = room.boardProposal;
    if (!proposal || proposal.id !== payload.proposalId) {
      callback?.({ ok: false, message: "该提议已失效" });
      return;
    }
    if (proposal.by === symbol) {
      callback?.({ ok: false, message: "不能回应自己的提议" });
      return;
    }
    if (room.status !== "waiting" || hasActiveMoves(room)) {
      callback?.({ ok: false, message: "当前阶段无法处理该提议" });
      return;
    }

    const entry = room.chatHistory.find(
      (message) =>
        message.kind === "board-proposal" &&
        message.proposal?.id === payload.proposalId,
    );
    if (payload.accept) {
      room.boardRows = sanitizeSize(proposal.rows);
      room.boardCols = sanitizeSize(proposal.cols);
      if (entry?.proposal) {
        entry.proposal.status = "accepted";
      }
      resetRoundState(room);
      room.specAgreed = true;
      room.specAgreedOnce = true;
      io.to(room.roomId).emit("board_proposal_result", {
        proposalId: payload.proposalId,
        accepted: true,
        message: `双方同意，本局棋盘规格确认为 ${room.boardRows}*${room.boardCols}，请准备开始`,
      });
    } else {
      if (entry?.proposal) {
        entry.proposal.status = "rejected";
      }
      room.boardProposal = null;
      io.to(room.roomId).emit("board_proposal_result", {
        proposalId: payload.proposalId,
        accepted: false,
        message: `${symbol} 方拒绝了 ${proposal.rows}*${proposal.cols} 的提议`,
      });
    }
    callback?.({ ok: true });
    emitRoomState(room.roomId);
  });

  socket.on("confirm_spec", (payload: ConfirmSpecPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    const player = getPlayerBySocket(room, socket.id);
    if (!symbol || !player) {
      callback?.({ ok: false, message: "你不在当前房间中" });
      return;
    }
    if (room.status !== "waiting" || hasActiveMoves(room)) {
      callback?.({ ok: false, message: "当前阶段无法确认规格" });
      return;
    }
    if (!room.specAgreedOnce) {
      callback?.({
        ok: false,
        message: "尚无已确认的规格，请先提议并经对方同意",
      });
      return;
    }

    const chatMessage = pushBoardProposal(
      room,
      symbol,
      player,
      room.boardRows,
      room.boardCols,
      `提议沿用上一局规格 ${room.boardRows}*${room.boardCols}`,
    );
    io.to(room.roomId).emit("chat_message", chatMessage);
    emitRoomState(room.roomId);
    callback?.({
      ok: true,
      rows: room.boardRows,
      cols: room.boardCols,
      proposalId: chatMessage.proposal?.id,
      pending: true,
    });
  });
}
