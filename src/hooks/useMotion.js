import { useLayoutEffect, useState } from 'react';

const compact = '(max-width: 679px), (max-width: 800px) and (orientation: portrait), (pointer: coarse) and (max-width: 1024px)';
const reduced = '(prefers-reduced-motion: reduce)';

// An explicit play choice only affects this tab. A change to the system
// preference returns control to the OS. Compact devices use native scrolling.
function settings() {
  return { mobile: matchMedia(compact).matches, reduce: matchMedia(reduced).matches };
}

export default function useMotion() {
  const [media,setMedia] = useState(settings);
  const [choice,setChoice] = useState(() => new URL(location.href).searchParams.get('motion'));
  function choose(value) {
    const url = new URL(location.href);
    if (value) url.searchParams.set('motion', value);
    else url.searchParams.delete('motion');
    history.replaceState(history.state, '', url);
    setChoice(value);
  }
  useLayoutEffect(() => {
    const layout = matchMedia(compact);
    const preference = matchMedia(reduced);
    const resize = () => setMedia(settings());
    const reset = () => { choose(null); resize(); };
    const restore = () => setChoice(new URL(location.href).searchParams.get('motion'));
    layout.addEventListener('change',resize);
    preference.addEventListener('change',reset);
    window.addEventListener('popstate',restore);
    return () => {
      layout.removeEventListener('change',resize);
      preference.removeEventListener('change',reset);
      window.removeEventListener('popstate',restore);
    };
  },[]);
  const enabled = choice === 'on' || (!media.reduce && choice !== 'off');
  return { enabled, mobile: media.mobile, toggle: () => choose(enabled ? 'off' : 'on') };
}
