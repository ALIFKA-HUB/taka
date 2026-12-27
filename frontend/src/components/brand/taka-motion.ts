import { Color, MathUtils } from 'three';
import { positionEye, type createTaka } from './taka-model';
import type { TakaMood } from './taka-mascot';

const sage = new Color('#8fbb9b');
const amber = new Color('#edb565');
const rose = new Color('#e78b85');
const walnut = new Color('#8a6345');
const honey = new Color('#b57732');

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

export function animateTaka(model: ReturnType<typeof createTaka>, shadow: HTMLElement) {
  const { root, head, sides, beam, wood, blush, smile, mouth } = model;
  const yaw = spring(125, 18);
  const pitch = spring(125, 18);
  const turn = spring(98, 15);
  const balance = spring(95, 11);
  const pendulums = [spring(62, 4.8), spring(69, 5.2)];
  let time = 0;
  let blinkAt = 3 + 2 * Math.random();
  let jumpedAt = -10;
  let drag = 0;
  let x = 0;
  let y = 0;
  let thinking = 0;
  let alert = 0;
  let panic = 0;
  let calm = 0;

  return {
    point(horizontal: number, vertical: number) {
      x = MathUtils.clamp(horizontal, -1, 1);
      y = MathUtils.clamp(vertical, -1, 1);
    },
    drag(angle: number) {
      drag = angle;
    },
    hop() {
      jumpedAt = time;
    },
    // dt = 0 sets a settled pose immediately on first paint or with reduced motion.
    draw(mood: TakaMood, dt: number) {
      time += dt;
      const blend = dt ? 1 - Math.exp(-9 * dt) : 1;
      const weight = (value: number, name: TakaMood) =>
        MathUtils.lerp(value, Number(mood === name), blend);
      thinking = weight(thinking, 'thinking');
      alert = weight(alert, 'alert');
      panic = weight(panic, 'panic');
      calm = weight(calm, 'calm');
      const worried = panic + alert;
      const lookX = yaw(dt ? x : 0, dt);
      const lookY = pitch(dt ? y : 0, dt);
      const since = dt ? time - jumpedAt : 10;
      const flight = MathUtils.clamp((since - 0.115) / 0.52, 0, 1);
      const jump = 4 * flight * (1 - flight);
      const recoil = Math.sin(since * 19) * Math.exp(-since * 3.7);
      const crouch = Math.sin(Math.min(1, since / 0.115) * Math.PI);
      const land = Math.sin(MathUtils.clamp((since - 0.635) / 0.16, 0, 1) * Math.PI);
      const breath = dt ? Math.sin(time * 2.15) * 0.014 : 0;
      const stretch = breath - 0.1 * crouch - 0.074 * land + jump * (0.055 - 0.11 * flight);
      root.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
      root.position.y = stretch * 1.09 + jump * 0.225;
      root.rotation.y =
        turn(dt ? drag : 0, dt) +
        lookX * 0.255 +
        Math.PI * 2 * MathUtils.smootherstep(flight, 0, 1);
      head.position.y = breath * 0.6;
      head.rotation.x = -lookY * 0.11;
      head.rotation.z =
        thinking * 0.084 - lookX * 0.033 + (dt ? panic * Math.sin(37 * time) * 0.024 : 0);
      const tilt = balance(
        -lookX * 0.105 +
          alert * 0.15 +
          panic * 0.305 -
          thinking * 0.1 +
          (dt ? Math.sin(time * 2.1) * (0.022 + thinking * 0.155) + recoil * 0.43 : 0),
        dt
      );
      beam.rotation.z = tilt;
      wood.color.copy(walnut).lerp(honey, alert);
      blush.color.copy(sage).lerp(amber, alert).lerp(rose, panic);

      if (time > blinkAt + 0.18) blinkAt = time + 3 + Math.random() * 1.8;
      const blink = dt ? Math.sin(MathUtils.clamp((time - blinkAt) / 0.18, 0, 1) * Math.PI) : 0;
      sides.forEach(({ eye, brow, hanger, leaf, side }, index) => {
        const angle = tilt + head.rotation.z;
        // Counter-rotate against gravity. Each leaf trails its moving support.
        hanger.rotation.z = -angle;
        const swing = pendulums[index](angle * 0.8 + lookX * 0.11 + side * jump * 0.3, dt);
        leaf.rotation.z = side * 0.235 + swing - angle * 0.8 - lookX * 0.11;
        positionEye(eye, side * 0.334 + lookX * 0.025, -0.025 + lookY * 0.019);
        eye.scale.set(1 + panic * 0.15, (1 + panic * 0.12 - calm * 0.08) * (1 - 0.94 * blink), 1);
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
      shadow.style.transform = `scale(${1 - jump * 0.24})`;
      shadow.style.opacity = String(1 - jump * 0.66);
    },
  };
}
