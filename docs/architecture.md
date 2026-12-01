# 项目架构

## 状态流

React 前端通过 `useRoomActions` 发送操作，服务端 Socket.IO 处理器检查玩家身份、房间阶段和操作合法性，领域模块更新状态。服务端广播 `room_state`，`useGameSocket` 将快照写入 Zustand，界面按快照渲染。棋盘落子、成盒、得分和行动权都由服务端裁定。

| 模块 | 职责 |
| --- | --- |
| `client/src/features` | 大厅、棋盘、聊天、历史和 AI 设置 |
| `client/src/hooks` | 房间操作、事件订阅、重连和 AI 自动行动 |
| `client/src/services`、`client/src/utils` | 浏览器会话、棋盘输入和历史回放计算 |
| `server/src/domain` | 棋盘规则、权威房间状态和协议类型 |
| `server/src/socket` | 内存房间、连接绑定、事件校验和广播 |
| `server/src/http` | `/health` 和 `/ai/relay` |

协议变更时一起核对 `client/src/types/game.ts` 和 `server/src/domain/types.ts`。

## 房间和对局

- `waiting` 阶段协商规格并准备。第一局由一方发提议、另一方在频道同意；后续局可快速发起沿用上一局规格的提议，也由另一方确认。双方准备后进入 `rolling`，掷骰定先手后进入 `playing`。边全部占满后进入 `finished`。
- 双方投票可重开进行中的对局，也可在终局开启下一局。完赛时写入历史和系列比分。回放按落子顺序还原每一步，比分随该步已围成的盒子计算。
- 玩家断线或发送 `leave_room` 后退出当前 Socket 房间，席位保留 90 秒。未结束的对局回到 `waiting`，界面对已有落子的暂停局显示等待重连。身份令牌匹配时可以恢复席位，超时后释放。满员时新访客以只读身份旁观。
- 规格提议随聊天展示；界面的清空操作只隐藏当前标签页的普通消息，保留待回应提议。服务端仍提供 `clear_chat` 事件，供已有调用方清空房间聊天并保留待回应提议。

## 存储与部署

- 服务端在内存中保存房间、聊天和对局历史。浏览器用 `sessionStorage` 保存当前会话及本端聊天清空时间，用 `localStorage` 保存昵称关联的重连身份、主题与 AI 配置。
- AI 走 OpenAI 兼容接口。API Key 存在浏览器，随调用经 `/ai/relay` 转发；服务端不持久化密钥。
- 个人博客的 Pages 工作流按固定游戏提交构建前端，部署到 `/games/dots_and_boxes/`。生产前端连接 Render 的 Express 和 Socket.IO 服务。发布顺序见 [项目 README](../README.md#发布)。
