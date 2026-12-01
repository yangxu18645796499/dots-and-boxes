# Dots and Boxes

点格棋 Web 游戏，支持双人联机、只读旁观、房间聊天、多局比分和历史回放。

- 每局先协商棋盘规格（2×2 至 8×8），双方准备后掷骰决定先手。连边成盒后继续行动。
- 双方可以投票重开本局或开启下一局。玩家暂时断线或主动离房后，席位保留 90 秒。
- 棋盘任一边达到 6 格时可以开启 AI 代打。填写 API Key 后按配置调用兼容接口，留空则由随机陪练落子。

## 本地运行

使用 Node.js 22.12 或更新版本。在仓库根目录执行：

```sh
npm ci
npm ci --prefix client
npm ci --prefix server
npm run dev
```

前端默认在 `http://localhost:5173`，后端默认在 `http://localhost:3001`，探活地址为 `http://localhost:3001/health`。前端可通过 `client/.env.local` 设置 `VITE_SERVER_URL`，可参考 [配置示例](client/.env.example)。未设置时会使用当前页面的协议及主机名和 3001 端口，本机访问时连接 localhost。

根目录、`client/` 和 `server/` 各自提交 `package.json` 与 `package-lock.json`。`npm ci` 根据锁文件重建本地依赖，`node_modules/` 和 `dist/` 由 Git 忽略。

## 验证

`npm run check` 依次运行前端 lint、服务端单测和前后端构建。启动本地后端后，可在仓库根目录运行四组 Socket 集成测试：

```sh
npm run test:restart --prefix client
npm run test:proposal --prefix client
npm run test:rounds --prefix client
npm run test:reconnect --prefix client
```

集成测试默认连接 `http://localhost:3001`，可用 `TEST_SERVER_URL` 指向其他测试实例。

## 发布

生产前端由个人博客的 GitHub Pages 工作流构建，入口为 [Dots and Boxes](https://tisicstry.top/games/dots_and_boxes/)。博客工作流记录游戏的完整提交 SHA，构建后把 `client/dist/` 放到站点的 `games/dots_and_boxes/`。前端生产环境连接 Render 上的 Socket.IO 后端，地址由 [生产配置](client/.env.production) 提供。

发布时先确认 Render 已运行审核通过的游戏提交，再更新并推送博客的版本 SHA。后端在内存中保存房间，重启会清空在线房间和历史。

代码入口和数据流见 [项目架构](docs/architecture.md)，其余说明见 [文档索引](docs/README.md)。
