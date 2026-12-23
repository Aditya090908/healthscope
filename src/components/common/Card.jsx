import { useContext, useLayoutEffect, useRef } from 'react';
import { MotionContext } from './Reveal.jsx';

// Observe the actual panel, including panels mounted after a feed resolves.
// One entrance per mount, with no scroll listeners or React frame updates.
export function ScrollBlock({ as: Tag = 'section', children, ...rest }) {
  const ref = useRef(null);
  const motion = useContext(MotionContext);
  useLayoutEffect(() => {
    if (!motion || !window.IntersectionObserver) return;
    const node = ref.current;
    const show = (animate) => {
      observer.disconnect();
      node.dataset.entrance = animate ? 'shown' : 'done';
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && node.dataset.entrance === 'waiting') show(true);
    }, { rootMargin: '0px 0px 36px' });
    const showFocused = () => show(false);
    node.dataset.entrance = 'waiting';
    observer.observe(node);
    node.addEventListener('focusin', showFocused, { once: true });
    return () => {
      observer.disconnect();
      node.removeEventListener('focusin', showFocused);
      delete node.dataset.entrance;
    };
  }, [motion]);

  return <Tag ref={ref} {...rest}>{children}</Tag>;
}

export function Card({ as = 'section', className = '', children, ...rest }) {
  return (
    <ScrollBlock as={as} className={`dashboard-card border border-line bg-panel ${className}`} {...rest}>
      {children}
    </ScrollBlock>
  );
}

export function CardHeader({ title, subtitle, actions, icon: Icon, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 px-5 pt-4 ${className}`}>
      <div className="flex min-w-0 flex-auto basis-64 items-start gap-2.5">
        {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
        <div className="min-w-0">
          <h2 className="dashboard-subhead text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
