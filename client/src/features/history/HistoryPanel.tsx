/**
 * 多局统计与历史选择面板。
 *
 * 结构：系列比分账本、倒序历史局列表与返回实时对局控制。
 * 回放步骤由 GameBoard 管理，本组件只选择要查看的局次。
 */
import type { RoundHistoryItem } from "../../types/game";

type Props = {
  history: RoundHistoryItem[];
  seriesScore: { A: number; B: number };
  selectedRound: number | null;
  viewingHistory: boolean;
  onSelectRound: (roundNumber: number | null) => void;
};

export function HistoryPanel(props: Props) {
  return (
    <section className="rail-section history-rail" aria-label="对战记录">
      <div className="section-head">
        <span className="section-index">03</span>
        <h2 className="section-title">对战记录</h2>
        <span className="section-meta">
          {String(props.history.length).padStart(2, "0")} RDS
        </span>
      </div>

      <div className="series-ledger">
        <div className="ledger-side ledger-a">
          <span className="ledger-tag">SIDE A</span>
          <strong className="ledger-num">{props.seriesScore.A}</strong>
        </div>
        <span className="ledger-sep" aria-hidden="true">
          :
        </span>
        <div className="ledger-side ledger-b">
          <strong className="ledger-num">{props.seriesScore.B}</strong>
          <span className="ledger-tag">SIDE B</span>
        </div>
      </div>

      {props.history.length === 0 ? (
        <div className="history-empty">
          尚无完结局次，完赛后可点击条目逐步回放。
        </div>
      ) : (
        <div className="history-list">
          {props.history
            .slice()
            .sort((a, b) => b.roundNumber - a.roundNumber)
            .map((item) => {
              const winnerLabel =
                item.winner === "draw"
                  ? "DRAW"
                  : item.winner
                    ? `${item.winner} WIN`
                    : "—";
              const isSelected = props.selectedRound === item.roundNumber;
              return (
                <button
                  key={item.roundNumber}
                  type="button"
                  className={`history-row ${isSelected ? "is-active" : ""}`}
                  onClick={() =>
                    props.onSelectRound(isSelected ? null : item.roundNumber)
                  }
                >
                  <div className="history-row-top">
                    <span className="history-round">
                      R{String(item.roundNumber).padStart(2, "0")}
                    </span>
                    <span className="history-spec">
                      {item.boardRows}×{item.boardCols}
                    </span>
                    <span
                      className={`history-outcome outcome-${item.winner ?? "none"}`}
                    >
                      {winnerLabel}
                    </span>
                  </div>
                  <div className="history-row-sub">
                    <span>先手 {item.starter ?? "—"}</span>
                    <span className="mono-score">
                      A {item.scores.A} — B {item.scores.B}
                    </span>
                  </div>
                </button>
              );
            })}
        </div>
      )}

      {props.viewingHistory && (
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={() => props.onSelectRound(null)}
        >
          返回实时对局
        </button>
      )}
    </section>
  );
}
