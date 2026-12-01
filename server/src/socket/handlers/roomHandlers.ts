/**
 * 房间成员与连接生命周期的 Socket 事件。
 *
 * 结构：创建、加入、恢复、主动离开、心跳和断线回收。
 * 本文件只管理“谁在房间中”和连接状态；棋盘、聊天、规格等功能由其他处理器负责。
 * 断线或离开后保留玩家 90 秒，超时才移除并重置残留对局。
 */
import type { Socket } from "socket.io";
import { RECONNECT_GRACE_MS } from "../../config";
import {
  createPlayerToken,
  createRoomState,
  createUniqueRoomId,
  getPlayerBySocket,
  getVacantSymbol,
  hasActiveMoves,
  reconcileRoomStatus,
  resetRoundState,
  sanitizeSize,
} from "../../domain/room";
import type {
  Ack,
  CreateRoomPayload,
  JoinRoomPayload,
  LeaveRoomPayload,
  PresencePingPayload,
  RejoinRoomPayload,
} from "../../domain/types";
import type { SocketContext } from "../context";

function detachFromRoom(
  socket: Socket,
  context: SocketContext,
  reason: "leave" | "disconnect",
): void {
  const {
    io,
    rooms,
    socketRoomById,
    removalTimers,
    timerKey,
    clearRemovalTimer,
    emitRoomState,
  } = context;

  const roomId = socketRoomById.get(socket.id);
  socketRoomById.delete(socket.id);
  if (!roomId) {
    return;
  }
  socket.leave(roomId);

  const room = rooms.get(roomId);
  if (!room) {
    return;
  }

  const player = getPlayerBySocket(room, socket.id);
  if (!player) {
    const spectatorIndex = room.spectators.findIndex(
      (spectator) => spectator.id === socket.id,
    );
    if (spectatorIndex >= 0) {
      room.spectators.splice(spectatorIndex, 1);
      emitRoomState(roomId);
    }
    return;
  }

  player.connected = false;
  player.id = `offline-${player.symbol}-${Date.now()}`;
  room.nextRoundVotes[player.symbol] = false;
  reconcileRoomStatus(room);
  io.to(roomId).emit("player_left", {
    message:
      reason === "leave"
        ? `${player.name} 暂时离开房间，保留席位中...`
        : `${player.name} 暂时离线，等待重连...`,
  });
  emitRoomState(roomId);

  clearRemovalTimer(roomId, player.token);
  const key = timerKey(roomId, player.token);
  const timer = setTimeout(() => {
    const latestRoom = rooms.get(roomId);
    if (!latestRoom) {
      removalTimers.delete(key);
      return;
    }
    latestRoom.players = latestRoom.players.filter(
      (item) => item.token !== player.token,
    );
    latestRoom.readyBySymbol[player.symbol] = false;
    latestRoom.diceRolls[player.symbol] = null;
    if (latestRoom.players.length === 0) {
      rooms.delete(roomId);
      removalTimers.delete(key);
      return;
    }
    if (hasActiveMoves(latestRoom) || latestRoom.status === "finished") {
      latestRoom.roundNumber += 1;
    }
    resetRoundState(latestRoom);
    reconcileRoomStatus(latestRoom);
    io.to(roomId).emit("player_left", { message: `${player.name} 已离开房间` });
    emitRoomState(roomId);
    removalTimers.delete(key);
  }, RECONNECT_GRACE_MS);
  removalTimers.set(key, timer);
}

