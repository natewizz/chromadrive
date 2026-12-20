import "@fontsource/orbitron/900.css";
import "@fontsource/orbitron/800.css";
import "@fontsource/space-grotesk/600.css";
import "./style.css";
import {
  chart,
  award,
  target,
  bpm,
  tracks,
  stages,
  depth,
  visibleAt,
  keys,
  phaseAt,
  phaseFailed,
  coreHits,
} from "./game.js";
let checkpoint = 0,
  hits = 0,
  repairs = 0,
  coreFlash = 0,
  stageHits = 0,
  totalNotes = 0;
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
    const time =
      audio.currentTime + Math.max(0, ((step / 2 - beat) * 60) / bpm[level]);
    const s = stages[level],
      bar = Math.floor(step / 32),
      tick = step % 8;
    const phase = s.boss ? phaseAt(step / 2) : 0;
    const root =
      s.root * 2 ** ((s.chords[Math.floor(step / 8) % 4] + phase * 2) / 12);
    const seconds = 60 / s.bpm;
    const bridge = !s.boss && bar === 4;
    if (!bridge && (step % 2 === 0 || (phase === 2 && tick === 7))) {
      tone(158, 0.22, 0.24, "sine", time, 40);
      tone(
        root * (tick === 6 ? 2 : 1),
        seconds * 0.78,
        0.105,
        "triangle",
        time,
      );
    }
    if (tick === 2 || tick === 6) tone(340, 0.11, 0.045, "sawtooth", time, 58);
    if (step % 2 && !bridge) tone(4800, 0.052, 0.016, "square", time, 1500);
    if (tick === 0) {
      for (const interval of [0, 3, 7])
        tone(
          root * 2 ** (1 + interval / 12),
          seconds * 3.9,
          0.036,
          "sine",
          time,
        );
    }
    const lead = s.melody[(tick + (bar % 3) * 2) % 8];
    const wave = ["triangle", "square", "sawtooth", "sine"][level % 4];
    if (!bridge || tick % 2 === 0)
      tone(
        root * 2 ** (1 + lead / 12),
        seconds * (bridge ? 1.8 : 0.64),
        wave === "sine" ? 0.075 : 0.038,
        wave,
        time,
      );
    if ((bar >= 6 || phase > 0) && tick % 2)
      tone(
        root * 2 ** (2 + lead / 12),
        0.12,
        0.021,
        "triangle",
        time + seconds * 0.25,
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
  $("#track").textContent =
    `${String(level + 1).padStart(2, "0")} / ${tracks[level].toUpperCase()}`;
  $("#stage").style.setProperty("--accent", stages[level].accent);
  $("#repair").textContent = lives < 3 ? `REPAIR ${repairs}/10` : "";
}
let lastCue = "";
function progress() {
  const s = stages[level],
    phase = phaseAt(beat);
  const core = notes.find((n) => n.core && visibleAt(n, beat));
  const remaining = (phase + 1) * coreHits - hits;
  const cue = core
    ? `CENTER · ${keys[core.mask]} / ${remaining ? "FIRE AT CORE" : "BONUS"}`
    : s.boss
      ? `PHASE ${phase + 1}/3 · ${remaining ? `CORE ${remaining} HP` : "SURVIVE"}`
      : `${s.bpm} BPM  ·  ${Math.ceil(((s.beats - beat) * 60) / s.bpm)}s`;
  if (cue !== lastCue) {
    $("#cue").textContent = cue;
    lastCue = cue;
  }
  $("#meter").style.transform =
    `scaleX(${s.boss ? 1 - hits / (coreHits * 3) : Math.max(0, beat / s.beats)})`;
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
  if (mode === "next") {
    level++;
    checkpoint = score;
  } else if (mode !== "retry") {
    level = checkpoint = 0;
  }
  score = checkpoint;
  lives = 3;
  hits = repairs = stageHits = coreFlash = 0;
  notes = chart(level);
  totalNotes = notes.length;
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
  const failed = !lives || phaseFailed(stages[level], beat, hits);
  const next = stages[level + 1];
  const summary = `${stageHits}/${totalNotes - notes.length} hits · Score ${pad(score)}`;
  if (failed) {
    show(
      "retry",
      lives ? "CORE ESCAPED" : "SHIP DOWN",
      `${summary}<br>Retry ${tracks[level]} with three hearts`,
      "RETRY STAGE",
    );
    return;
  }
  [0, 4, 7, 12].forEach((key, i) =>
    tone(
      330 * 2 ** (key / 12),
      0.4,
      0.085,
      "triangle",
      (audio?.currentTime ?? 0) + i * 0.12,
    ),
  );
  const hint =
    level === 0
      ? "Green = A+D"
      : level === 1
        ? "Orange = A+S · Violet = S+D"
        : next?.boss
          ? "Shoot the center core 3 times per phase"
          : `${next?.bpm} BPM`;
  show(
    next ? "next" : "over",
    next ? "STAGE CLEAR" : "PRISM DESTROYED",
    next
      ? `${summary}<br>Next: ${next.name} · ${hint}`
      : `All 10 stages clear<br>${summary}`,
    next?.boss ? "FACE BOSS" : next ? "NEXT STAGE" : "PLAY AGAIN",
  );
}
let feedbackUntil = 0;
function feedback(text, c) {
  $("#feedback").textContent = text;
  $("#feedback").style.color = c;
  feedbackUntil = performance.now() + 550;
}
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
  shot = {
    lane,
    mask,
    core: n?.core,
    d: n && !n.core ? depth(n, beat) : 0,
    until: now + 155,
  };
  if (!n || n.mask !== mask) {
    streak = 0;
    tone(160, 0.12, 0.06, "sawtooth", undefined, 60);
    return;
  }
  const points = award(n, beat, streak++);
  score += points;
  stageHits++;
  shot.hit = true;
  if (n.core) {
    hits = Math.min(hits + 1, (phaseAt(beat) + 1) * coreHits);
    coreFlash = now + 280;
    tone(240, 0.35, 0.16, "sawtooth", undefined, 42);
  }
  const repaired = lives < 3 && ++repairs === 10;
  if (repaired) {
    lives++;
    repairs = 0;
  }
  notes.splice(notes.indexOf(n), 1);
  hud();
  feedback(
    `${repaired ? "REPAIRED" : n.core ? "CORE HIT" : n.beat - beat <= 0.45 ? "PERFECT" : "HIT"} +${points}  ×${streak}`,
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
window.addEventListener(
  "touchend",
  () => {
    if (mode === "play" && audio?.state !== "running") unlockAudio();
  },
  { passive: true },
);
function frame(now) {
  if (mode === "play") {
    beat = ((now - origin) * bpm[level]) / 60000;
    music();
    while (lives && notes.length && beat > notes[0].beat) {
      const missed = notes.shift();
      if (missed.core) continue;
      lives--;
      streak = 0;
      damageUntil = now + 170;
      hud();
      feedback("MISS", "#ff496c");
      tone(170, 0.32, 0.12, "sawtooth", undefined, 36);
    }
    progress();
    if (
      !lives ||
      phaseFailed(stages[level], beat, hits) ||
      beat >= stages[level].beats ||
      hits === 3 * coreHits
    )
      finish();
  }
  if (now > feedbackUntil) $("#feedback").textContent = "";
  const visible =
    mode === "play" || mode === "paused"
      ? notes
          .filter((n) => visibleAt(n, beat))
          .map((n) => ({ ...n, d: depth(n, beat) }))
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
    mode === "play" || mode === "paused" ? beat : null,
    coreFlash > now,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
