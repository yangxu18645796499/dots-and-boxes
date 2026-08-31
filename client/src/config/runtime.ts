/**
 * 前端运行时配置。
 *
 * 结构：推导 Socket 服务地址、定义浏览器存储键、棋盘输入范围与当前标签页 nonce。
 * 这里不读取或写入业务状态，环境相关的规则统一从本模块导入。
 */
export const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? `${window.location.protocol}//localhost:3001`
    : `${window.location.protocol}//${window.location.hostname}:3001`);

export const SESSION_KEY = 'dots_and_boxes_session_v1';
export const IDENTITY_KEY = 'dots_and_boxes_identity_v1';
export const MIN_BOARD_SIZE = 2;
export const MAX_BOARD_SIZE = 8;
export const TAB_NONCE = Math.random().toString(36).slice(2);
