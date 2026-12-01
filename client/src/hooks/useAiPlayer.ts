/**
 * AI 代打的配置状态与自动行动状态机。
 *
 * 结构：管理配置弹窗和连接测试；保存/启停当前房间的 AI；根据 room_state 自动提议/回应规格、准备、
 * 掷骰、选边和跟随下一局投票。模型请求失败时回退为随机合法边，避免中断对局。
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import type { Socket } from "socket.io-client";
import { SERVER_URL } from "../config/runtime";
import {
  allEdges,
  buildPrompt,
  drawBoardImage,
  loadAiConfig,
  parseEdgeReply,
  requestAiMove,
  saveAiConfig,
  type AiConfig,
} from "../features/ai/aiClient";
import type { PlayerSymbol, RoomState } from "../types/game";

type Options = {
  socketRef: MutableRefObject<Socket | null>;
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  pushSystemMessage: (message: string) => void;
};

export function useAiPlayer({
  socketRef,
  room,
  playerSymbol,
  pushSystemMessage,
}: Options) {
  const busyRef = useRef(false);
  const [config, setConfig] = useState<AiConfig>(() => loadAiConfig());
  const [draft, setDraft] = useState<AiConfig>(() => loadAiConfig());
  const [modalOpen, setModalOpen] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState({ running: false, text: "" });
  const active = Boolean(room && activeRoomId === room.roomId);

  const activeRef = useRef(active);
  const latestRoomRef = useRef(room);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    latestRoomRef.current = room;
  }, [room]);

  // 若后续局次棋盘缩小到 6 以下，自动断开 AI 以遵循规则并避免按钮消失后失控
  useEffect(() => {
    if (!active || !room) {
      return;
    }
    if (room.boardRows < 6 && room.boardCols < 6) {
      setActiveRoomId(null);
      setThinking(false);
      pushSystemMessage("棋盘规格小于 6，已自动断开 AI 代打。");
    }
  }, [active, pushSystemMessage, room]);

  const emit = useCallback(
    (
      event: string,
      payload: Record<string, unknown>,
    ): Promise<{ ok?: boolean }> => {
      return new Promise((resolve) => {
        socketRef.current?.emit(event, payload, (response: unknown) =>
          resolve((response ?? {}) as { ok?: boolean }),
        );
      });
    },
    [socketRef],
  );

  useEffect(() => {
    if (!active || !room || !playerSymbol) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (busyRef.current) {
        return;
      }
      busyRef.current = true;
      void (async () => {
        try {
          const hasActiveMoves = Object.keys(room.claimedEdges).length > 0;
          if (room.status === "waiting") {
            if (hasActiveMoves) {
              return;
            }
            if (!room.specAgreed) {
              if (
                room.boardProposal &&
                room.boardProposal.by !== playerSymbol
              ) {
                await emit("respond_board", {
                  roomId: room.roomId,
                  proposalId: room.boardProposal.id,
                  accept: true,
                });
              } else if (!room.boardProposal) {
                if (room.specAgreedOnce) {
                  await emit("confirm_spec", { roomId: room.roomId });
                } else {
                  await emit("propose_board", {
                    roomId: room.roomId,
                    rows: room.boardRows,
                    cols: room.boardCols,
                  });
                }
              }
              return;
            }
            if (!room.readyBySymbol[playerSymbol]) {
              await emit("player_ready", { roomId: room.roomId, ready: true });
            }
            return;
          }

          if (
            room.status === "rolling" &&
            room.diceRolls?.[playerSymbol] === null
          ) {
            await emit("roll_dice", { roomId: room.roomId });
            return;
          }
          if (room.status === "playing" && room.currentTurn === playerSymbol) {
            const validEdges = allEdges(room.boardRows, room.boardCols).filter(
              (edge) => !room.claimedEdges[edge],
            );
            if (validEdges.length === 0) {
              return;
            }
            const expectedRoomId = room.roomId;
            const expectedRound = room.roundNumber;
            const expectedEdgeCount = Object.keys(room.claimedEdges).length;
            setThinking(true);
            let chosenEdge: string | null = null;
            if (config.apiKey) {
              try {
                const image = config.useVision ? drawBoardImage(room) : null;
                const reply = await requestAiMove(
                  config,
                  buildPrompt(room, playerSymbol, validEdges),
                  image,
                  SERVER_URL,
                );
                chosenEdge = parseEdgeReply(reply, validEdges);
              } catch {
                // 模型不可用时使用随机合法边继续对局。
              }
            }
            setThinking(false);

            // 若在等待模型推理期间用户断开 AI、切换房间或局面已变化，放弃过期决策
            const latest = latestRoomRef.current;
            if (
              !activeRef.current ||
              !latest ||
              latest.roomId !== expectedRoomId ||
              latest.roundNumber !== expectedRound ||
              latest.status !== "playing" ||
              latest.currentTurn !== playerSymbol ||
              Object.keys(latest.claimedEdges).length !== expectedEdgeCount
            ) {
              return;
            }

            chosenEdge ??=
              validEdges[Math.floor(Math.random() * validEdges.length)];
            await emit("make_move", {
              roomId: room.roomId,
              edgeId: chosenEdge,
            });
            return;
          }
          if (
            room.status === "finished" &&
            room.nextRoundVotes &&
            !room.nextRoundVotes[playerSymbol]
          ) {
            await emit("vote_next_round", { roomId: room.roomId });
          }
        } finally {
          busyRef.current = false;
          setThinking(false);
        }
      })();
    }, config.intervalMs);
    return () => window.clearTimeout(timer);
  }, [active, config, emit, playerSymbol, room]);

  function openModal(): void {
    setDraft(loadAiConfig());
    setTest({ running: false, text: "" });
    setModalOpen(true);
  }

  async function testConnection(): Promise<void> {
    setTest({ running: true, text: "" });
    const target = `${draft.baseUrl.trim().replace(/\/+$/, "")}/chat/completions`;
    try {
      const response = await fetch(
        `${SERVER_URL.replace(/\/+$/, "")}/ai/relay`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: target,
            key: draft.apiKey.trim(),
            body: {
              model: draft.model.trim(),
              messages: [{ role: "user", content: "只回复：ok" }],
              max_tokens: 16,
            },
          }),
        },
      );
      const text = await response.text();
      if (!response.ok) {
        let reason = `HTTP ${response.status}`;
        try {
          reason =
            JSON.parse(text).error?.message ?? text.slice(0, 120) ?? reason;
        } catch {
          reason = text.slice(0, 120) || reason;
        }
        setTest({ running: false, text: `× ${reason}` });
        return;
      }
      setTest({ running: false, text: "✓ 连接成功，模型已响应" });
    } catch (error) {
      setTest({
        running: false,
        text: `× ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  function deactivate(showMessage = true): void {
    setActiveRoomId(null);
    setThinking(false);
    if (showMessage) {
      pushSystemMessage("已断开 AI。");
    }
  }

  function saveAndActivate(): void {
    if (!room) {
      return;
    }
    const nextConfig: AiConfig = {
      baseUrl: draft.baseUrl.trim() || "https://api.openai.com/v1",
      apiKey: draft.apiKey.trim(),
      model: draft.model.trim() || "gpt-4o-mini",
      intervalMs: Math.max(300, Math.floor(draft.intervalMs) || 1000),
      useVision: draft.useVision,
    };
    const secure =
      /^https:\/\//i.test(nextConfig.baseUrl) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
        nextConfig.baseUrl,
      );
    if (!secure) {
      pushSystemMessage(
        "为保护密钥安全，API 地址必须使用 HTTPS（本地调试可用 http://localhost）。",
      );
      return;
    }
    if (!nextConfig.apiKey) {
      pushSystemMessage("未填写 API Key：AI 将随机落子，可作为陪练机器人。");
    }
    setConfig(nextConfig);
    saveAiConfig(nextConfig);
    setModalOpen(false);
    setShowKey(false);
    setActiveRoomId(room.roomId);
    pushSystemMessage(
      nextConfig.apiKey
        ? "AI 已接入，将代你完成规格提议、准备、掷骰与落子。"
        : "AI 陪练已接入（随机落子模式）。",
    );
    socketRef.current?.emit("send_chat", {
      roomId: room.roomId,
      message: nextConfig.apiKey
        ? "[AI] 已接入模型代打"
        : "[AI] 已接入陪练（随机落子）",
    });
  }

  return {
    active,
    deactivate,
    draft,
    modalOpen,
    openModal,
    saveAndActivate,
    setDraft,
    setModalOpen,
    setShowKey,
    showKey,
    test,
    testConnection,
    thinking,
  };
}
