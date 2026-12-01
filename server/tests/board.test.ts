/**
 * 纯棋盘规则单元测试。
 * 结构：验证边数量/标识，以及单盒/双盒补全后的认领、得分和额外行动依据。
 * 不启动 HTTP 或 Socket，失败时可直接定位到 domain/board.ts。
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  claimCompletedBoxes,
  getAllEdges,
  totalEdges,
} from "../src/domain/board";
import { createRoomState } from "../src/domain/room";

test("矩形棋盘生成完整且不重复的边集合", () => {
  const edges = getAllEdges(2, 3);
  assert.equal(edges.size, 17);
  assert.equal(edges.size, totalEdges(2, 3));
  assert(edges.has("h-2-2"));
  assert(edges.has("v-1-3"));
});

test("第四条边完成盒子时认领并计分", () => {
  const room = createRoomState({
    roomId: "TEST01",
    boardRows: 2,
    boardCols: 2,
    playerId: "socket-a",
    playerName: "A",
    playerToken: "token-a",
  });
  room.claimedEdges = {
    "h-0-0": "A",
    "h-1-0": "A",
    "v-0-0": "A",
    "v-0-1": "A",
  };

  assert.equal(claimCompletedBoxes(room, "A"), 1);
  assert.equal(room.claimedBoxes["0-0"], "A");
  assert.equal(room.scores.A, 1);
  assert.equal(claimCompletedBoxes(room, "A"), 0);
});

test("单条公共边可同时补全两个相邻盒子（Doublecross）并计 2 分", () => {
  const room = createRoomState({
    roomId: "TESTDB",
    boardRows: 1,
    boardCols: 2,
    playerId: "socket-a",
    playerName: "A",
    playerToken: "token-a",
  });
  room.claimedEdges = {
    "h-0-0": "A",
    "h-1-0": "B",
    "v-0-0": "A",
    "h-0-1": "B",
    "h-1-1": "A",
    "v-0-2": "B",
    "v-0-1": "A",
  };

  assert.equal(claimCompletedBoxes(room, "A"), 2);
  assert.equal(room.claimedBoxes["0-0"], "A");
  assert.equal(room.claimedBoxes["0-1"], "A");
  assert.equal(room.scores.A, 2);
  assert.equal(room.scores.B, 0);
});
