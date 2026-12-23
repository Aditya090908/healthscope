import { Activity, Globe, Skull, Users } from 'lucide-react';
import useChartTheme from '../../hooks/useChartTheme.js';
import { formatInt, formatPercent } from '../../utils/format.js';
import { RISK_LEVELS } from '../../utils/risk.js';
import Sparkline from '../common/Sparkline.jsx';
import { Counter } from '../common/Reveal.jsx';

const ICONS = { outbreaks: Activity, countries: Globe, cases: Users, deaths: Skull };

// Plain-language status for each severity band on a metric.
const STATUS = { critical: 'Sharp rise', high: 'Rising', moderate: 'Holding steady', low: 'Improving' };

export default function MetricCard({ card }) {
  const t = useChartTheme();
  const Icon = ICONS[card.id];
  const sev = RISK_LEVELS[card.severity];
  const color = t.risk[card.severity];
  const sign = card.delta.abs > 0 ? '+' : card.delta.abs < 0 ? '−' : '';
  return (
    <article className="dashboard-metric min-w-0 border-t border-line-strong pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium text-ink">
          <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
          {card.label}
        </h2>
        <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium ${sev.badge}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} aria-hidden="true" />
          {STATUS[card.severity]}
        </span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <p className="dashboard-value"><Counter value={card.value}/></p>
        <Sparkline className="h-auto w-1/3 min-w-0" data={card.series} color={color} width={104} height={36} label={`${card.label}, last 30 days`} />
      </div>
      <p className="mt-1 text-xs text-ink-muted">{card.detail}</p>
      <p className="mt-2 text-xs text-ink-muted">
        <span className="font-semibold tabular-nums" style={{ color }}>
          {formatPercent(card.delta.pct)}
        </span>{' '}
        <span title={`${sign}${formatInt(Math.abs(card.delta.abs))} ${card.delta.unit}`}>
          ({sign}
          {formatInt(Math.abs(card.delta.abs))} {card.delta.unit})
        </span>{' '}
        {card.delta.label}
      </p>
    </article>
  );
}
