/**
 * 前端页面编排入口。
 *
 * 结构：
 * - 初始化页面局部状态并组合 Socket、AI、房间命令三个 Hook；
 * - 从服务端 RoomState 推导当前展示局、按钮权限、比分和提示文本；
 * - 依次组装左侧控制区、中央对局区、右侧聊天区与弹窗。
 *
 * 本文件不实现 Socket 事件、AI 请求、浏览器存储或棋盘规则；具体逻辑请进入对应 feature、
 * hook、service、state 或 utils 模块查找。
 */
import { useEffect, useMemo, useState } from 'react';
import { ActionPanel } from './features/controls/ActionPanel';
import { AiSettingsModal } from './features/ai/AiSettingsModal';
import { ChatPanel } from './features/chat/ChatPanel';
import { GameBoard } from './features/game/GameBoard';
import { MatchHeader } from './features/game/MatchHeader';
import { HistoryPanel } from './features/history/HistoryPanel';
import { LobbyPanel } from './features/lobby/LobbyPanel';
import { GameModals } from './features/modals/GameModals';
import { TAB_NONCE } from './config/runtime';
import { useAiPlayer } from './hooks/useAiPlayer';
import { useGameSocket } from './hooks/useGameSocket';
import { useRoomActions } from './hooks/useRoomActions';
import { loadSession, readIdentity, readRoomParam, saveSession } from './services/browserSession';
import { useGameStore } from './state/gameStore';
import type { ChatMessage, GameStatus, PlayerSymbol, SessionState } from './types/game';
import { buildReplaySnapshot, parseBoardSpec } from './utils/board';
import './styles/app.css';

const initialSession = loadSession();

