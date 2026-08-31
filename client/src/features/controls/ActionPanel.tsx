/**
 * 房间内的主要操作区。
 *
 * 结构：准备/掷骰、重开投票、离开或新建房间、AI 开关与系统提示。
 * 可用性由父层计算，本组件不推导游戏规则，也不直接访问 Socket。
 */
import type { GameStatus, PlayerSymbol, RoomState } from '../../types/game';
import type { SystemMessage } from '../../state/gameStore';

type Props = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  myReady: boolean;
  needsSpecAgreement: boolean;
  rollingDice: boolean;
  canRollDice: boolean;
  isTieAwaitingReroll: boolean;
  restartAvailable: boolean;
  displayStatus?: GameStatus;
  myVote: boolean;
  voteA: boolean;
  voteB: boolean;
  hasActiveRoom: boolean;
  aiAvailable: boolean;
  aiActive: boolean;
  aiThinking: boolean;
  systemMessages: SystemMessage[];
  onToggleReady: () => void;
  onRollDice: () => void;
  onVoteNextRound: () => void;
  onReset: () => void;
  onOpenAi: () => void;
  onDeactivateAi: () => void;
};

export function ActionPanel(props: Props) {
  return (
    <section className="side-section">
      <div className="side-title">操作</div>
      <div className="action-stack">
        <button
          type="button"
          onClick={props.onToggleReady}
          className={props.myReady ? 'ready-btn ready-on block-btn' : 'ready-btn block-btn'}
          disabled={props.needsSpecAgreement}
          title={props.needsSpecAgreement ? '需先协商棋盘规格' : undefined}
        >
          {props.myReady ? '取消准备' : '准备开始'}
        </button>
        {props.needsSpecAgreement && (
          <p className="hint spec-lock-hint">
            <span>🔒 需先协商棋盘规格</span>
            <span>提议并经对方同意后才能准备开局</span>
          </p>
        )}
        {props.room?.status === 'rolling' && (
          <button
            type="button"
            onClick={props.onRollDice}
            className={`dice-btn block-btn ${props.rollingDice ? 'dice-rolling' : ''}`}
            disabled={!props.canRollDice || props.rollingDice}
          >
            {props.rollingDice ? '掷骰中...' : props.isTieAwaitingReroll ? '重新掷骰' : '掷骰决定先手'}
          </button>
        )}
        {props.restartAvailable && (
          <div className="restart-box">
            <div className="restart-title">
              {props.displayStatus === 'playing' ? '重开本局（需双方同意）' : '开启下一局（需双方同意）'}
            </div>
            <button
              type="button"
              onClick={props.onVoteNextRound}
              className={props.myVote ? 'secondary block-btn' : 'block-btn'}
            >
              {props.myVote ? '撤回我的同意' : props.displayStatus === 'playing' ? '我同意重开' : '我同意下一局'}
            </button>
            <div className="restart-status">
              <span className={`vote-pill ${props.voteA ? 'voted' : ''}`}>A {props.voteA ? '✓' : '—'}</span>
              <span className={`vote-pill ${props.voteB ? 'voted' : ''}`}>B {props.voteB ? '✓' : '—'}</span>
            </div>
          </div>
        )}
        <button type="button" onClick={props.onReset} className="secondary block-btn">退回首页</button>
        {props.hasActiveRoom && (
          <button type="button" onClick={props.onReset} className="block-btn" title="离开当前房间并回到创建界面">
            新建房间
          </button>
        )}
        {props.aiAvailable && (
          <>
            <button
              type="button"
              className="block-btn"
              onClick={props.aiActive ? props.onDeactivateAi : props.onOpenAi}
            >
              {props.aiActive ? '断开 AI' : '接入 AI'}
            </button>
            {props.aiActive && <p className="hint ai-status">🤖 AI {props.aiThinking ? '思考中…' : '待机'}</p>}
          </>
        )}
      </div>
      <div className="system-messages">
        {props.systemMessages.map((message) => (
          <p key={message.id} className="message">{message.text}</p>
        ))}
      </div>
    </section>
  );
}
