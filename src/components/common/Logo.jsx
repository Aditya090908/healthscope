export function HealthMark({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <use href={import.meta.env.BASE_URL + 'favicon.svg#scope'} />
    </svg>
  );
}

export default function Logo({ className = '' }) {
  return (
    <a href="#/explore" className={`flex items-center gap-2.5 rounded-lg ${className}`} aria-label="HealthScope home">
      <HealthMark className="h-8 w-8 text-accent-fg" />
      <span className="text-base font-semibold tracking-tight text-ink">HealthScope</span>
    </a>
  );
}
