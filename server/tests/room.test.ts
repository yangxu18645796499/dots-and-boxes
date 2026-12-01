/**
 * 房间阶段与终局记录单元测试。
 * 结构：构造内存 RoomState，验证等待、掷骰、进行中、终局、空缺席位分配和重置之间的状态转换。
 * 不包含连接身份与 Socket ack，这些由客户端 integration 脚本覆盖。
 */
import assert from "node:assert/strict";
import test from "node:test";
import { getAllEdges } from "../src/domain/board";
import {
  createRoomState,
  createUniqueRoomId,
  getVacantSymbol,
  hasActiveMoves,
  invalidatePendingProposal,
  reconcileRoomStatus,
  resetRoundState,
} from "../src/domain/room";

function roomWithTwoPlayers() {
  const room = createRoomState({
    roomId: "TEST02",
    boardRows: 2,
    boardCols: 2,
    playerId: "socket-a",
    playerName: "A",
    playerToken: "token-a",
  });
  room.players.push({
    id: "socket-b",
    name: "B",
    symbol: "B",
    token: "token-b",
    connected: true,
  });
  return room;
}

test("双方准备后进入掷骰，确定先手后进入对局", () => {
  const room = roomWithTwoPlayers();
  room.readyBySymbol = { A: true, B: true };
  reconcileRoomStatus(room);
  assert.equal(room.status, "rolling");

  room.diceRolls = { A: 6, B: 2 };
  room.starter = "A";
  reconcileRoomStatus(room);
  assert.equal(room.status, "playing");
  assert.equal(room.currentTurn, "A");
});

test("占满棋盘后记录一次终局，重置保留系列数据", () => {
  const room = roomWithTwoPlayers();
  for (const edge of getAllEdges(room.boardRows, room.boardCols)) {
    room.claimedEdges[edge] = "A";
  }
  room.claimedBoxes = { "0-0": "A", "0-1": "A", "1-0": "A", "1-1": "A" };
  room.scores = { A: 4, B: 0 };
  reconcileRoomStatus(room);
  reconcileRoomStatus(room);

  assert.equal(room.status, "finished");
  assert.equal(room.winner, "A");
  assert.equal(room.roundHistory.length, 1);
  assert.equal(room.seriesScore.A, 1);

  resetRoundState(room);
  assert.equal(room.status, "waiting");
  assert.equal(room.roundHistory.length, 1);
  assert.equal(room.seriesScore.A, 1);
});

test("A 离开后剩余 B 时，新加入玩家分配到空缺席位 A", () => {
  const room = roomWithTwoPlayers();
  assert.equal(getVacantSymbol(room), null);

  room.players = room.players.filter((player) => player.symbol !== "A");
  assert.equal(getVacantSymbol(room), "A");

  room.players = [];
  assert.equal(getVacantSymbol(room), "A");
});

test("对局中途断线进入暂停等待，重连后恢复进行中且局面不变", () => {
  const room = roomWithTwoPlayers();
  room.readyBySymbol = { A: true, B: true };
  room.diceRolls = { A: 5, B: 2 };
  room.starter = "A";
  room.currentTurn = "B";
  room.claimedEdges = { "h-0-0": "A" };
  reconcileRoomStatus(room);
  assert.equal(room.status, "playing");
  assert.equal(hasActiveMoves(room), true);

  room.players[1].connected = false;
  reconcileRoomStatus(room);
  assert.equal(room.status, "waiting");

  room.players[1].connected = true;
  reconcileRoomStatus(room);
  assert.equal(room.status, "playing");
  assert.equal(room.currentTurn, "B");
});

test("失效待处理提议与唯一房间号生成", () => {
  const room = roomWithTwoPlayers();
  room.boardProposal = { id: 1001, rows: 5, cols: 5, by: "A" };
  room.chatHistory.push({
    roomId: room.roomId,
    senderSymbol: "A",
    senderName: "A",
    message: "提议棋盘规格 5*5",
    timestamp: 1001,
    kind: "board-proposal",
    proposal: { id: 1001, rows: 5, cols: 5, status: "pending" },
  });

  invalidatePendingProposal(room);
  assert.equal(room.boardProposal, null);
  assert.equal(room.chatHistory[0].proposal?.status, "rejected");

  const rooms = new Map([[room.roomId, room]]);
  const uniqueId = createUniqueRoomId(rooms);
  assert.notEqual(uniqueId, room.roomId);
  assert.equal(uniqueId.length, 6);
});
