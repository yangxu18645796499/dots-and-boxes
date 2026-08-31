/**
 * 浏览器会话与分享链接的持久化适配器。
 *
 * 结构：
 * - sessionStorage 保存当前标签页的房间会话；
 * - localStorage 按昵称保存可重连身份；
 * - URL 查询参数用于分享和恢复房间号。
 *
 * 组件和 Socket Hook 不直接操作浏览器存储，从而可以集中处理异常与兼容降级。
 */
import { IDENTITY_KEY, SESSION_KEY } from '../config/runtime';
import type { PlayerIdentity, SessionState } from '../types/game';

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
    const url = roomId ? `${window.location.pathname}?room=${roomId}` : window.location.pathname;
    window.history.replaceState(null, '', url);
  } catch {
    // 某些嵌入式浏览器不允许修改地址。
  }
}

export function readRoomParam(): string | null {
  try {
    const entry = [...new URLSearchParams(window.location.search).entries()].find(
      ([key]) => key.toLowerCase() === 'room',
    );
    return entry?.[1]?.toUpperCase() ?? null;
  } catch {
    return null;
  }
}
