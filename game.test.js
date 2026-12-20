import test from "node:test";
import assert from "node:assert/strict";
import {
  chart,
  target,
  award,
  stages,
  depth,
  phaseAt,
  phaseFailed,
} from "./game.js";

test("campaign duration stays in range even for earliest boss victory", () => {
  const minutes = stages.reduce((sum, s) => sum + s.beats / s.bpm, 0);
  const boss = stages.at(-1);
  const earliest = chart(stages.length - 1).filter(
    (n) => n.core && phaseAt(n.beat) === 2,
  )[2];
  const shortest =
    minutes - (boss.beats - earliest.beat + earliest.travel) / boss.bpm;
  console.log(
    `Active play: ${shortest.toFixed(2)}–${minutes.toFixed(2)} minutes`,
  );
  assert.ok(shortest >= 10 && minutes <= 15);
});
test("each boss phase requires three successful counters out of five", () => {
  const boss = stages.at(-1);
  for (let i = 0; i < 3; i++) {
    const windows = chart(stages.length - 1).filter(
      (n) => n.core && phaseAt(n.beat) === i,
    );
    assert.equal(windows.length, 5);
    assert.ok(windows.every((n) => n.lane === 0 && n.travel === 4));
    assert.equal(phaseFailed(boss, 80 * (i + 1), 3 * i + 2), true);
    assert.equal(phaseFailed(boss, 80 * (i + 1), 3 * i + 3), false);
  }
});
test("speed changes never cause same-lane overtaking or impossible back-to-back jumps", () => {
  for (const level of stages.keys()) {
    const notes = chart(level),
      last = new Map();
    assert.ok(new Set(notes.map((n) => n.travel)).size > 2);
    for (const [i, n] of notes.entries()) {
      const prev = last.get(n.lane);
      assert.ok(n.beat <= stages[level].beats && n.beat >= n.travel);
      if (prev) assert.ok(n.beat - n.travel > prev.beat - prev.travel);
      if (i && n.beat - notes[i - 1].beat < 1.6)
        assert.ok(Math.abs(n.lane - notes[i - 1].lane) <= 1);
      assert.equal(depth(n, n.beat), 0.62);
      last.set(n.lane, n);
    }
  }
});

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
  for (const level of stages.keys()) {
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
  assert.equal(target(notes, 0, first.beat - first.travel - 0.1), undefined);
  assert.equal(target(notes, 1, first.beat), undefined);
  assert.equal(target(notes, 0, first.beat), first);
  assert.notEqual(target(notes, 0, first.beat + 0.01), first);
  assert.equal(award(first, first.beat - 0.1, 0), 200);
  assert.equal(award(first, first.beat - 1, 0), 100);
});
