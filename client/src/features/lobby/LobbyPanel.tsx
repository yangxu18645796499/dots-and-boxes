/**
 * 房间入口与棋盘规格表单。
 *
 * 结构：昵称、规格、房号三组输入，以及创建、加入、提议规格动作。
 * 组件只负责表单展示和键盘交互；网络请求由父层传入的动作完成。
 */
import type { Dispatch, SetStateAction } from 'react';
import type { PlayerSymbol, RoomState } from '../../types/game';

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
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onProposeBoard: () => void;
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
    onCreateRoom,
    onJoinRoom,
    onProposeBoard,
  } = props;

  return (
    <section className="side-section">
      <div className="side-title">房间</div>
      <div className="field-row">
        <label htmlFor="name">昵称</label>
        <input
          id="name"
          value={playerName}
          onChange={(event) => setPlayerName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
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
        key={room?.roomId ?? 'lobby'}
        className={`field-row ${
          canProposeBoard && playerSymbol ? `spec-row-active spec-${playerSymbol.toLowerCase()}` : ''
        }`}
      >
        <label htmlFor="size">规格</label>
        <input
          id="size"
          value={hasActiveRoom ? (canProposeBoard ? boardSpec : `${rows}*${cols}`) : boardSpec}
          onChange={(event) => setBoardSpec(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) {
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
          placeholder="m*n，如 4*5"
          disabled={viewingHistory || (hasActiveRoom && !canProposeBoard)}
        />
        {!hasActiveRoom ? (
          <button type="button" onClick={onCreateRoom}>创建房间</button>
        ) : canProposeBoard ? (
          <button type="button" onClick={onProposeBoard}>提议规格</button>
        ) : null}
      </div>

      <div className="field-row">
        <label htmlFor="room">房号</label>
        <input
          id="room"
          value={roomIdInput}
          onChange={(event) => setRoomIdInput(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (roomIdInput.trim() && !hasActiveRoom) {
                onJoinRoom();
              }
              event.currentTarget.blur();
            }
          }}
          placeholder="6 位房间号"
          disabled={hasActiveRoom}
        />
        <button type="button" onClick={onJoinRoom} disabled={hasActiveRoom}>加入房间</button>
      </div>
      {!hasActiveRoom && <p className="hint">创建可留空（默认 4*4）；m、n 取值 2 到 8。</p>}
      {hasActiveRoom && !canProposeBoard && <p className="hint">规格已锁定，下一局开始前可再协商。</p>}
    </section>
  );
}
