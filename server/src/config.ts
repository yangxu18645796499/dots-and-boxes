/**
 * 服务端运行参数。
 *
 * 结构：
 * - 棋盘与聊天限制用于领域校验；
 * - 重连宽限期用于 Socket 断线回收；
 * - 端口只在启动入口读取。
 *
 * 本文件不包含业务流程，调整限制时可在这里集中确认影响范围。
 */
export const MIN_BOARD_SIZE = 2;
export const MAX_BOARD_SIZE = 8;
export const DEFAULT_BOARD_SIZE = 4;
export const MAX_CHAT_HISTORY = 150;
export const RECONNECT_GRACE_MS = 90_000;
export const PORT = Number(process.env.PORT || 3001);
