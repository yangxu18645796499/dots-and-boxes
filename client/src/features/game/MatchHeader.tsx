/**
 * 当前对局的摘要区。
 *
 * 结构：房间与局次元信息、A/B 玩家卡片、中央回合徽章和行动提示横幅。
 * 所有文本和状态均由 props 提供，本组件不修改房间状态。
 */
import type { GameStatus, PlayerSymbol, RoomState } from '../../types/game';

type Props = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  rows: number;
  cols: number;
  displayRoundNumber: number;
  displayStatus?: GameStatus;
  displayScores: Record<PlayerSymbol, number>;
  statusDisplayText: string;
  starterChipText: string;
  copiedRoom: boolean;
  aiActive: boolean;
  medalKind: 'a' | 'b' | 'neutral';
  medalSymbol: string;
  medalLabel: string;
  aActive: boolean;
  bActive: boolean;
  bothPlayersReady: boolean;
  bannerKind: string;
  bannerText: string;
  onCopyRoom: () => void;
};

export function MatchHeader(props: Props) {
  const playerA = props.room?.players.find((player) => player.symbol === 'A');
  const playerB = props.room?.players.find((player) => player.symbol === 'B');

  return (
    <section className="panel match-header">
      <div className="match-meta-row">
        <span className="round-badge">第 {props.displayRoundNumber} 局</span>
        {props.room?.roomId ? (
          <button type="button" className="meta-chip chip-copy" onClick={props.onCopyRoom} title="点击复制房间号">
            {props.copiedRoom ? '已复制 ✓' : `房间 ${props.room.roomId} ⧉`}
          </button>
        ) : (
          <span className="meta-chip">房间 未进入</span>
        )}
        <span className="meta-chip">{props.rows}*{props.cols}</span>
        <span className={`state-chip state-${props.displayStatus ?? 'idle'}`}>{props.statusDisplayText}</span>
        <span className="meta-chip">{props.starterChipText}</span>
        {(props.room?.spectators?.length ?? 0) > 0 && (
          <span className="meta-chip">👁 旁观 {props.room?.spectators?.length} 人</span>
        )}
      </div>

      <div className="score-row">
        <PlayerScoreCard
          symbol="A"
          playerName={playerA?.name}
          connected={playerA?.connected}
          ready={props.room?.readyBySymbol?.A}
          dice={props.room?.diceRolls?.A}
          status={props.room?.status}
          score={props.displayScores.A}
          active={props.aActive}
          mine={props.playerSymbol === 'A'}
          bothPlayersReady={props.bothPlayersReady}
          aiActive={props.aiActive && props.playerSymbol === 'A'}
        />
        <div className={`turn-medal turn-medal-${props.medalKind}`}>
          <span className="medal-symbol">{props.medalSymbol}</span>
          <span className="medal-label">{props.medalLabel}</span>
        </div>
        <PlayerScoreCard
          symbol="B"
          playerName={playerB?.name}
          connected={playerB?.connected}
          ready={props.room?.readyBySymbol?.B}
          dice={props.room?.diceRolls?.B}
          status={props.room?.status}
          score={props.displayScores.B}
          active={props.bActive}
          mine={props.playerSymbol === 'B'}
          bothPlayersReady={props.bothPlayersReady}
          aiActive={props.aiActive && props.playerSymbol === 'B'}
        />
      </div>
      <div className={`turn-banner banner-${props.bannerKind}`}><span>{props.bannerText}</span></div>
    </section>
  );
}

type ScoreCardProps = {
  symbol: PlayerSymbol;
  playerName?: string;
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

function PlayerScoreCard(props: ScoreCardProps) {
  const side = props.symbol.toLowerCase();
  return (
    <div className={`score-card score-${side} ${props.active ? 'score-active' : ''} ${props.mine ? 'score-mine' : ''}`}>
      <div className="score-top">
        <span className="score-side">{props.symbol} 方</span>
        {props.mine && <span className="you-tag">你</span>}
        <span className="online-tag">{props.connected === false ? '离线' : '在线'}</span>
        <span className="ready-tag">{props.ready ? '已准备' : '未准备'}</span>
        {props.bothPlayersReady && (
          <span className={`dice-tag ${props.status === 'rolling' && props.dice === null ? 'dice-waiting' : ''}`}>
            🎲 {props.dice ?? '-'}
          </span>
        )}
      </div>
      <div className="score-name">{props.playerName || '等待加入'}{props.aiActive ? ' 🤖' : ''}</div>
      <div className="score-bottom">
        {props.active && <span className="playing-tag">行动中</span>}
        <strong>{props.score}</strong>
      </div>
    </div>
  );
}
