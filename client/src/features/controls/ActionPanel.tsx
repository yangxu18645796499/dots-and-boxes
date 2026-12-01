/**
 * 房间内的主要操作区与系统日志。
 *
 * 结构：按阶段精确展示准备、掷骰、重开投票、AI 代打控制、离开房间以及终端风格的系统日志。
 * 所有操作权限均由父层推导，确保旁观者与非当前阶段不会触发无效命令。
 */
import { IconCpu, IconDie, IconLock } from "../../components/Icons";
import type { SystemMessage } from "../../state/gameStore";
import type { GameStatus, PlayerSymbol, RoomState } from "../../types/game";

type Props = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  myReady: boolean;
  canReady: boolean;
  needsSpecAgreement: boolean;
  isMidGamePause: boolean;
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
  const showReadyControl = Boolean(
    props.room &&
    props.playerSymbol &&
    props.room.status === "waiting" &&
    !props.isMidGamePause,
  );
  const showRollControl = Boolean(
    props.room && props.playerSymbol && props.room.status === "rolling",
  );
  const showAiControl = Boolean(props.aiAvailable || props.aiActive);

  return (
    <section className="rail-section" aria-label="对局控制">
      <div className="section-head">
        <span className="section-index">02</span>
        <h2 className="section-title">对局控制</h2>
        <span className="section-meta">
          {props.playerSymbol
            ? `SIDE ${props.playerSymbol}`
            : props.hasActiveRoom
              ? "VIEW"
              : "IDLE"}
        </span>
      </div>

      <div className="control-stack">
        {!props.hasActiveRoom && (
          <div className="empty-callout">
            请先在上方创建房间，或输入 6 位房间号加入对局。
          </div>
        )}

        {props.hasActiveRoom && !props.playerSymbol && (
          <div className="empty-callout">
            当前为旁观者只读模式，可实时观看棋局与历史回放。
          </div>
        )}

        {props.isMidGamePause && (
          <div className="status-callout">
            <span className="callout-title">对局暂存等待重连</span>
            <span className="callout-desc">
              对手暂时离线，席位保留 90 秒，重连后自动继续当前局面。
            </span>
          </div>
        )}

        {showReadyControl && (
          <>
            <button
              type="button"
              onClick={props.onToggleReady}
              className={`btn btn-block ${props.myReady ? "btn-accent-ok" : "btn-primary"}`}
              disabled={!props.canReady}
              title={props.needsSpecAgreement ? "需先协商棋盘规格" : undefined}
            >
              {props.myReady ? "已准备 · 点击取消" : "准备开始"}
            </button>
            {props.needsSpecAgreement && (
              <div className="lock-callout">
                <IconLock size={14} />
                <div>
                  <div className="callout-title">等待协商棋盘规格</div>
                  <div className="callout-desc">
                    任一方在上方提议规格，对方在右侧频道同意后解锁准备。
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {showRollControl && (
          <button
            type="button"
            onClick={props.onRollDice}
            className={`btn btn-block btn-primary ${props.rollingDice ? "is-pulsing" : ""}`}
            disabled={!props.canRollDice || props.rollingDice}
          >
            <IconDie size={14} />
            <span>
              {props.rollingDice
                ? "正在掷骰…"
                : props.isTieAwaitingReroll
                  ? "点数相同 · 重新掷骰"
                  : props.canRollDice
                    ? "掷骰决定先手"
                    : "已掷骰 · 等待对手"}
            </span>
          </button>
        )}

        {props.restartAvailable && (
          <div className="vote-panel">
            <div className="vote-header">
              <span className="vote-label">
                {props.displayStatus === "playing" ? "重开本局" : "开启下一局"}
              </span>
              <div className="vote-indicators">
                <span className={`vote-tag ${props.voteA ? "is-voted" : ""}`}>
                  A {props.voteA ? "✓" : "·"}
                </span>
                <span className={`vote-tag ${props.voteB ? "is-voted" : ""}`}>
                  B {props.voteB ? "✓" : "·"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={props.onVoteNextRound}
              className={`btn btn-block ${props.myVote ? "btn-secondary" : "btn-primary"}`}
            >
              {props.myVote
                ? "撤回同意"
                : props.displayStatus === "playing"
                  ? "同意重开本局"
                  : "同意开启下一局"}
            </button>
          </div>
        )}

        {showAiControl && (
          <div className="ai-control-block">
            <button
              type="button"
              className={`btn btn-block ${props.aiActive ? "btn-danger-outline" : "btn-secondary"}`}
              onClick={props.aiActive ? props.onDeactivateAi : props.onOpenAi}
            >
              <IconCpu size={14} />
              <span>{props.aiActive ? "断开 AI 代打" : "接入 AI 代打"}</span>
            </button>
            {props.aiActive && (
              <div className="ai-state-line">
                <span
                  className={`status-dot ${props.aiThinking ? "dot-busy" : "dot-ok"}`}
                />
                <span>AI {props.aiThinking ? "计算落子中…" : "托管待命"}</span>
              </div>
            )}
          </div>
        )}

        {props.hasActiveRoom && (
          <button
            type="button"
            onClick={props.onReset}
            className="btn btn-ghost btn-block"
            title="离开当前房间并返回大厅"
          >
            离开房间
          </button>
        )}
      </div>

      {props.systemMessages.length > 0 && (
        <div className="sys-log" role="status" aria-live="polite">
          <div className="sys-log-label">LOG</div>
          <div className="sys-log-lines">
            {props.systemMessages.map((message) => (
              <p key={message.id} className="sys-log-entry">
                <span className="sys-log-prefix">&gt;</span>
                <span>{message.text}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
