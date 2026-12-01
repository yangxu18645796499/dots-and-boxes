/**
 * 房间频道：聊天记录与棋盘规格提议卡片。
 *
 * 结构：标题和本端清空按钮、消息流、结构化提议回应（仅对方玩家可见）、极简统一边框输入区与快捷键注记。
 * 组件只管理输入展示，消息发送和服务端响应由父层动作完成。
 */
import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { IconSend, IconTrash } from "../../components/Icons";
import type { ChatMessage, PlayerSymbol } from "../../types/game";

type Props = {
  messages: ChatMessage[];
  playerSymbol: PlayerSymbol | null;
  isSpectator: boolean;
  hasActiveRoom: boolean;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  onClear: () => void;
  onSend: () => void;
  onRespondProposal: (proposalId: number, accept: boolean) => void;
};

function formatTime(timestamp: number): string {
  try {
    const date = new Date(timestamp);
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "";
  }
}

export function ChatPanel(props: Props) {
  const listElementRef = useRef<HTMLDivElement | null>(null);
  const inputElementRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const element = listElementRef.current;
    if (element) {
      element.scrollTop = element.scrollHeight;
    }
  }, [props.messages]);

  useEffect(() => {
    const element = inputElementRef.current;
    if (!element) {
      return;
    }
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 96)}px`;
  }, [props.input]);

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

  const canWrite =
    props.hasActiveRoom && !props.isSpectator && Boolean(props.playerSymbol);
  const hasClearable = props.messages.some(
    (message) =>
      !(
        message.kind === "board-proposal" &&
        message.proposal?.status === "pending"
      ),
  );

  return (
    <aside className="channel-rail" aria-label="房间频道">
      <div className="section-head channel-head">
        <span className="section-index">04</span>
        <h2 className="section-title">房间频道</h2>
        <div className="channel-head-right">
          <span className="section-meta">
            {String(props.messages.length).padStart(2, "0")} MSG
          </span>
          {props.hasActiveRoom && hasClearable && (
            <button
              type="button"
              className="icon-btn"
              onClick={props.onClear}
              title="清空本端聊天记录（不影响对方，待回应的规格提议将保留）"
              aria-label="清空本端聊天记录"
            >
              <IconTrash size={14} />
            </button>
          )}
        </div>
      </div>

      <div ref={listElementRef} className="chat-stream">
        {props.messages.length === 0 && (
          <div className="chat-empty">
            {props.hasActiveRoom
              ? "频道暂无消息，棋盘规格提议与对局沟通将显示于此。"
              : "加入房间后开启实时频道。"}
          </div>
        )}
        {props.messages.map((message, index) => (
          <div
            key={`${message.timestamp}-${index}`}
            className={`chat-entry entry-${message.senderSymbol.toLowerCase()}`}
          >
            <div className="chat-entry-head">
              <span
                className={`chat-side-tag tag-${message.senderSymbol.toLowerCase()}`}
              >
                {message.senderSymbol}
              </span>
              <span className="chat-author">{message.senderName}</span>
              <span className="chat-time">{formatTime(message.timestamp)}</span>
            </div>
            <ChatBody
              message={message}
              playerSymbol={props.playerSymbol}
              onRespond={props.onRespondProposal}
            />
          </div>
        ))}
      </div>

      <div className="chat-composer">
        <div className={`composer-box ${!canWrite ? "is-disabled" : ""}`}>
          <textarea
            ref={inputElementRef}
            className="chat-textarea"
            value={props.input}
            onChange={(event) => props.setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                return;
              }
              event.preventDefault();
              if (event.shiftKey || event.ctrlKey || event.altKey) {
                insertNewline();
              } else if (canWrite) {
                props.onSend();
              }
            }}
            placeholder={
              !props.hasActiveRoom
                ? "进入房间后可发言"
                : props.isSpectator
                  ? "旁观者只读"
                  : "输入消息…"
            }
            maxLength={200}
            rows={1}
            disabled={!canWrite}
          />
          <button
            type="button"
            className="composer-send-btn"
            onClick={props.onSend}
            disabled={!canWrite || !props.input.trim()}
            aria-label="发送消息"
            title="发送 (Enter)"
          >
            <IconSend size={15} />
          </button>
        </div>

        {canWrite && (
          <div className="composer-meta" aria-hidden="true">
            <span className="composer-keys">
              <kbd>Enter</kbd> 发送 · <kbd>Shift</kbd>+<kbd>Enter</kbd> 换行
            </span>
            {props.input.length > 0 && (
              <span className="composer-count">{props.input.length}/200</span>
            )}
          </div>
        )}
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
  if (props.message.kind !== "board-proposal" || !proposal) {
    return <p className="chat-text">{props.message.message}</p>;
  }
  const isPlayer = props.playerSymbol !== null;
  const mine = props.message.senderSymbol === props.playerSymbol;
  const canRespond = isPlayer && !mine && proposal.status === "pending";
  const isReuse = props.message.message.includes("沿用");

  return (
    <div className="proposal-box">
      <div className="proposal-head">
        <span className="proposal-label">
          {isReuse ? "REUSE PREVIOUS SPEC" : "BOARD SPEC PROPOSAL"}
        </span>
        <span className="proposal-size">
          {proposal.rows}×{proposal.cols}
        </span>
      </div>
      <div className={`proposal-status status-${proposal.status}`}>
        {proposal.status === "pending"
          ? !isPlayer
            ? "等待对局双方确认"
            : mine
              ? "等待对方回应…"
              : isReuse
                ? "对方提议沿用上一局规格，是否同意？"
                : "请确认是否接受该规格"
          : proposal.status === "accepted"
            ? "✓ 已同意，规格生效"
            : "× 已拒绝或已失效"}
      </div>
      {canRespond && (
        <div className="proposal-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => props.onRespond(proposal.id, true)}
          >
            同意
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => props.onRespond(proposal.id, false)}
          >
            拒绝
          </button>
        </div>
      )}
    </div>
  );
}
