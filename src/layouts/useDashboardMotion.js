import { useContext, useLayoutEffect, useSyncExternalStore } from 'react';
import Lenis from 'lenis';
import { MotionContext } from '../components/common/Reveal.jsx';
import { useApp } from '../context/AppContext.jsx';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const desktop = matchMedia('(min-width: 801px) and (pointer: fine)');

function subscribe(notify) {
  reduced.addEventListener('change', notify);
  desktop.addEventListener('change', notify);
  return () => {
    reduced.removeEventListener('change', notify);
    desktop.removeEventListener('change', notify);
  };
}

function readMode() {
  return reduced.matches ? 'off' : desktop.matches ? 'desktop' : 'touch';
}

export default function useDashboardMotion(route) {
  const enabled = useContext(MotionContext);
  const mode = useSyncExternalStore(subscribe, readMode);
  const { selectedCode } = useApp();
  const glide = enabled && mode === 'desktop' && !selectedCode;

  useLayoutEffect(() => {
    if (!glide) return;

    // Keep touch, horizontal tables, map zoom and vertically scrolling
    // menus in the browser's hands.
    const scroll = new Lenis({
      lerp: .105,
      syncTouch: false,
      virtualScroll: ({ event, deltaX, deltaY }) =>
        !event.shiftKey && Math.abs(deltaY) >= Math.abs(deltaX),
      prevent: node => node.matches('select, textarea, [role="listbox"], .overflow-y-auto'),
    });

    // Only run while easing. Bound the time step so a costly first map
    // paint or a backgrounded tab cannot skip most of a wheel gesture.
    let frame = null;
    let last = 0;
    let time = 1;
    scroll.raf(time);
    function advance(now) {
      time += Math.min(32, Math.max(0, now - last));
      last = now;
      scroll.raf(time);
      frame = scroll.isAnimating ? requestAnimationFrame(advance) : null;
    }
    scroll.on('virtual-scroll', ({ event }) => {
      if (frame !== null || event.type !== 'wheel') return;
      last = performance.now();
      frame = requestAnimationFrame(advance);
    });

    // Yield immediately if focus, a shortcut or navigation moves the document.
    const interrupt = () => {
      if (scroll.isScrolling === 'smooth') scroll.reset();
    };
    window.addEventListener('hashchange', interrupt);
    window.addEventListener('keydown', interrupt);
    window.addEventListener('focusin', interrupt);
    window.addEventListener('pointerdown', interrupt);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', interrupt);
      window.removeEventListener('keydown', interrupt);
      window.removeEventListener('focusin', interrupt);
      window.removeEventListener('pointerdown', interrupt);
      scroll.destroy();
    };
  }, [glide, route]);

  return enabled && mode !== 'off';
}
