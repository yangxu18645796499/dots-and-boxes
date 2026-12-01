/**
 * 房间入口与棋盘规格表单。
 *
 * 结构：入房后的常驻房间凭证卡（含一键复制房号与邀请链接）、昵称、棋盘规格（含快捷预设）与房间号加入表单。
 * 组件只负责表单展示和键盘交互；网络请求由父层传入的动作完成。
 */
import type { Dispatch, SetStateAction } from "react";
import { IconCheck, IconCopy, IconLink } from "../../components/Icons";
import type { PlayerSymbol, RoomState } from "../../types/game";

const PRESET_SPECS = ["3*3", "4*4", "5*5", "6*6"] as const;

type Props = {
  room: RoomState | null;
  playerSymbol: PlayerSymbol | null;
  playerName: string;
  setPlayerName: Dispatch<SetStateAction<string>>;
  boardSpec: string;
  setBoardSpec: Dispatch<SetStateAction<string>>;
  roomIdInput: string;
  setRoomIdInput: Dispatch<SetStateAction<string>>;
  hasActiveRoom: boolean;
  canProposeBoard: boolean;
  viewingHistory: boolean;
  rows: number;
  cols: number;
  copiedCode: boolean;
  copiedLink: boolean;
  onCopyRoom: () => void;
  onCopyInviteLink: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onProposeBoard: (overrideSpec?: string) => void;
};

export function LobbyPanel(props: Props) {
  const {
    room,
    playerSymbol,
    playerName,
    setPlayerName,
    boardSpec,
    setBoardSpec,
    roomIdInput,
    setRoomIdInput,
    hasActiveRoom,
    canProposeBoard,
    viewingHistory,
    rows,
    cols,
    copiedCode,
    copiedLink,
    onCopyRoom,
    onCopyInviteLink,
    onCreateRoom,
    onJoinRoom,
    onProposeBoard,
  } = props;

  const currentSpec = `${rows}*${cols}`;
  const specEditable = !viewingHistory && (!hasActiveRoom || canProposeBoard);

  return (
    <section className="rail-section" aria-label="房间与规格">
      <div className="section-head">
        <span className="section-index">01</span>
        <h2 className="section-title">房间会话</h2>
        <span className="section-meta">
          {hasActiveRoom && room ? `${room.players.length}/2 READY` : "LOBBY"}
        </span>
      </div>

      <div className="form-grid">
        {hasActiveRoom && room && (
          <div className="room-ticket" aria-label="当前房间凭证">
            <div className="room-ticket-head">
              <span className="room-ticket-label">当前房间号</span>
              <span className="field-code">ROOM CODE</span>
            </div>
            <div className="room-ticket-row">
              <span className="room-ticket-code" title="房间号">
                {room.roomId}
              </span>
              <div className="room-ticket-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${copiedCode ? "btn-primary" : "btn-secondary"}`}
                  onClick={onCopyRoom}
                  title="复制 6 位房间号"
                >
                  {copiedCode ? (
                    <IconCheck size={13} />
                  ) : (
                    <IconCopy size={13} />
                  )}
                  <span>{copiedCode ? "已复制" : "复制"}</span>
                </button>
                <button
                  type="button"
                  className={`icon-btn room-ticket-link-btn ${copiedLink ? "is-copied" : ""}`}
                  onClick={onCopyInviteLink}
                  title={copiedLink ? "已复制邀请链接" : "复制邀请链接"}
                  aria-label="复制邀请链接"
                >
                  {copiedLink ? (
                    <IconCheck size={14} />
                  ) : (
                    <IconLink size={14} />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="field-block">
          <label className="field-label" htmlFor="name">
            <span>玩家昵称</span>
            <span className="field-code">ID</span>
          </label>
          <input
            id="name"
            className="text-input"
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            placeholder="例如：Alice"
            maxLength={20}
            disabled={hasActiveRoom}
          />
        </div>

        <div
          key={room?.roomId ?? "lobby"}
          className={`field-block ${
            canProposeBoard && playerSymbol
              ? `spec-block-active spec-side-${playerSymbol.toLowerCase()}`
              : ""
          }`}
        >
          <label className="field-label" htmlFor="size">
            <span>棋盘规格</span>
            <span className="field-code">2–8 × 2–8</span>
          </label>
          <div className="input-action-row">
            <input
              id="size"
              className="text-input mono-input"
              value={
                hasActiveRoom
                  ? canProposeBoard
                    ? boardSpec
                    : currentSpec
                  : boardSpec
              }
              onChange={(event) => setBoardSpec(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) {
                  return;
                }
                event.preventDefault();
                if (!hasActiveRoom) {
                  onCreateRoom();
                } else if (canProposeBoard) {
                  onProposeBoard();
                }
                event.currentTarget.blur();
              }}
              placeholder={hasActiveRoom ? currentSpec : "4*4"}
              disabled={!specEditable}
            />
            {!hasActiveRoom ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={onCreateRoom}
              >
                创建房间
              </button>
            ) : canProposeBoard ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onProposeBoard()}
              >
                提议规格
              </button>
            ) : null}
          </div>

          {specEditable && (
            <div className="preset-row" role="group" aria-label="快捷棋盘规格">
              {PRESET_SPECS.map((preset) => {
                const isSelected = (boardSpec.trim() || currentSpec) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    className={`preset-chip ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      setBoardSpec(preset);
                      if (hasActiveRoom && canProposeBoard) {
                        onProposeBoard(preset);
                      }
                    }}
                  >
                    {preset.replace("*", "×")}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!hasActiveRoom && (
          <div className="field-block">
            <label className="field-label" htmlFor="room">
              <span>加入已有房间</span>
              <span className="field-code">CODE</span>
            </label>
            <div className="input-action-row">
              <input
                id="room"
                className="text-input mono-input"
                value={roomIdInput}
                onChange={(event) =>
                  setRoomIdInput(event.target.value.toUpperCase())
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    if (roomIdInput.trim()) {
                      onJoinRoom();
                    }
                    event.currentTarget.blur();
                  }
                }}
                placeholder="6 位房号"
                maxLength={8}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onJoinRoom}
              >
                加入
              </button>
            </div>
          </div>
        )}
      </div>

      {!hasActiveRoom && (
        <p className="field-note">
          创建房间时规格可留空（默认 4×4）；双方协商确认后方可准备开局。
        </p>
      )}
      {hasActiveRoom && !canProposeBoard && (
        <p className="field-note">
          当前对局规格已锁定，将在下一局准备阶段开放重新协商。
        </p>
      )}
    </section>
  );
}
