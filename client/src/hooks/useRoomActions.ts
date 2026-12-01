/**
 * 用户主动发起的房间命令。
 *
 * 结构：房间创建/加入、规格协商、准备/骰子/落子、本端清屏/发送聊天、重开投票、复制房号/邀请链接和离开房间。
 * 所有命令统一处理输入校验、Socket ack 与系统提示；展示组件只调用语义化动作。
 */
import {
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import type { Socket } from "socket.io-client";
import { TAB_NONCE } from "../config/runtime";
import {
  clearChatClearedAt,
  clearSession,
  readIdentity,
  saveIdentity,
  syncRoomUrl,
} from "../services/browserSession";
import { useGameStore } from "../state/gameStore";
import type { ChatMessage, PlayerSymbol, RoomState } from "../types/game";
import { parseBoardSpec } from "../utils/board";

export type CopyTarget = "code" | "link" | null;

type Options = {
  socketRef: MutableRefObject<Socket | null>;
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  playerName: string;
  playerToken: string;
  boardSpec: string;
  roomIdInput: string;
  chatInput: string;
  myReady: boolean;
  canReady: boolean;
  canRollDice: boolean;
  canProposeBoard: boolean;
  canMakeMove: boolean;
  viewingHistory: boolean;
  setPlayerToken: Dispatch<SetStateAction<string>>;
  setRoomIdInput: Dispatch<SetStateAction<string>>;
  setBoardSpec: Dispatch<SetStateAction<string>>;
  setChatInput: Dispatch<SetStateAction<string>>;
  setChatMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setRollingDice: Dispatch<SetStateAction<boolean>>;
  setStarterModal: Dispatch<SetStateAction<{ show: boolean; text: string }>>;
  setSelectedHistoryRound: Dispatch<SetStateAction<number | null>>;
  setReplayStep: Dispatch<SetStateAction<number | null>>;
  setReplayAuto: Dispatch<SetStateAction<boolean>>;
  setCopiedTarget: Dispatch<SetStateAction<CopyTarget>>;
  onClearLocalChat: () => void;
  onDeactivateAi: () => void;
};

export function useRoomActions(options: Options) {
  const setPlayerSymbol = useGameStore((state) => state.setPlayerSymbol);
  const pushSystemMessage = useGameStore((state) => state.pushSystemMessage);
  const resetStore = useGameStore((state) => state.reset);
  const copyTimerRef = useRef<number | null>(null);
  const socket = () => options.socketRef.current;

  function selectHistoryRound(roundNumber: number | null): void {
    options.setSelectedHistoryRound(roundNumber);
    options.setReplayAuto(false);
    options.setReplayStep(null);
  }

  function fallbackCopyText(text: string, onDone: () => void): void {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    document.body.removeChild(area);
    if (copied) {
      onDone();
    } else {
      pushSystemMessage("复制失败，请手动记录房间号。");
    }
  }

  function copyTextWithFeedback(text: string, target: "code" | "link"): void {
    const done = () => {
      options.setCopiedTarget(target);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        options.setCopiedTarget(null);
        copyTimerRef.current = null;
      }, 1800);
    };
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(text)
        .then(done)
        .catch(() => fallbackCopyText(text, done));
    } else {
      fallbackCopyText(text, done);
    }
  }

  function copyRoomId(): void {
    const roomId = options.room?.roomId;
    if (!roomId) {
      return;
    }
    copyTextWithFeedback(roomId, "code");
  }

  function copyInviteLink(): void {
    const roomId = options.room?.roomId;
    if (!roomId) {
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomId);
    copyTextWithFeedback(url.toString(), "link");
  }

  function createRoom(): void {
    if (!socket() || !options.playerName.trim()) {
      if (!options.playerName.trim()) pushSystemMessage("请先输入昵称。");
      return;
    }
    const board = options.boardSpec.trim()
      ? parseBoardSpec(options.boardSpec)
      : { rows: 4, cols: 4 };
    if (!board) {
      pushSystemMessage(
        "棋盘格式请使用 m*n，且 m、n 范围为 2 到 8，例如 4*8。",
      );
      return;
    }
    const name = options.playerName.trim();
    const identity = readIdentity();
    const token =
      options.playerToken ||
      (identity?.name === name ? identity.token : undefined);
    socket()?.emit(
      "create_room",
      {
        playerName: name,
        playerToken: token,
        nonce: TAB_NONCE,
        boardRows: board.rows,
        boardCols: board.cols,
      },
      (response: {
        ok: boolean;
        roomId?: string;
        symbol?: PlayerSymbol;
        playerToken?: string;
        message?: string;
      }) => {
        if (!response.ok) {
          pushSystemMessage(response.message || "创建房间失败。");
          return;
        }
        if (response.playerToken)
          saveIdentity({ name, token: response.playerToken });
        setPlayerSymbol(response.symbol || null);
        options.setPlayerToken(response.playerToken || options.playerToken);
        options.setRoomIdInput(response.roomId || "");
        options.setBoardSpec(`${board.rows}*${board.cols}`);
        selectHistoryRound(null);
        options.setChatMessages([]);
        syncRoomUrl(response.roomId ?? null);
        pushSystemMessage(
          `房间已创建：${response.roomId}（规格 ${board.rows}*${board.cols}，开局前需双方协商确认）`,
        );
      },
    );
  }

  function joinRoom(): void {
    if (!socket()) return;
    if (!options.playerName.trim()) {
      pushSystemMessage("请先输入昵称。");
      return;
    }
    if (!options.roomIdInput.trim()) {
      pushSystemMessage("请输入房间号。");
      return;
    }
    const name = options.playerName.trim();
    const identity = readIdentity();
    const token =
      options.playerToken ||
      (identity?.name === name ? identity.token : undefined);
    socket()?.emit(
      "join_room",
      {
        roomId: options.roomIdInput.trim().toUpperCase(),
        playerName: name,
        playerToken: token,
        nonce: TAB_NONCE,
      },
      (response: {
        ok: boolean;
        roomId?: string;
        symbol?: PlayerSymbol;
        playerToken?: string;
        spectator?: boolean;
        message?: string;
      }) => {
        if (!response.ok) {
          pushSystemMessage(response.message || "加入房间失败。");
          return;
        }
        const roomId =
          response.roomId || options.roomIdInput.trim().toUpperCase();
        if (response.spectator) {
          setPlayerSymbol(null);
          options.setPlayerToken("");
          options.setRoomIdInput(roomId);
          selectHistoryRound(null);
          options.setChatMessages([]);
          syncRoomUrl(roomId);
          pushSystemMessage("房间满员，已以旁观者身份进入（只读模式）");
          return;
        }
        if (response.playerToken)
          saveIdentity({ name, token: response.playerToken });
        setPlayerSymbol(response.symbol || null);
        options.setPlayerToken(response.playerToken || options.playerToken);
        options.setRoomIdInput(roomId);
        selectHistoryRound(null);
        options.setChatMessages([]);
        syncRoomUrl(roomId);
        pushSystemMessage(
          `已加入房间：${roomId}（开局前需与对方协商棋盘规格）`,
        );
      },
    );
  }

  function emitWithError(
    event: string,
    payload: object,
    fallback: string,
  ): void {
    socket()?.emit(
      event,
      payload,
      (response: { ok: boolean; message?: string }) => {
        if (!response.ok) pushSystemMessage(response.message || fallback);
      },
    );
  }

  const toggleReady = () => {
    if (!options.room || !options.playerSymbol) {
      pushSystemMessage("先加入房间后再准备。");
      return;
    }
    if (!options.canReady) {
      return;
    }
    emitWithError(
      "player_ready",
      { roomId: options.room.roomId, ready: !options.myReady },
      "设置准备状态失败。",
    );
  };

  const rollDice = () => {
    if (!options.room || !options.canRollDice) return;
    options.setRollingDice(true);
    socket()?.emit(
      "roll_dice",
      { roomId: options.room.roomId },
      (response: { ok: boolean; message?: string }) => {
        options.setRollingDice(false);
        if (!response.ok) pushSystemMessage(response.message || "掷骰失败。");
      },
    );
  };

  function proposeBoard(overrideSpec?: string): void {
    if (!options.room || !options.canProposeBoard) return;
    const raw =
      (overrideSpec ?? options.boardSpec).trim() ||
      `${options.room.boardRows}*${options.room.boardCols}`;
    const board = parseBoardSpec(raw);
    if (!board) {
      pushSystemMessage("提议的棋盘格式须为 m*n，m、n 取值 2 到 8，例如 5*4。");
      return;
    }
    options.setBoardSpec(`${board.rows}*${board.cols}`);
    socket()?.emit(
      "propose_board",
      { roomId: options.room.roomId, ...board },
      (response: { ok: boolean; message?: string }) => {
        if (!response.ok) pushSystemMessage(response.message || "提议失败。");
        else
          pushSystemMessage(
            `已提议棋盘 ${board.rows}*${board.cols}，等待对方在右侧频道回应。`,
          );
      },
    );
  }

  const respondBoard = (proposalId: number, accept: boolean) => {
    if (options.room && options.playerSymbol) {
      emitWithError(
        "respond_board",
        { roomId: options.room.roomId, proposalId, accept },
        "回应提议失败。",
      );
    }
  };

  const confirmSpec = () => {
    if (!options.room || !options.playerSymbol) return;
    socket()?.emit(
      "confirm_spec",
      { roomId: options.room.roomId },
      (response: {
        ok: boolean;
        rows?: number;
        cols?: number;
        message?: string;
      }) => {
        if (!response.ok)
          pushSystemMessage(response.message || "提议沿用规格失败。");
        else
          pushSystemMessage(
            `已提议沿用上一局 ${response.rows}*${response.cols} 规格，等待对方在右侧频道同意。`,
          );
      },
    );
  };

  // 清空聊天仅作用于当前客户端视图，不删除服务端或其他成员的聊天记录
  const clearChat = () => {
    if (!options.room) return;
    options.onClearLocalChat();
    pushSystemMessage(
      "已清空本端聊天记录（不影响对方，待回应的规格提议已保留）。",
    );
  };

  const voteNextRound = () => {
    if (!options.room || !options.playerSymbol) return;
    socket()?.emit(
      "vote_next_round",
      { roomId: options.room.roomId },
      (response: { ok: boolean; voted?: boolean; message?: string }) => {
        if (!response.ok)
          pushSystemMessage(response.message || "重开投票失败。");
        else
          pushSystemMessage(
            response.voted
              ? "你已同意重开，等待对方同意…（再次点击可撤回）"
              : "已撤回重开同意。",
          );
      },
    );
  };

  function sendChat(): void {
    if (!options.room) {
      pushSystemMessage("先加入房间后再发送消息。");
      return;
    }
    if (!options.playerSymbol) {
      pushSystemMessage("旁观者只读，不能发言。");
      return;
    }
    const message = options.chatInput.trim();
    if (!message) return;
    socket()?.emit(
      "send_chat",
      { roomId: options.room.roomId, message },
      (response: { ok: boolean; message?: string }) => {
        if (!response.ok)
          pushSystemMessage(response.message || "发送消息失败。");
        else options.setChatInput("");
      },
    );
  }

  const makeMove = (edgeId: string) => {
    if (options.room && options.canMakeMove) {
      emitWithError(
        "make_move",
        { roomId: options.room.roomId, edgeId },
        "落子失败。",
      );
    }
  };

  function resetLocal(): void {
    const activeRoomId = options.room?.roomId;
    if (activeRoomId) {
      socket()?.emit("leave_room", { roomId: activeRoomId });
      clearChatClearedAt(activeRoomId);
    }
    resetStore();
    clearSession();
    setPlayerSymbol(null);
    options.setPlayerToken("");
    options.setRoomIdInput("");
    options.setBoardSpec("");
    options.setChatInput("");
    options.setChatMessages([]);
    options.setRollingDice(false);
    options.setStarterModal({ show: false, text: "" });
    selectHistoryRound(null);
    options.onDeactivateAi();
    syncRoomUrl(null);
  }

  return {
    clearChat,
    confirmSpec,
    copyInviteLink,
    copyRoomId,
    createRoom,
    joinRoom,
    makeMove,
    proposeBoard,
    resetLocal,
    respondBoard,
    rollDice,
    selectHistoryRound,
    sendChat,
    toggleReady,
    voteNextRound,
  };
}
