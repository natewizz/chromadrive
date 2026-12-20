import * as T from "three";
import { stages, phaseAt, keys } from "./game.js";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export const colors = [
  "",
  "#ffda20",
  "#ff2948",
  "#ff8422",
  "#2488ff",
  "#36ff97",
  "#c053ff",
];
const ctx = document.querySelector("#world").getContext("2d");
const sky = document.createElement("canvas"),
  g = sky.getContext("2d");
const canvas = document.querySelector("#gems");
const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
const renderer =
  context &&
  new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
const scene = new T.Scene(),
  camera = new T.OrthographicCamera();
camera.position.z = 500;
const bolt = new T.Shape();
[
  [-0.04, 0.62],
  [0.34, 0.62],
  [0.09, 0.14],
  [0.36, 0.14],
  [-0.26, -0.65],
  [-0.09, -0.08],
  [-0.36, -0.08],
].forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)));
bolt.closePath();
const geo = new T.ExtrudeGeometry(bolt, {
  depth: 0.08,
  bevelSize: 0.027,
  bevelThickness: 0.025,
  bevelSegments: 1,
});
const face = new T.ShapeGeometry(bolt),
  pool = [];
function gem(i, x, y, size, c, t) {
  if (!renderer) {
    const points = bolt
      .getPoints()
      .flatMap((v) => [x + v.x * size, y - v.y * size]);
    path(ctx, points, c, "white", 1);
    return;
  }
  if (!pool[i]) {
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial());
    const shine = new T.Mesh(face, new T.MeshBasicMaterial());
    shine.position.z = 0.11;
    mesh.add(shine);
    scene.add(mesh);
    pool.push(mesh);
  }
  const mesh = pool[i];
  mesh.visible = true;
  mesh.position.set(x, h - y, 0);
  mesh.scale.setScalar(size);
  mesh.rotation.y = Math.sin(t * 2 + i) * 0.42;
  mesh.material.color.set(c);
  mesh.children[0].material.color.set(c).lerp(new T.Color("white"), 0.32);
}
let w, h, ratio, road, theme, seed;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function path(p, points, fill, stroke, width = 1) {
  p.beginPath();
  for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
  if (fill) {
    p.closePath();
    p.fillStyle = fill;
    p.fill();
  }
  if (stroke) {
    p.strokeStyle = stroke;
    p.lineWidth = width;
    p.stroke();
  }
}
function gradient(p, y, end, ...stops) {
  const f = p.createLinearGradient(0, y, 0, end);
  stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s));
  return f;
}
function glow(p, x, y, r, c) {
  const f = p.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, c);
  f.addColorStop(1, c.slice(0, 7) + "00");
  p.fillStyle = f;
  p.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function resize(level) {
  theme = level;
  w = innerWidth;
  h = innerHeight;
  ratio = Math.min(devicePixelRatio, 2);
  road = Math.min(w * 0.52, h * 0.94);
  for (const p of [ctx, g]) {
    p.canvas.width = w * ratio;
    p.canvas.height = h * ratio;
    p.scale(ratio, ratio);
  }
  renderer?.setPixelRatio(ratio);
  renderer?.setSize(w, h, false);
  Object.assign(camera, {
    left: 0,
    right: w,
    top: h,
    bottom: 0,
    near: 1,
    far: 1000,
  });
  camera.updateProjectionMatrix();
  seed = 304 + level;
  const { accent, sky: skyColor } = stages[level];
  g.fillStyle = gradient(
    g,
    0,
    h * 0.55,
    "#050519",
    "#150d42",
    skyColor,
    accent,
  );
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 95; i++)
    glow(
      g,
      rand() * w,
      rand() * h * 0.5,
      h * (0.05 + rand() * 0.23),
      i % 2 ? "#4511c821" : "#0981fd12",
    );
  for (let i = 0; i < w * 0.68; i++) {
    const x = rand() * w,
      y = rand() * h * 0.49,
      r = rand() ** 5 * 1.5 + 0.35;
    g.fillStyle = `rgba(220,230,255,${0.3 + rand() * 0.7})`;
    g.fillRect(x, y, r, r);
    if (r > 1.77) {
      glow(g, x, y, 11, "#9ccfff88");
      g.fillRect(x - 4, y, 9, 1);
      g.fillRect(x, y - 5, 1, 11);
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = rand() * w,
      y = rand() * h * 0.41,
      l = rand() * w * 0.12;
    const f = g.createLinearGradient(x, y, x + l, y - l * 0.35);
    f.addColorStop(0, i % 2 ? "#ff81ee" : "#70eaff");
    f.addColorStop(1, "#9060ff00");
    path(g, [x, y, x + l, y - l * 0.35], null, f, 1.4);
  }
  const r = Math.min(0.135 * h, 0.205 * w),
    cy = 0.553 * h;
  glow(g, w / 2, cy, r * 2.7, accent + "ca");
  g.save();
  g.beginPath();
  g.arc(w / 2, cy, r, 0, 7);
  g.clip();
  g.fillStyle = gradient(g, cy - r, cy, "#ffef91", "#ff9356", accent);
  for (let i = 0; i < 13; i++)
    g.fillRect(
      w / 2 - r,
      cy - r + (r * i) / 12,
      2 * r,
      (r / 12) * (1 - i * 0.045),
    );
  g.restore();
  for (let row = 0; row < 3; row++) {
    let prev = 0;
    for (let x = -40; x < w + 50; ) {
      const dx = 15 + rand() * w * 0.037,
        dist = Math.abs(x / w - 0.5) * 2;
      const y =
        h * (0.56 + row * 0.026 - (0.07 + rand() * 0.19) * dist ** 0.75);
      const edge = [accent + "77", skyColor + "ee", accent + "99"][row];
      if (level === 6 || level === 3) {
        path(
          g,
          [
            x - dx,
            y + h * 0.24,
            x,
            y,
            x + dx,
            y + h * 0.24,
            x + dx,
            h,
            x - dx,
            h,
          ],
          ["#16274d", "#101133", "#080823"][row],
          edge,
          0.8,
        );
      } else if ([1, 4, 7].includes(level)) {
        g.fillStyle = "#101141";
        g.fillRect(x, y, dx, h);
        for (let j = y + 5; j < h * 0.6; j += 8)
          path(g, [x, j, x + dx * 0.6, j], null, edge, 2);
      } else {
        path(
          g,
          [x, prev, x + dx, y, x + dx, h, x, h],
          ["#612585", "#31155e", "#110f36"][row],
        );
        path(g, [x, prev, x + dx, y], null, edge, 1.4);
        path(
          g,
          [x, prev, x - dx * 0.8, h * 0.63, x + dx, y],
          row === 2 ? "#241353" : "#42136966",
          edge,
          0.55,
        );
      }
      prev = y;
      x += dx;
    }
  }
}
const Y = (d) => h * (0.551 + 0.449 * d),
  X = (n, d) => w / 2 + (n * road * (0.045 + 0.955 * d)) / 1.5;
