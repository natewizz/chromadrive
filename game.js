// Each sixteen-beat phrase has its own attack rhythm. Numbers are impact offsets.
export const stages = [
  // title, tempo, horizon, sky, root (Hz), chord progression, lead motif, rhythm
  [
    "Sunset Pass",
    100,
    "#ff398f",
    "#4d1b85",
    110,
    [0, -4, 3, -2],
    [0, 7, 12, 15, 7, 10, 3, 7],
    [0, 2, 4, 6, 8, 10, 12],
  ],
  [
    "Neon City",
    108,
    "#21f7dc",
    "#123f78",
    123,
    [0, 3, -2, -5],
    [12, 7, 0, 10, 7, 15, 12, 3],
    [0, 2, 3.5, 5, 7, 9, 10.5, 12],
  ],
  [
    "Solar Rift",
    114,
    "#ff663e",
    "#922448",
    98,
    [0, -2, -4, 3],
    [0, 3, 7, 10, 15, 12, 10, 7],
    [0, 1, 3, 5, 6, 8, 9, 11, 12],
  ],
  [
    "Glacier Run",
    118,
    "#70eaff",
    "#285ab5",
    147,
    [0, -5, -2, -4],
    [19, 15, 12, 7, 10, 7, 3, 7],
    [0, 2, 3, 4, 6, 7.5, 9, 10, 12],
  ],
  [
    "Violet Circuit",
    124,
    "#df74ff",
    "#522ba6",
    104,
    [0, 5, 3, 7],
    [7, 0, 12, 3, 15, 7, 10, 3],
    [0, 1.5, 3, 4, 5, 7, 8, 9.5, 11, 12],
  ],
  [
    "Ember Vault",
    128,
    "#ffaf32",
    "#8d291b",
    87,
    [0, 3, 5, -2],
    [0, 0, 7, 3, 12, 10, 7, 5],
    [0, 1, 2, 4, 5, 6, 8, 9, 10, 12],
  ],
  [
    "Ion Storm",
    132,
    "#62ffac",
    "#0d575d",
    131,
    [0, -2, 3, 5],
    [12, 10, 7, 0, 3, 15, 7, 10],
    [0, 1, 2.5, 4, 5, 6, 7.5, 9, 10, 11, 12],
  ],
  [
    "Midnight Grid",
    136,
    "#698aff",
    "#242181",
    116,
    [0, -5, 3, -2],
    [0, 12, 3, 15, 7, 19, 10, 7],
    [0, 1, 2, 3, 4.5, 6, 7, 8, 9.5, 11, 12],
  ],
  [
    "Red Shift",
    140,
    "#ff334a",
    "#911244",
    92,
    [0, 1, -4, -2],
    [12, 7, 12, 15, 10, 3, 7, 0],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12],
  ],
  [
    "The Prism",
    144,
    "#ff287f",
    "#491156",
    82,
    [0, 1, 3, -2],
    [0, 12, 7, 15, 3, 10, 7, 12],
    [0, 1.5, 3, 4.5, 6, 7],
  ],
].map(([name, bpm, accent, sky, root, chords, melody, rhythm], index) => ({
  name,
  bpm,
  accent,
  sky,
  root,
  chords,
  melody,
  rhythm,
  beats: index === 9 ? 240 : 144,
  boss: index === 9,
}));

export const tracks = stages.map((s) => s.name);
export const bpm = stages.map((s) => s.bpm);
export const phaseLength = 80;
export const coreHits = 3;
export const keys = ["", "A", "S", "A+S", "D", "A+D", "S+D"];
export const phaseAt = (beat) =>
  Math.max(0, Math.min(2, Math.floor(beat / phaseLength)));
export const visibleAt = (note, beat) =>
  beat >= note.beat - note.travel && beat <= note.beat;
export const depth = (note, beat) =>
  0.62 * Math.max(0, 1 - (note.beat - beat) / note.travel) ** 1.55;
const routes = [
  [0, -1, 0, 1, 1, 0, -1, -1],
  [1, 0, -1, 0, 1, 0, 0, -1],
  [0, 0, 1, 0, -1, -1, 0, 1],
  [-1, 0, 1, 1, 0, -1, 0, 0],
];
const attacks = [1, 2, 4, 1, 4, 2, 1, 4, 2, 4, 1, 2, 4, 2, 1, 4];
export function chart(level) {
  const stage = stages[level],
    notes = [];
  const last = [null, null, null];
  function add(lane, mask, beat, travel, core = false) {
    // A trailing bolt must never overtake the next target in its lane.
    const prev = last[lane + 1];
    if (prev) travel = Math.min(travel, prev.travel + beat - prev.beat - 0.5);
    const note = { lane, mask, beat, travel, core };
    notes.push(note);
    last[lane + 1] = note;
  }
  for (let bar = 0; bar < stage.beats / 16; bar++) {
    const phase = phaseAt(bar * 16);
    const rhythm = stage.boss
      ? [stage.rhythm, [0, 1, 2, 3.5, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]][phase]
      : stage.rhythm;
    const route = routes[(bar + level) % routes.length];
    rhythm.forEach((offset, i) => {
      const beat = bar * 16 + offset + (stage.boss ? 4 : 3.5);
      const index = notes.length;
      let mask = attacks[(index + bar * 3) % attacks.length];
      if (level && (index + 1) % (level < 3 ? 7 : level < 6 ? 5 : 4) === 0) {
        const mixes = level === 1 ? [5] : [5, 3, 6];
        mask = mixes[(bar + i + Math.floor(index / 4)) % mixes.length];
      }
      let lane = route[(i + Math.floor(bar / 2)) % 8];
      const prev = notes.at(-1);
      if (prev && beat - prev.beat < 1.6 && Math.abs(lane - prev.lane) > 1)
        lane = 0;
      const speed = [0, 0.4, -0.4, 0.2, -0.6, 0.5][(index + bar) % 6];
      const travel =
        3.5 + speed + level * 0.035 - (stage.boss ? phase * 0.25 : 0);
      add(
        lane,
        mask,
        beat,
        Math.min(beat - bar * 16 + (bar && !stage.boss ? 1 : 0), travel),
      );
    });
    // Each volley leaves a clear window for a direct counterattack.
    if (stage.boss)
      add(
        0,
        [
          [1, 2, 4, 2, 1],
          [5, 4, 3, 1, 6],
          [6, 3, 5, 6, 3],
        ][phase][bar % 5],
        bar * 16 + 15.5,
        4,
        true,
      );
  }
  return notes;
}
export function target(notes, lane, beat) {
  return notes.find((n) => n.lane === lane && visibleAt(n, beat));
}
export function award(note, beat, streak) {
  return (
    (note.core ? 500 : note.beat - beat <= 0.45 ? 200 : 100) +
    Math.min(streak, 20) * 5
  );
}
export function phaseFailed(stage, beat, hits) {
  return (
    stage.boss && hits < Math.min(3, Math.floor(beat / phaseLength)) * coreHits
  );
}
