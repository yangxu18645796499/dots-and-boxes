/**
 * 用户主动发起的房间命令。
 *
 * 结构：房间创建/加入、规格协商、准备/骰子/落子、聊天、重开投票、复制房号和本地退出。
 * 所有命令统一处理输入校验、Socket ack 与系统提示；展示组件只调用语义化动作。
 */
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import { TAB_NONCE } from '../config/runtime';
import { clearSession, readIdentity, saveIdentity, syncRoomUrl } from '../services/browserSession';
import { useGameStore } from '../state/gameStore';
import type { ChatMessage, PlayerSymbol, RoomState } from '../types/game';
import { parseBoardSpec } from '../utils/board';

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
  setCopiedRoom: Dispatch<SetStateAction<boolean>>;
  onDeactivateAi: () => void;
};

export function useRoomActions(options: Options) {
  const setPlayerSymbol = useGameStore((state) => state.setPlayerSymbol);
  const pushSystemMessage = useGameStore((state) => state.pushSystemMessage);
  const resetStore = useGameStore((state) => state.reset);
  const socket = () => options.socketRef.current;

  function selectHistoryRound(roundNumber: number | null): void {
    options.setSelectedHistoryRound(roundNumber);
    options.setReplayAuto(false);
    options.setReplayStep(null);
  }

  function fallbackCopyText(text: string, onDone: () => void): void {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(area);
    if (copied) {
      onDone();
    } else {
      pushSystemMessage('复制失败，请手动记录房间号。');
    }
  }

  function copyRoomId(): void {
    const roomId = options.room?.roomId;
    if (!roomId) {
      return;
    }
    const done = () => {
      options.setCopiedRoom(true);
      window.setTimeout(() => options.setCopiedRoom(false), 1600);
    };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(roomId).then(done).catch(() => fallbackCopyText(roomId, done));
    } else {
      fallbackCopyText(roomId, done);
    }
  }

  function createRoom(): void {
    if (!socket() || !options.playerName.trim()) {
      if (!options.playerName.trim()) pushSystemMessage('请先输入昵称。');
      return;
    }
    const board = options.boardSpec.trim() ? parseBoardSpec(options.boardSpec) : { rows: 4, cols: 4 };
    if (!board) {
      pushSystemMessage('棋盘格式请使用 m*n，且 m、n 范围为 2 到 8，例如 4*8。');
      return;
    }
    const name = options.playerName.trim();
    const identity = readIdentity();
    const token = options.playerToken || (identity?.name === name ? identity.token : undefined);
    socket()?.emit(
      'create_room',
      { playerName: name, playerToken: token, boardRows: board.rows, boardCols: board.cols },
      (response: { ok: boolean; roomId?: string; symbol?: PlayerSymbol; playerToken?: string; message?: string }) => {
        if (!response.ok) {
          pushSystemMessage(response.message || '创建房间失败。');
          return;
        }
        if (response.playerToken) saveIdentity({ name, token: response.playerToken });
        setPlayerSymbol(response.symbol || null);
        options.setPlayerToken(response.playerToken || options.playerToken);
        options.setRoomIdInput(response.roomId || '');
        selectHistoryRound(null);
        options.setChatMessages([]);
        syncRoomUrl(response.roomId ?? null);
        pushSystemMessage(`房间已创建：${response.roomId}（当前规格 ${board.rows}*${board.cols}，开局前需双方协商确认）`);
      },
    );
  }

  function joinRoom(): void {
    if (!socket()) return;
    if (!options.playerName.trim()) {
      pushSystemMessage('请先输入昵称。');
      return;
    }
    if (!options.roomIdInput.trim()) {
      pushSystemMessage('请输入房间号。');
      return;
    }
    const name = options.playerName.trim();
    const identity = readIdentity();
    const token = options.playerToken || (identity?.name === name ? identity.token : undefined);
    socket()?.emit(
      'join_room',
      {
        roomId: options.roomIdInput.trim().toUpperCase(),
        playerName: name,
        playerToken: token,
        nonce: TAB_NONCE,
      },
      (response: { ok: boolean; roomId?: string; symbol?: PlayerSymbol; playerToken?: string; spectator?: boolean; message?: string }) => {
        if (!response.ok) {
          pushSystemMessage(response.message || '加入房间失败。');
          return;
        }
        const roomId = response.roomId || options.roomIdInput.trim().toUpperCase();
        if (response.spectator) {
          setPlayerSymbol(null);
          options.setPlayerToken('');
          options.setRoomIdInput(roomId);
          selectHistoryRound(null);
          options.setChatMessages([]);
          syncRoomUrl(roomId);
          pushSystemMessage('房间满员，已以旁观者身份进入（只读，可查看棋盘与聊天）');
          return;
        }
        if (response.playerToken) saveIdentity({ name, token: response.playerToken });
        setPlayerSymbol(response.symbol || null);
        options.setPlayerToken(response.playerToken || options.playerToken);
        options.setRoomIdInput(roomId);
        selectHistoryRound(null);
        options.setChatMessages([]);
        syncRoomUrl(roomId);
        pushSystemMessage(`成功加入房间：${roomId}（开局前需与对方协商棋盘规格）`);
      },
    );
  }

  function emitWithError(event: string, payload: object, fallback: string): void {
    socket()?.emit(event, payload, (response: { ok: boolean; message?: string }) => {
      if (!response.ok) pushSystemMessage(response.message || fallback);
    });
  }

  const toggleReady = () => {
    if (!options.room || !options.playerSymbol) {
      pushSystemMessage('先加入房间后再准备。');
      return;
    }
    emitWithError('player_ready', { roomId: options.room.roomId, ready: !options.myReady }, '设置准备状态失败。');
  };

  const rollDice = () => {
    if (!options.room || !options.canRollDice) return;
    options.setRollingDice(true);
    socket()?.emit('roll_dice', { roomId: options.room.roomId }, (response: { ok: boolean; message?: string }) => {
      options.setRollingDice(false);
      if (!response.ok) pushSystemMessage(response.message || '掷骰失败。');
    });
  };

  function proposeBoard(): void {
    if (!options.room || !options.canProposeBoard) return;
    const board = parseBoardSpec(options.boardSpec);
    if (!board) {
      pushSystemMessage('提议的棋盘格式须为 m*n，m、n 取值 2 到 8，例如 5*4。');
      return;
    }
    socket()?.emit('propose_board', { roomId: options.room.roomId, ...board }, (response: { ok: boolean; message?: string }) => {
      if (!response.ok) pushSystemMessage(response.message || '提议失败。');
      else pushSystemMessage(`已向对方提议棋盘 ${board.rows}*${board.cols}，等待对方在聊天中回应。`);
    });
  }

  const respondBoard = (proposalId: number, accept: boolean) => {
    if (options.room) emitWithError('respond_board', { roomId: options.room.roomId, proposalId, accept }, '回应提议失败。');
  };
  const confirmSpec = () => {
    if (!options.room) return;
    socket()?.emit('confirm_spec', { roomId: options.room.roomId }, (response: { ok: boolean; rows?: number; cols?: number; message?: string }) => {
      if (!response.ok) pushSystemMessage(response.message || '确认规格失败。');
      else pushSystemMessage(`已沿用 ${response.rows}*${response.cols} 规格，可以准备开局了。`);
    });
  };
  const clearChat = () => {
    if (options.room) emitWithError('clear_chat', { roomId: options.room.roomId }, '清空聊天失败。');
  };
  const voteNextRound = () => {
    if (!options.room) return;
    socket()?.emit('vote_next_round', { roomId: options.room.roomId }, (response: { ok: boolean; voted?: boolean; message?: string }) => {
      if (!response.ok) pushSystemMessage(response.message || '重开投票失败。');
      else pushSystemMessage(response.voted ? '你已同意重开，等待对方同意…（再次点击可撤回）' : '已撤回重开同意。');
    });
  };

  function sendChat(): void {
    if (!options.room) {
      pushSystemMessage('先加入房间后再发送消息。');
      return;
    }
    const message = options.chatInput.trim();
    if (!message) return;
    socket()?.emit('send_chat', { roomId: options.room.roomId, message }, (response: { ok: boolean; message?: string }) => {
      if (!response.ok) pushSystemMessage(response.message || '发送消息失败。');
      else options.setChatInput('');
    });
  }

  const makeMove = (edgeId: string) => {
    if (options.room && options.canMakeMove) {
      emitWithError('make_move', { roomId: options.room.roomId, edgeId }, '落子失败。');
    }
  };

  function resetLocal(): void {
    resetStore();
    clearSession();
    setPlayerSymbol(null);
    options.setPlayerToken('');
    options.setRoomIdInput('');
    options.setBoardSpec('');
    options.setChatInput('');
    options.setChatMessages([]);
    options.setRollingDice(false);
    options.setStarterModal({ show: false, text: '' });
    selectHistoryRound(null);
    options.onDeactivateAi();
    syncRoomUrl(null);
  }

  return {
    clearChat,
    confirmSpec,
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
