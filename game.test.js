import test from "node:test";
import assert from "node:assert/strict";
import { chart, target, award, travel } from "./game.js";

test("tracks increase density and introduce chords progressively", () => {
  const [a, b, c] = [0, 1, 2].map(chart);
  assert.ok(a.length < b.length && b.length < c.length);
  assert.deepEqual(new Set(a.map((n) => n.mask)), new Set([1, 2, 4]));
  assert.ok(b.some((n) => n.mask === (1 | 4)));
  assert.deepEqual(
    new Set(c.map((n) => n.mask)),
    new Set([1, 2, 4, 1 | 2, 1 | 4, 2 | 4]),
  );
});
test("every note can be targeted in order before impact", () => {
  for (const level of [0, 1, 2]) {
    const notes = chart(level);
    while (notes.length) {
      const note = notes[0];
      assert.equal(target(notes, note.lane, note.beat - 0.2), note);
      notes.shift();
    }
  }
});
test("only the nearest visible note in the selected lane is hittable", () => {
  const notes = chart(0),
    first = notes[0];
  assert.equal(target(notes, 0, first.beat - travel - 0.1), undefined);
  assert.equal(target(notes, 1, first.beat), undefined);
  assert.equal(target(notes, 0, first.beat), first);
  assert.notEqual(target(notes, 0, first.beat + 0.01), first);
  assert.equal(award(first, first.beat - 0.1, 0), 200);
  assert.equal(award(first, first.beat - 1, 0), 100);
});
