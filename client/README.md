# 前端

React + TypeScript 客户端。开发时运行 `npm run dev`，生产构建运行 `npm run build`，输出到 `dist/`。

- `src/App.tsx` 编排页面、主题和全局交互，`src/features/` 按功能组织组件。
- `useGameSocket` 订阅快照并处理重连，`useRoomActions` 发送操作，`useAiPlayer` 自动代打。
- `browserSession.ts` 管理会话、重连身份、房间链接和本地聊天清空状态。
- `tests/integration/` 的脚本直接连接运行中的 Socket.IO 服务。

Vite 开发路径为 `/`，生产路径为 `/games/dots_and_boxes/`。生产服务地址见 [.env.production](.env.production)，本地配置和测试命令见 [项目 README](../README.md)。
