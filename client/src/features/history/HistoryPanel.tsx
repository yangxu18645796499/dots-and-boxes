/**
 * 多局统计与历史选择面板。
 *
 * 结构：系列比分摘要、按倒序排列的历史局列表，以及返回当前对局按钮。
 * 回放步骤由 GameBoard 管理，本组件只选择要查看的局次。
 */
import type { RoundHistoryItem } from '../../types/game';

type Props = {
  history: RoundHistoryItem[];
  seriesScore: { A: number; B: number };
  selectedRound: number | null;
  viewingHistory: boolean;
  onSelectRound: (roundNumber: number | null) => void;
};

export function HistoryPanel(props: Props) {
  return (
    <section className="side-section history-section">
      <div className="side-title">对战统计</div>
      <div className="history-summary">
        <span className="series-count">共 {props.history.length} 局</span>
        <div className="series-score">
          <span className="series-side series-a">A</span>
          <span className="series-num">{props.seriesScore.A}</span>
          <span className="series-sep">:</span>
          <span className="series-num">{props.seriesScore.B}</span>
          <span className="series-side series-b">B</span>
        </div>
      </div>
      {props.history.length === 0 && <div className="history-empty">暂无历史对局</div>}
      <div className="history-list">
        {props.history
          .slice()
          .sort((a, b) => b.roundNumber - a.roundNumber)
          .map((item) => {
            const winner = item.winner === 'draw' ? '平局' : item.winner ? `${item.winner} 胜` : '-';
            return (
              <button
                key={item.roundNumber}
                type="button"
                className={`history-item ${props.selectedRound === item.roundNumber ? 'history-item-active' : ''}`}
                onClick={() => props.onSelectRound(item.roundNumber)}
              >
                <div className="history-item-head">第 {item.roundNumber} 局 · {item.boardRows}*{item.boardCols}</div>
                <div>先手 {item.starter ?? '-'} · 比分 A {item.scores.A} - B {item.scores.B} · {winner}</div>
              </button>
            );
          })}
      </div>
      {props.viewingHistory && (
        <button type="button" className="secondary block-btn" onClick={() => props.onSelectRound(null)}>
          返回当前对局
        </button>
      )}
    </section>
  );
}
