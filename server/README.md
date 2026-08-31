# 后端

Node.js + Express + Socket.IO 服务端。房间状态保存在内存中，所有落子、计分和阶段切换都由服务端判定。

## 源码结构

    src/
      index.ts                         启动入口
      config.ts                        运行限制和端口
      domain/
        types.ts                       权威状态与 Socket 载荷
        board.ts                       合法边、成盒和计分
        room.ts                        房间创建、重置和阶段推导
      http/createHttpApp.ts            /health 与 /ai/relay
      socket/
        context.ts                     内存仓库、连接索引和广播
        registerSocketHandlers.ts      事件注册入口
        handlers/
          roomHandlers.ts              创建、加入、重连、心跳、断线
          gameHandlers.ts              准备、骰子、投票、落子
          chatHandlers.ts              发送与清空聊天
          specHandlers.ts              棋盘规格协商

## 常用命令

    npm run dev
    npm run build
    npm test
    npm start

npm run dev 使用 tsx watch。npm run build 输出到 dist/，不要直接修改生成文件。
npm test 只运行 domain 层单元测试，不需要启动服务端。

## 状态与持久化

- SocketContext.rooms 是当前房间仓库。
- 服务重启后房间和历史记录会消失。
- 玩家断线后保留 90 秒，超时才移除座位。
- /ai/relay 校验目标地址后转发请求，不保存请求内容或密钥。
