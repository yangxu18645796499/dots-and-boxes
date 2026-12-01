/**
 * AI 代打配置弹窗。
 *
 * 结构：兼容 API 地址、密钥、模型、行动间隔、视觉开关和连接测试。
 * 配置校验、持久化和实际请求由父层与 aiClient 负责，本组件不接触 Socket。
 */
import type { Dispatch, SetStateAction } from "react";
import { IconClose, IconLock } from "../../components/Icons";
import type { AiConfig } from "./aiClient";

type Props = {
  open: boolean;
  draft: AiConfig;
  setDraft: Dispatch<SetStateAction<AiConfig>>;
  showKey: boolean;
  setShowKey: Dispatch<SetStateAction<boolean>>;
  test: { running: boolean; text: string };
  onTest: () => void;
  onClose: () => void;
  onSave: () => void;
};

export function AiSettingsModal(props: Props) {
  if (!props.open) {
    return null;
  }
  return (
    <div
      className="modal-backdrop"
      onClick={props.onClose}
      role="dialog"
      aria-modal="true"
      aria-label="接入 AI 代打"
    >
      <div
        className="modal-sheet modal-medium"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              AI DELEGATE · OPENAI COMPATIBLE
            </span>
            <h3 className="modal-title">接入 AI 代打</h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={props.onClose}
            aria-label="关闭"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="ai-security-note">
          <IconLock size={14} />
          <p>
            API Key 仅保存在当前浏览器本地。请求经游戏服务器瞬时中转以避免 CORS
            限制，服务端不存储密钥；纯推理模型建议切换为同系列对话模型以加快响应。
          </p>
        </div>

        <div className="form-grid">
          <div className="field-block">
            <label className="field-label" htmlFor="ai-base-url">
              <span>API 地址</span>
              <span className="field-code">HTTPS / LOCALHOST</span>
            </label>
            <input
              id="ai-base-url"
              className="text-input mono-input"
              value={props.draft.baseUrl}
              onChange={(event) =>
                props.setDraft({ ...props.draft, baseUrl: event.target.value })
              }
              placeholder="https://api.openai.com/v1"
            />
          </div>

          <div className="field-block">
            <label className="field-label" htmlFor="ai-key">
              <span>API Key</span>
              <span className="field-code">OPTIONAL FOR RANDOM BOT</span>
            </label>
            <div className="input-action-row">
              <input
                id="ai-key"
                className="text-input mono-input"
                type={props.showKey ? "text" : "password"}
                value={props.draft.apiKey}
                onChange={(event) =>
                  props.setDraft({ ...props.draft, apiKey: event.target.value })
                }
                placeholder="sk-..."
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => props.setShowKey(!props.showKey)}
              >
                {props.showKey ? "隐藏" : "显示"}
              </button>
            </div>
          </div>

          <div className="field-block">
            <label className="field-label" htmlFor="ai-model">
              <span>模型名称</span>
              <span className="field-code">MODEL</span>
            </label>
            <input
              id="ai-model"
              className="text-input mono-input"
              value={props.draft.model}
              onChange={(event) =>
                props.setDraft({ ...props.draft, model: event.target.value })
              }
              placeholder="gpt-4o-mini"
            />
          </div>

          <div className="ai-two-col">
            <div className="field-block">
              <label className="field-label" htmlFor="ai-interval">
                <span>行动间隔 (ms)</span>
              </label>
              <input
                id="ai-interval"
                className="text-input mono-input"
                type="number"
                min={300}
                step={100}
                value={props.draft.intervalMs}
                onChange={(event) =>
                  props.setDraft({
                    ...props.draft,
                    intervalMs: Number(event.target.value),
                  })
                }
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={props.draft.useVision}
                onChange={(event) =>
                  props.setDraft({
                    ...props.draft,
                    useVision: event.target.checked,
                  })
                }
              />
              <span>附带棋盘截图（需视觉模型）</span>
            </label>
          </div>
        </div>

        <div className="ai-test-bar">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={props.onTest}
            disabled={props.test.running || !props.draft.baseUrl.trim()}
          >
            {props.test.running ? "测试中…" : "测试连接"}
          </button>
          {props.test.text && (
            <span
              className={`ai-test-msg ${props.test.text.startsWith("✓") ? "is-ok" : "is-fail"}`}
            >
              {props.test.text}
            </span>
          )}
        </div>

        <div className="modal-foot modal-foot-split">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={props.onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={props.onSave}
          >
            {props.draft.apiKey.trim() ? "保存并接入" : "接入随机陪练"}
          </button>
        </div>
      </div>
    </div>
  );
}
