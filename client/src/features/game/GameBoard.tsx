/**
 * 棋盘、历史回放控制和棋盘覆盖层。
 *
 * 结构：根据行列生成水平边、垂直边和盒子；下方显示回放工具；上层显示规格锁定或终局投票。
 * 组件不判断落子是否合法，只根据 canMakeMove 和服务端快照控制按钮。
 */
import type { Dispatch, SetStateAction } from 'react';
import type { GameStatus, PlayerSymbol, RoomState } from '../../types/game';
import { edgeId } from '../../utils/board';

type Props = {
  room: RoomState | null;
  rows: number;
  cols: number;
  claimedEdges: Record<string, PlayerSymbol>;
  claimedBoxes: Record<string, PlayerSymbol>;
  canMakeMove: boolean;
  playerSymbol: PlayerSymbol | null;
  viewingHistory: boolean;
  totalMoves: number;
  replayStep: number | null;
  replayAuto: boolean;
  setReplayStep: Dispatch<SetStateAction<number | null>>;
  setReplayAuto: Dispatch<SetStateAction<boolean>>;
  displayStatus?: GameStatus;
  displayWinner: PlayerSymbol | 'draw' | null | undefined;
  displayRoundNumber: number;
  displayScores: Record<PlayerSymbol, number>;
  winnerDisplayText: string;
  winnerName?: string;
  myVote: boolean;
  voteA: boolean;
  voteB: boolean;
  onMakeMove: (edgeId: string) => void;
  onConfirmSpec: () => void;
  onVoteNextRound: () => void;
};

export function GameBoard(props: Props) {
  const proposal = props.room?.boardProposal ?? null;
  return (
    <section className={`panel board-wrap ${props.canMakeMove ? `glow-${props.playerSymbol?.toLowerCase()}` : ''}`}>
      <div className="board">
        {Array.from({ length: props.rows + 1 }).map((_, row) => (
          <div key={`row-group-${row}`}>
            <div className="line-row" style={{ gridTemplateColumns: `repeat(${props.cols}, var(--dot-size) var(--edge-span)) var(--dot-size)` }}>
              {Array.from({ length: props.cols }).flatMap((__, col) => {
                const id = edgeId('h', row, col);
                const owner = props.claimedEdges[id];
                return [
                  <span key={`${id}-dot`} className="dot" />,
                  <EdgeButton key={id} id={id} orientation="h" owner={owner} {...props} />,
                ];
              })}
              <span className="dot" />
            </div>
            {row < props.rows && (
              <div className="box-row" style={{ gridTemplateColumns: `repeat(${props.cols}, var(--dot-size) var(--edge-span)) var(--dot-size)` }}>
                {Array.from({ length: props.cols }).flatMap((__, col) => {
                  const id = edgeId('v', row, col);
                  const boxKey = `${row}-${col}`;
                  const boxOwner = props.claimedBoxes[boxKey];
                  return [
                    <EdgeButton key={id} id={id} orientation="v" owner={props.claimedEdges[id]} {...props} />,
                    <div key={boxKey} className={`box ${boxOwner ? `box-${boxOwner}` : ''}`}>{boxOwner || ''}</div>,
                  ];
                })}
                {(() => {
                  const id = edgeId('v', row, props.cols);
                  return <EdgeButton id={id} orientation="v" owner={props.claimedEdges[id]} {...props} />;
                })()}
              </div>
            )}
          </div>
        ))}
      </div>

      {props.viewingHistory && props.totalMoves > 0 && (
        <div className="replay-bar">
          <span className="replay-label">回放</span>
          <button type="button" onClick={() => props.setReplayStep(0)} title="回到开局">⏮</button>
          <button type="button" onClick={() => props.setReplayStep(Math.max(0, (props.replayStep ?? props.totalMoves) - 1))}>◀</button>
          <button type="button" onClick={() => props.setReplayAuto((value) => !value)}>
            {props.replayAuto ? '⏸ 暂停' : '▶ 自动'}
          </button>
          <button type="button" onClick={() => props.setReplayStep(Math.min(props.totalMoves, (props.replayStep ?? 0) + 1))}>▶</button>
          <button type="button" onClick={() => props.setReplayStep(props.totalMoves)} title="跳到终局">⏭</button>
          <span className="replay-pos">
            {props.replayStep === null ? `终局 ${props.totalMoves}/${props.totalMoves}` : `${props.replayStep}/${props.totalMoves}`}
          </span>
          {props.replayStep !== null && (
            <button type="button" className="secondary" onClick={() => props.setReplayStep(null)}>回到终局</button>
          )}
        </div>
      )}

      {props.room && props.displayStatus === 'waiting' && props.room.specAgreed === false && (
        <div className="board-overlay overlay-locked">
          <div className="overlay-card">
            <div className="lock-icon">🔒</div>
            <div className="overlay-title">棋盘规格待确认</div>
            <div className="overlay-sub">
              {proposal
                ? proposal.by === props.playerSymbol
                  ? `已提议 ${proposal.rows}*${proposal.cols}，等待对方在聊天中同意…`
                  : `对方已提议 ${proposal.rows}*${proposal.cols}，请在聊天中回应`
                : props.room.specAgreedOnce
                  ? `上一局规格 ${props.rows}*${props.cols}：可一键沿用，也可在左侧提议新规格`
                  : `当前预览 ${props.rows}*${props.cols}：由任一方在左侧“提议规格”，对方同意后解锁开局`}
            </div>
            {props.room.specAgreedOnce && !proposal && (
              <button type="button" className="overlay-vote-btn" onClick={props.onConfirmSpec}>
                沿用上一局 {props.rows}*{props.cols}
              </button>
            )}
          </div>
        </div>
      )}

      {props.displayStatus === 'finished' && !props.viewingHistory && (
        <div className={`board-overlay overlay-${props.displayWinner === 'A' ? 'a' : props.displayWinner === 'B' ? 'b' : 'draw'}`}>
          <div className="overlay-card">
            <div className="overlay-kicker">第 {props.displayRoundNumber} 局结束</div>
            <div className="overlay-title">{props.winnerDisplayText}</div>
            <div className="overlay-sub">
              {props.winnerName ? `获胜玩家：${props.winnerName}` : '双方势均力敌'} · 最终比分 A {props.displayScores.A} - B {props.displayScores.B}
            </div>
            <div className="overlay-vote">
              <button
                type="button"
                className={props.myVote ? 'overlay-vote-btn voted-cancel' : 'overlay-vote-btn'}
                onClick={props.onVoteNextRound}
              >
                {props.myVote ? '已同意，点击撤回' : '同意再来一局'}
              </button>
              <div className="restart-status">
                <span className={`vote-pill ${props.voteA ? 'voted' : ''}`}>A {props.voteA ? '✓' : '—'}</span>
                <span className={`vote-pill ${props.voteB ? 'voted' : ''}`}>B {props.voteB ? '✓' : '—'}</span>
              </div>
              <p className="overlay-hint">需双方都同意才开启下一局；历史与大比分保留。</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

type EdgeProps = Props & { id: string; orientation: 'h' | 'v'; owner?: PlayerSymbol };
function EdgeButton({ id, orientation, owner, canMakeMove, playerSymbol, onMakeMove }: EdgeProps) {
  return (
    <button
      type="button"
      className={`edge ${orientation} ${owner ? `owned-${owner}` : ''} ${canMakeMove && !owner ? `can-play can-play-${playerSymbol}` : ''}`}
      disabled={!canMakeMove || Boolean(owner)}
      onClick={() => onMakeMove(id)}
      aria-label={id}
    />
  );
}
