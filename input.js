/** Unified input state for keyboard + touch. */
export function createInput() {
  return {
    moveX: 0,
    moveY: 0,
    jump: false,
    punch: false,
    kick: false,
    special: false,
    block: false,
    _jumpEdge: false,
    _punchEdge: false,
    _kickEdge: false,
    _specialEdge: false,
  };
}

export function resetInput(input) {
  input.moveX = 0;
  input.moveY = 0;
  input.jump = false;
  input.punch = false;
  input.kick = false;
  input.special = false;
  input.block = false;
  input._jumpEdge = false;
  input._punchEdge = false;
  input._kickEdge = false;
  input._specialEdge = false;
}

/** @param {ReturnType<typeof createInput>} input */
export function toPlayerCommand(input) {
  return {
    moveX: input.moveX,
    jump: input._jumpEdge,
    punch: input._punchEdge,
    kick: input._kickEdge,
    special: input._specialEdge,
    block: input.block,
  };
}

/** Dead-zone normalize stick vector. */
export function normalizeStick(x, y, dead = 0.15) {
  const len = Math.hypot(x, y);
  if (len < dead) return { x: 0, y: 0 };
  const f = Math.min(1, len);
  return { x: (x / len) * f, y: (y / len) * f };
}

/** @param {ReturnType<typeof createInput>} input @param {Partial<ReturnType<typeof createInput>>} patch */
export function applyInputPatch(input, patch) {
  if (patch.moveX !== undefined) input.moveX = patch.moveX;
  if (patch.moveY !== undefined) input.moveY = patch.moveY;
  if (patch.block !== undefined) input.block = patch.block;
  if (patch.jump) {
    input.jump = true;
    input._jumpEdge = true;
  }
  if (patch.punch) {
    input.punch = true;
    input._punchEdge = true;
  }
  if (patch.kick) {
    input.kick = true;
    input._kickEdge = true;
  }
  if (patch.special) {
    input.special = true;
    input._specialEdge = true;
  }
}

/** Clear one-frame edge triggers after tick. */
export function clearEdges(input) {
  input._jumpEdge = false;
  input._punchEdge = false;
  input._kickEdge = false;
  input._specialEdge = false;
}

const KEY_MAP = {
  ArrowLeft: { moveX: -1 },
  ArrowRight: { moveX: 1 },
  a: { moveX: -1 },
  d: { moveX: 1 },
  ArrowUp: { jump: true },
  w: { jump: true },
  j: { punch: true },
  k: { kick: true },
  l: { special: true },
  i: { block: true },
  u: { block: true },
};

/** @param {ReturnType<typeof createInput>} input @param {KeyboardEvent} event @param {"down"|"up"} phase */
export function handleKey(input, event, phase) {
  const patch = KEY_MAP[event.key];
  if (!patch) return false;
  event.preventDefault();
  if (phase === "down") {
    applyInputPatch(input, patch);
    if (patch.moveX) input.moveX = patch.moveX;
    if (patch.block) input.block = true;
  } else {
    if (patch.moveX) input.moveX = 0;
    if (patch.block) input.block = false;
  }
  return true;
}

/** @param {HTMLElement} root @param {ReturnType<typeof createInput>} input */
export function mountTouchControls(root, input) {
  root.innerHTML = `
    <div class="touch-layer" aria-hidden="true">
      <div id="stick-zone" class="stick-zone"></div>
      <div class="action-pad">
        <button type="button" class="act punch" data-act="punch">拳</button>
        <button type="button" class="act kick" data-act="kick">踢</button>
        <button type="button" class="act special" data-act="special">絕</button>
        <button type="button" class="act block" data-act="block">防</button>
        <button type="button" class="act jump" data-act="jump">跳</button>
      </div>
    </div>`;

  const zone = root.querySelector("#stick-zone");
  let stickId = null;
  let origin = { x: 0, y: 0 };

  const onStickStart = (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    zone.setPointerCapture(stickId);
    const r = zone.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    moveStick(e.clientX, e.clientY);
  };

  const moveStick = (cx, cy) => {
    const dx = cx - origin.x;
    const dy = cy - origin.y;
    const n = normalizeStick(dx, dy, 0.12);
    input.moveX = n.x;
    input.moveY = n.y;
    zone.style.setProperty("--sx", `${n.x * 28}px`);
    zone.style.setProperty("--sy", `${n.y * 28}px`);
  };

  const onStickMove = (e) => {
    if (e.pointerId !== stickId) return;
    moveStick(e.clientX, e.clientY);
  };

  const onStickEnd = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    input.moveX = 0;
    input.moveY = 0;
    zone.style.setProperty("--sx", "0px");
    zone.style.setProperty("--sy", "0px");
    try {
      zone.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  zone.addEventListener("pointerdown", onStickStart);
  zone.addEventListener("pointermove", onStickMove);
  zone.addEventListener("pointerup", onStickEnd);
  zone.addEventListener("pointercancel", onStickEnd);

  for (const btn of root.querySelectorAll("[data-act]")) {
    const act = btn.dataset.act;
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      if (act === "block") input.block = true;
      else applyInputPatch(input, { [act]: true });
    });
    btn.addEventListener("pointerup", (e) => {
      if (act === "block") input.block = false;
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    });
    btn.addEventListener("pointercancel", (e) => {
      if (act === "block") input.block = false;
    });
  }

  return () => resetInput(input);
}
