import * as Plot from '@observablehq/plot';
import { format } from 'd3';

export type Row = Record<string, string | number | Date | null | undefined>;

export interface ChartOptions {
  /** Shown above the chart, and read out by screen readers. */
  title: string;
  type?: 'line' | 'step' | 'dot' | 'bar';
  /** Column names. */
  x: string;
  y: string;
  /** Column that splits the data into coloured lines, dots or bars. */
  series?: string;
  /** Column to print next to each point. Use the y column to print the values. */
  label?: string;
  /** Column with the size of the error bar, drawn as y ± error. */
  error?: string;
  xLabel?: string;
  yLabel?: string;
  /** d3-format for y values, such as ".0%" or ",.1f". */
  format?: string;
  height?: number;
}

const COLORS = [1, 2, 3, 4, 5, 6].map((n) => `var(--c${n})`);

export function drawChart(rows: Row[], options: ChartOptions, width: number, log: boolean) {
  const { title, type = 'line', x, y, series, label, error, height = 360 } = options;
  const { xLabel = x, yLabel = y } = options;
  const isBar = type === 'bar';
  const isGrouped = isBar && series !== undefined;
  const color = series ?? COLORS[0];
  const formatY = options.format ? format(options.format) : String;

  // Categories keep the order they have in the data.
  const unique = (column: string) => [...new Set(rows.map((row) => row[column]))];
  const position = isGrouped ? { fx: x, x: series } : { x };
  const errorOf = (row: Row) => (error && row[error] != null ? Number(row[error]) : 0);

  // The tooltip belongs to the main mark. A separate Plot.tip never shows on grouped bars.
  const tooltip = {
    ...(label && label !== y && { channels: { [label]: label } }),
    tip: {
      pointer: type === 'dot' ? ('xy' as const) : ('x' as const),
      maxRadius: type === 'dot' ? 40 : Infinity, // lines and bars: always the nearest one
      format: { y: options.format ?? true },
    },
  };

  return Plot.plot({
    width,
    height,
    ariaLabel: title,
    style: { background: 'none', fontFamily: 'inherit', fontSize: '13px', overflow: 'visible' },
    marginLeft: 52,
    marginBottom: 44,
    marginTop: 28,
    x: isGrouped
      ? { axis: null, domain: unique(series) }
      : { label: xLabel, labelArrow: 'none', ...(isBar ? { domain: unique(x) } : { inset: 12 }) },
    ...(isGrouped && { fx: { label: xLabel, labelArrow: 'none', domain: unique(x) } }),
    y: {
      label: yLabel,
      labelArrow: 'none',
      type: log ? 'log' : 'linear',
      tickFormat: options.format,
      ticks: 5,
      nice: true,
      grid: true,
    },
    ...(series && { color: { domain: unique(series), range: COLORS, legend: true } }),
    marks: [
      isBar ? [Plot.barY(rows, { ...position, y, fill: color, ...tooltip }), Plot.ruleY([0])] : null,
      type === 'line' || type === 'step'
        ? Plot.lineY(rows, {
            x,
            y,
            stroke: color,
            strokeWidth: 2,
            curve: type === 'step' ? 'step-after' : 'linear',
            ...tooltip,
          })
        : null,
      error
        ? Plot.ruleX(
            rows.filter((row) => row[error] != null),
            {
              ...position,
              y1: (row: Row) => Number(row[y]) - errorOf(row),
              y2: (row: Row) => Number(row[y]) + errorOf(row),
              marker: 'tick',
            },
          )
        : null,
      !isBar && (type !== 'line' || label)
        ? Plot.dot(rows, { x, y, fill: color, r: 5, ...(type === 'dot' && tooltip) })
        : null,
      label
        ? Plot.text(rows, {
            ...position,
            y: (row: Row) => Number(row[y]) + errorOf(row),
            text: label === y ? (row: Row) => formatY(Number(row[y])) : label,
            dy: -14,
          })
        : null,
    ],
  });
}
