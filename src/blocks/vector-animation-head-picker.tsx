import { useId, useRef, useState } from 'react';

import { ovalOutline, type Point } from '@/lib/vector-animation';
import { m } from '@/paraglide/messages.js';

interface Oval {
  x: number;
  y: number;
  width: number;
  height: number;
}
const DEFAULT_OVAL: Oval = { x: 0.5, y: 0.34, width: 0.42, height: 0.5 };
const MIN_POINTS = 8;

/** Mark the head on the user's picture: draw around it or place an oval. */
export function HeadPicker({
  imageUrl,
  width,
  height,
  onApply,
  onWhole,
}: {
  imageUrl: string;
  width: number;
  height: number;
  /** Points are fractions of the image size. */
  onApply: (points: Point[]) => void;
  onWhole: () => void;
}) {
  const [mode, setMode] = useState<'draw' | 'oval'>('oval');
  const [oval, setOval] = useState(DEFAULT_OVAL);
  const [drawn, setDrawn] = useState<Point[]>([]);
  const [drawing, setDrawing] = useState(false);
  const drag = useRef<{ x: number; y: number; oval: Oval } | null>(null);
  const maskId = useId();
  const points =
    mode === 'oval' ? ovalOutline(oval, oval.width, oval.height) : drawn;
  const ready = !drawing && points.length >= MIN_POINTS;
  const path = points.length
    ? `M${points.map((p) => `${(p.x * width).toFixed(1)} ${(p.y * height).toFixed(1)}`).join('L')}${drawing ? '' : 'Z'}`
    : '';

  const position = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    return {
      x: clamp((event.clientX - box.left) / box.width),
      y: clamp((event.clientY - box.top) / box.height),
    };
  };
  const sliders = [
    ['x', m['svgai.animate.head_x'](), 0, 1],
    ['y', m['svgai.animate.head_y'](), 0, 1],
    ['width', m['svgai.animate.head_width'](), 0.08, 1],
    ['height', m['svgai.animate.head_height'](), 0.08, 1],
  ] as const;

  return (
    <div className="va-picker">
      <div className="va-picker-bar">
        <p>
          {mode === 'oval'
            ? m['svgai.animate.head_oval_hint']()
            : m['svgai.animate.head_draw_hint']()}
        </p>
        <div className="va-segment" role="group">
          {(['oval', 'draw'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {value === 'oval'
                ? m['svgai.animate.head_oval']()
                : m['svgai.animate.head_draw']()}
            </button>
          ))}
        </div>
      </div>
      <div className="va-picker-stage">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ aspectRatio: `${width} / ${height}` }}
          role="img"
          aria-label={m['svgai.animate.head_canvas']()}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = position(event);
            if (mode === 'oval') drag.current = { ...point, oval };
            else {
              setDrawn([point]);
              setDrawing(true);
            }
          }}
          onPointerMove={(event) => {
            const point = position(event);
            if (mode === 'oval') {
              const start = drag.current;
              if (!start) return;
              setOval({
                ...start.oval,
                x: Math.min(1, Math.max(0, start.oval.x + point.x - start.x)),
                y: Math.min(1, Math.max(0, start.oval.y + point.y - start.y)),
              });
            } else if (drawing)
              setDrawn((old) => {
                const last = old[old.length - 1];
                return last &&
                  Math.hypot(point.x - last.x, point.y - last.y) < 0.006
                  ? old
                  : [...old, point];
              });
          }}
          onPointerUp={() => {
            drag.current = null;
            setDrawing(false);
          }}
          onPointerCancel={() => {
            drag.current = null;
            setDrawing(false);
          }}
        >
          <defs>
            <mask id={maskId}>
              <rect width={width} height={height} fill="#fff" />
              <path d={path} fill="#000" />
            </mask>
          </defs>
          <image href={imageUrl} width={width} height={height} />
          {path && (
            <>
              <rect
                width={width}
                height={height}
                fill="#0a0d1a"
                fillOpacity={0.5}
                mask={`url(#${maskId})`}
              />
              <path
                d={path}
                fill="none"
                stroke="#d7ff3d"
                strokeWidth={3}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </>
          )}
        </svg>
      </div>
      {mode === 'oval' && (
        <div className="va-picker-sliders">
          {sliders.map(([key, label, min, max]) => (
            <label key={key}>
              <span>{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={0.01}
                value={oval[key]}
                onChange={(event) =>
                  setOval({ ...oval, [key]: Number(event.target.value) })
                }
              />
            </label>
          ))}
        </div>
      )}
      <div className="va-picker-actions">
        <button
          type="button"
          className="va-button va-button--primary"
          disabled={!ready}
          onClick={() => onApply(points)}
        >
          {m['svgai.animate.head_apply']()}
        </button>
        <button type="button" className="va-button" onClick={onWhole}>
          {m['svgai.animate.head_whole']()}
        </button>
      </div>
    </div>
  );
}
