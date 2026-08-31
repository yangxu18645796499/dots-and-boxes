/**
 * 游戏级弹窗集合。
 *
 * 结构：先手确认弹窗与规则弹窗。
 * 这些弹窗只负责展示和关闭行为；AI 配置字段较多，单独放在 AiSettingsModal。
 */
import { GAME_RULES } from '../../domain/gameRules';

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
        <div className="modal-backdrop" onClick={props.onCloseStarter}>
          <div className="starter-modal" onClick={(event) => event.stopPropagation()}>
            <div className="starter-modal-title">先手已确定</div>
            <div className="starter-modal-text">{props.starter.text}</div>
            <button type="button" onClick={props.onCloseStarter}>开始对局</button>
          </div>
        </div>
      )}
      {props.rulesOpen && (
        <div className="modal-backdrop" onClick={props.onCloseRules}>
          <div className="rules-modal" onClick={(event) => event.stopPropagation()}>
            <div className="rules-modal-title">游戏规则</div>
            <div className="rules-list">
              {GAME_RULES.map((section) => (
                <div key={section.title} className="rules-section">
                  <div className="rules-section-title">{section.title}</div>
                  <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              ))}
            </div>
            <button type="button" onClick={props.onCloseRules}>知道了</button>
          </div>
        </div>
      )}
    </>
  );
}
