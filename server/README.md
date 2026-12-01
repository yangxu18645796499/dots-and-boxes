# 后端

Node.js、Express 和 Socket.IO 服务。开发运行 `npm run dev`。构建前在本目录运行 `npm ci --include=dev` 安装锁定依赖，再运行 `npm run build` 和 `npm start`。构建脚本调用本项目安装的 TypeScript。端口使用 `PORT`，默认 3001。

- `src/domain/` 处理房间状态、棋盘规则与计分，`src/socket/` 校验事件并广播最新状态。
- `src/http/` 提供 `GET /health` 和 `POST /ai/relay`。
- 房间、聊天和历史存于内存。玩家断线或主动离房后保留 90 秒席位，服务重启清空房间。

`npm test` 运行领域单测，无需启动服务。集成测试和发布顺序见 [项目 README](../README.md)，协议与生命周期见 [项目架构](../docs/architecture.md)。
