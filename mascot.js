/*
 * The Defocus mascot on a web page. It draws the same shapes and moves as the
 * app, on a canvas.
 *
 *   <div class="mascot" data-mood="waving" data-stage="flower" data-wear="scarf"></div>
 *
 * Change the data attributes to change how it feels, what grows on its head and
 * what it wears. It moves only while it is on screen, and holds still for people
 * who asked for less motion or pressed the pause button at the top of the page.
 */
import {
  ARM, BLUSH, BODY_FILLS, BOOK, BROWS, BUBBLE, BURST, CHEER_MARKS, DROOPING_STEM, EYES,
  FACE_PLATE, FISTS, GROUND_SHADOW, HEART, LEAVES, MOODS, MOUTHS, PLANTS, SITTING_FOOT,
  SMALL_GASP, STEM, TEAR, WALKING_FOOT, WEAR_ART, advance, bodyPath, byShape, pagePath, startPlayer,
} from "./mascot-art.js";

/** The element is as high as this many mascot units, and the feet stand on GROUND. */
const FRAME = 380;
const GROUND = 365;
/** What the canvas shows around the feet, so that jumps, hats and raised arms fit. */
const REACH = { x: 250, above: 640, below: 45 };
const FRAMES_PER_MS = 0.06;
const LONGEST_STEP_MS = 50;
const LOOKS_AROUND = new Set(["idle", "waving", "hopeful", "determined"]);

const stillness = matchMedia("(prefers-reduced-motion: reduce)");
const ruler = document.createElementNS("http://www.w3.org/2000/svg", "path");

function measure(path) {
  if (!ruler.isConnected) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
    svg.append(ruler);
    document.body.append(svg);
  }
  ruler.setAttribute("d", path);
  const { x, y, width, height } = ruler.getBBox();
  return [x, y, width, height];
}

/* ---- Shapes ---- */