export function registerRoomHandlers(
  socket: Socket,
  context: SocketContext,
): void {
  const { rooms, socketRoomById, clearRemovalTimer, emitRoomState } = context;

  socket.on("create_room", (payload: CreateRoomPayload, callback?: Ack) => {
    detachFromRoom(socket, context, "leave");
    const roomId = createUniqueRoomId(rooms);
    const fallbackSize = sanitizeSize(payload.boardSize);
    const boardRows = sanitizeSize(payload.boardRows ?? fallbackSize);
    const boardCols = sanitizeSize(payload.boardCols ?? fallbackSize);
    const playerToken = payload.playerToken || createPlayerToken();
    const room = createRoomState({
      roomId,
      boardRows,
      boardCols,
      playerId: socket.id,
      playerName: (payload.playerName || "").trim() || "Player A",
      playerToken,
      nonce: payload.nonce,
    });

    rooms.set(roomId, room);
    socketRoomById.set(socket.id, roomId);
    socket.join(roomId);
    callback?.({ ok: true, roomId, symbol: "A", playerToken });
    emitRoomState(roomId);
  });

  socket.on("join_room", (payload: JoinRoomPayload, callback?: Ack) => {
    const targetRoomId = (payload.roomId || "").trim().toUpperCase();
    const room = rooms.get(targetRoomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }

    const previousRoomId = socketRoomById.get(socket.id);
    if (previousRoomId && previousRoomId !== room.roomId) {
      detachFromRoom(socket, context, "leave");
    }

    const existingByToken = payload.playerToken
      ? room.players.find((player) => player.token === payload.playerToken)
      : null;
    if (existingByToken) {
      clearRemovalTimer(room.roomId, existingByToken.token);
      existingByToken.id = socket.id;
      existingByToken.connected = true;
      existingByToken.name =
        (payload.playerName || "").trim() || existingByToken.name;
      existingByToken.nonce = payload.nonce ?? existingByToken.nonce;
      socketRoomById.set(socket.id, room.roomId);
      socket.join(room.roomId);
      reconcileRoomStatus(room);
      callback?.({
        ok: true,
        roomId: room.roomId,
        symbol: existingByToken.symbol,
        playerToken: existingByToken.token,
      });
      emitRoomState(room.roomId);
      return;
    }

    const assignedSymbol = getVacantSymbol(room);
    if (!assignedSymbol) {
      if (!room.spectators.some((spectator) => spectator.id === socket.id)) {
        room.spectators.push({
          id: socket.id,
          name: ((payload.playerName || "").trim() || "旁观者").slice(0, 20),
        });
      }
      socketRoomById.set(socket.id, room.roomId);
      socket.join(room.roomId);
      callback?.({ ok: true, roomId: room.roomId, spectator: true });
      emitRoomState(room.roomId);
      return;
    }

    const joinName = (payload.playerName || "").trim().toLowerCase();
    if (
      joinName &&
      room.players.some(
        (player) =>
          player.id !== socket.id &&
          player.name.trim().toLowerCase() === joinName,
      )
    ) {
      callback?.({
        ok: false,
        message: "该昵称已被房间内玩家使用，请换一个昵称",
      });
      return;
    }

    const existing = room.players.find((player) => player.id === socket.id);
    const playerToken = payload.playerToken || createPlayerToken();
    if (hasActiveMoves(room) || room.status === "finished") {
      room.roundNumber += 1;
      resetRoundState(room);
    }
    if (!existing) {
      room.players.push({
        id: socket.id,
        name: (payload.playerName || "").trim() || `Player ${assignedSymbol}`,
        symbol: assignedSymbol,
        token: playerToken,
        nonce: payload.nonce,
        connected: true,
      });
    } else {
      existing.nonce = payload.nonce;
    }

    const finalSymbol = existing?.symbol ?? assignedSymbol;
    room.readyBySymbol[finalSymbol] = false;
    room.starter = null;
    room.diceRolls = { A: null, B: null };
    reconcileRoomStatus(room);
    socketRoomById.set(socket.id, room.roomId);
    socket.join(room.roomId);
    callback?.({
      ok: true,
      roomId: room.roomId,
      symbol: finalSymbol,
      playerToken,
    });
    emitRoomState(room.roomId);
  });

  socket.on("rejoin_room", (payload: RejoinRoomPayload, callback?: Ack) => {
    const targetRoomId = (payload.roomId || "").trim().toUpperCase();
    const room = rooms.get(targetRoomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在或已结束" });
      return;
    }
    const player = room.players.find(
      (item) => item.token === payload.playerToken,
    );
    if (!player) {
      callback?.({ ok: false, message: "重连凭据无效" });
      return;
    }

    const previousRoomId = socketRoomById.get(socket.id);
    if (previousRoomId && previousRoomId !== room.roomId) {
      detachFromRoom(socket, context, "leave");
    }

    clearRemovalTimer(room.roomId, player.token);
    player.id = socket.id;
    player.connected = true;
    if (payload.nonce) {
      player.nonce = payload.nonce;
    }
    if (payload.playerName?.trim()) {
      player.name = payload.playerName.trim();
    }
    socketRoomById.set(socket.id, room.roomId);
    socket.join(room.roomId);
    reconcileRoomStatus(room);
    callback?.({
      ok: true,
      roomId: room.roomId,
      symbol: player.symbol,
      playerToken: player.token,
    });
    emitRoomState(room.roomId);
  });

  socket.on("leave_room", (_payload: LeaveRoomPayload, callback?: Ack) => {
    detachFromRoom(socket, context, "leave");
    callback?.({ ok: true });
  });

  socket.on("presence_ping", (payload: PresencePingPayload) => {
    const room = rooms.get(payload.roomId);
    const player = room?.players.find(
      (item) => item.token === payload.playerToken,
    );
    if (!room || !player) {
      return;
    }

    const wasConnected = player.connected;
    let changed = false;
    if (!player.connected) {
      player.connected = true;
      changed = true;
    }
    const samePage =
      payload.nonce !== undefined && player.nonce === payload.nonce;
    if (
      player.id !== socket.id &&
      (samePage || !wasConnected || player.id.startsWith("offline-"))
    ) {
      player.id = socket.id;
      changed = true;
    }
    socketRoomById.set(socket.id, room.roomId);
    socket.join(room.roomId);
    clearRemovalTimer(room.roomId, player.token);
    if (changed) {
      reconcileRoomStatus(room);
      emitRoomState(room.roomId);
    }
  });

  socket.on("disconnect", () => {
    detachFromRoom(socket, context, "disconnect");
  });
}
