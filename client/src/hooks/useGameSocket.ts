/**
 * Socket.IO 连接与服务端推送订阅。
 *
 * 结构：建立连接、维护连接状态、自动恢复会话、订阅房间/聊天/骰子/重置/离线事件，并在卸载时断开。
 * Hook 只处理服务端主动推送；用户发起的命令统一由 useRoomActions 发送。
 */
import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { SERVER_URL, TAB_NONCE } from "../config/runtime";
import { clearSession, loadSession } from "../services/browserSession";
import { useGameStore } from "../state/gameStore";
import type {
  ChatMessage,
  DiceDecisionPayload,
  PlayerSymbol,
  RoomState,
} from "../types/game";

type Options = {
  setPlayerToken: (token: string) => void;
  setSelectedHistoryRound: (round: number | null) => void;
  setRoomIdInput: (roomId: string) => void;
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setRollingDice: (rolling: boolean) => void;
  setStarterModal: React.Dispatch<
    React.SetStateAction<{ show: boolean; text: string }>
  >;
};

export function useGameSocket(options: Options) {
  const {
    setPlayerToken,
    setSelectedHistoryRound,
    setRoomIdInput,
    setChatMessages,
    setRollingDice,
    setStarterModal,
  } = options;
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const setRoom = useGameStore((state) => state.setRoom);
  const setPlayerSymbol = useGameStore((state) => state.setPlayerSymbol);
  const pushSystemMessage = useGameStore((state) => state.pushSystemMessage);
  const resetStore = useGameStore((state) => state.reset);

  useEffect(() => {
    const socket = io(SERVER_URL, { transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      pushSystemMessage("已连接服务器，可创建或加入房间。");
      const session = loadSession();
      if (!session) {
        return;
      }
      socket.emit(
        "rejoin_room",
        {
          roomId: session.roomId,
          playerToken: session.playerToken,
          playerName: session.playerName,
          nonce: TAB_NONCE,
        },
        (response: {
          ok: boolean;
          symbol?: PlayerSymbol;
          playerToken?: string;
          message?: string;
        }) => {
          if (!response.ok) {
            clearSession();
            resetStore();
            setPlayerToken("");
            setSelectedHistoryRound(null);
            setRoomIdInput("");
            pushSystemMessage(response.message || "重连失败，已返回首页。");
            return;
          }
          setPlayerSymbol(response.symbol || session.playerSymbol);
          setPlayerToken(response.playerToken || session.playerToken);
          pushSystemMessage("已自动恢复到上次房间。");
        },
      );
    });

    socket.on("room_state", (room: RoomState) => {
      setRoom(room);
      setChatMessages(room.chatHistory ?? []);
    });
    socket.on("chat_message", (message: ChatMessage) => {
      setChatMessages((current) => {
        const duplicate = current.some(
          (item) =>
            item.timestamp === message.timestamp &&
            item.senderSymbol === message.senderSymbol &&
            item.message === message.message,
        );
        if (duplicate) {
          return current;
        }
        return [...current.slice(-149), message];
      });
    });
    socket.on("dice_decided", (payload: DiceDecisionPayload) => {
      setRollingDice(false);
      pushSystemMessage(payload.message || `${payload.starter} 方先手`);
      setStarterModal({
        show: true,
        text: payload.message || `${payload.starter} 方先手，比赛开始`,
      });
    });
    socket.on("round_reset", (payload: { message?: string }) => {
      setSelectedHistoryRound(null);
      setStarterModal({ show: false, text: "" });
      pushSystemMessage(payload.message || "新一局已就绪。");
    });
    socket.on("board_proposal_result", (payload: { message?: string }) => {
      pushSystemMessage(payload.message || "棋盘提议已处理。");
    });
    socket.on("player_left", (payload: { message?: string }) => {
      pushSystemMessage(payload.message || "有玩家离开房间。");
    });
    socket.on("disconnect", () => {
      setConnected(false);
      setRollingDice(false);
      pushSystemMessage("与服务器连接断开，正在等待重连…");
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [
    pushSystemMessage,
    resetStore,
    setChatMessages,
    setPlayerSymbol,
    setPlayerToken,
    setRollingDice,
    setRoom,
    setRoomIdInput,
    setSelectedHistoryRound,
    setStarterModal,
  ]);

  return { socketRef, connected };
}
