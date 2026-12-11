import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import AuroraCanvas from './react-bits/Aurora/Aurora';
import ReactBitsAnimatedContent, { type AnimatedContentProps as ReactBitsAnimatedContentProps } from './react-bits/AnimatedContent/AnimatedContent';

/** Official React Bits Aurora with theme-aware StockMate colours. */
export function Aurora({ theme = 'light' }: { theme?: 'light' | 'dark' }) {
  const reduce = useReducedMotion();
  const dark = theme === 'dark';
  return <div className={`aurora-layer${reduce ? ' aurora-static' : ''}`} aria-hidden="true">
    <AuroraCanvas
      className="aurora-canvas"
      colorStops={dark ? ['#3678e8', '#20b6a6', '#9775ee'] : ['#4f8de8', '#40bcae', '#aa8eea']}
      amplitude={0.8}
      blend={0.55}
      speed={0.26}
      height={0.38}
      scale={1.1}
      glow={0.55}
      brightness={dark ? 0.8 : 0.55}
      layers={2}
      mouseInteraction={false}
      opacity={dark ? 0.88 : 0.68}
      lightMode={!dark}
      paused={Boolean(reduce)}
      dpr={1.25}
    />
  </div>;
}

/** Pointer tracking used by the existing KPI cards and primary links. */
export function useGlareHover<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const move = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      node.style.setProperty('--glare-x', `${event.clientX - rect.left}px`);
      node.style.setProperty('--glare-y', `${event.clientY - rect.top}px`);
      node.style.setProperty('--glare-opacity', '1');
    };
    const leave = () => node.style.setProperty('--glare-opacity', '0');
    node.addEventListener('pointermove', move, { passive: true });
    node.addEventListener('pointerleave', leave);
    return () => {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerleave', leave);
    };
  }, []);
  return ref;
}

/** Soft ambient pointer light, layered beneath React Bits Target Cursor. */
export function GlowCursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointer.matches || reducedMotion.matches) return;

    let frame = 0;
    let active = !document.hidden;
    const move = (event: PointerEvent) => {
      if (!active || event.pointerType && event.pointerType !== 'mouse') return;
      const x = event.clientX;
      const y = event.clientY;
      node.style.opacity = '1';
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        node.style.transform = `translate3d(${x - 90}px, ${y - 90}px, 0)`;
        frame = 0;
      });
    };
    const visibility = () => {
      active = !document.hidden;
      if (!active) {
        node.style.opacity = '0';
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', visibility);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={ref} className="ambient-glow-cursor" aria-hidden="true" />;
}

/** Official React Bits AnimatedContent configured for StockMate's short reveals. */
export function AnimatedContent({ children, className = '', delay = 0, as = 'div', ...props }: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section';
} & Pick<ReactBitsAnimatedContentProps, 'trigger' | 'stagger' | 'threshold' | 'scale' | 'wipe' | 'tilt'>) {
  return <ReactBitsAnimatedContent className={className} delay={delay} distance={24} duration={0.72} ease="power3.out" initialOpacity={0.08} scale={props.scale ?? 0.985} blur={3} threshold={props.threshold ?? 0.12} trigger={props.trigger ?? 'mount'} once stagger={props.stagger ?? 0} wipe={props.wipe ?? 'none'} tilt={props.tilt ?? 0}>
    {children}
  </ReactBitsAnimatedContent>;
}
