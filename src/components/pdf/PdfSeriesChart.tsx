import { formatDate, type DateKey } from '../../lib/dates';
import { formatInteger } from '../../lib/format';
import { PdfEmpty } from './PdfDocument';

interface ChartPoint { key: DateKey; values: (number | null)[] }
interface Series { label: string; color: string }

const W = 688, H = 178, LEFT = 56, RIGHT = 16, TOP = 10, BOTTOM = 31;
const PLOT_W = W - LEFT - RIGHT, PLOT_H = H - TOP - BOTTOM;

/** SVG vetorial com medidas fixas: independente do viewport, de animações e de tooltips. */
export function PdfSeriesChart({ title, points, series, type, percent = false, note }: {
  title: string; points: ChartPoint[]; series: Series[]; type: 'line' | 'bar'; percent?: boolean; note?: string;
}) {
  const values = points.flatMap(point => point.values.filter((value): value is number => value !== null));
  if (!values.length || (type === 'bar' && !values.some(value => value > 0))) {
    return <div className="pdf-chart"><h3>{title}</h3><PdfEmpty>Sem dados no período selecionado.</PdfEmpty></div>;
  }
  const largest = Math.max(1, ...values);
  const magnitude = 10 ** Math.floor(Math.log10(largest / 4));
  const step = Math.max(1, Math.ceil(largest / 4 / magnitude) * magnitude);
  const max = percent ? 100 : step * 4;
  const slot = PLOT_W / points.length;
  const x = (index: number) => type === 'bar' ? LEFT + slot * (index + .5) : LEFT + (points.length === 1 ? PLOT_W / 2 : PLOT_W * index / (points.length - 1));
  const y = (value: number) => TOP + PLOT_H * (1 - value / max);
  const barWidth = Math.min(20, slot * .78 / series.length);
  const ticks = Array.from(new Set(Array.from({ length: Math.min(5, points.length) }, (_, i) => Math.round(i * (points.length - 1) / Math.max(1, Math.min(5, points.length) - 1)))));
  const shortDate = (key: DateKey) => formatDate(key, { day: '2-digit', month: '2-digit', year: '2-digit' });
  return <div className="pdf-chart">
    <h3>{title}</h3>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} fontFamily="Arial, sans-serif" fontSize="11">
      {Array.from({ length: 5 }, (_, i) => {
        const value = max * i / 4;
        return <g key={i}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(value)} y2={y(value)} stroke="#d5deea" strokeDasharray={i ? '4 3' : undefined} />
          <text x={LEFT - 7} y={y(value) + 4} textAnchor="end" fill="#4b5d73">{formatInteger(value)}{percent ? '%' : ''}</text>
        </g>;
      })}
      {series.map((item, si) => type === 'bar' ? <g key={item.label}>
        {points.map((point, i) => {
          const value = point.values[si];
          return value !== null && value > 0 ? <rect key={point.key} x={x(i) + (si - (series.length - 1) / 2) * barWidth - barWidth / 2} y={y(value)} width={barWidth} height={y(0) - y(value)} fill={item.color} /> : null;
        })}
      </g> : <g key={item.label}>
        <path d={points.map((point, i) => {
          const value = point.values[si];
          return value === null ? '' : `${i === 0 || points[i - 1].values[si] === null ? 'M' : 'L'} ${x(i)} ${y(value)}`;
        }).join(' ')} fill="none" stroke={item.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.length <= 40 && points.map((point, i) => point.values[si] !== null && <circle key={point.key} cx={x(i)} cy={y(point.values[si]!)} r="3" fill={item.color} />)}
      </g>)}
      {ticks.map(i => <text key={i} x={x(i)} y={H - 8} fill="#4b5d73" textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{shortDate(points[i].key)}</text>)}
    </svg>
    <div className="pdf-legend">
      {series.map(item => <span key={item.label} className="pdf-legend-item"><span className="pdf-swatch" style={{ backgroundColor: item.color }} />{item.label}</span>)}
    </div>
    {note && <p className="pdf-caption">{note}</p>}
  </div>;
}
