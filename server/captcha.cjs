const crypto = require("node:crypto");
function createGame() {
  return { type: "wafer-jigsaw", duration: 350, nonce: crypto.randomBytes(12).toString("hex"), width: 320, height: 176, piece: 46, target: crypto.randomInt(151, 246), row: crypto.randomInt(44, 91), teeth: crypto.randomInt(2, 5), depth: crypto.randomInt(7, 13), flip: crypto.randomInt(0, 2), flavor: crypto.randomInt(0, 3), seed: crypto.randomInt(1, 1e5), tolerance: 4 };
}
function solved(game, answer) {
  if (game?.type !== "wafer-jigsaw" || typeof answer !== "string") return false;
  const [nonce, raw, ...extra] = answer.split(":");
  if (extra.length || nonce !== game.nonce || !/^\d{1,3}$/.test(raw)) return false;
  return Math.abs(Number(raw) - game.target) <= game.tolerance;
}
module.exports = { createGame, solved };
