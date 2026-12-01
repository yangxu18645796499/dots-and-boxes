/**
 * 浏览器会话、本端聊天清空水位线与分享链接的持久化适配器。
 *
 * 结构：
 * - sessionStorage 保存当前标签页的房间会话及每房间本端聊天清空时间；
 * - localStorage 按昵称保存可重连身份；
 * - URL 查询参数用于分享和恢复房间号。
 *
 * 组件和 Socket Hook 不直接操作浏览器存储，从而可以集中处理异常与兼容降级。
 */
import { IDENTITY_KEY, SESSION_KEY } from "../config/runtime";
import type { PlayerIdentity, SessionState } from "../types/game";

const CHAT_CLEAR_PREFIX = "dots_and_boxes_chat_clear_v1_";

export function loadSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as SessionState;
    return parsed.roomId && parsed.playerToken ? parsed : null;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: SessionState): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

export function loadChatClearedAt(roomId: string): number {
  try {
    const raw = sessionStorage.getItem(`${CHAT_CLEAR_PREFIX}${roomId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveChatClearedAt(roomId: string, timestamp: number): void {
  try {
    sessionStorage.setItem(`${CHAT_CLEAR_PREFIX}${roomId}`, String(timestamp));
  } catch {
    // 忽略存储限制
  }
}

export function clearChatClearedAt(roomId: string): void {
  try {
    sessionStorage.removeItem(`${CHAT_CLEAR_PREFIX}${roomId}`);
  } catch {
    // 忽略存储限制
  }
}

export function readIdentity(): PlayerIdentity | null {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PlayerIdentity;
    return parsed?.name && parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function saveIdentity(identity: PlayerIdentity): void {
  try {
    localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
  } catch {
    // localStorage 不可用时退化为仅保留当前页面状态。
  }
}

export function syncRoomUrl(roomId: string | null): void {
  try {
    const url = roomId
      ? `${window.location.pathname}?room=${roomId}`
      : window.location.pathname;
    window.history.replaceState(null, "", url);
  } catch {
    // 某些嵌入式浏览器不允许修改地址。
  }
}

export function readRoomParam(): string | null {
  try {
    const entry = [
      ...new URLSearchParams(window.location.search).entries(),
    ].find(([key]) => key.toLowerCase() === "room");
    return entry?.[1]?.toUpperCase() ?? null;
  } catch {
    return null;
  }
}
