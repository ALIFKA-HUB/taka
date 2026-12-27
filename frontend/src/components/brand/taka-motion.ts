import type { createTaka } from './taka-model';
import type { TakaMood } from './taka-mascot';

const tricks = ['spin-hop', 'wave-balance', 'double-bounce', 'peek-wink', 'weigh-check'] as const;
const quirks = ['idle-wink', 'idle-look', 'idle-perk', 'idle-weigh'] as const;
export type TakaTrick = (typeof tricks)[number];
type Action = TakaTrick | (typeof quirks)[number];
const duration: Record<Action, number> = {
  'spin-hop': 0.95,
  'wave-balance': 1.32,
  'double-bounce': 0.95,
  'peek-wink': 1.05,
  'weigh-check': 1.56,
  'idle-wink': 0.56,
  'idle-look': 1.65,
  'idle-perk': 0.68,
  'idle-weigh': 1.48,
};

// Draw each option once per round, excluding the previous round's last pick.
function cycle<T extends string>(options: readonly T[]) {
  let remaining: T[] = [];
  let last: T | undefined;
  return (preferred?: T): T => {
    if (!remaining.length) remaining = [...options];
    const choices = remaining.filter(option => option !== last);
    const next = preferred ?? choices[Math.floor(Math.random() * choices.length)];
    remaining = remaining.filter(option => option !== next);
    last = next;
    return next;
  };
}

// Keep input independent of the lazy WebGL chunk. While loading or paused,
// report each selection immediately and retain just the latest pose request.
export function createTakaInteraction() {
  const choose = cycle(tricks);
  const input = {
    pending: null as TakaTrick | null,
    hovered: false,
    greet: false,
    dragging: false,
    angle: 0,
  };
  function playTrick(preferred?: TakaTrick) {
    input.pending = choose(preferred);
    return input.pending;
  }
  return {
    input,
    playTrick,
    hop: () => playTrick(),
    hover(active: boolean) {
      if (active && !input.hovered) input.greet = true;
      input.hovered = active;
    },
    drag(angle: number, active = angle !== 0) {
      input.dragging = active;
      input.angle = angle;
    },
  };
}

