/**
 * 每局棋盘规格协商的 Socket 事件。
 *
 * 结构：提出规格、回应提议和沿用已确认规格。
 * 规格状态与聊天中的提议卡片在这里同步更新，避免准备和聊天处理器分别修改同一机制。
 */
import type { Socket } from 'socket.io';
import { MAX_BOARD_SIZE, MAX_CHAT_HISTORY, MIN_BOARD_SIZE } from '../../config';
import {
  getPlayerBySocket,
  getPlayerSymbol,
  invalidatePendingProposal,
  resetRoundState,
  sanitizeSize,
} from '../../domain/room';
import type {
  Ack,
  ConfirmSpecPayload,
  ProposeBoardPayload,
  RespondBoardPayload,
  RoomChatMessage,
} from '../../domain/types';
import type { SocketContext } from '../context';

export function registerSpecHandlers(socket: Socket, context: SocketContext): void {
  const { io, rooms, emitRoomState } = context;

  socket.on('propose_board', (payload: ProposeBoardPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: '房间不存在' });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    const player = getPlayerBySocket(room, socket.id);
    if (!symbol || !player) {
      callback?.({ ok: false, message: '你不在当前房间中' });
      return;
    }
    if (room.status !== 'waiting') {
      callback?.({ ok: false, message: '只能在开局前的准备阶段提议棋盘规格' });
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
      callback?.({ ok: false, message: '棋盘规格须为 2 到 8 的整数，例如 5*4' });
      return;
    }

    invalidatePendingProposal(room);
    const proposalId = Date.now();
    const chatMessage: RoomChatMessage = {
      roomId: room.roomId,
      senderSymbol: symbol,
      senderName: player.name,
      message: `提议棋盘规格 ${payload.rows}*${payload.cols}`,
      timestamp: proposalId,
      kind: 'board-proposal',
      proposal: { id: proposalId, rows: payload.rows, cols: payload.cols, status: 'pending' },
    };
    room.boardProposal = { id: proposalId, rows: payload.rows, cols: payload.cols, by: symbol };
    room.chatHistory.push(chatMessage);
    if (room.chatHistory.length > MAX_CHAT_HISTORY) {
      room.chatHistory = room.chatHistory.slice(-MAX_CHAT_HISTORY);
    }
    io.to(room.roomId).emit('chat_message', chatMessage);
    emitRoomState(room.roomId);
    callback?.({ ok: true });
  });

  socket.on('respond_board', (payload: RespondBoardPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: '房间不存在' });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    if (!symbol) {
      callback?.({ ok: false, message: '你不在当前房间中' });
      return;
    }
    const proposal = room.boardProposal;
    if (!proposal || proposal.id !== payload.proposalId) {
      callback?.({ ok: false, message: '该提议已失效' });
      return;
    }
    if (proposal.by === symbol) {
      callback?.({ ok: false, message: '不能回应自己的提议' });
      return;
    }
    if (room.status !== 'waiting') {
      callback?.({ ok: false, message: '当前阶段无法处理该提议' });
      return;
    }

    const entry = room.chatHistory.find(
      (message) => message.kind === 'board-proposal' && message.proposal?.id === payload.proposalId,
    );
    if (payload.accept) {
      room.boardRows = sanitizeSize(proposal.rows);
      room.boardCols = sanitizeSize(proposal.cols);
      if (entry?.proposal) {
        entry.proposal.status = 'accepted';
      }
      resetRoundState(room);
      room.specAgreed = true;
      room.specAgreedOnce = true;
      io.to(room.roomId).emit('board_proposal_result', {
        proposalId: payload.proposalId,
        accepted: true,
        message: `双方同意，棋盘规格改为 ${room.boardRows}*${room.boardCols}，请重新准备`,
      });
    } else {
      if (entry?.proposal) {
        entry.proposal.status = 'rejected';
      }
      room.boardProposal = null;
      io.to(room.roomId).emit('board_proposal_result', {
        proposalId: payload.proposalId,
        accepted: false,
        message: `${symbol} 方拒绝了 ${proposal.rows}*${proposal.cols} 的提议`,
      });
    }
    callback?.({ ok: true });
    emitRoomState(room.roomId);
  });

  socket.on('confirm_spec', (payload: ConfirmSpecPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: '房间不存在' });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    if (!symbol) {
      callback?.({ ok: false, message: '你不在当前房间中' });
      return;
    }
    if (room.status !== 'waiting') {
      callback?.({ ok: false, message: '当前阶段无法确认规格' });
      return;
    }
    if (!room.specAgreedOnce) {
      callback?.({ ok: false, message: '尚无已确认的规格，请先提议并经对方同意' });
      return;
    }
    room.specAgreed = true;
    callback?.({ ok: true, rows: room.boardRows, cols: room.boardCols });
    emitRoomState(room.roomId);
  });
}
