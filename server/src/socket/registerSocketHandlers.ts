/**
 * Socket.IO 事件注册入口。
 *
 * 结构：为每条连接创建四组职责明确的事件处理器，共享同一个内存上下文。
 * 新功能应优先放入对应 handler；只有新增功能域时才增加新的注册模块。
 */
import type { Server } from 'socket.io';
import { createSocketContext } from './context';
import { registerChatHandlers } from './handlers/chatHandlers';
import { registerGameHandlers } from './handlers/gameHandlers';
import { registerRoomHandlers } from './handlers/roomHandlers';
import { registerSpecHandlers } from './handlers/specHandlers';

export function registerSocketHandlers(io: Server): void {
  const context = createSocketContext(io);
  io.on('connection', (socket) => {
    registerRoomHandlers(socket, context);
    registerGameHandlers(socket, context);
    registerChatHandlers(socket, context);
    registerSpecHandlers(socket, context);
  });
}
