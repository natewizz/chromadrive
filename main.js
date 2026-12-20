import "@fontsource/orbitron/900.css";
import "@fontsource/orbitron/800.css";
import "@fontsource/space-grotesk/600.css";
import "./style.css";
import { chart, award, target, bpm, tracks, travel } from "./game.js";
import { draw, colors } from "./scene.js";

const $ = (id) => document.querySelector(id);
const pad = (n) => String(n).padStart(6, "0");
const key = "chroma-drive.best";
let best = 0;
try {
  best = Number(localStorage.getItem(key)) || 0;
} catch {}
$("#record").textContent = pad(best);
$("#mix").innerHTML = [
  ["A+S Orange", 3],
  ["A+D Green", 5],
  ["S+D Violet", 6],
]
  .map(([text, c]) => `<span style="color:${colors[c]}">${text}</span>`)
  .join("");
let audio,
  master,
  muted = false,
  origin,
  step,
  beat = 0;
let mode = "menu",
  lane = 0,
  level = 0,
  notes = [],
  score,
  streak,
  lives,
  shot,
  damageUntil = 0,
  pending;
// Start audio synchronously from a user gesture, never gate gameplay on resume().
function unlockAudio() {
  if (muted) return;
  try {
    if (!audio || audio.state === "closed") {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = new Context();
      master = audio.createGain();
      master.connect(audio.destination);
    }
    master.gain.value = 0.76;
    if (audio.state !== "running") {
      audio.resume().catch(() => {});
      const pulse = audio.createBufferSource();
      pulse.buffer = audio.createBuffer(1, 1, audio.sampleRate);
      pulse.connect(master);
      pulse.start();
    }
  } catch (error) {
    console.warn("Audio unavailable; continuing without sound", error);
  }
}
function tone(
  freq,
  duration,
  volume,
  type = "square",
  time = audio?.currentTime,
  end = freq,
) {
  if (muted || audio?.state !== "running" || !master) return;
  const o = audio.createOscillator(),
    a = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, time);
  o.frequency.exponentialRampToValueAtTime(end, time + duration);
  a.gain.setValueAtTime(0.0001, time);
  a.gain.linearRampToValueAtTime(volume, time + 0.005);
  a.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  o.connect(a).connect(master);
  o.start(time);
  o.stop(time + duration);
}
function music() {
  if (muted || audio?.state !== "running") return;
  // Drop elapsed notes after interruptions instead of playing a backlog.
  step = Math.max(step, Math.floor(beat * 2));
  while (step / 2 < beat + 0.3) {
    const time = audio.currentTime + Math.max(0, ((step / 2 - beat) * 60) / bpm[level]);
    const bass =
      [110, 87.31, 130.81, 98][Math.floor(step / 8) % 4] *
      [1, 1.125, 1.25][level];
    if (step % 2 === 0) {
      tone(145, 0.22, 0.25, "sine", time, 40);
      tone(bass, 0.27, 0.09, "triangle", time);
    } else tone(4300, 0.046, 0.014, "square", time, 1800);
    tone(
      bass * [2, 3, 4, 3, 6, 4, 3, 4][step % 8],
      0.16,
      0.027,
      "square",
      time,
    );
    step++;
  }
}
function hud() {
  if (score > best) {
    best = score;
    $("#record").textContent = pad(best);
    try {
      localStorage.setItem(key, String(best));
    } catch {}
  }
  $("#points").textContent = pad(score);
  $("#lives").textContent = "♥".repeat(lives) + "♡".repeat(3 - lives);
  $("#stage").textContent = `0${level + 1} / ${tracks[level].toUpperCase()}`;
}
function show(state, title = "", subtitle = "", action = "") {
  mode = state;
  pending = null;
  shot = null;
  $("#logo").hidden = state !== "menu";
  $("#launch").hidden = state === "play";
  $("#message").hidden = !title;
  $("#message").innerHTML = `${title}<span>${subtitle}</span>`;
  $("#start span").textContent = action;
  $("#pause").hidden = state !== "play";
  $("#help").hidden = state === "play";
  $("#hud").hidden = false;
  $("#stage").hidden = state !== "play";
  $("#feedback").textContent = "";
}
function start() {
  unlockAudio();
  if (mode === "paused") {
    origin = performance.now() - (beat * 60000) / bpm[level];
    show("play");
    return;
  }
  if (mode === "next") level++;
  else {
    level = 0;
    score = 0;
    lives = 3;
  }
  notes = chart(level);
  lane = streak = step = beat = 0;
  origin = performance.now() + 100;
  show("play");
  hud();
}
function pause() {
  if (mode === "play") {
    if (audio?.state === "running") audio.suspend().catch(() => {});
    show("paused", "PAUSED", tracks[level], "RESUME");
  }
}
function finish() {
  const next = lives && level < 2;
  show(
    next ? "next" : "over",
    !lives ? "GAME OVER" : next ? "TRACK CLEAR" : "DRIVE COMPLETE",
    `Score ${pad(score)}${next ? " · " + tracks[level + 1] + (level ? " · All mixes" : " · Green = A + D") : ""}`,
    next ? "NEXT TRACK" : "PLAY AGAIN",
  );
}
let feedbackUntil = 0;
function feedback(text, c) {
  $("#feedback").textContent = text;
  $("#feedback").style.color = c;
  feedbackUntil = performance.now() + 550;
}
const depth = (n) => 0.62 * (1 - (n.beat - beat) / travel) ** 1.55;
function fire(mask) {
  const n = target(notes, lane, beat),
    now = performance.now();
  if (n && n.mask !== mask && n.mask & mask) {
    if (pending && pending.note === n && pending.until >= now)
      mask |= pending.mask;
    if (mask !== n.mask) {
      pending = { note: n, mask, until: now + 145 };
      return;
    }
  }
  pending = null;
  shot = { lane, mask, d: n ? depth(n) : 0, until: now + 115 };
  if (!n || n.mask !== mask) {
    streak = 0;
    tone(160, 0.12, 0.06, "sawtooth", undefined, 60);
    return;
  }
  const points = award(n, beat, streak++);
  score += points;
  notes.splice(notes.indexOf(n), 1);
  hud();
  feedback(
    `${n.beat - beat <= 0.45 ? "PERFECT" : "HIT"} +${points}  ×${streak}`,
    colors[mask],
  );
  tone(380 + mask * 60, 0.19, 0.09, "square", undefined, 1100);
}
function input(k) {
  if ($("dialog").open) return;
  if (k === " ") {
    if (mode === "play") pause();
    else start();
    return;
  }
  if (k === "Escape") {
    if (mode === "paused") start();
    else pause();
    return;
  }
  if (mode !== "play") return;
  if (k.startsWith("Arrow")) {
    lane = Math.max(-1, Math.min(1, lane + (k === "ArrowLeft" ? -1 : 1)));
    pending = null;
    tone(290, 0.06, 0.04, "triangle", undefined, 600);
  } else fire({ a: 1, s: 2, d: 4 }[k]);
}
for (const button of document.querySelectorAll("[data-key]")) {
  button.onpointerdown = (e) => {
    e.preventDefault();
    input(button.dataset.key);
  };
}
window.onkeydown = (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (
    !["a", "s", "d", "ArrowLeft", "ArrowRight", " ", "Escape"].includes(k) ||
    $("dialog").open
  )
    return;
  e.preventDefault();
  if (!e.repeat) {
    input(k);
    $(`[data-key="${k}"]`)?.classList.add("pressed");
  }
};
window.onkeyup = (e) =>
  $(
    `[data-key="${CSS.escape(e.key.length === 1 ? e.key.toLowerCase() : e.key)}"]`,
  )?.classList.remove("pressed");
