import type { CSSProperties, ReactNode } from 'react';

/**
 * Drafting annotation vocabulary — Swiss/architectural dimension lines,
 * leaders and labels. Every red mark in the essay comes from here so the
 * live annotations share one hairline, one label style and one placement
 * discipline (labels live in the plate margin, never on specimen content).
 */

export interface Pt {
  x: number;
  y: number;
}

export function AnnoLabel({
  children,
  className = 'anno annol',
  style,
  ariaHidden,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  ariaHidden?: boolean;
}) {
  return (
    <span className={className} data-anno style={style} aria-hidden={ariaHidden ? 'true' : undefined}>
      {children}
    </span>
  );
}

/** 1px leader with a 2px target dot. Coordinates are in the parent SVG's user space. */
export function Leader({ from, to, dot = 2.2 }: { from: Pt; to: Pt; dot?: number }) {
  return (
    <g aria-hidden="true">
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--sl-red)" strokeWidth={1} />
      <circle cx={from.x} cy={from.y} r={dot} fill="var(--sl-red)" />
    </g>
  );
}

/** Thin dashed extension line from a measured edge to the dimension line. */
export function ExtensionLine({ from, to }: { from: Pt; to: Pt }) {
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke="var(--sl-red)"
      strokeOpacity={0.5}
      strokeWidth={1}
      strokeDasharray="2 3"
    />
  );
}

export interface DimLineProps {
  orientation: 'h' | 'v';
  /** y coordinate for horizontal lines, x coordinate for vertical lines */
  at: number;
  from: number;
  to: number;
  tick?: number;
  extensionLines?: Array<{ from: Pt; to: Pt }>;
  /** CSS selectors of the geometry being measured, for the automated geometry audit */
  refFrom?: string;
  refTo?: string;
}

export function DimLine({ orientation, at, from, to, tick = 4, extensionLines = [], refFrom, refTo }: DimLineProps) {
  const a: Pt = orientation === 'h' ? { x: from, y: at } : { x: at, y: from };
  const b: Pt = orientation === 'h' ? { x: to, y: at } : { x: at, y: to };
  return (
    <g
      data-dimline={orientation}
      data-measure-from={`${a.x},${a.y}`}
      data-measure-to={`${b.x},${b.y}`}
      data-ref-from={refFrom}
      data-ref-to={refTo}
      aria-hidden="true"
    >
      {extensionLines.map((l, i) => (
        <ExtensionLine key={i} from={l.from} to={l.to} />
      ))}
      <line data-dim-main x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--sl-red)" strokeWidth={1} strokeOpacity={0.8} shapeRendering="crispEdges" />
      {orientation === 'h' ? (
        <>
          <line x1={a.x} y1={a.y - tick} x2={a.x} y2={a.y + tick} stroke="var(--sl-red)" strokeWidth={1} shapeRendering="crispEdges" />
          <line x1={b.x} y1={b.y - tick} x2={b.x} y2={b.y + tick} stroke="var(--sl-red)" strokeWidth={1} shapeRendering="crispEdges" />
        </>
      ) : (
        <>
          <line x1={a.x - tick} y1={a.y} x2={a.x + tick} y2={a.y} stroke="var(--sl-red)" strokeWidth={1} shapeRendering="crispEdges" />
          <line x1={b.x - tick} y1={b.y} x2={b.x + tick} y2={b.y} stroke="var(--sl-red)" strokeWidth={1} shapeRendering="crispEdges" />
        </>
      )}
    </g>
  );
}
