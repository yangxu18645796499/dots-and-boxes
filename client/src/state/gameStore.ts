/**
 * 页面跨功能共享的最小 Zustand 状态。
 *
 * 结构：权威房间快照、当前玩家席位、短暂系统提示，以及对应更新动作。
 * 表单、弹窗、回放等局部 UI 状态不放入全局 Store，避免无关组件耦合。
 */
import { create } from 'zustand';
import { loadSession } from '../services/browserSession';
import type { PlayerSymbol, RoomState } from '../types/game';

export type SystemMessage = { id: number; text: string };
type GameStore = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  systemMessages: SystemMessage[];
  setRoom: (room: RoomState) => void;
  setPlayerSymbol: (symbol: PlayerSymbol | null) => void;
  pushSystemMessage: (text: string) => void;
  reset: () => void;
};

const initialSession = loadSession();

export const useGameStore = create<GameStore>((set) => ({
  room: null,
  playerSymbol: initialSession?.playerSymbol ?? null,
  systemMessages: [],
  setRoom: (room) => set({ room }),
  setPlayerSymbol: (playerSymbol) => set({ playerSymbol }),
  pushSystemMessage: (text) => {
    const id = Date.now() + Math.random();
    set((state) => ({ systemMessages: [...state.systemMessages, { id, text }].slice(-4) }));
    window.setTimeout(() => {
      set((state) => ({ systemMessages: state.systemMessages.filter((message) => message.id !== id) }));
    }, 6000);
  },
  reset: () => set({ room: null, playerSymbol: null, systemMessages: [] }),
}));
