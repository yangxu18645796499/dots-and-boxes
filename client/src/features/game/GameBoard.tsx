/**
 * 制图风格点格棋盘、逐步回放控制条与克制的半透明覆盖层。
 *
 * 结构：
 * - 带行列坐标标尺的精准点格棋盘；
 * - 最新落子边高亮与当前玩家色幽灵悬停预览；
 * - 历史局回放控制器（支持从终局直接点击自动播放，手动切步自动暂停）；
 * - 等待对手加入（含房间号凭证与一键分享）、规格待确认与终局结算覆盖层。
 */
import type { Dispatch, SetStateAction } from "react";
import {
  IconCheck,
  IconCopy,
  IconLink,
  IconLock,
} from "../../components/Icons";
import type { GameStatus, PlayerSymbol, RoomState } from "../../types/game";
import { edgeId } from "../../utils/board";

type Props = {
  room: RoomState | null;
  rows: number;
  cols: number;
  claimedEdges: Record<string, PlayerSymbol>;
  claimedBoxes: Record<string, PlayerSymbol>;
  lastMoveEdgeId: string | null;
  canMakeMove: boolean;
  playerSymbol: PlayerSymbol | null;
  viewingHistory: boolean;
  isMidGamePause: boolean;
  totalMoves: number;
  replayStep: number | null;
  replayAuto: boolean;
  setReplayStep: Dispatch<SetStateAction<number | null>>;
  setReplayAuto: Dispatch<SetStateAction<boolean>>;
  displayStatus?: GameStatus;
  displayWinner: PlayerSymbol | "draw" | null | undefined;
  displayRoundNumber: number;
  displayScores: Record<PlayerSymbol, number>;
  winnerDisplayText: string;
  winnerName?: string;
  myVote: boolean;
  voteA: boolean;
  voteB: boolean;
  copiedCode: boolean;
  copiedLink: boolean;
  onCopyRoom: () => void;
  onCopyInviteLink: () => void;
  onMakeMove: (edgeId: string) => void;
  onConfirmSpec: () => void;
  onVoteNextRound: () => void;
};

