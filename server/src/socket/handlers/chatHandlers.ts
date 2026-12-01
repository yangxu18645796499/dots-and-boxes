/**
 * 房间聊天的 Socket 事件。
 *
 * 结构：发送普通消息与清空聊天记录。
 * 本层负责身份权限、文本清洗、单调递增时间戳和历史长度限制；规格提议虽然显示在聊天中，但由 specHandlers 管理。
 */
import type { Socket } from "socket.io";
import { MAX_CHAT_HISTORY } from "../../config";
import { getPlayerSymbol } from "../../domain/room";
import type {
  Ack,
  ClearChatPayload,
  RoomChatMessage,
  SendChatPayload,
} from "../../domain/types";
import type { SocketContext } from "../context";

export function registerChatHandlers(
  socket: Socket,
  context: SocketContext,
): void {
  const { io, rooms, emitRoomState } = context;

  socket.on("send_chat", (payload: SendChatPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    const player = room.players.find((item) => item.id === socket.id);
    if (!symbol || !player) {
      callback?.({
        ok: false,
        message: room.spectators.some((spectator) => spectator.id === socket.id)
          ? "旁观者不能发送消息"
          : "你不在当前房间中",
      });
      return;
    }
    const message = payload.message.trim();
    if (!message) {
      callback?.({ ok: false, message: "消息不能为空" });
      return;
    }

    const lastMessage = room.chatHistory[room.chatHistory.length - 1];
    const lastTimestamp = lastMessage ? lastMessage.timestamp : 0;
    const timestamp = Math.max(Date.now(), lastTimestamp + 1);
    const chatMessage: RoomChatMessage = {
      roomId: room.roomId,
      senderSymbol: symbol,
      senderName: player.name,
      message: message.slice(0, 200),
      timestamp,
    };
    room.chatHistory.push(chatMessage);
    if (room.chatHistory.length > MAX_CHAT_HISTORY) {
      room.chatHistory = room.chatHistory.slice(-MAX_CHAT_HISTORY);
    }
    io.to(room.roomId).emit("chat_message", chatMessage);
    emitRoomState(room.roomId);
    callback?.({ ok: true });
  });

  socket.on("clear_chat", (payload: ClearChatPayload, callback?: Ack) => {
    const room = rooms.get(payload.roomId);
    if (!room) {
      callback?.({ ok: false, message: "房间不存在" });
      return;
    }
    const symbol = getPlayerSymbol(room, socket.id);
    if (!symbol) {
      callback?.({
        ok: false,
        message: room.spectators.some((spectator) => spectator.id === socket.id)
          ? "旁观者不能清空聊天"
          : "你不在当前房间中",
      });
      return;
    }

    room.chatHistory = room.chatHistory.filter(
      (message) =>
        message.kind === "board-proposal" &&
        message.proposal?.status === "pending",
    );
    callback?.({ ok: true, kept: room.chatHistory.length });
    emitRoomState(room.roomId);
  });
}
