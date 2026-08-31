/**
 * 服务端启动入口。
 *
 * 结构：创建 Express 应用与 HTTP Server，挂载 Socket.IO，注册实时事件，最后监听端口。
 * 领域规则、房间存储和具体事件处理均位于独立模块；本文件不承载业务逻辑。
 */
import { createServer } from 'http';
import { Server } from 'socket.io';
import { PORT } from './config';
import { createHttpApp } from './http/createHttpApp';
import { registerSocketHandlers } from './socket/registerSocketHandlers';

const httpServer = createServer(createHttpApp());
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`Socket server running at http://localhost:${PORT}`);
});
