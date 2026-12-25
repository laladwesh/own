// Easter egg: drop every sheet/card/device to the bottom of the viewport with real physics
// (matter-js, lazy-loaded — never pulled into the main bundle). Purely visual: it moves the real
// DOM elements with a CSS transform each frame; nothing in React state changes, and `gravity off`
// (or Esc) animates everything back and tears the simulation down.
const SELECTOR = ".cs-card, .pass, .fs-window, .sheet-paper, .ds, .flap-board-wrap, .gate-scanner, .rack, .nav-styles, .station-board, .chaos-card";
const EXCLUDE = ".term-wrap, .term-window";

let Matter = null;
let engine = null;
let runner = null;
let rafId = 0;
let bodies = [];
let active = false;
let keyHandler = null;

export const isGravityOn = () => active;

export const startGravity = async () => {
  if (active) return true;
  if (!Matter) Matter = await import("matter-js");
  if (active) return true; // a second call could have started while we awaited
  const { Engine, Runner, Bodies, Composite } = Matter;

  engine = Engine.create();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const ground = Bodies.rectangle(w / 2, h + 20, w * 2, 40, { isStatic: true });
  const leftWall = Bodies.rectangle(-20, h / 2, 40, h * 2, { isStatic: true });
  const rightWall = Bodies.rectangle(w + 20, h / 2, 40, h * 2, { isStatic: true });
  Composite.add(engine.world, [ground, leftWall, rightWall]);

  const els = [...document.querySelectorAll(SELECTOR)].filter((el) => !el.closest(EXCLUDE));
  bodies = els.map((el) => {
    const rect = el.getBoundingClientRect();
    const body = Bodies.rectangle(rect.left + rect.width / 2, rect.top + rect.height / 2, Math.max(1, rect.width), Math.max(1, rect.height), {
      restitution: 0.4,
      friction: 0.5,
      angle: 0,
    });
    Composite.add(engine.world, body);
    el.style.willChange = "transform";
    return { el, body, rect };
  });

  active = true;
  runner = Runner.create();
  Runner.run(runner, engine);

  const tick = () => {
    for (const { el, body, rect } of bodies) {
      const dx = body.position.x - (rect.left + rect.width / 2);
      const dy = body.position.y - (rect.top + rect.height / 2);
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${body.angle}rad)`;
    }
    if (active) rafId = requestAnimationFrame(tick);
  };
  tick();

  keyHandler = (e) => {
    if (e.key === "Escape") stopGravity();
  };
  window.addEventListener("keydown", keyHandler);
  return true;
};

export const stopGravity = () => {
  if (!active) return;
  active = false;
  cancelAnimationFrame(rafId);
  if (keyHandler) window.removeEventListener("keydown", keyHandler);
  keyHandler = null;
  if (runner && Matter) Matter.Runner.stop(runner);
  const falling = bodies;
  bodies = [];
  engine = null;
  runner = null;
  for (const { el } of falling) {
    el.style.transition = "transform 0.5s ease";
    el.style.transform = "";
  }
  setTimeout(() => {
    for (const { el } of falling) {
      el.style.transition = "";
      el.style.willChange = "";
    }
  }, 550);
};