export function GameBoard(props: Props) {
  const proposal = props.room?.boardProposal ?? null;
  const showWaitingOpponentOverlay = Boolean(
    props.room &&
    !props.viewingHistory &&
    props.displayStatus === "waiting" &&
    !props.isMidGamePause &&
    props.room.players.length < 2,
  );
  const showSpecOverlay = Boolean(
    props.room &&
    !props.viewingHistory &&
    props.displayStatus === "waiting" &&
    !props.isMidGamePause &&
    props.room.players.length >= 2 &&
    props.room.specAgreed === false,
  );
  const showFinishedOverlay = Boolean(
    props.displayStatus === "finished" && !props.viewingHistory,
  );

  function jumpToStep(step: number | null): void {
    props.setReplayAuto(false);
    props.setReplayStep(step);
  }

  function toggleAutoReplay(): void {
    if (props.replayAuto) {
      props.setReplayAuto(false);
      return;
    }
    if (props.replayStep === null || props.replayStep >= props.totalMoves) {
      props.setReplayStep(0);
    }
    props.setReplayAuto(true);
  }

  const currentStep = props.replayStep ?? props.totalMoves;

  return (
    <section
      className={`board-stage ${props.canMakeMove && props.playerSymbol ? `turn-ready-${props.playerSymbol.toLowerCase()}` : ""}`}
      aria-label="点格棋盘"
    >
      <div className="stage-caption-bar">
        <span className="stage-caption">
          FIG. {String(props.displayRoundNumber).padStart(2, "0")} —{" "}
          {props.rows}×{props.cols} GRID
        </span>
        <span className="stage-caption">
          {props.lastMoveEdgeId
            ? `LAST ${props.lastMoveEdgeId.toUpperCase()}`
            : "READY"}
        </span>
      </div>

      <div className="board-canvas-scroll">
        <div
          className={`drafting-board ${props.rows >= 7 || props.cols >= 7 ? "board-dense" : ""}`}
        >
          {/* 顶部列坐标标尺 */}
          <div
            className="coord-row"
            style={{
              gridTemplateColumns: `22px repeat(${props.cols}, var(--dot-size) var(--edge-span)) var(--dot-size)`,
            }}
            aria-hidden="true"
          >
            <span />
            {Array.from({ length: props.cols + 1 }).flatMap((_, col) => [
              <span key={`col-label-${col}`} className="coord-label">
                {col}
              </span>,
              ...(col < props.cols ? [<span key={`col-spacer-${col}`} />] : []),
            ])}
          </div>

          {Array.from({ length: props.rows + 1 }).map((_, row) => (
            <div key={`row-group-${row}`}>
              <div
                className="line-row"
                style={{
                  gridTemplateColumns: `22px repeat(${props.cols}, var(--dot-size) var(--edge-span)) var(--dot-size)`,
                }}
              >
                <span className="coord-label" aria-hidden="true">
                  {row}
                </span>
                {Array.from({ length: props.cols }).flatMap((__, col) => {
                  const id = edgeId("h", row, col);
                  const owner = props.claimedEdges[id];
                  return [
                    <span key={`${id}-dot`} className="dot" />,
                    <EdgeButton
                      key={id}
                      id={id}
                      orientation="h"
                      owner={owner}
                      isLastMove={props.lastMoveEdgeId === id}
                      canMakeMove={props.canMakeMove}
                      playerSymbol={props.playerSymbol}
                      onMakeMove={props.onMakeMove}
                    />,
                  ];
                })}
                <span className="dot" />
              </div>

              {row < props.rows && (
                <div
                  className="box-row"
                  style={{
                    gridTemplateColumns: `22px repeat(${props.cols}, var(--dot-size) var(--edge-span)) var(--dot-size)`,
                  }}
                >
                  <span aria-hidden="true" />
                  {Array.from({ length: props.cols }).flatMap((__, col) => {
                    const id = edgeId("v", row, col);
                    const boxKey = `${row}-${col}`;
                    const boxOwner = props.claimedBoxes[boxKey];
                    return [
                      <EdgeButton
                        key={id}
                        id={id}
                        orientation="v"
                        owner={props.claimedEdges[id]}
                        isLastMove={props.lastMoveEdgeId === id}
                        canMakeMove={props.canMakeMove}
                        playerSymbol={props.playerSymbol}
                        onMakeMove={props.onMakeMove}
                      />,
                      <div
                        key={boxKey}
                        className={`box ${boxOwner ? `box-${boxOwner}` : ""}`}
                      >
                        {boxOwner || ""}
                      </div>,
                    ];
                  })}
                  {(() => {
                    const id = edgeId("v", row, props.cols);
                    return (
                      <EdgeButton
                        id={id}
                        orientation="v"
                        owner={props.claimedEdges[id]}
                        isLastMove={props.lastMoveEdgeId === id}
                        canMakeMove={props.canMakeMove}
                        playerSymbol={props.playerSymbol}
                        onMakeMove={props.onMakeMove}
                      />
                    );
                  })()}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {props.viewingHistory && props.totalMoves > 0 && (
        <div className="replay-bar" role="region" aria-label="对局回放控制">
          <span className="replay-tag">REPLAY</span>
          <div className="replay-controls">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => jumpToStep(0)}
              title="回到开局"
            >
              |&lt;
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => jumpToStep(Math.max(0, currentStep - 1))}
              disabled={currentStep <= 0}
              title="上一步"
            >
              &lt;
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={toggleAutoReplay}
            >
              {props.replayAuto ? "暂停" : "自动播放"}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() =>
                jumpToStep(Math.min(props.totalMoves, currentStep + 1))
              }
              disabled={currentStep >= props.totalMoves}
              title="下一步"
            >
              &gt;
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => jumpToStep(props.totalMoves)}
              title="跳到终局"
            >
              &gt;|
            </button>
          </div>
          <span className="replay-pos">
            {props.replayStep === null
              ? `END ${props.totalMoves}/${props.totalMoves}`
              : `STEP ${props.replayStep}/${props.totalMoves}`}
          </span>
          {props.replayStep !== null && (
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => jumpToStep(null)}
            >
              终局视图
            </button>
          )}
        </div>
      )}

      {showWaitingOpponentOverlay && props.room && (
        <div className="stage-overlay">
          <div className="overlay-sheet">
            <div className="overlay-kicker">
              <span className="status-dot dot-busy" />
              <span>ROOM READY · WAITING FOR OPPONENT</span>
            </div>
            <h3 className="overlay-title">邀请对手加入房间</h3>
            <p className="overlay-sub">
              将房间号或邀请链接发给好友，对方加入后即可协商棋盘规格并开始对局。
            </p>
            <div className="overlay-room-box">
              <span className="overlay-room-caption">ROOM CODE</span>
              <span className="overlay-room-code">{props.room.roomId}</span>
            </div>
            <div className="overlay-share-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={props.onCopyInviteLink}
              >
                {props.copiedLink ? (
                  <IconCheck size={14} />
                ) : (
                  <IconLink size={14} />
                )}
                <span>
                  {props.copiedLink ? "已复制邀请链接" : "复制邀请链接"}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={props.onCopyRoom}
              >
                {props.copiedCode ? (
                  <IconCheck size={14} />
                ) : (
                  <IconCopy size={14} />
                )}
                <span>{props.copiedCode ? "已复制房号" : "复制房号"}</span>
              </button>
            </div>
            <p className="overlay-footnote">
              对手加入后此提示会自动关闭；对局中也可随时在左侧「房间会话」顶部查看并复制房号。
            </p>
          </div>
        </div>
      )}

      {showSpecOverlay && props.room && (
        <div className="stage-overlay">
          <div className="overlay-sheet">
            <div className="overlay-kicker">
              <IconLock size={14} />
              <span>SPECIFICATION LOCKED</span>
            </div>
            <h3 className="overlay-title">等待确认棋盘规格</h3>
            <p className="overlay-sub">
              {proposal
                ? proposal.by === props.playerSymbol
                  ? `你已提议 ${proposal.rows}×${proposal.cols}，等待对方在右侧频道同意。`
                  : props.playerSymbol
                    ? `对方已提议 ${proposal.rows}×${proposal.cols}，请在右侧频道同意或拒绝。`
                    : `${proposal.by} 方已提议 ${proposal.rows}×${proposal.cols}，等待双方确认。`
                : props.room.specAgreedOnce
                  ? `上一局规格为 ${props.rows}×${props.cols}：可一键发起沿用提议（需对方在右侧频道同意），或在左侧提议新规格。`
                  : `当前预览规格 ${props.rows}×${props.cols}：由任一方在左侧提议，对方同意后解锁开局。`}
            </p>
            {props.playerSymbol && props.room.specAgreedOnce && !proposal && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={props.onConfirmSpec}
              >
                提议沿用上一局 {props.rows}×{props.cols}
              </button>
            )}
          </div>
        </div>
      )}

      {showFinishedOverlay && (
        <div className="stage-overlay">
          <div
            className={`overlay-sheet outcome-sheet-${props.displayWinner === "A" ? "a" : props.displayWinner === "B" ? "b" : "draw"}`}
          >
            <div className="overlay-kicker">
              ROUND {String(props.displayRoundNumber).padStart(2, "0")} · FINAL
            </div>
            <h3 className="overlay-title">{props.winnerDisplayText}</h3>
            <p className="overlay-sub">
              {props.winnerName ? `胜者：${props.winnerName}` : "双方得分相同"}{" "}
              · 终局比分 A {props.displayScores.A} : B {props.displayScores.B}
            </p>

            {props.playerSymbol ? (
              <div className="overlay-vote-area">
                <button
                  type="button"
                  className={`btn ${props.myVote ? "btn-secondary" : "btn-primary"}`}
                  onClick={props.onVoteNextRound}
                >
                  {props.myVote ? "已同意 · 点击撤回" : "同意开启下一局"}
                </button>
                <div className="vote-indicators">
                  <span className={`vote-tag ${props.voteA ? "is-voted" : ""}`}>
                    A {props.voteA ? "✓" : "·"}
                  </span>
                  <span className={`vote-tag ${props.voteB ? "is-voted" : ""}`}>
                    B {props.voteB ? "✓" : "·"}
                  </span>
                </div>
                <p className="overlay-footnote">
                  需双方同意后开启下一局，历史记录与系列比分保留。
                </p>
              </div>
            ) : (
              <p className="overlay-footnote">等待对局双方投票开启下一局…</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

type EdgeProps = {
  id: string;
  orientation: "h" | "v";
  owner?: PlayerSymbol;
  isLastMove: boolean;
  canMakeMove: boolean;
  playerSymbol: PlayerSymbol | null;
  onMakeMove: (edgeId: string) => void;
};

function EdgeButton({
  id,
  orientation,
  owner,
  isLastMove,
  canMakeMove,
  playerSymbol,
  onMakeMove,
}: EdgeProps) {
  const [, row, col] = id.split("-");
  const label = `${orientation === "h" ? "水平边" : "垂直边"} 第${row}行 第${col}列${owner ? `（${owner}方已占）` : ""}`;
  return (
    <button
      type="button"
      className={`edge edge-${orientation} ${owner ? `owned-${owner}` : ""} ${
        isLastMove ? "is-last-move" : ""
      } ${canMakeMove && !owner && playerSymbol ? `can-play can-play-${playerSymbol}` : ""}`}
      disabled={!canMakeMove || Boolean(owner)}
      onClick={() => onMakeMove(id)}
      aria-label={label}
      title={id}
    />
  );
}
