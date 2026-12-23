import { useSyncExternalStore } from 'react';

function subscribe(onResize) {
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}

// Recharts reserves axis space in pixels. Scale it with the dashboard type.
function readScale() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
}

export default function useChartScale() {
  return useSyncExternalStore(subscribe, readScale);
}