function App() {
  const [playerName, setPlayerName] = useState(initialSession?.playerName ?? readIdentity()?.name ?? '');
  const [roomIdInput, setRoomIdInput] = useState(
    () => (readRoomParam() ?? initialSession?.roomId ?? '').toUpperCase(),
  );
  const [boardSpec, setBoardSpec] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [playerToken, setPlayerToken] = useState(initialSession?.playerToken ?? '');
  const [rollingDice, setRollingDice] = useState(false);
  const [starterModal, setStarterModal] = useState({ show: false, text: '' });
  const [selectedHistoryRound, setSelectedHistoryRound] = useState<number | null>(null);
  const [replayStep, setReplayStep] = useState<number | null>(null);
  const [replayAuto, setReplayAuto] = useState(false);
  const [copiedRoom, setCopiedRoom] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const room = useGameStore((state) => state.room);
  const playerSymbol = useGameStore((state) => state.playerSymbol);
  const systemMessages = useGameStore((state) => state.systemMessages);
  const pushSystemMessage = useGameStore((state) => state.pushSystemMessage);

  const socketRef = useGameSocket({
    setPlayerToken,
    setSelectedHistoryRound,
    setRoomIdInput,
    setChatMessages,
    setRollingDice,
    setStarterModal,
  });
  const ai = useAiPlayer({ socketRef, room, playerSymbol, pushSystemMessage });

  const parsedInputBoard = parseBoardSpec(boardSpec);
  const selectedRound =
    selectedHistoryRound === null
      ? null
      : room?.roundHistory.find((item) => item.roundNumber === selectedHistoryRound) ?? null;
  const viewingHistory = Boolean(selectedRound);
  const rows = selectedRound?.boardRows ?? room?.boardRows ?? parsedInputBoard?.rows ?? 4;
  const cols = selectedRound?.boardCols ?? room?.boardCols ?? parsedInputBoard?.cols ?? 4;
  const displayStatus: GameStatus | undefined = selectedRound ? 'finished' : room?.status;
  const displayWinner = selectedRound?.winner ?? room?.winner;
  const displayStarter = selectedRound?.starter ?? room?.starter ?? null;
  const displayScores = selectedRound?.scores ?? room?.scores ?? { A: 0, B: 0 };
  const displayRoundNumber = selectedRound?.roundNumber ?? room?.roundNumber ?? 1;
  let shownEdges = selectedRound?.finalClaimedEdges ?? room?.claimedEdges ?? {};
  let shownBoxes = selectedRound?.finalClaimedBoxes ?? room?.claimedBoxes ?? {};
  if (selectedRound && replayStep !== null) {
    const snapshot = buildReplaySnapshot(selectedRound, replayStep);
    shownEdges = snapshot.edges;
    shownBoxes = snapshot.boxes;
  }

  const playerA = room?.players.find((player) => player.symbol === 'A');
  const playerB = room?.players.find((player) => player.symbol === 'B');
  const myReady = playerSymbol ? room?.readyBySymbol[playerSymbol] ?? false : false;
  const myDice = playerSymbol ? room?.diceRolls?.[playerSymbol] ?? null : null;
  const bothPlayersReady = Boolean(room?.readyBySymbol.A && room?.readyBySymbol.B);
  const isTieAwaitingReroll = Boolean(
    room?.status === 'rolling' &&
      typeof room.diceRolls?.A === 'number' &&
      typeof room.diceRolls?.B === 'number' &&
      room.diceRolls.A === room.diceRolls.B,
  );
  const canRollDice = Boolean(
    room && playerSymbol && room.status === 'rolling' && (myDice === null || isTieAwaitingReroll),
  );
  const canMakeMove = useMemo(
    () => Boolean(room && playerSymbol && !viewingHistory && room.status === 'playing' && room.currentTurn === playerSymbol),
    [playerSymbol, room, viewingHistory],
  );
  const canProposeBoard = Boolean(room && playerSymbol && room.status === 'waiting' && !viewingHistory);
  const needsSpecAgreement = Boolean(
    room && playerSymbol && room.status === 'waiting' && room.specAgreed === false,
  );
  const restartAvailable = Boolean(
    room && playerSymbol && !viewingHistory && (displayStatus === 'playing' || displayStatus === 'finished'),
  );
  const voteA = room?.nextRoundVotes?.A ?? false;
  const voteB = room?.nextRoundVotes?.B ?? false;
  const myVote = playerSymbol === 'A' ? voteA : playerSymbol === 'B' ? voteB : false;
  const aiAvailable = Boolean(room && playerSymbol && (rows >= 6 || cols >= 6));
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
    setCopiedRoom,
    onDeactivateAi: () => ai.deactivate(false),
  });

  useEffect(() => {
    if (!rulesOpen) {
      return;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRulesOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [rulesOpen]);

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
    if (!replayAuto || !selectedRound || replayStep === null || replayStep >= totalMoves) {
      return;
    }
    const timer = window.setTimeout(() => {
      const next = replayStep + 1;
      setReplayStep(next);
      if (next >= totalMoves) setReplayAuto(false);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [replayAuto, replayStep, selectedRound, totalMoves]);

  useEffect(() => {
    if (!room || !playerToken) {
      return;
    }
    const ping = () => socketRef.current?.emit('presence_ping', {
      roomId: room.roomId,
      playerToken,
      nonce: TAB_NONCE,
    });
    ping();
    const timer = window.setInterval(ping, 3000);
    return () => window.clearInterval(timer);
  }, [playerToken, room, socketRef]);

  useEffect(() => {
    if (!room) {
      return;
    }
    const allOnline = room.players.length === 2 && room.players.every((player) => player.connected !== false);
    const sawOffline = systemMessages.some((message) => message.text.includes('暂时离线'));
    const sawOnline = systemMessages.some((message) => message.text.includes('双方在线'));
    if (allOnline && sawOffline && !sawOnline) {
      pushSystemMessage('双方在线，可继续对局。');
    }
  }, [pushSystemMessage, room, systemMessages]);

  const statusDisplayText =
    displayStatus === 'waiting'
      ? (room?.players.length ?? 0) < 2 ? '等待玩家加入' : '等待双方准备'
      : displayStatus === 'rolling' ? '掷骰决定先手'
        : displayStatus === 'playing' ? '对局进行中'
          : displayStatus === 'finished' ? '对局已结束' : 'idle';
  const winnerDisplayText =
    displayWinner === 'draw' ? '平局' : displayWinner ? `${displayWinner} 方胜利` : '对局结束';
  const winnerName =
    displayWinner === 'A' ? playerA?.name : displayWinner === 'B' ? playerB?.name : undefined;
  const aActive = Boolean(displayStatus === 'playing' && !viewingHistory && room?.currentTurn === 'A');
  const bActive = Boolean(displayStatus === 'playing' && !viewingHistory && room?.currentTurn === 'B');
  const medal = buildMedal(displayStatus, displayWinner, room);
  const bannerText =
    displayStatus === 'playing'
      ? canMakeMove ? '🎯 轮到你了！点击棋盘上的边线落子' : `等待 ${room?.currentTurn ?? '-'} 方行动…`
      : displayStatus === 'rolling' ? '🎲 双方掷骰决定先手中…'
        : displayStatus === 'finished' ? `对局结束：${winnerDisplayText}`
          : (room?.players.length ?? 0) < 2 ? '等待对手加入房间…' : '双方都点“准备开始”后进入掷骰阶段';
  const bannerKind =
    displayStatus === 'playing' ? room?.currentTurn === 'A' ? 'a' : 'b'
      : displayStatus === 'finished' ? 'finished' : 'idle';
  const starterChipText =
    displayStarter ? `先手 ${displayStarter}` : displayStatus === 'rolling' ? '先手 掷骰中' : '先手 未定';

  return (
    <div className="page">
      <header className="hero">
        <button type="button" className="rules-btn" onClick={() => setRulesOpen(true)}>查看规则</button>
        <h1>Dots and Boxes</h1>
      </header>
      <div className="layout">
        <aside className="panel controls">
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
            onCreateRoom={actions.createRoom}
            onJoinRoom={actions.joinRoom}
            onProposeBoard={actions.proposeBoard}
          />
          <ActionPanel
            room={room}
            playerSymbol={playerSymbol}
            myReady={myReady}
            needsSpecAgreement={needsSpecAgreement}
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

        <main className="main-area">
          <MatchHeader
            room={room}
            playerSymbol={playerSymbol}
            rows={rows}
            cols={cols}
            displayRoundNumber={displayRoundNumber}
            displayStatus={displayStatus}
            displayScores={displayScores}
            statusDisplayText={statusDisplayText}
            starterChipText={starterChipText}
            copiedRoom={copiedRoom}
            aiActive={ai.active}
            medalKind={medal.kind}
            medalSymbol={medal.symbol}
            medalLabel={medal.label}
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
            canMakeMove={canMakeMove}
            playerSymbol={playerSymbol}
            viewingHistory={viewingHistory}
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
            onMakeMove={actions.makeMove}
            onConfirmSpec={actions.confirmSpec}
            onVoteNextRound={actions.voteNextRound}
          />
        </main>

        <ChatPanel
          messages={chatMessages}
          playerSymbol={playerSymbol}
          isSpectator={isSpectator}
          input={chatInput}
          setInput={setChatInput}
          onClear={actions.clearChat}
          onSend={actions.sendChat}
          onRespondProposal={actions.respondBoard}
        />
      </div>

      <GameModals
        starter={starterModal}
        onCloseStarter={() => setStarterModal({ show: false, text: '' })}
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

function buildMedal(
  status: GameStatus | undefined,
  winner: PlayerSymbol | 'draw' | null | undefined,
  room: ReturnType<typeof useGameStore.getState>['room'],
): { kind: 'a' | 'b' | 'neutral'; symbol: string; label: string } {
  if (status === 'playing') {
    return { kind: room?.currentTurn === 'A' ? 'a' : 'b', symbol: room?.currentTurn ?? '-', label: '当前回合' };
  }
  if (status === 'rolling') return { kind: 'neutral', symbol: '🎲', label: '掷骰中' };
  if (status === 'finished' && (winner === 'A' || winner === 'B')) {
    return { kind: winner.toLowerCase() as 'a' | 'b', symbol: '🏆', label: `${winner} 获胜` };
  }
  if (status === 'finished') return { kind: 'neutral', symbol: '🤝', label: '平局' };
  return {
    kind: 'neutral',
    symbol: '⏳',
    label: (room?.players.length ?? 0) < 2 ? '等待加入' : '待准备',
  };
}

export default App;
