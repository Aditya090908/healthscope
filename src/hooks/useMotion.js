import { useLayoutEffect, useState } from 'react';

const compact = '(max-width: 679px), (max-width: 800px) and (orientation: portrait), (pointer: coarse) and (max-width: 1024px)';
const reduced = '(prefers-reduced-motion: reduce)';

// The standard link and legacy ?motion=on links open the same experience.
const motionEnabled = () => new URL(location.href).searchParams.get('motion') !== 'off';

export default function useMotion() {
  const [mobile,setMobile] = useState(() => matchMedia(compact).matches);
  const [enabled,setEnabled] = useState(motionEnabled);
  function choose(play) {
    const url = new URL(location.href);
    if (play) url.searchParams.delete('motion');
    else url.searchParams.set('motion', 'off');
    history.replaceState(history.state, '', url);
    setEnabled(play);
  }
  useLayoutEffect(() => {
    const layout = matchMedia(compact);
    const preference = matchMedia(reduced);
    const resize = () => setMobile(layout.matches);
    // Honor a switch to reduced motion while the site is open.
    const pause = event => { if (event.matches) choose(false); };
    const restore = () => setEnabled(motionEnabled());
    layout.addEventListener('change',resize);
    preference.addEventListener('change',pause);
    window.addEventListener('popstate',restore);
    return () => {
      layout.removeEventListener('change',resize);
      preference.removeEventListener('change',pause);
      window.removeEventListener('popstate',restore);
    };
  },[]);
  return { enabled, mobile, toggle: () => choose(!enabled) };
}
