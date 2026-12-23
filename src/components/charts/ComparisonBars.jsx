import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useChartScale from '../../hooks/useChartScale.js';
import useChartTheme from '../../hooks/useChartTheme.js';
import { formatCompact } from '../../utils/format.js';
import ChartTooltip, { ChartLegend } from './ChartTooltip.jsx';

/** Grouped bars comparing a current period with the one before it. rows: [{ name, current, previous? }] */
export default function ComparisonBars({ rows, currentLabel = 'Current period', previousLabel = 'Previous period', height = 280, ariaLabel }) {
  const t = useChartTheme();
  const scale = useChartScale();
  const tick = { fill: t.axis, fontSize: 14 * scale };
  const hasPrevious = rows.some((r) => r.previous != null);
  return (
    <div className="w-full overflow-x-auto" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" minWidth={(72 + rows.length * 114) * scale} height={height * scale}>
        <BarChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }} barGap={3}>
          <CartesianGrid stroke={t.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis height={34 * scale} dataKey="name" tick={tick} tickLine={false} axisLine={{ stroke: t.grid }} interval={0} />
          <YAxis tickFormatter={formatCompact} tick={tick} tickLine={false} axisLine={false} width={56 * scale} />
          <Tooltip content={<ChartTooltip valueFormatter={formatCompact} />} cursor={{ fill: t.cursor }} />
          {hasPrevious && <Legend content={<ChartLegend />} />}
          {hasPrevious && <Bar isAnimationActive={false} dataKey="previous" name={previousLabel} fill={t.previous} radius={[3, 3, 0, 0]} maxBarSize={28 * scale} />}
          <Bar isAnimationActive={false} dataKey="current" name={currentLabel} fill={t.accent} radius={[3, 3, 0, 0]} maxBarSize={28 * scale} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
