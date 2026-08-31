/**
 * AI 代打配置弹窗。
 *
 * 结构：兼容 API 地址、密钥、模型、行动间隔、视觉开关和连接测试。
 * 配置校验、持久化和实际请求由父层与 aiClient 负责，本组件不接触 Socket。
 */
import type { Dispatch, SetStateAction } from 'react';
import type { AiConfig } from './aiClient';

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
    <div className="modal-backdrop" onClick={props.onClose}>
      <div className="starter-modal ai-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ai-modal-head">
          <div className="starter-modal-title">接入 AI 代打</div>
          <span className="ai-lock" title="密钥仅存本地">🔒</span>
        </div>
        <p className="ai-note">
          API Key 只保存在当前浏览器。请求会经游戏服务器瞬时中转以避免 CORS 限制，服务器不保存密钥。
          <br />
          客户端会优先关闭模型思考模式；纯推理模型建议换成同系列对话模型。
        </p>
        <div className="ai-field">
          <label>API 地址（OpenAI 兼容）</label>
          <input value={props.draft.baseUrl} onChange={(event) => props.setDraft({ ...props.draft, baseUrl: event.target.value })} placeholder="https://api.openai.com/v1" />
        </div>
        <div className="ai-field">
          <label>API Key</label>
          <div className="ai-key-row">
            <input type={props.showKey ? 'text' : 'password'} value={props.draft.apiKey} onChange={(event) => props.setDraft({ ...props.draft, apiKey: event.target.value })} placeholder="sk-..." />
            <button type="button" className="ai-eye" onClick={() => props.setShowKey(!props.showKey)}>
              {props.showKey ? '隐藏' : '显示'}
            </button>
          </div>
        </div>
        <div className="ai-field">
          <label>模型</label>
          <input value={props.draft.model} onChange={(event) => props.setDraft({ ...props.draft, model: event.target.value })} placeholder="gpt-4o-mini" />
        </div>
        <div className="ai-field-row2">
          <div className="ai-field">
            <label>行动间隔(ms)</label>
            <input type="number" min={300} step={100} value={props.draft.intervalMs} onChange={(event) => props.setDraft({ ...props.draft, intervalMs: Number(event.target.value) })} />
          </div>
          <label className="ai-vision">
            <input type="checkbox" checked={props.draft.useVision} onChange={(event) => props.setDraft({ ...props.draft, useVision: event.target.checked })} />
            发送棋盘截图（需视觉模型）
          </label>
        </div>
        <div className="ai-test-row">
          <button type="button" className="secondary" onClick={props.onTest} disabled={props.test.running || !props.draft.baseUrl.trim()}>
            {props.test.running ? '测试中…' : '测试连接'}
          </button>
          {props.test.text && <span className={`hint ${props.test.text.startsWith('✓') ? 'ai-test-ok' : 'ai-test-fail'}`}>{props.test.text}</span>}
        </div>
        <div className="ai-modal-actions">
          <button type="button" className="secondary" onClick={props.onClose}>取消</button>
          <button type="button" onClick={props.onSave}>{props.draft.apiKey.trim() ? '保存并接入' : '接入（随机陪练）'}</button>
        </div>
      </div>
    </div>
  );
}
