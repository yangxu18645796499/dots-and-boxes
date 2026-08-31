/**
 * 房间聊天与棋盘规格提议卡片。
 *
 * 结构：标题和清空按钮、消息列表、提议同意/拒绝操作、支持组合键换行的输入区。
 * 组件只管理输入展示，消息发送和服务端响应由父层动作完成。
 */
import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import type { ChatMessage, PlayerSymbol } from '../../types/game';

type Props = {
  messages: ChatMessage[];
  playerSymbol: PlayerSymbol | null;
  isSpectator: boolean;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  onClear: () => void;
  onSend: () => void;
  onRespondProposal: (proposalId: number, accept: boolean) => void;
};

export function ChatPanel(props: Props) {
  const listElementRef = useRef<HTMLDivElement | null>(null);
  const inputElementRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const element = listElementRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [props.messages]);

  function insertNewline(): void {
    const element = inputElementRef.current;
    if (!element) {
      props.setInput((current) => `${current}\n`);
      return;
    }
    const start = element.selectionStart ?? props.input.length;
    const end = element.selectionEnd ?? props.input.length;
    props.setInput(`${props.input.slice(0, start)}\n${props.input.slice(end)}`);
    window.requestAnimationFrame(() => {
      element.selectionStart = start + 1;
      element.selectionEnd = start + 1;
    });
  }

  return (
    <aside className="panel chat-panel">
      <div className="chat-head">
        <h3>房间聊天</h3>
        {props.messages.length > 0 && (
          <button type="button" className="chat-clear" onClick={props.onClear} title="清空聊天记录（保留待回应的规格提议）">
            🗑
          </button>
        )}
      </div>
      <div ref={listElementRef} className="chat-list">
        {props.messages.length === 0 && <div className="chat-empty" />}
        {props.messages.map((message, index) => (
          <div
            key={`${message.timestamp}-${index}`}
            className={`chat-item chat-${message.senderSymbol.toLowerCase()}`}
          >
            <span className="chat-author">{message.senderSymbol} {message.senderName}</span>
            <ChatBody message={message} playerSymbol={props.playerSymbol} onRespond={props.onRespondProposal} />
          </div>
        ))}
      </div>
      <div className="chat-input-row">
        <textarea
          ref={inputElementRef}
          value={props.input}
          onChange={(event) => props.setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
              return;
            }
            event.preventDefault();
            if (event.shiftKey || event.ctrlKey || event.altKey) {
              insertNewline();
            } else {
              props.onSend();
            }
          }}
          placeholder={props.isSpectator ? '旁观者只读，不能发言' : ''}
          maxLength={200}
          rows={1}
          disabled={props.isSpectator}
        />
        <button type="button" onClick={props.onSend} disabled={props.isSpectator} aria-label="发送" title="发送 (Enter)">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" />
          </svg>
        </button>
      </div>
    </aside>
  );
}

function ChatBody(props: {
  message: ChatMessage;
  playerSymbol: PlayerSymbol | null;
  onRespond: (proposalId: number, accept: boolean) => void;
}) {
  const proposal = props.message.proposal;
  if (props.message.kind !== 'board-proposal' || !proposal) {
    return <span className="chat-text">{props.message.message}</span>;
  }
  const mine = props.message.senderSymbol === props.playerSymbol;
  return (
    <div className="chat-proposal">
      <span className="chat-text">{props.message.message}</span>
      <span className={`proposal-status proposal-${proposal.status}`}>
        {proposal.status === 'pending'
          ? mine ? '等待对方回应…' : '请在下方回应'
          : proposal.status === 'accepted' ? '✓ 已同意，规格已生效' : '✗ 已拒绝'}
      </span>
      {proposal.status === 'pending' && !mine && (
        <div className="proposal-actions">
          <button type="button" onClick={() => props.onRespond(proposal.id, true)}>同意</button>
          <button type="button" className="secondary" onClick={() => props.onRespond(proposal.id, false)}>拒绝</button>
        </div>
      )}
    </div>
  );
}