function spring(stiffness: number, damping: number) {
  let value = 0;
  let speed = 0;
  return (target: number, dt: number) => {
    if (!dt) {
      speed = 0;
      value = target;
    } else {
      speed += (stiffness * (target - value) - damping * speed) * dt;
      value += speed * dt;
    }
    return value;
  };
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const phase = (t: number, start: number, end: number) => clamp((t - start) / (end - start));
function ease(t: number, start: number, end: number) {
  const u = phase(t, start, end);
  return u * u * (3 - 2 * u);
}
const pulse = (t: number, start: number, end: number) =>
  t <= start || t >= end ? 0 : Math.sin(Math.PI * phase(t, start, end));
const arc = (u: number) => 4 * u * (1 - u);

const neutral = {
  lift: 0,
  stretch: 0,
  turn: 0,
  rock: 0,
  tilt: 0,
  nod: 0,
  glance: 0,
  beam: 0,
  level: 0,
  swing: 0,
  kick: 0,
  wink: 0,
  squint: 0,
  warmth: 0,
};
type Pose = typeof neutral;
const channels = Object.keys(neutral) as (keyof Pose)[];

// Times are in seconds. Keep the airborne arcs ballistic and ease the
// anticipations, weight shifts and follow-through independently.
function perform(p: Pose, action: Action, t: number) {
  switch (action) {
    case 'spin-hop': {
      const flight = phase(t, 0.12, 0.65);
      const jump = arc(flight);
      p.lift = 0.212 * jump;
      p.turn = 2 * Math.PI * ease(t, 0.12, 0.65);
      p.stretch =
        -0.105 * pulse(t, 0, 0.12) +
        jump * (0.06 - 0.12 * flight) -
        0.087 * pulse(t, 0.65, 0.81) +
        0.022 * pulse(t, 0.81, 0.95);
      p.kick = jump;
      p.swing = 0.51 * Math.sin(17 * t) * pulse(t, 0, 0.95);
      p.beam = 0.13 * Math.sin(16 * t) * pulse(t, 0, 0.95);
      break;
    }
    case 'wave-balance': {
      const beat = (3 * Math.PI * t) / duration[action];
      const sway = Math.sin(beat) * (1 - ease(t, 1.13, 1.32));
      p.rock = 0.104 * sway;
      p.tilt = 0.072 * sway;
      p.lift = 0.054 * sway ** 2;
      p.stretch = -0.026 * Math.sin(2 * beat);
      p.beam = -0.32 * sway;
      p.swing = 0.24 * Math.sin(2 * beat);
      p.kick = sway;
      p.squint = ease(t, 0.09, 0.21) - ease(t, 0.95, 1.13);
      p.warmth = p.squint * 0.55;
      break;
    }
    case 'double-bounce': {
      const first = phase(t, 0.09, 0.385);
      const second = phase(t, 0.49, 0.815);
      const a = arc(first);
      const b = arc(second);
      p.lift = 0.15 * a + 0.202 * b;
      p.stretch =
        0.06 * (a * (1 - 2 * first) + b * (1 - 2 * second)) -
        0.085 * pulse(t, 0, 0.09) -
        0.117 * pulse(t, 0.385, 0.49) -
        0.076 * pulse(t, 0.815, 0.95);
      p.turn = 0.235 * (a - b);
      p.kick = a - b;
      p.swing = 0.33 * Math.sin(27 * t) * pulse(t, 0, 0.95);
      break;
    }
    case 'peek-wink':
    case 'idle-wink': {
      const peek = action === 'peek-wink';
      const lean = peek
        ? ease(t, 0, 0.29) - ease(t, 0.63, 0.9) - 0.14 * pulse(t, 0.9, 1.05)
        : 0.24 * pulse(t, 0, 0.56);
      const w = peek ? t - 0.23 : t;
      p.wink = ease(w, 0.075, 0.16) - ease(w, 0.33, 0.47);
      p.tilt = -0.21 * lean;
      p.turn = -0.18 * lean;
      p.rock = -0.043 * lean;
      p.beam = 0.19 * lean;
      p.warmth = 0.48 * lean + 0.51 * p.wink;
      break;
    }
    case 'weigh-check':
    case 'idle-weigh': {
      const proud = action === 'weigh-check';
      const test = ease(t, 0, 0.24) - 2 * ease(t, 0.41, 0.77) + ease(t, 0.96, proud ? 1.12 : 1.39);
      p.level = ease(t, 0, 0.18) - ease(t, 1.18, duration[action]);
      p.beam = (proud ? 0.34 : 0.17) * test;
      p.tilt = (proud ? 0.113 : 0.045) * test;
      p.glance = -0.45 * test;
      if (proud) {
        p.stretch = 0.049 * pulse(t, 1.04, 1.47);
        p.nod = -0.1 * pulse(t, 1.04, 1.23) + 0.132 * pulse(t, 1.23, 1.49);
      }
      break;
    }
    case 'idle-look':
      p.glance = -ease(t, 0, 0.34) + 2 * ease(t, 0.55, 1.07) - ease(t, 1.28, 1.65);
      break;
    case 'idle-perk':
      p.stretch = -0.027 * pulse(t, 0, 0.15) + 0.036 * pulse(t, 0.15, 0.56);
      p.lift = 0.064 * pulse(t, 0.15, 0.49);
      p.nod = -0.056 * pulse(t, 0.12, 0.43) + 0.048 * pulse(t, 0.43, 0.68);
      break;
  }
}

export function animateTaka(
  model: ReturnType<typeof createTaka>,
  shadow: HTMLElement,
  interaction = createTakaInteraction()
) {
  const { root, head, sides, beam, wood, blush, smile, mouth, palette, positionEye } = model;
  const { sage, amber, rose, walnut, honey } = palette;
  const { input } = interaction;
  const yaw = spring(125, 18);
  const pitch = spring(125, 18);
  const turn = spring(98, 15);
  const balance = spring(95, 11);
  const pendulums = [spring(62, 4.8), spring(69, 5.2)];
  const chooseQuirk = cycle(quirks);
  const pose = { ...neutral };
  const previous = { ...neutral };
  let action: Action | null = null;
  let interrupted = false;
  let started = 0;
  let greeting = -1;
  let hover = 0;
  let time = 0;
  const nextBlink = () => time + 3 + 2 * Math.random();
  const nextQuirk = () => time + 4.2 + 3.3 * Math.random();
  let blinkAt = nextBlink();
  let quirkAt = nextQuirk();
  let pointedAt = -10;
  let attention = 1;
  let x = 0;
  let y = 0;
  let thinking = 0;
  let alert = 0;
  let panic = 0;
  let calm = 0;

  function start(next: Action | null) {
    // Crossfade interrupted gestures over the shortest remaining turn.
    interrupted = action !== null || (interrupted && time - started < 0.14);
    Object.assign(previous, pose);
    previous.turn = Math.atan2(Math.sin(previous.turn), Math.cos(previous.turn));
    action = next;
    started = time;
  }

  return {
    ...interaction,
    point(horizontal: number, vertical: number) {
      x = Math.max(-1, Math.min(1, horizontal));
      y = Math.max(-1, Math.min(1, vertical));
      pointedAt = time;
    },
    // A zero step settles the entire rig, including interrupted gestures.
    draw(mood: TakaMood, dt: number) {
      time += dt;
      if (!dt) {
        action = null;
        interrupted = false;
        greeting = -1;
      } else if (input.pending) {
        start(input.pending);
        greeting = -1;
        quirkAt = nextQuirk();
      } else if (input.dragging) {
        if (action?.startsWith('idle-')) start(null);
        quirkAt += dt;
      } else if (!action && time >= quirkAt) {
        start(chooseQuirk());
        quirkAt = nextQuirk();
      }
      if (dt && input.greet && !action && !input.dragging) greeting = time;
      if (dt) {
        input.pending = null;
        input.greet = false;
      }

      const t = time - started;
      if (action && t >= duration[action]) action = null;
      Object.assign(pose, neutral);
      if (action) perform(pose, action, t);
      if (interrupted && t < 0.14) {
        const progress = ease(t, 0, 0.14);
        for (const key of channels) pose[key] = mix(previous[key], pose[key], progress);
      }

      const blend = dt ? 1 - Math.exp(-9 * dt) : 1;
      const weight = (value: number, name: TakaMood) => mix(value, Number(mood === name), blend);
      thinking = weight(thinking, 'thinking');
      alert = weight(alert, 'alert');
      panic = weight(panic, 'panic');
      calm = weight(calm, 'calm');
      const worried = panic + alert;
      hover = mix(hover, Number(input.hovered), blend);
      const hello = time - greeting;
      const perk = pulse(hello, 0, 0.32);
      attention = mix(attention, ease(time - pointedAt, 0.32, 1.15), blend);
      const glance = pose.glance * attention;
      const lookX = yaw(dt ? x : 0, dt) * (1 - 0.68 * pose.wink);
      const lookY = pitch(dt ? y : 0, dt);
      const lift = pose.lift + 0.044 * perk;
      const breath = dt ? Math.sin(time * 2.15) * (0.014 + 0.006 * hover) * (1 - 4 * lift) : 0;
      const stretch = breath + pose.stretch + 0.018 * perk;
      root.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      root.position.y = stretch * 1.09 + lift;
      root.rotation.y = turn(dt ? input.angle : 0, dt) + lookX * 0.255 + pose.turn;
      root.rotation.z = pose.rock;
      head.position.y = breath * 0.6;
      head.rotation.y = glance * 0.17;
      head.rotation.x = -lookY * 0.11 + pose.nod - perk * 0.068 + 0.055 * pulse(hello, 0.32, 0.51);
      head.rotation.z =
        thinking * 0.084 -
        lookX * 0.033 +
        pose.tilt -
        glance * 0.052 +
        (dt ? panic * Math.sin(37 * time) * 0.024 : 0);
      const tilt = balance(
        -lookX * 0.105 +
          alert * 0.15 +
          panic * 0.305 -
          thinking * 0.1 +
          (dt ? Math.sin(time * 2.1) * (0.022 + thinking * 0.155) : 0),
        dt
      );
      const lean = head.rotation.z + root.rotation.z;
      // Leave room for the raised end and its hanging ring under the
      // camera's 1.84 top edge, even when a jump overlaps a panic tilt.
      const headroom = (1.81 - root.position.y) / root.scale.y - head.position.y;
      const limit = Math.max(0, (headroom - 1.5) / 0.83);
      const requested = (tilt + lean) * (1 - pose.level) + pose.beam;
      const angle = Math.max(-limit, Math.min(limit, requested));
      beam.rotation.z = angle - lean;
      wood.color.copy(walnut).lerp(honey, alert);
      blush.color.copy(sage).lerp(amber, alert).lerp(rose, panic).lerp(rose, clamp(pose.warmth));

      const expressive =
        action === 'idle-wink' || action === 'peek-wink' || action === 'wave-balance';
      if (time > blinkAt + 0.18 || (expressive && time >= blinkAt)) blinkAt = nextBlink();
      const blink = dt && !expressive ? pulse(time, blinkAt, blinkAt + 0.18) : 0;
      sides.forEach(({ eye, iris, lid, brow, hanger, leaf, foot, side }, index) => {
        // Counter-rotate against gravity. Each leaf trails its moving support.
        hanger.rotation.z = -angle;
        const target = angle * 0.8 + lookX * 0.11;
        const swing = pendulums[index](target + side * (lift * 1.45 + pose.swing), dt);
        leaf.rotation.z = side * (0.235 + pose.swing) + swing - target;
        foot.position.y = -0.975 + 0.068 * Math.max(0, side * pose.kick);
        foot.rotation.z = -side * 0.12 + pose.kick * 0.29;
        positionEye(eye, side * 0.334 + lookX * 0.025 + glance * 0.03, -0.025 + lookY * 0.019);
        const close = Math.max(pose.squint, side > 0 ? pose.wink : 0);
        const bright = side < 0 ? 0.16 * pose.wink : 0;
        lid.visible = close > 0.78;
        iris.visible = !lid.visible;
        iris.scale.set(
          1 + panic * 0.15 + bright,
          (1 + panic * 0.12 - calm * 0.08 + bright) * (1 - 0.94 * Math.max(blink, close)),
          1
        );
        const browSize = worried + (side > 0 ? thinking : 0);
        brow.visible = browSize > 0.01;
        brow.scale.setScalar(browSize);
        brow.rotation.z = Math.PI / 2 - side * (0.38 * worried + 0.22 * thinking);
      });
      smile.visible = worried < 0.995;
      smile.scale.set(
        (1 - thinking * 0.35 - calm * 0.18) * (1 - worried),
        (1 - thinking * 0.55 - calm * 0.24) * (1 - worried),
        1 - worried
      );
      smile.rotation.z = thinking * 0.2;
      mouth.visible = worried > 0.005;
      mouth.scale.set(0.055 * alert + 0.095 * panic, 0.068 * alert + 0.113 * panic, 0.031);
      const height = lift / 0.225;
      shadow.style.transform = `scale(${1 - height * 0.24})`;
      shadow.style.opacity = String(1 - height * 0.66);
    },
  };
}
