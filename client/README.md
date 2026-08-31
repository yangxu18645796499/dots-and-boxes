# 前端

React + TypeScript 客户端。它展示服务端广播的 RoomState，并把用户操作转换为 Socket 事件。

## 源码结构

    src/
      App.tsx              页面编排和跨区域派生状态
      config/              服务地址、存储键和运行限制
      domain/              规则与 AI 策略文本
      features/            按功能划分的展示组件和 AI 请求实现
      hooks/               Socket 订阅、房间命令、AI 自动行动
      services/            sessionStorage、localStorage、URL
      state/               最小 Zustand 全局状态
      styles/              基础样式和页面组件样式
      types/               客户端使用的房间与消息类型
      utils/               棋盘输入和历史回放计算
      main.tsx             React 挂载入口

    tests/integration/     需要运行中服务端的 Socket 回归
    tools/                 人工联调脚本

## 常用命令

    npm run dev
    npm run build
    npm run lint

集成测试脚本见 package.json 的 test:* 命令。

## 查找功能

- 页面布局：src/App.tsx
- 创建、加入、落子和聊天等操作：src/hooks/useRoomActions.ts
- 服务端消息订阅与重连：src/hooks/useGameSocket.ts
- AI 自动行动：src/hooks/useAiPlayer.ts
- 棋盘渲染：src/features/game/GameBoard.tsx
- 浏览器会话：src/services/browserSession.ts

修改协议字段时，需要同步检查服务端 src/domain/types.ts。