function line(n, m, c, width) {
  path(ctx, [X(n, 0), Y(0), X(m, 1), h], null, c, width);
}
function ship(x, y, t) {
  const p = ctx,
    s = Math.min(w * 0.112, h * 0.083);
  p.save();
  p.translate(x, y);
  p.scale(s, s);
  glow(p, 0, 0.22, 1, "#12bcff80");
  p.shadowBlur = 14;
  p.shadowColor = "#00eaff";
  for (const side of [-1, 1]) {
    p.save();
    p.scale(side, 1);
    path(
      p,
      [0.14, 0.22, 0.24, 0.68 + Math.sin(t * 43) * 0.065, 0.34, 0.23],
      "#24eaff",
    );
    path(
      p,
      [
        0, -0.72, 0.28, -0.06, 0.74, 0.17, 0.9, -0.05, 0.97, 0.36, 0.35, 0.26,
        0.21, 0.36, 0, 0.27,
      ],
      "#2e2871",
      "#78edff",
      0.019,
    );
    p.shadowBlur = 0;
    path(p, [0, -0.72, 0.16, -0.24, 0.31, 0.25, 0, 0.14], "#ecfaff");
    path(p, [0.18, -0.19, 0.89, 0.27, 0.35, 0.16], "#909aff");
    path(p, [0.24, -0.08, 0.76, 0.2, 0.56, 0.16], "#fc38b8");
    path(p, [0.16, 0.19, 0.32, 0.2, 0.29, 0.31, 0.17, 0.3], "#98ffff");
    path(
      p,
      [0, -0.43, 0.093, -0.16, 0.106, 0.06, 0, -0.01],
      "#151748",
      "#30ddff",
      0.016,
    );
    path(p, [0.8, 0.12, 0.9, -0.05, 0.93, 0.23], "#ff39c4");
    p.restore();
  }
  p.restore();
}
function prism(p, t, beat, core, flash) {
  const phase = phaseAt(beat),
    c = flash
      ? "#ffffff"
      : core
        ? colors[core.mask]
        : ["#ff348e", "#27eeff", "#ff6941"][phase];
  const size = Math.min(w * 0.2, h * 0.122),
    y = h * 0.39 + Math.sin(t * 2) * size * 0.055;
  p.save();
  p.translate(w / 2, y);
  p.scale(size, size);
  glow(p, 0, 0, 1.8, c + "85");
  for (const side of [-1, 1]) {
    p.save();
    p.scale(side, 1);
    p.rotate(0.08 * Math.sin(t * 3));
    for (let i = 0; i < phase + 2; i++) {
      p.translate(0.15, 0.16);
      path(
        p,
        [0.21, -0.32, 1.57, -0.74, 1.1, -0.08, 0.42, 0.31],
        "#171332",
        c,
        0.018,
      );
      path(p, [0.32, -0.24, 1.42, -0.65, 0.92, -0.17], "#514080");
      path(p, [0.74, -0.08, 1.32, -0.5, 1.03, -0.12], c);
    }
    p.restore();
  }
  path(
    p,
    [0, -0.86, 0.73, -0.19, 0.43, 0.42, 0, 0.88, -0.43, 0.42, -0.73, -0.19],
    "#10082e",
    c,
    0.04,
  );
  for (let i = 0; i < 6; i++) {
    p.save();
    p.rotate((i * Math.PI) / 3 + t * 0.44);
    path(p, [-0.2, -0.48, 0, -0.62, 0.2, -0.48, 0, -0.35], "#4b3289", c, 0.018);
    p.restore();
  }
  glow(p, 0, 0, 0.7, c);
  const r = core ? 0.38 : 0.17;
  path(p, [0, -r, r, 0, 0, r, -r, 0], c, "#fff", 0.024);
  p.restore();
  return y;
}
export function draw(t, level, lane, notes, shot, damage, beat, flash) {
  if (w !== innerWidth || h !== innerHeight || theme !== level) resize(level);
  const p = ctx;
  p.drawImage(sky, 0, 0, w, h);
  const stage = stages[level],
    motion = !reducedMotion.matches;
  const clock = beat ?? t * 1.7;
  const pulse = motion ? (1 + Math.cos(clock * Math.PI * 2)) * 0.5 : 0;
  const accent = stage.boss
    ? ["#ff398f", "#38dfff", "#ff6333"][phaseAt(clock)]
    : stage.accent;
  if (motion) {
    p.save();
    p.globalAlpha = 0.14 + pulse * 0.09;
    for (const side of [-1, 1]) {
      const x = w * (0.5 + side * (0.24 + 0.14 * Math.sin(clock * 0.18)));
      path(
        p,
        [w * 0.5, h * 0.55, x - w * 0.07, 0, x + w * 0.07, 0],
        gradient(p, 0, h * 0.55, accent + "00", accent),
      );
    }
    p.restore();
  }
  const core = notes.find((n) => n.core);
  const coreY =
    stage.boss && beat !== null
      ? prism(p, motion ? t : 0, beat, core, flash)
      : Y(0);
  p.fillStyle = gradient(
    p,
    Y(0),
    h,
    "#361352",
    "#160d34",
    "#07051b",
    "#08061c",
  );
  p.fillRect(0, Y(0), w, h);
  for (let n = -22.5; n <= 22.5; n++) line(n, n, "#853ddc77", 1);
  for (let j = 0; j < 20; j++) {
    const d = (((j + (motion ? clock * 1.2 : 0) + 20) % 20) / 20) ** 3;
    path(
      p,
      [0, Y(d), w, Y(d)],
      null,
      `rgba(161,63,255,${0.64 - d * 0.65})`,
      1.2,
    );
  }
  path(
    p,
    [X(-1.5, 0), Y(0), X(1.5, 0), Y(0), X(1.5, 1), h, X(-1.5, 1), h],
    "#0b0828aa",
  );
  for (const n of [-1.5, -0.5, 0.5, 1.5]) {
    const c = Math.abs(n) > 1 ? accent : "#28c9ff";
    p.shadowColor = c;
    p.shadowBlur = 10 + pulse * 8;
    line(n, n, c, 3);
    line(n, n, "#fbfaff", 0.85);
    p.shadowBlur = 0;
    if (Math.abs(n) > 1) line(n * 1.08, n * 1.08, c, 1.5);
  }
  glow(
    p,
    w / 2,
    Y(0),
    Math.min(w * 0.32, h * 0.25) * (0.8 + pulse * 0.2),
    accent + "65",
  );
  pool.forEach((o) => (o.visible = false));
  notes
    .filter((n) => !n.core)
    .forEach(({ lane, mask, d }, i) => {
      const x = X(lane, d),
        y = Y(d),
        s = Math.min(road * 0.14, h * 0.102) * (0.19 + d),
        c = colors[mask];
      glow(p, x, y, s * 1.55, c + "91");
      p.shadowBlur = 10;
      p.shadowColor = c;
      for (const k of [-0.18, 0, 0.18])
        path(
          p,
          [
            X(lane, Math.max(0, d - 0.24)) + k * s * 0.4,
            Y(Math.max(0, d - 0.24)),
            x + k * s,
            y,
          ],
          null,
          c + "99",
          s * 0.046,
        );
      p.shadowBlur = 0;
      gem(i, x, y, s, c, t);
      if (mask & (mask - 1)) {
        p.textAlign = "center";
        p.font = "bold 14px sans-serif";
        p.fillStyle = "white";
        p.fillText(keys[mask], x, y + s * 0.72 + 10);
      }
    });
  if (shot) {
    const { lane, mask, d } = shot;
    p.shadowBlur = 20;
    p.shadowColor = colors[mask];
    const x = X(lane, d),
      y = shot.core ? coreY : Y(d);
    path(p, [X(lane, 0.62), Y(0.62), x, y], null, colors[mask], 8);
    p.shadowBlur = 0;
    glow(p, x, y, 65, colors[mask]);
    if (motion && shot.hit) {
      const r = 8 + Math.max(0, 155 - shot.until + performance.now()) * 0.35;
      for (let i = 0; i < 12; i++) {
        const dx = Math.cos((i * Math.PI) / 6) * r,
          dy = Math.sin((i * Math.PI) / 6) * r;
        path(
          p,
          [x + dx * 0.6, y + dy * 0.6, x + dx, y + dy],
          null,
          colors[mask],
          2,
        );
      }
    }
  }
  ship(X(lane, 0.62), Y(0.62), t);
  if (damage) {
    p.fillStyle = "#ff134538";
    p.fillRect(0, 0, w, h);
  }
  renderer?.render(scene, camera);
}
