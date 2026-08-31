# Dots and Boxes

一个房间制点格棋 Web 项目。前端负责交互和展示，后端保存权威房间状态并校验所有操作。

## 主要功能

- 双人实时对战、旁观模式和房间聊天
- 2×2 到 8×8 棋盘，每局开始前由双方确认规格
- 掷骰决定先手，成盒后继续行动
- 本局重开、下一局投票、系列比分和历史回放
- 断线后 90 秒内按玩家令牌恢复
- OpenAI 兼容接口 AI 代打；未配置密钥时使用随机陪练

## 目录

    client/                 React 前端
      src/features/         按房间、棋盘、聊天、AI 等功能组织的组件
      src/hooks/            Socket、房间命令和 AI 状态机
      src/services/         浏览器存储适配
      src/state/            Zustand 全局状态
      src/types/            前端协议类型
      src/utils/            无副作用的棋盘工具
      tests/integration/    Socket 集成回归脚本
      tools/                人工联调工具

    server/                 Node.js 服务端
      src/domain/           棋盘规则、房间状态和领域类型
      src/http/             HTTP 接口与 AI 中转
      src/socket/           Socket 上下文和按功能拆分的事件处理器

    docs/                   架构说明和历史迭代记录

更细的说明见 [client/README.md](client/README.md)、[server/README.md](server/README.md) 和
[docs/README.md](docs/README.md)。

## 本地运行

首次安装：

    npm install
    npm install --prefix client
    npm install --prefix server

启动前后端：

    npm run dev

- 前端：http://localhost:5173
- 后端：http://localhost:3001
- 探活：http://localhost:3001/health

生产构建：

    npm run build

提交前检查（前端 lint、服务端领域测试、前后端构建）：

    npm run check

## 配置

前端通过 VITE_SERVER_URL 指定服务端。未配置时：

- 从 localhost 打开页面：连接 http://localhost:3001
- 从局域网 IP 打开页面：连接相同主机名的 3001 端口

示例见 client/.env.example。生产子路径由 client/vite.config.ts 配置。

## 回归测试

先启动服务端，再在 client/ 执行：

    npm run test:restart
    npm run test:proposal
    npm run test:rounds
    npm run test:reconnect

这些脚本直接连接 3001 端口，验证重开、规格协商、多局历史和断线恢复。
服务端不依赖网络的领域单元测试可在根目录执行 npm test。

## 状态边界

- 客户端只发送操作意图，不能直接修改权威棋盘。
- 服务端在内存中保存房间；服务重启后房间不会保留。
- AI Key 保存在浏览器，本项目服务端只做单次请求中转，不持久化密钥。
