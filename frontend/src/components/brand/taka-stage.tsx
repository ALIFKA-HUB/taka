import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type WebGLCubeRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createTaka } from './taka-model';
import { animateTaka } from './taka-motion';
import type { TakaMood } from './taka-mascot';
import type { TakaInteraction } from './taka-mascot-3d';

interface StageProps {
  children: ReactNode;
  mood: TakaMood;
  trackWindowPointer: boolean;
  interaction: TakaInteraction;
}

function lightStudio(scene: Scene, renderer: WebGLRenderer) {
  scene.add(new HemisphereLight(0xfffaf0, 0xc5dfd0, 0.83));
  const key = new DirectionalLight(0xfff2de, 2.05);
  const fill = new DirectionalLight(0xe1f3ff, 0.76);
  const rim = new DirectionalLight(0xd0ffdf, 2.6);
  key.position.set(-4, 5, 4);
  fill.position.set(4, 1, 3);
  rim.position.set(2, 4, -4);
  scene.add(key, fill, rim);
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  try {
    const target = pmrem.fromScene(room);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.38;
    return target;
  } finally {
    room.dispose();
    pmrem.dispose();
  }
}

export default function TakaStage({ mood, trackWindowPointer, interaction, children }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const prefersReduced = useReducedMotion();
  const currentMood = useRef(mood);
  const invalidate = useRef<(() => void) | null>(null);

  useEffect(() => {
    currentMood.current = mood;
    invalidate.current?.();
  }, [mood]);

  const failed = status === 'failed';
  useEffect(() => {
    const canvas = canvasRef.current;
    const shadow = shadowRef.current;
    if (!canvas || !shadow || failed) return;
    const container = canvas.parentElement;
    if (!container) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: WebGLRenderer | undefined;
    let environment: WebGLCubeRenderTarget | undefined;
    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1.84, -1.24, 0.1, 20);
    camera.position.z = 6;
    let animation: ReturnType<typeof animateTaka> | undefined;
    let frame = 0;
    let previous = 0;
    let visible = false;
    let resized = true;
    let cachedRect: DOMRect | null = null;
    let rectDirty = true;

    function fail() {
      cancelAnimationFrame(frame);
      setStatus('failed');
    }

    function requestDraw() {
      if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
    }

    const draw = (now: number) => {
      frame = 0;
      try {
        const initial = !renderer;
        if (!renderer) {
          if (!container.clientWidth || !container.clientHeight) return;
          const options = {
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
          } as const;
          const context = canvas.getContext('webgl2', options);
          if (!context || !(context instanceof WebGL2RenderingContext)) return fail();
          renderer = new WebGLRenderer({ canvas, context, ...options });
          renderer.toneMapping = ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.95;
          environment = lightStudio(scene, renderer);
          const model = createTaka();
          scene.add(model.root);
          animation = animateTaka(model, shadow, interaction);
        }
        if (resized) {
          const { clientWidth: width, clientHeight: height } = container;
          if (!width || !height) return;
          const maxDpr = width <= 200 ? 1.5 : 2;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
          renderer.setSize(width, height, false);
          camera.right = (1.54 * width) / height;
          camera.left = -camera.right;
          camera.updateProjectionMatrix();
          resized = false;
          rectDirty = true;
        }
        // Resume on the paused pose without advancing through hidden time.
        const delta =
          initial || reduced.matches
            ? 0
            : previous
              ? Math.min((now - previous) / 1000, 1 / 30)
              : 1 / 60;
        previous = now;
        animation?.draw(currentMood.current, delta);
        renderer.render(scene, camera);
        if (initial) setStatus('ready');
        if (!reduced.matches) requestDraw();
      } catch {
        fail();
      }
    };

    function resume() {
      previous = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      requestDraw();
    }
    function motionChanged() {
      // Signals received in reduced motion must never replay on opt-in.
      interaction.input.pending = null;
      interaction.input.greet = false;
      animation?.draw(currentMood.current, 0);
      resume();
    }
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cachedRect = entry.boundingClientRect;
      rectDirty = false;
      resume();
    });
    const resize = new ResizeObserver(() => {
      resized = true;
      rectDirty = true;
      requestDraw();
    });
    const markRectDirty = () => {
      rectDirty = true;
    };
    intersection.observe(container);
    resize.observe(container);
    invalidate.current = requestDraw;

    const point = (event: PointerEvent) => {
      if (!animation || !visible || reduced.matches) return;
      if (rectDirty || !cachedRect) {
        cachedRect = container.getBoundingClientRect();
        rectDirty = false;
      }
      const rect = cachedRect;
      if (!rect.width || !rect.height) return;
      const range = trackWindowPointer
        ? Math.max(rect.width, window.innerWidth * 0.38)
        : rect.width / 2;
      animation.point(
        (event.clientX - rect.left - rect.width / 2) / range,
        (rect.top + rect.height / 2 - event.clientY) /
          (trackWindowPointer ? window.innerHeight * 0.48 : rect.height / 2)
      );
    };
    const reset = () => animation?.point(0, 0);
    const pointerTarget = trackWindowPointer ? window : container;
    pointerTarget.addEventListener('pointermove', point as EventListener, { passive: true });
    pointerTarget.addEventListener('pointerleave', reset);
    window.addEventListener('scroll', markRectDirty, { passive: true });
    canvas.addEventListener('webglcontextlost', fail);
    reduced.addEventListener('change', motionChanged);
    document.addEventListener('visibilitychange', resume);

    return () => {
      cancelAnimationFrame(frame);
      intersection.disconnect();
      resize.disconnect();
      pointerTarget.removeEventListener('pointermove', point as EventListener);
      pointerTarget.removeEventListener('pointerleave', reset);
      window.removeEventListener('scroll', markRectDirty);
      canvas.removeEventListener('webglcontextlost', fail);
      reduced.removeEventListener('change', motionChanged);
      document.removeEventListener('visibilitychange', resume);
      invalidate.current = null;
      const resources = new Set<{ dispose(): void }>();
      scene.traverse(obj => {
        if (obj instanceof Mesh) {
          resources.add(obj.geometry);
          resources.add(obj.material);
        }
      });
      resources.forEach(resource => resource.dispose());
      environment?.dispose();
      renderer?.dispose();
      if (renderer && !renderer.getContext().isContextLost()) renderer.forceContextLoss();
    };
  }, [failed, interaction, trackWindowPointer]);

  if (failed) return children;
  return (
    <>
      <AnimatePresence>
        {status === 'loading' && (
          <m.span
            className="pointer-events-none"
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.16 }}
          >
            {children}
          </m.span>
        )}
      </AnimatePresence>
      <span
        ref={shadowRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[1%] left-1/2 h-[8%] w-[52%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse,#071d125c,transparent_70%)]"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 size-full motion-safe:transition-opacity"
        style={{ opacity: status === 'ready' ? 1 : 0 }}
      />
    </>
  );
}
