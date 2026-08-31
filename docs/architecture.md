# 项目架构

## 运行单元

- client/：React 单页应用，负责输入、展示和本地偏好。
- server/：Express + Socket.IO 服务，保存权威房间状态。
- client/tests/integration/：直接连接服务端的端到端 Socket 脚本。

## 状态流

    用户操作
      → useRoomActions 发送 Socket 事件
      → server/socket/handlers 校验身份与阶段
      → server/domain 修改 RoomState
      → emitRoomState 广播完整快照
      → useGameSocket 写入 Zustand
      → React 重新渲染

客户端不会乐观修改棋盘。即使按钮状态判断有误，服务端仍会拒绝非法边、重复边和错误回合。

## 前端边界

| 目录 | 职责 |
| --- | --- |
| features/ | 展示组件和单一功能实现 |
| hooks/ | 有生命周期或外部通信的业务编排 |
| services/ | 浏览器 API 适配 |
| state/ | 跨功能共享的最小状态 |
| types/ | 服务端快照的客户端类型 |
| utils/ | 无副作用计算 |

App.tsx 只组合这些模块并计算跨区域展示状态。

## 后端边界

| 目录 | 职责 |
| --- | --- |
| domain/board.ts | 边、盒子和得分 |
| domain/room.ts | 房间与对局阶段 |
| http/ | 普通 HTTP 接口 |
| socket/context.ts | 内存仓库和广播 |
| socket/handlers/ | 按房间、对局、聊天、规格分组的事件 |

事件处理器负责校验操作上下文，领域模块负责可复用的状态变化。

## 房间阶段

    waiting
      → 双方确认规格并准备
    rolling
      → 双方掷骰并确定先手
    playing
      → 所有边被占用
    finished
      → 双方同意下一局
    waiting

进行中的对局也可由双方投票重置，本局不会写入历史。

## 数据保存

- 房间、聊天和历史只在服务端内存中存在。
- 当前标签页会话写入 sessionStorage。
- 玩家重连身份和 AI 配置写入 localStorage。
- AI 密钥经 /ai/relay 转发，但服务端不持久化。
