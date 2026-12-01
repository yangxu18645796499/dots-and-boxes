/**
 * 前端页面编排入口。
 *
 * 结构：
 * - 初始化页面局部状态、主题偏好（含动态 favicon 同步）并组合 Socket、AI、房间命令三个 Hook；
 * - 从服务端 RoomState 推导当前展示局、严格阶段权限、本端聊天过滤、实时/回放比分与最新落子；
 * - 组装顶部编排栏、左侧控制轨、中央制图棋盘区、右侧房间频道与弹窗。
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { BrandMark, IconMoon, IconSun } from "./components/Icons";
import { AiSettingsModal } from "./features/ai/AiSettingsModal";
import { ChatPanel } from "./features/chat/ChatPanel";
import { ActionPanel } from "./features/controls/ActionPanel";
import { GameBoard } from "./features/game/GameBoard";
import { MatchHeader } from "./features/game/MatchHeader";
import { HistoryPanel } from "./features/history/HistoryPanel";
import { LobbyPanel } from "./features/lobby/LobbyPanel";
import { GameModals } from "./features/modals/GameModals";
import { TAB_NONCE } from "./config/runtime";
import { useAiPlayer } from "./hooks/useAiPlayer";
import { useGameSocket } from "./hooks/useGameSocket";
import { useRoomActions, type CopyTarget } from "./hooks/useRoomActions";
import {
  loadChatClearedAt,
  loadSession,
  readIdentity,
  readRoomParam,
  saveChatClearedAt,
  saveSession,
} from "./services/browserSession";
import { useGameStore } from "./state/gameStore";
import type {
  ChatMessage,
  GameStatus,
  PlayerSymbol,
  SessionState,
} from "./types/game";
import { buildReplaySnapshot, parseBoardSpec } from "./utils/board";
import "./styles/app.css";

const THEME_STORAGE_KEY = "dots_and_boxes_theme_v1";
const initialSession = loadSession();

function readInitialTheme(): "light" | "dark" {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") {
      return attr;
    }
  }
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") {
      return saved;
    }
  } catch {
    // 忽略隐私模式读取异常
  }
  return "light";
}

function App() {
  const [theme, setTheme] = useState<"light" | "dark">(readInitialTheme);
  const [playerName, setPlayerName] = useState(
    initialSession?.playerName ?? readIdentity()?.name ?? "",
  );
  const [roomIdInput, setRoomIdInput] = useState(() =>
    (readRoomParam() ?? initialSession?.roomId ?? "").toUpperCase(),
  );
  const [boardSpec, setBoardSpec] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatClearedByRoom, setChatClearedByRoom] = useState<
    Record<string, number>
  >({});
  const [playerToken, setPlayerToken] = useState(
    initialSession?.playerToken ?? "",
  );
  const [rollingDice, setRollingDice] = useState(false);
  const [starterModal, setStarterModal] = useState({ show: false, text: "" });
  const [selectedHistoryRound, setSelectedHistoryRound] = useState<
    number | null
  >(null);
  const [replayStep, setReplayStep] = useState<number | null>(null);
  const [replayAuto, setReplayAuto] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const room = useGameStore((state) => state.room);
  const playerSymbol = useGameStore((state) => state.playerSymbol);
  const systemMessages = useGameStore((state) => state.systemMessages);
  const pushSystemMessage = useGameStore((state) => state.pushSystemMessage);

  const { socketRef, connected } = useGameSocket({
    setPlayerToken,
    setSelectedHistoryRound,
    setRoomIdInput,
    setChatMessages,
    setRollingDice,
    setStarterModal,
  });
  const ai = useAiPlayer({ socketRef, room, playerSymbol, pushSystemMessage });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const favicon = document.getElementById(
      "app-favicon",
    ) as HTMLLinkElement | null;
    if (favicon) {
      favicon.href = `${import.meta.env.BASE_URL}${theme === "dark" ? "dots-and-boxes-dark.svg" : "dots-and-boxes-light.svg"}`;
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // 忽略存储限制
    }
  }, [theme]);

  const activeRoomId = room?.roomId ?? null;
  const chatClearedAt = activeRoomId
    ? (chatClearedByRoom[activeRoomId] ?? loadChatClearedAt(activeRoomId))
    : 0;

  const handleClearLocalChat = useCallback(() => {
    if (!activeRoomId) {
      return;
    }
    const maxTimestamp = chatMessages.reduce(
      (acc, item) => Math.max(acc, item.timestamp),
      0,
    );
    const cutoff = Math.max(Date.now(), maxTimestamp);
    saveChatClearedAt(activeRoomId, cutoff);
    setChatClearedByRoom((prev) => ({ ...prev, [activeRoomId]: cutoff }));
  }, [activeRoomId, chatMessages]);

  const visibleChatMessages = useMemo(
    () =>
      chatMessages.filter(
        (message) =>
          message.timestamp > chatClearedAt ||
          (message.kind === "board-proposal" &&
            message.proposal?.status === "pending"),
      ),
    [chatClearedAt, chatMessages],
  );

  const parsedInputBoard = parseBoardSpec(boardSpec);
  const selectedRound =
    selectedHistoryRound === null
      ? null
      : (room?.roundHistory.find(
          (item) => item.roundNumber === selectedHistoryRound,
        ) ?? null);
  const viewingHistory = Boolean(selectedRound);
  const rows =
    selectedRound?.boardRows ?? room?.boardRows ?? parsedInputBoard?.rows ?? 4;
  const cols =
    selectedRound?.boardCols ?? room?.boardCols ?? parsedInputBoard?.cols ?? 4;
  const totalEdgeCount = (rows + 1) * cols + rows * (cols + 1);

  const displayStatus: GameStatus | undefined = selectedRound
    ? "finished"
    : room?.status;
  const displayWinner = selectedRound?.winner ?? room?.winner;
  const displayStarter = selectedRound?.starter ?? room?.starter ?? null;
  const displayRoundNumber =
    selectedRound?.roundNumber ?? room?.roundNumber ?? 1;

  let shownEdges = selectedRound?.finalClaimedEdges ?? room?.claimedEdges ?? {};
  let shownBoxes = selectedRound?.finalClaimedBoxes ?? room?.claimedBoxes ?? {};
  let displayScores = selectedRound?.scores ?? room?.scores ?? { A: 0, B: 0 };
  let lastMoveEdgeId: string | null = selectedRound
    ? (selectedRound.moveOrder?.at(-1) ?? null)
    : (room?.moveOrder?.at(-1) ?? null);

  if (selectedRound && replayStep !== null) {
    const snapshot = buildReplaySnapshot(selectedRound, replayStep);
    shownEdges = snapshot.edges;
    shownBoxes = snapshot.boxes;
    const replayScores: Record<PlayerSymbol, number> = { A: 0, B: 0 };
    Object.values(snapshot.boxes).forEach((owner) => {
      replayScores[owner] += 1;
    });
    displayScores = replayScores;
    lastMoveEdgeId =
      replayStep > 0
        ? (selectedRound.moveOrder?.[replayStep - 1] ?? null)
        : null;
  }

  const movesPlayed = Object.keys(shownEdges).length;
  const hasActiveMoves = Boolean(
    room && Object.keys(room.claimedEdges).length > 0,
  );
  const isMidGamePause = Boolean(
    room && room.status === "waiting" && hasActiveMoves,
  );

  const playerA = room?.players.find((player) => player.symbol === "A");
  const playerB = room?.players.find((player) => player.symbol === "B");
  const myReady = playerSymbol
    ? (room?.readyBySymbol[playerSymbol] ?? false)
    : false;
  const myDice = playerSymbol
    ? (room?.diceRolls?.[playerSymbol] ?? null)
    : null;
  const bothPlayersReady = Boolean(
    room?.readyBySymbol.A && room?.readyBySymbol.B,
  );
  const isTieAwaitingReroll = Boolean(
    room?.status === "rolling" &&
    typeof room.diceRolls?.A === "number" &&
    typeof room.diceRolls?.B === "number" &&
    room.diceRolls.A === room.diceRolls.B,
  );
  const needsSpecAgreement = Boolean(
    room &&
    playerSymbol &&
    room.status === "waiting" &&
    !hasActiveMoves &&
    room.specAgreed === false,
  );
  const canReady = Boolean(
    room &&
    playerSymbol &&
    room.status === "waiting" &&
    !hasActiveMoves &&
    !viewingHistory &&
    !needsSpecAgreement,
  );
  const canRollDice = Boolean(
    room &&
    playerSymbol &&
    room.status === "rolling" &&
    (myDice === null || isTieAwaitingReroll),
  );
  const canMakeMove = useMemo(
    () =>
      Boolean(
        room &&
        playerSymbol &&
        !viewingHistory &&
        room.status === "playing" &&
        room.currentTurn === playerSymbol,
      ),
    [playerSymbol, room, viewingHistory],
  );
  const canProposeBoard = Boolean(
    room &&
    playerSymbol &&
    room.status === "waiting" &&
    !hasActiveMoves &&
    !viewingHistory,
  );
  const restartAvailable = Boolean(
    room &&
    playerSymbol &&
    !viewingHistory &&
    (displayStatus === "playing" || displayStatus === "finished"),
  );
  const voteA = room?.nextRoundVotes?.A ?? false;
  const voteB = room?.nextRoundVotes?.B ?? false;
  const myVote =
    playerSymbol === "A" ? voteA : playerSymbol === "B" ? voteB : false;
  const aiAvailable = Boolean(
    room && playerSymbol && (room.boardRows >= 6 || room.boardCols >= 6),
  );
  const isSpectator = Boolean(room && !playerSymbol);
  const totalMoves = selectedRound?.moveOrder?.length ?? 0;

  const actions = useRoomActions({
    socketRef,
    room,
    playerSymbol,
    playerName,
    playerToken,
    boardSpec,
    roomIdInput,
    chatInput,
    myReady,
    canReady,
    canRollDice,
    canProposeBoard,
    canMakeMove,
    viewingHistory,
    setPlayerToken,
    setRoomIdInput,
    setBoardSpec,
    setChatInput,
    setChatMessages,
    setRollingDice,
    setStarterModal,
    setSelectedHistoryRound,
    setReplayStep,
    setReplayAuto,
    setCopiedTarget,
    onClearLocalChat: handleClearLocalChat,
    onDeactivateAi: () => ai.deactivate(false),
  });

  // Escape 关闭所有顶层弹窗
  useEffect(() => {
    if (!rulesOpen && !starterModal.show && !ai.modalOpen) {
      return;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (ai.modalOpen) ai.setModalOpen(false);
      else if (rulesOpen) setRulesOpen(false);
      else if (starterModal.show) setStarterModal({ show: false, text: "" });
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [ai, rulesOpen, starterModal.show]);

  useEffect(() => {
    if (!room || !playerToken || !playerSymbol || !playerName.trim()) {
      return;
    }
    const session: SessionState = {
      roomId: room.roomId,
      playerName: playerName.trim(),
      playerToken,
      playerSymbol,
    };
    saveSession(session);
  }, [playerName, playerSymbol, playerToken, room]);

  useEffect(() => {
    if (
      !replayAuto ||
      !selectedRound ||
      replayStep === null ||
      replayStep >= totalMoves
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      const next = replayStep + 1;
      setReplayStep(next);
      if (next >= totalMoves) setReplayAuto(false);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [replayAuto, replayStep, selectedRound, totalMoves]);

  // 仅依赖 activeRoomId，避免每次 room_state 推送都重建定时器
  useEffect(() => {
    if (!activeRoomId || !playerToken) {
      return;
    }
    const ping = () =>
      socketRef.current?.emit("presence_ping", {
        roomId: activeRoomId,
        playerToken,
        nonce: TAB_NONCE,
      });
    ping();
    const timer = window.setInterval(ping, 3000);
    return () => window.clearInterval(timer);
  }, [activeRoomId, playerToken, socketRef]);

  useEffect(() => {
    if (!room) {
      return;
    }
    const allOnline =
      room.players.length === 2 &&
      room.players.every((player) => player.connected !== false);
    const sawOffline = systemMessages.some(
      (message) =>
        message.text.includes("暂时离线") || message.text.includes("暂时离开"),
    );
    const sawOnline = systemMessages.some((message) =>
      message.text.includes("双方在线"),
    );
    if (allOnline && sawOffline && !sawOnline) {
      pushSystemMessage("双方在线，可继续对局。");
    }
  }, [pushSystemMessage, room, systemMessages]);

  const statusDisplayText = !room
    ? "STANDBY"
    : viewingHistory
      ? "ARCHIVE"
      : isMidGamePause
        ? "PAUSED"
        : displayStatus === "waiting"
          ? room.players.length < 2
            ? "WAITING"
            : room.specAgreed === false
              ? "SPEC LOCK"
              : "READY CHECK"
          : displayStatus === "rolling"
            ? "ROLLING"
            : displayStatus === "playing"
              ? "LIVE"
              : displayStatus === "finished"
                ? "FINISHED"
                : "STANDBY";

  const winnerDisplayText =
    displayWinner === "draw"
      ? "平局收官"
      : displayWinner
        ? `${displayWinner} 方获胜`
        : "对局结束";
  const winnerName =
    displayWinner === "A"
      ? playerA?.name
      : displayWinner === "B"
        ? playerB?.name
        : undefined;

  const aActive = Boolean(
    displayStatus === "playing" && !viewingHistory && room?.currentTurn === "A",
  );
  const bActive = Boolean(
    displayStatus === "playing" && !viewingHistory && room?.currentTurn === "B",
  );

  const bannerText = !room
    ? "在左侧创建房间或输入房号加入，与对手实时博弈。"
    : viewingHistory
      ? `正在查看第 ${displayRoundNumber} 局历史存档 · 可使用棋盘下方回放控制逐步复盘`
      : isMidGamePause
        ? "对手暂时离线，当前棋局已自动暂存，等待重连后继续…"
        : displayStatus === "playing"
          ? canMakeMove
            ? `轮到你（${playerSymbol} 方）落子 — 点击棋盘任意未连边线`
            : `等待 ${room.currentTurn} 方落子…`
          : displayStatus === "rolling"
            ? "双方掷骰决定先手，点数相同将自动重掷"
            : displayStatus === "finished"
              ? `第 ${displayRoundNumber} 局结束 · ${winnerDisplayText}`
              : room.players.length < 2
                ? "等待对手通过房间号加入…"
                : room.specAgreed === false
                  ? "请先协商棋盘规格：任一方提议，对方同意后解锁准备"
                  : "规格已确认，双方点击“准备开始”后进入掷骰";

  const bannerKind: "a" | "b" | "finished" | "idle" = viewingHistory
    ? "idle"
    : displayStatus === "playing"
      ? room?.currentTurn === "A"
        ? "a"
        : "b"
      : displayStatus === "finished"
        ? "finished"
        : "idle";

  const starterChipText = displayStarter
    ? `FIRST ${displayStarter}`
    : displayStatus === "rolling"
      ? "FIRST ROLLING"
      : "FIRST TBD";

  const copiedCode = copiedTarget === "code";
  const copiedLink = copiedTarget === "link";

  return (
    <div className="app-shell">
      <header className="masthead">
        <div className="masthead-brand">
          <BrandMark size={20} className="brand-glyph" />
          <div className="brand-titles">
            <h1 className="brand-name">Dots &amp; Boxes</h1>
            <span className="brand-sub">
              BERLEKAMP EDITION · REALTIME TABLETOP
            </span>
          </div>
        </div>

        <div className="masthead-actions">
          <div
            className="conn-pill"
            title={connected ? "WebSocket 已连接" : "WebSocket 未连接"}
          >
            <span
              className={`status-dot ${connected ? "dot-ok" : "dot-warn"}`}
            />
            <span>{connected ? "ONLINE" : "OFFLINE"}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRulesOpen(true)}
          >
            规则说明
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm theme-toggle"
            onClick={() =>
              setTheme((prev) => (prev === "light" ? "dark" : "light"))
            }
            aria-label={theme === "light" ? "切换到深色主题" : "切换到浅色主题"}
            title={theme === "light" ? "深色模式" : "浅色模式"}
          >
            {theme === "light" ? <IconMoon size={14} /> : <IconSun size={14} />}
            <span>{theme === "light" ? "DARK" : "LIGHT"}</span>
          </button>
        </div>
      </header>

      <div className="workspace-grid">
        <aside className="left-rail">
          <LobbyPanel
            room={room}
            playerSymbol={playerSymbol}
            playerName={playerName}
            setPlayerName={setPlayerName}
            boardSpec={boardSpec}
            setBoardSpec={setBoardSpec}
            roomIdInput={roomIdInput}
            setRoomIdInput={setRoomIdInput}
            hasActiveRoom={Boolean(room)}
            canProposeBoard={canProposeBoard}
            viewingHistory={viewingHistory}
            rows={rows}
            cols={cols}
            copiedCode={copiedCode}
            copiedLink={copiedLink}
            onCopyRoom={actions.copyRoomId}
            onCopyInviteLink={actions.copyInviteLink}
            onCreateRoom={actions.createRoom}
            onJoinRoom={actions.joinRoom}
            onProposeBoard={actions.proposeBoard}
          />
          <ActionPanel
            room={room}
            playerSymbol={playerSymbol}
            myReady={myReady}
            canReady={canReady}
            needsSpecAgreement={needsSpecAgreement}
            isMidGamePause={isMidGamePause}
            rollingDice={rollingDice}
            canRollDice={canRollDice}
            isTieAwaitingReroll={isTieAwaitingReroll}
            restartAvailable={restartAvailable}
            displayStatus={displayStatus}
            myVote={myVote}
            voteA={voteA}
            voteB={voteB}
            hasActiveRoom={Boolean(room)}
            aiAvailable={aiAvailable}
            aiActive={ai.active}
            aiThinking={ai.thinking}
            systemMessages={systemMessages}
            onToggleReady={actions.toggleReady}
            onRollDice={actions.rollDice}
            onVoteNextRound={actions.voteNextRound}
            onReset={actions.resetLocal}
            onOpenAi={ai.openModal}
            onDeactivateAi={() => ai.deactivate()}
          />
          <HistoryPanel
            history={room?.roundHistory ?? []}
            seriesScore={room?.seriesScore ?? { A: 0, B: 0 }}
            selectedRound={selectedHistoryRound}
            viewingHistory={viewingHistory}
            onSelectRound={actions.selectHistoryRound}
          />
        </aside>

        <main className="center-stage">
          <MatchHeader
            room={room}
            playerSymbol={playerSymbol}
            rows={rows}
            cols={cols}
            displayRoundNumber={displayRoundNumber}
            displayStatus={displayStatus}
            displayScores={displayScores}
            movesPlayed={movesPlayed}
            totalEdgeCount={totalEdgeCount}
            statusDisplayText={statusDisplayText}
            starterChipText={starterChipText}
            copiedRoom={copiedCode}
            aiActive={ai.active}
            viewingHistory={viewingHistory}
            aActive={aActive}
            bActive={bActive}
            bothPlayersReady={bothPlayersReady}
            bannerKind={bannerKind}
            bannerText={bannerText}
            onCopyRoom={actions.copyRoomId}
          />
          <GameBoard
            room={room}
            rows={rows}
            cols={cols}
            claimedEdges={shownEdges}
            claimedBoxes={shownBoxes}
            lastMoveEdgeId={lastMoveEdgeId}
            canMakeMove={canMakeMove}
            playerSymbol={playerSymbol}
            viewingHistory={viewingHistory}
            isMidGamePause={isMidGamePause}
            totalMoves={totalMoves}
            replayStep={replayStep}
            replayAuto={replayAuto}
            setReplayStep={setReplayStep}
            setReplayAuto={setReplayAuto}
            displayStatus={displayStatus}
            displayWinner={displayWinner}
            displayRoundNumber={displayRoundNumber}
            displayScores={displayScores}
            winnerDisplayText={winnerDisplayText}
            winnerName={winnerName}
            myVote={myVote}
            voteA={voteA}
            voteB={voteB}
            copiedCode={copiedCode}
            copiedLink={copiedLink}
            onCopyRoom={actions.copyRoomId}
            onCopyInviteLink={actions.copyInviteLink}
            onMakeMove={actions.makeMove}
            onConfirmSpec={actions.confirmSpec}
            onVoteNextRound={actions.voteNextRound}
          />
        </main>

        <ChatPanel
          messages={visibleChatMessages}
          playerSymbol={playerSymbol}
          isSpectator={isSpectator}
          hasActiveRoom={Boolean(room)}
          input={chatInput}
          setInput={setChatInput}
          onClear={actions.clearChat}
          onSend={actions.sendChat}
          onRespondProposal={actions.respondBoard}
        />
      </div>

      <GameModals
        starter={starterModal}
        onCloseStarter={() => setStarterModal({ show: false, text: "" })}
        rulesOpen={rulesOpen}
        onCloseRules={() => setRulesOpen(false)}
      />
      <AiSettingsModal
        open={ai.modalOpen}
        draft={ai.draft}
        setDraft={ai.setDraft}
        showKey={ai.showKey}
        setShowKey={ai.setShowKey}
        test={ai.test}
        onTest={() => void ai.testConnection()}
        onClose={() => ai.setModalOpen(false)}
        onSave={ai.saveAndActivate}
      />
    </div>
  );
}

export default App;
