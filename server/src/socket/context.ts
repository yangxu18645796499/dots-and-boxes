/**
 * Socket 层共享上下文。
 *
 * 结构：
 * - 保存内存房间、连接到房间的索引和延迟回收定时器；
 * - 提供统一的房间状态广播与定时器清理；
 * - 处理器通过依赖注入接收此对象，不直接依赖启动入口的全局变量。
 *
 * 将可变基础设施集中后，事件处理器更容易单独阅读和测试。
 */
import type { Server } from 'socket.io';
import type { RoomState } from '../domain/types';

export type SocketContext = {
  io: Server;
  rooms: Map<string, RoomState>;
  socketRoomById: Map<string, string>;
  removalTimers: Map<string, NodeJS.Timeout>;
  timerKey: (roomId: string, token: string) => string;
  clearRemovalTimer: (roomId: string, token: string) => void;
  emitRoomState: (roomId: string) => void;
};

export function createSocketContext(io: Server): SocketContext {
  const rooms = new Map<string, RoomState>();
  const socketRoomById = new Map<string, string>();
  const removalTimers = new Map<string, NodeJS.Timeout>();
  const timerKey = (roomId: string, token: string) => `${roomId}:${token}`;

  return {
    io,
    rooms,
    socketRoomById,
    removalTimers,
    timerKey,
    clearRemovalTimer(roomId, token) {
      const key = timerKey(roomId, token);
      const timer = removalTimers.get(key);
      if (timer) {
        clearTimeout(timer);
        removalTimers.delete(key);
      }
    },
    emitRoomState(roomId) {
      const room = rooms.get(roomId);
      if (room) {
        io.to(roomId).emit('room_state', room);
      }
    },
  };
}
