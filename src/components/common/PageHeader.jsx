export default function PageHeader({ title, description, actions, children }) {
  return (
    <header className="dashboard-intro mb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 max-w-[56rem]">
          <h1 className="text-ink">{title}</h1>
          {description && <p className="mt-2 leading-relaxed text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
