/**
 * 对局阶段的 Socket 事件。
 *
 * 结构：准备、掷骰、重开投票和落子四组处理器。
 * 每个处理器先校验房间与玩家，再调用 domain 层改变权威状态，最后统一广播 room_state。
 * 房间加入、聊天和规格协商不在本文件中，便于按功能定位联机问题。
 */
import { randomInt } from "crypto";
import type { Socket } from "socket.io";
import { claimCompletedBoxes, getAllEdges } from "../../domain/board";
import {
  getPlayerSymbol,
  hasActiveMoves,
  hasRoundBeenRecorded,
  invalidatePendingProposal,
  reconcileRoomStatus,
  resetRoundState,
} from "../../domain/room";
import type {
  Ack,
  MakeMovePayload,
  ReadyPayload,
  RollDicePayload,
  VoteNextRoundPayload,
} from "../../domain/types";
import type { SocketContext } from "../context";

export function registerGameHandlers(
  socket: Socket,
  context: SocketContext,
): void {
  const { io, rooms, emitRoomState } = context;

  socket.on("player_ready", (payload: ReadyPayload, callback?: Ack) => {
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
    if (room.status !== "waiting" || hasActiveMoves(room)) {
      callback?.({ ok: false, message: "当前阶段不能修改准备状态" });
      return;
    }
    if (payload.ready && !room.specAgreed) {
      callback?.({
        ok: false,
        message: "开局前需先协商棋盘规格：任一方提议并经对方同意后才能开始",
      });
      return;
    }

    room.readyBySymbol[symbol] = Boolean(payload.ready);
    room.starter = null;
    room.diceRolls = { A: null, B: null };
    if (room.readyBySymbol.A && room.readyBySymbol.B) {
      invalidatePendingProposal(room);
    }
    reconcileRoomStatus(room);
    callback?.({ ok: true });
    emitRoomState(room.roomId);
  });

  socket.on("roll_dice", (payload: RollDicePayload, callback?: Ack) => {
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

    reconcileRoomStatus(room);
    if (room.status !== "rolling") {
      callback?.({ ok: false, message: "当前不在掷骰阶段" });
      return;
    }
    if (
      room.starter === null &&
      typeof room.diceRolls.A === "number" &&
      typeof room.diceRolls.B === "number" &&
      room.diceRolls.A === room.diceRolls.B
    ) {
      room.diceRolls = { A: null, B: null };
    }
    if (room.diceRolls[symbol] !== null) {
      callback?.({ ok: false, message: "你已经掷过骰子" });
      return;
    }

    room.diceRolls[symbol] = randomInt(1, 7);
    let a = room.diceRolls.A;
    let b = room.diceRolls.B;
    let rerollTimes = 0;
    while (
      typeof a === "number" &&
      typeof b === "number" &&
      a === b &&
      rerollTimes < 100
    ) {
      room.diceRolls = { A: randomInt(1, 7), B: randomInt(1, 7) };
      a = room.diceRolls.A;
      b = room.diceRolls.B;
      rerollTimes += 1;
    }
    if (typeof a === "number" && typeof b === "number") {
      if (a === b) {
        const aWins = randomInt(0, 2) === 0;
        room.diceRolls = aWins ? { A: 6, B: 1 } : { A: 1, B: 6 };
        a = room.diceRolls.A!;
        b = room.diceRolls.B!;
      }
      room.starter = a > b ? "A" : "B";
      room.currentTurn = room.starter;
      const tieNote =
        rerollTimes > 0 ? `（同点后已自动重掷 ${rerollTimes} 次）` : "";
      io.to(room.roomId).emit("dice_decided", {
        starter: room.starter,
        diceRolls: room.diceRolls,
        message: `${room.starter} 方先手${tieNote}`,
      });
    }
    reconcileRoomStatus(room);
    callback?.({ ok: true, roll: room.diceRolls[symbol] });
    emitRoomState(room.roomId);
  });

  socket.on(
    "vote_next_round",
    (payload: VoteNextRoundPayload, callback?: Ack) => {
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
      if (room.status !== "playing" && room.status !== "finished") {
        callback?.({ ok: false, message: "当前阶段不能发起重开投票" });
        return;
      }

      const wasFinished = room.status === "finished";
      if (!wasFinished && hasRoundBeenRecorded(room)) {
        callback?.({ ok: false, message: "当前局面状态异常，无法重开" });
        return;
      }
      room.nextRoundVotes[symbol] = !room.nextRoundVotes[symbol];
      if (room.nextRoundVotes.A && room.nextRoundVotes.B) {
        const message = wasFinished
          ? "双方一致同意，已开启新一局，历史战绩保留。"
          : `双方一致同意，第 ${room.roundNumber} 局已重新开始。`;
        if (wasFinished) {
          room.roundNumber += 1;
        }
        resetRoundState(room);
        io.to(room.roomId).emit("round_reset", { message });
      }

      callback?.({
        ok: true,
        votes: { ...room.nextRoundVotes },
        voted: room.nextRoundVotes[symbol],
      });
      emitRoomState(room.roomId);
    },
  );

  socket.on("make_move", (payload: MakeMovePayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    if (room.status !== "playing") {
      callback?.({ ok: false, message: "对局尚未开始或已结束" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    if (!symbol) {
      callback?.({ ok: false, message: "你不在当前房间中" });
      return;
    }
    if (room.currentTurn !== symbol) {
      callback?.({ ok: false, message: "当前不是你的回合" });
      return;
    }
    if (!getAllEdges(room.boardRows, room.boardCols).has(payload.edgeId)) {
      callback?.({ ok: false, message: "非法落子" });
      return;
    }
    if (room.claimedEdges[payload.edgeId]) {
      callback?.({ ok: false, message: "该边已被占用" });
      return;
    }

    room.claimedEdges[payload.edgeId] = symbol;
    room.moveOrder.push(payload.edgeId);
    if (claimCompletedBoxes(room, symbol) === 0) {
      room.currentTurn = symbol === "A" ? "B" : "A";
    }
    reconcileRoomStatus(room);
    callback?.({ ok: true });
    emitRoomState(room.roomId);
  });
}
