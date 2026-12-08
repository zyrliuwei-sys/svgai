import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { ChevronsLeftRight } from 'lucide-react';

import { cn } from '@/lib/utils';

import '@/styles/svg-comparison.css';

export interface SvgComparisonCopy {
  color: string;
  outline: string;
  hint: string;
  label: (title: string) => string;
  valueText: (percent: number) => string;
}

// Autoplay sweeps the divider between 15% and 85%, one full cycle every ~6s.
const SWEEP_AMPLITUDE = 35;
const SWEEP_SPEED = (Math.PI * 2) / 6;

/**
 * Two aligned image layers, controlled by a native pointer/touch/keyboard slider.
 * With autoplay the divider keeps sweeping left and right; it follows the user
 * while they drag or use the keys, then carries on from where they left it.
 */
export function SvgComparison({
  colorSrc,
  outlineSrc,
  alt,
  width,
  height,
  copy,
  className,
  value,
  onValueChange,
  scale = 1,
  disabled = false,
  loading = 'eager',
  priority = false,
  autoplay = true,
}: {
  colorSrc: string;
  outlineSrc: string;
  alt: string;
  width: number;
  height: number;
  copy: SvgComparisonCopy;
  className?: string;
  value?: number;
  onValueChange?: (value: number) => void;
  scale?: number;
  disabled?: boolean;
  loading?: 'eager' | 'lazy';
  priority?: boolean;
  autoplay?: boolean;
}) {
  const hintId = useId();
  const [position, setPosition] = useState(50);
  const percent = Math.max(0, Math.min(100, value ?? position));
  const rootRef = useRef<HTMLDivElement>(null);
  const colorLabelRef = useRef<HTMLSpanElement>(null);
  const outlineLabelRef = useRef<HTMLSpanElement>(null);
  const holdRef = useRef(false);
  const resumeFromRef = useRef<number | null>(null);
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestRef = useRef(percent);
  latestRef.current = percent;

  useEffect(() => {
    const root = rootRef.current;
    if (!autoplay || disabled || !root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(root);

    const phaseAt = (p: number) =>
      Math.asin(Math.max(-1, Math.min(1, (p - 50) / SWEEP_AMPLITUDE)));
    let phase = phaseAt(latestRef.current);
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 64) / 1000;
      last = now;
      if (resumeFromRef.current !== null) {
        phase = phaseAt(resumeFromRef.current);
        resumeFromRef.current = null;
      }
      if (visible && !holdRef.current) {
        phase += dt * SWEEP_SPEED;
        const p = 50 + SWEEP_AMPLITUDE * Math.sin(phase);
        root.style.setProperty('--comparison-position', `${p}%`);
        if (colorLabelRef.current) {
          colorLabelRef.current.style.opacity = p > 12 ? '1' : '0';
        }
        if (outlineLabelRef.current) {
          outlineLabelRef.current.style.opacity = p < 88 ? '1' : '0';
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimeout(releaseTimerRef.current);
      holdRef.current = false;
    };
  }, [autoplay, disabled]);

  const hold = () => {
    clearTimeout(releaseTimerRef.current);
    holdRef.current = true;
  };
  const release = (delay = 0) => {
    clearTimeout(releaseTimerRef.current);
    releaseTimerRef.current = setTimeout(() => {
      resumeFromRef.current = latestRef.current;
      holdRef.current = false;
    }, delay);
  };

  return (
    <div
      ref={rootRef}
      className={cn('svg-comparison', className)}
      style={
        {
          '--comparison-position': `${percent}%`,
          '--comparison-scale': scale,
        } as CSSProperties
      }
    >
      <div className="svg-comparison-layer">
        <img
          className="svg-comparison-image svg-comparison-outline"
          src={outlineSrc}
          width={width}
          height={height}
          alt=""
          draggable={false}
          loading={loading}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
      </div>
      <div className="svg-comparison-layer svg-comparison-color">
        <img
          className="svg-comparison-image"
          src={colorSrc}
          width={width}
          height={height}
          alt=""
          draggable={false}
          loading={loading}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
      </div>
      <span
        ref={colorLabelRef}
        className="svg-comparison-label svg-comparison-label-color"
        aria-hidden="true"
        style={{ opacity: percent > 12 ? 1 : 0 }}
      >
        {copy.color}
      </span>
      <span
        ref={outlineLabelRef}
        className="svg-comparison-label svg-comparison-label-outline"
        aria-hidden="true"
        style={{ opacity: percent < 88 ? 1 : 0 }}
      >
        {copy.outline}
      </span>
      <span className="svg-comparison-divider" aria-hidden="true">
        <span className="svg-comparison-handle">
          <ChevronsLeftRight size={18} strokeWidth={1.8} />
        </span>
      </span>
      <span id={hintId} className="sr-only">
        {copy.hint}
      </span>
      <input
        className="svg-comparison-range"
        type="range"
        min={0}
        max={100}
        step={1}
        value={percent}
        disabled={disabled}
        aria-label={copy.label(alt)}
        aria-valuetext={copy.valueText(percent)}
        aria-describedby={hintId}
        onPointerDown={hold}
        onPointerUp={() => release()}
        onPointerCancel={() => release()}
        onKeyDown={() => {
          hold();
          release(1500);
        }}
        onChange={(event) => {
          const next = Number(event.target.value);
          latestRef.current = next;
          rootRef.current?.style.setProperty(
            '--comparison-position',
            `${next}%`
          );
          setPosition(next);
          onValueChange?.(next);
        }}
      />
    </div>
  );
}
