/**
 * 当前对局的摘要账本区。
 *
 * 结构：对局元信息条、瑞士排版双栏记分牌、当前状态指令栏。
 * 所有文本和状态均由 props 提供，本组件不修改房间状态。
 */
import {
  IconCheck,
  IconCopy,
  IconCpu,
  IconDie,
  IconEye,
} from "../../components/Icons";
import type { GameStatus, PlayerSymbol, RoomState } from "../../types/game";

type Props = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  rows: number;
  cols: number;
  displayRoundNumber: number;
  displayStatus?: GameStatus;
  displayScores: Record<PlayerSymbol, number>;
  movesPlayed: number;
  totalEdgeCount: number;
  statusDisplayText: string;
  starterChipText: string;
  copiedRoom: boolean;
  aiActive: boolean;
  viewingHistory: boolean;
  aActive: boolean;
  bActive: boolean;
  bothPlayersReady: boolean;
  bannerKind: "a" | "b" | "finished" | "idle";
  bannerText: string;
  onCopyRoom: () => void;
};

export function MatchHeader(props: Props) {
  const playerA = props.room?.players.find((player) => player.symbol === "A");
  const playerB = props.room?.players.find((player) => player.symbol === "B");
  const spectatorCount = props.room?.spectators?.length ?? 0;

  return (
    <section className="match-ledger" aria-label="对局摘要">
      <div className="meta-strip">
        <div className="meta-group">
          <span className="meta-cell meta-strong">
            {props.viewingHistory
              ? `REPLAY R${String(props.displayRoundNumber).padStart(2, "0")}`
              : `ROUND ${String(props.displayRoundNumber).padStart(2, "0")}`}
          </span>
          <span className="meta-cell">
            {props.rows}×{props.cols}
          </span>
          <span className="meta-cell">
            EDGES {String(props.movesPlayed).padStart(2, "0")}/
            {String(props.totalEdgeCount).padStart(2, "0")}
          </span>
          <span className="meta-cell">{props.starterChipText}</span>
        </div>

        <div className="meta-group">
          {spectatorCount > 0 && (
            <span className="meta-cell meta-inline">
              <IconEye size={13} />
              <span>{spectatorCount}</span>
            </span>
          )}
          {props.room?.roomId ? (
            <button
              type="button"
              className="meta-cell meta-copy-btn"
              onClick={props.onCopyRoom}
              title="点击复制房间号"
            >
              <span>#{props.room.roomId}</span>
              {props.copiedRoom ? (
                <IconCheck size={12} />
              ) : (
                <IconCopy size={12} />
              )}
            </button>
          ) : (
            <span className="meta-cell">NO ROOM</span>
          )}
          <span
            className={`meta-cell phase-cell phase-${props.displayStatus ?? "idle"}`}
          >
            {props.statusDisplayText}
          </span>
        </div>
      </div>

      <div className="scoreboard-grid">
        <PlayerScoreBlock
          symbol="A"
          playerName={playerA?.name}
          joined={Boolean(playerA)}
          connected={playerA?.connected}
          ready={props.room?.readyBySymbol?.A}
          dice={props.room?.diceRolls?.A}
          status={props.room?.status}
          score={props.displayScores.A}
          active={props.aActive}
          mine={props.playerSymbol === "A"}
          bothPlayersReady={props.bothPlayersReady}
          aiActive={props.aiActive && props.playerSymbol === "A"}
        />

        <div className="scoreboard-divider" aria-hidden="true">
          <span className="vs-mark">VS</span>
        </div>

        <PlayerScoreBlock
          symbol="B"
          playerName={playerB?.name}
          joined={Boolean(playerB)}
          connected={playerB?.connected}
          ready={props.room?.readyBySymbol?.B}
          dice={props.room?.diceRolls?.B}
          status={props.room?.status}
          score={props.displayScores.B}
          active={props.bActive}
          mine={props.playerSymbol === "B"}
          bothPlayersReady={props.bothPlayersReady}
          aiActive={props.aiActive && props.playerSymbol === "B"}
        />
      </div>

      <div className={`instruction-bar bar-${props.bannerKind}`}>
        <span className="instruction-indicator" aria-hidden="true" />
        <span className="instruction-text">{props.bannerText}</span>
      </div>
    </section>
  );
}

type ScoreBlockProps = {
  symbol: PlayerSymbol;
  playerName?: string;
  joined: boolean;
  connected?: boolean;
  ready?: boolean;
  dice?: number | null;
  status?: GameStatus;
  score: number;
  active: boolean;
  mine: boolean;
  bothPlayersReady: boolean;
  aiActive: boolean;
};

function PlayerScoreBlock(props: ScoreBlockProps) {
  const side = props.symbol.toLowerCase();
  const isOffline = props.joined && props.connected === false;

  return (
    <div
      className={`player-block side-${side} ${props.active ? "is-turn" : ""} ${props.mine ? "is-mine" : ""}`}
    >
      <div className="player-block-main">
        <div className="player-ident">
          <span className={`side-badge badge-${side}`}>{props.symbol}</span>
          <span className="player-name">
            {props.playerName || "等待对手加入"}
          </span>
          {props.mine && <span className="micro-tag">YOU</span>}
          {props.aiActive && (
            <span className="micro-tag micro-ai" title="AI 代打中">
              <IconCpu size={11} />
              AI
            </span>
          )}
        </div>

        <div className="player-meta-line">
          <span className="meta-dot-item">
            <span
              className={`status-dot ${!props.joined ? "dot-muted" : isOffline ? "dot-warn" : "dot-ok"}`}
            />
            <span>{!props.joined ? "空位" : isOffline ? "离线" : "在线"}</span>
          </span>
          <span className="meta-sep">/</span>
          <span>{props.ready ? "已准备" : "未准备"}</span>
          {props.bothPlayersReady && (
            <>
              <span className="meta-sep">/</span>
              <span
                className={`dice-readout ${props.status === "rolling" && props.dice === null ? "is-waiting" : ""}`}
              >
                <IconDie size={12} />
                <span>{props.dice ?? "—"}</span>
              </span>
            </>
          )}
          {props.active && (
            <>
              <span className="meta-sep">/</span>
              <span className="turn-label">TURN</span>
            </>
          )}
        </div>
      </div>

      <div className="player-score-cell">
        <strong className="player-score">{props.score}</strong>
        <span className="score-unit">BOX</span>
      </div>
    </div>
  );
}
