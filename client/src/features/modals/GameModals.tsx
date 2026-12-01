/**
 * 游戏级弹窗集合：先手确认弹窗与编辑部排版规则说明书。
 */
import { IconClose } from "../../components/Icons";
import { GAME_RULES } from "../../domain/gameRules";

type Props = {
  starter: { show: boolean; text: string };
  onCloseStarter: () => void;
  rulesOpen: boolean;
  onCloseRules: () => void;
};

export function GameModals(props: Props) {
  return (
    <>
      {props.starter.show && (
        <div
          className="modal-backdrop"
          onClick={props.onCloseStarter}
          role="dialog"
          aria-modal="true"
          aria-label="先手已确定"
        >
          <div
            className="modal-sheet modal-compact"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="modal-kicker">DICE RESULT</span>
                <h3 className="modal-title">先手已确定</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={props.onCloseStarter}
                aria-label="关闭"
              >
                <IconClose size={15} />
              </button>
            </div>
            <p className="modal-body-text">{props.starter.text}</p>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={props.onCloseStarter}
              >
                开始对局
              </button>
            </div>
          </div>
        </div>
      )}

      {props.rulesOpen && (
        <div
          className="modal-backdrop"
          onClick={props.onCloseRules}
          role="dialog"
          aria-modal="true"
          aria-label="游戏规则"
        >
          <div
            className="modal-sheet modal-wide"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="modal-kicker">MANUAL · DOTS &amp; BOXES</span>
                <h3 className="modal-title">对局规则与说明</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={props.onCloseRules}
                aria-label="关闭"
              >
                <IconClose size={15} />
              </button>
            </div>
            <div className="rules-grid">
              {GAME_RULES.map((section, idx) => (
                <div key={section.title} className="rules-block">
                  <div className="rules-block-head">
                    <span className="section-index">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <h4>{section.title}</h4>
                  </div>
                  <ul>
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={props.onCloseRules}
              >
                关闭规则说明
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