window.onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
$("#start").onclick = start;
$("#pause").onclick = pause;
$("#help").onclick = () => $("dialog").showModal();
$("#close").onclick = () => $("dialog").close();
$("#sound").onclick = () => {
  muted = !muted;
  $("#sound").classList.toggle("off", muted);
  if (!muted) unlockAudio();
  else if (master) master.gain.value = 0;
};
window.addEventListener("touchend", () => {
  if (mode === "play" && audio?.state !== "running") unlockAudio();
}, { passive: true });
function frame(now) {
  if (mode === "play") {
    beat = ((now - origin) * bpm[level]) / 60000;
    music();
    while (lives && notes.length && beat > notes[0].beat) {
      notes.shift();
      lives--;
      streak = 0;
      damageUntil = now + 170;
      hud();
      feedback("MISS", "#ff496c");
      tone(170, 0.32, 0.12, "sawtooth", undefined, 36);
    }
    if (!lives || (!notes.length && beat >= 66)) finish();
  }
  if (now > feedbackUntil) $("#feedback").textContent = "";
  const visible =
    mode === "play" || mode === "paused"
      ? notes
          .filter((n) => n.beat <= beat + travel)
          .map((n) => ({ ...n, d: depth(n) }))
      : [
          { lane: -1, mask: 1, d: 0.54 },
          { lane: 1, mask: 4, d: 0.47 },
          { lane: -1, mask: 2, d: 0.32 },
          { lane: 1, mask: 1, d: 0.26 },
        ];
  draw(
    now / 1000,
    level,
    lane,
    visible,
    shot?.until > now ? shot : null,
    now < damageUntil,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