const withOpacity = (hex, opacity = 1) => {
  const long = hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(long.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${opacity})`;
};

/** Shades are measured in shares of the box around a shape. A fill is painted inside that box. */
function gradient(ctx, shade, [x, y, width, height] = [0, 0, 1, 1]) {
  const paint = "from" in shade
    ? ctx.createLinearGradient(
        x + shade.from[0] * width, y + shade.from[1] * height,
        x + shade.to[0] * width, y + shade.to[1] * height,
      )
    : ctx.createRadialGradient(...shade.middle, 0, ...shade.middle, shade.radius);
  for (const [offset, color, opacity] of shade.stops) paint.addColorStop(offset, withOpacity(color, opacity));
  return paint;
}

function boxed(path, [x, y, width, height]) {
  const unit = new Path2D();
  unit.addPath(path, new DOMMatrix([1 / width, 0, 0, 1 / height, -x / width, -y / height]));
  return unit;
}

const prepared = new WeakMap();
function prepare(ctx, figure) {
  let ready = prepared.get(figure);
  if (ready) return ready;
  const path = figure.path ? new Path2D(figure.path) : new Path2D();
  let box;
  if (figure.path) box = measure(figure.path);
  else if (figure.oval) {
    const [x, y, rx, ry] = figure.oval;
    path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    box = [x - rx, y - ry, rx * 2, ry * 2];
  } else {
    const [x, y, width, height, radius] = figure.box;
    path.roundRect(x, y, width, height, radius);
    box = [x, y, width, height];
  }
  ready = { path, box };
  if (figure.fill && typeof figure.fill !== "string") {
    ready.unit = boxed(path, box);
    ready.fill = gradient(ctx, figure.fill);
  }
  if (figure.stroke) {
    ready.stroke = typeof figure.stroke === "string" ? figure.stroke : gradient(ctx, figure.stroke, box);
  }
  prepared.set(figure, ready);
  return ready;
}

function drawFigure(ctx, figure) {
  const { path, box, unit, fill, stroke } = prepare(ctx, figure);
  const alpha = ctx.globalAlpha;
  if (figure.fill) {
    ctx.globalAlpha = alpha * (figure.fillOpacity ?? 1);
    if (unit) {
      ctx.save();
      ctx.transform(box[2], 0, 0, box[3], box[0], box[1]);
      ctx.fillStyle = fill;
      ctx.fill(unit);
      ctx.restore();
    } else {
      ctx.fillStyle = figure.fill;
      ctx.fill(path);
    }
  }
  if (figure.stroke) {
    ctx.globalAlpha = alpha * (figure.strokeOpacity ?? 1);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = figure.strokeWidth ?? 1;
    ctx.lineCap = figure.hasFlatEnds ? "butt" : "round";
    ctx.lineJoin = "round";
    ctx.stroke(path);
  }
  ctx.globalAlpha = alpha;
}

function draw(ctx, shapes) {
  for (const shape of shapes) {
    if (!shape.shapes) {
      drawFigure(ctx, shape);
      continue;
    }
    const { x = 0, y = 0, degrees = 0, scaleX = 1, scaleY = 1 } = shape.place;
    put(ctx, [x, y, (degrees * Math.PI) / 180, scaleX, scaleY], () => draw(ctx, shape.shapes));
  }
}

/** Draws something moved, turned and scaled around its own middle. */
function put(ctx, [x, y, turn = 0, scaleX = 1, scaleY = scaleX], inside, opacity = 1) {
  if (opacity <= 0 || scaleX === 0) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  ctx.translate(x, y);
  if (turn) ctx.rotate(turn);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  inside();
  ctx.restore();
}

/* ---- The mascot ---- */

const clamp = (value, from, to) => Math.max(from, Math.min(to, value));

function drawMascot(ctx, p, mood, stage, wear) {
  const worn = wear ? WEAR_ART[wear] : null;
  const wornOn = (spot) => worn?.spot === spot && draw(ctx, worn.shapes);

  put(ctx, [p.shadowX, 1, 0, p.shadowScale * p.hopShadow, 1], () => draw(ctx, GROUND_SHADOW), p.shadowOpacity);
  put(ctx, [0, p.hopY, p.hopRotate, p.squashX, p.squashY], () => {
    put(ctx, [p.bodyX, p.bodyY, p.bodyRotate, p.bodyScaleX, p.bodyScaleY], () => {
      drawBody(ctx, p);
      const top = [byShape(p.shape, 0, 0, -13), byShape(p.shape, -279, -255, -188), p.sproutSway];
      put(ctx, top, () => put(ctx, [0, -(worn?.lift ?? 0)], () => drawPlant(ctx, p, stage)));
      drawFace(ctx, p, wornOn);
      put(ctx, top, () => wornOn("head"));
      drawSittingFeet(ctx, p);
      drawProps(ctx, p, mood);
      put(ctx, [p.leftArmX, p.leftArmY + p.leftArmLift, p.leftArmRotate, p.leftArmScaleX, p.leftArmScaleY], () => draw(ctx, ARM));
      put(ctx, [p.rightArmX, p.rightArmY + p.rightArmLift, p.rightArmRotate, p.rightArmScaleX, p.rightArmScaleY], () => draw(ctx, ARM));
    });
    put(ctx, [0, -190], () => {
      for (const { from, to, shapes } of BURST) {
        const at = (i) => from[i] + (to[i] - from[i]) * p.burstSpread;
        put(ctx, [at(0), at(1)], () => draw(ctx, shapes));
      }
    }, p.burst);
  });
}

let bodyPaints;
function drawBody(ctx, p) {
  const x = byShape(p.shape, -126, -120, -159);
  const y = byShape(p.shape, -282, -258, -192);
  const width = byShape(p.shape, 252, 240, 324);
  const unit = boxed(new Path2D(bodyPath(p.shape)), [x, y, width, -y]);
  bodyPaints ??= BODY_FILLS.map((shade) => gradient(ctx, shade));
  ctx.save();
  ctx.transform(width, 0, 0, -y, x, y);
  for (const paint of bodyPaints) {
    ctx.fillStyle = paint;
    ctx.fill(unit);
  }
  ctx.restore();
}

function drawPlant(ctx, p, stage) {
  if (stage === "sprout") {
    put(ctx, [p.sproutX, p.sproutY, p.sproutRotate], () => {
      draw(ctx, STEM);
      put(ctx, [2, -13, p.smallLeafTuck - p.leaves], () => draw(ctx, LEAVES.small));
      put(ctx, [2, -13, p.leaves], () => draw(ctx, LEAVES.big));
    });
    put(ctx, [0, 0], () => draw(ctx, DROOPING_STEM), p.droop);
    return;
  }
  const { low, high, top } = PLANTS[stage];
  put(ctx, [0, 0, p.sproutRotate * (1 - 0.72 * p.droop)], () => {
    draw(ctx, low);
    put(ctx, [0, top, p.leaves * (1 - 0.8 * p.droop)], () => put(ctx, [0, -top], () => draw(ctx, high)));
  });
}

const EYES_AT = { open: -2, sparkling: -4, determined: 0, sad: 0, happy: -6, closed: 0 };

function drawFace(ctx, p, wornOn) {
  put(ctx, [p.faceX, p.faceY, p.faceRotate], () => {
    put(ctx, [p.lookX * 8, p.lookY * 5, 0, byShape(p.shape, 1, 0.96, 1.14), byShape(p.shape, 1, 0.88, 1)], () => draw(ctx, FACE_PLATE));
    put(ctx, [byShape(p.shape, 0, 0, -8) + p.lookX * 22, byShape(p.shape, 0, 0, 13) + p.lookY * 15], () => {
      if (p.touchFace === "looking") {
        put(ctx, [0, -3, 0, 1, p.blink], () => draw(ctx, EYES.looking));
        put(ctx, [0, 22], () => draw(ctx, SMALL_GASP));
      } else if (p.touchFace === "joy") {
        put(ctx, [0, 22], () => draw(ctx, BLUSH));
        put(ctx, [0, -4], () => draw(ctx, EYES.happy));
        put(ctx, [0, 20], () => draw(ctx, MOUTHS.laugh.shapes));
      } else {
        const isLine = p.eyes === "happy" || p.eyes === "closed";
        put(ctx, [0, EYES_AT[p.eyes], 0, 1, isLine ? 1 : p.blink], () => draw(ctx, EYES[p.eyes]));
        if (p.eyes === "determined") put(ctx, [0, p.browY], () => draw(ctx, BROWS.determined));
        if (p.eyes === "sad") draw(ctx, BROWS.sad);
        const mouth = MOUTHS[p.mouth];
        if (mouth) put(ctx, [0, mouth.y], () => draw(ctx, mouth.shapes));
        put(ctx, [-52, p.tearY, 0, p.tearScale], () => draw(ctx, TEAR), p.tearOpacity);
        put(ctx, [0, 14, 0, p.bubbleScale], () => draw(ctx, BUBBLE), p.bubbleOpacity);
      }
      wornOn("eyes");
    });
    wornOn("face");
  });
}

function drawSittingFeet(ctx, p) {
  const opacity = clamp(Math.min((p.shape - 1) / 0.6, (2.67 - p.shape) / 0.47), 0, 1);
  const grown = clamp(p.shape - 1, 0, 1);
  for (const side of [-1, 1]) {
    put(ctx, [58 * side, -14 - 15 * grown, -0.15 * side, 0.5 + 0.5 * grown, 0.4 + 0.6 * grown], () => draw(ctx, SITTING_FOOT), opacity);
  }
}

function drawProps(ctx, p, mood) {
  if (mood === "love") put(ctx, [0, -92, 0, p.heartScale], () => draw(ctx, HEART));
  if (mood === "determined") draw(ctx, FISTS);
  if (mood === "waving") put(ctx, [163, -249], () => draw(ctx, CHEER_MARKS), p.markOpacity);
  if (mood === "walking") {
    put(ctx, [-55, p.leftFootY], () => draw(ctx, WALKING_FOOT), p.leftFootOpacity);
    put(ctx, [55, p.rightFootY], () => draw(ctx, WALKING_FOOT), p.rightFootOpacity);
  }
  if (mood === "reading") {
    draw(ctx, BOOK);
    if (p.pageTurn > 0 && p.pageTurn < 1) {
      put(ctx, [1, -88], () => {
        const page = new Path2D(pagePath(p.pageTurn));
        ctx.fillStyle = "#fbeedd";
        ctx.fill(page);
        ctx.strokeStyle = "#d3b998";
        ctx.lineWidth = 1.5;
        ctx.stroke(page);
      });
    }
  }
}

/* ---- On the page ---- */

const mascots = new Set();
let last = 0;
let isRunning = false;
let isPaused = false;

function tick(now) {
  const step = Math.min(now - last, LONGEST_STEP_MS);
  last = now;
  let isAnyoneMoving = false;
  for (const mascot of mascots) {
    if (!mascot.isSeen) continue;
    isAnyoneMoving = true;
    mascot.advance(step * FRAMES_PER_MS);
  }
  isRunning = isAnyoneMoving && !isPaused;
  if (isRunning) requestAnimationFrame(tick);
}

function run() {
  if (isRunning || isPaused || stillness.matches || document.hidden) return;
  isRunning = true;
  last = performance.now();
  requestAnimationFrame(tick);
}

const seen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const mascot = [...mascots].find((m) => m.element === target);
    mascot.isSeen = isIntersecting;
    if (isIntersecting) mascot.resize();
  }
  run();
}, { rootMargin: "80px" });

class Mascot {
  constructor(element) {
    this.element = element;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.finger = { isDown: false, x: 0, y: 0, taps: 0 };
    this.gaze = { x: 0, y: 0, toX: 0, toY: 0 };
    this.isSeen = false;
    this.player = startPlayer(this.mood, stillness.matches ? MOODS[this.mood].still : 0);

    const percent = (units) => `${(units / FRAME) * 100}%`;
    Object.assign(this.canvas.style, {
      position: "absolute",
      left: percent(FRAME / 2 - REACH.x),
      top: percent(GROUND - REACH.above),
      width: percent(REACH.x * 2),
      height: percent(REACH.above + REACH.below),
      pointerEvents: "none",
    });
    this.canvas.setAttribute("aria-hidden", "true");
    this.resize();
    element.append(this.canvas);
    element.classList.add("is-drawn");

    new ResizeObserver(() => this.resize()).observe(element);
    new MutationObserver(() => this.change()).observe(element, {
      attributeFilter: ["data-mood", "data-stage", "data-wear"],
    });
    seen.observe(element);
    this.listen();
  }

  get mood() {
    return this.element.dataset.mood in MOODS ? this.element.dataset.mood : "idle";
  }

  listen() {
    const { element, finger } = this;
    const move = (event) => {
      const box = element.getBoundingClientRect();
      finger.x = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1);
      finger.y = clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1);
    };
    const lift = () => (finger.isDown = false);
    element.addEventListener("pointerdown", (event) => {
      move(event);
      finger.isDown = true;
    });
    element.addEventListener("pointermove", move);
    element.addEventListener("pointercancel", lift);
    element.addEventListener("pointerleave", lift);
    element.addEventListener("pointerup", lift);
    element.addEventListener("click", () => finger.taps++);
  }

  /** Looks towards a point in the window. */
  lookAt(x, y) {
    const box = this.element.getBoundingClientRect();
    this.gaze.toX = clamp((x - box.left - box.width / 2) / 520, -0.75, 0.75);
    this.gaze.toY = clamp((y - box.top - box.height / 2) / 460, -0.7, 0.7);
  }

  change() {
    if (stillness.matches || isPaused) this.player = startPlayer(this.mood, MOODS[this.mood].still);
    this.draw();
  }

  resize() {
    const size = this.element.clientHeight;
    if (!size) return;
    const scale = (size / FRAME) * Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(REACH.x * 2 * scale);
    if (width === this.canvas.width) return;
    this.scale = scale;
    this.canvas.width = width;
    this.canvas.height = Math.round((REACH.above + REACH.below) * scale);
    this.draw();
  }

  advance(frames) {
    this.player = advance(this.player, frames, this.mood, this.finger);
    const { gaze } = this;
    const isLooking = LOOKS_AROUND.has(this.mood) && !this.finger.isDown;
    const share = 1 - Math.pow(0.9, frames);
    gaze.x += ((isLooking ? gaze.toX : 0) - gaze.x) * share;
    gaze.y += ((isLooking ? gaze.toY : 0) - gaze.y) * share;
    this.draw();
  }

  draw() {
    if (!this.scale) return;
    const { ctx, gaze, player } = this;
    const { stage = "sprout", wear } = this.element.dataset;
    const pose = {
      ...player.pose,
      lookX: clamp(player.pose.lookX + gaze.x, -1, 1),
      lookY: clamp(player.pose.lookY + gaze.y, -1, 1),
    };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, REACH.x * this.scale, REACH.above * this.scale);
    drawMascot(ctx, pose, player.mood, stage, wear in WEAR_ART ? wear : null);
  }
}

for (const element of document.querySelectorAll(".mascot")) mascots.add(new Mascot(element));

if (matchMedia("(hover: hover)").matches) {
  addEventListener("pointermove", (event) => {
    for (const mascot of mascots) if (mascot.isSeen) mascot.lookAt(event.clientX, event.clientY);
  }, { passive: true });
}
document.addEventListener("visibilitychange", run);
stillness.addEventListener("change", () => {
  for (const mascot of mascots) mascot.change();
  run();
});

const pause = document.querySelector("[data-motion-switch]");
if (pause && !stillness.matches) {
  pause.hidden = false;
  pause.addEventListener("click", () => {
    isPaused = !isPaused;
    document.documentElement.classList.toggle("is-paused", isPaused);
    pause.querySelector("use").setAttribute("href", isPaused ? "#i-play" : "#i-pause");
    pause.querySelector("span").textContent = isPaused ? "Play the animations" : "Pause the animations";
    run();
  });
}
