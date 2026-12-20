export const tracks = ["Sunset Pass", "Neon City", "Solar Rift"];
export const bpm = [100, 116, 132];
export const travel = 4;
export function chart(level) {
  const lanes = [0, -1, 0, 1, 1, 0, -1, -1, 0, 1, 0, -1, 0, 1, 0, 0];
  const palette = [
    [1, 2, 4, 1, 4, 2, 1, 4],
    [1, 4, 5, 2, 4, 1, 5, 2],
    [3, 1, 6, 4, 5, 2, 4, 1],
  ][level];
  const gaps = [
    [2, 2, 2, 2],
    [2, 1, 1, 2],
    [1, 1, 1.5, 0.5],
  ][level];
  const notes = [];
  for (let beat = 6, i = 0; beat <= 66; beat += gaps[i++ % 4]) {
    notes.push({ lane: lanes[i % 16], mask: palette[i % 8], beat });
  }
  return notes;
}
export function target(notes, lane, beat) {
  return notes.find(
    (n) => n.lane === lane && n.beat >= beat && n.beat <= beat + travel,
  );
}
export function award(note, beat, streak) {
  return (note.beat - beat <= 0.45 ? 200 : 100) + Math.min(streak, 20) * 5;
}
