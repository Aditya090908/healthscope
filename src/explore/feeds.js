import { useCallback, useEffect, useState } from 'react';
import { fetchWhoReports } from '../services/whoApi.js';
import { fetchLatestCDCSurveillance } from '../services/cdcApi.js';
import { countryByName } from './places.js';

// Keys are exact location suffixes in WHO headlines. Ambiguous and regional
// reports remain in the list and never acquire an inferred outbreak location.
const aliases = {
  'Democratic Republic of the Congo': 'DR Congo',
  'United States of America': 'United States',
  'Syrian Arab Republic': 'Syria',
  'Kingdom of Saudi Arabia': 'Saudi Arabia',
  'Russian Federation': 'Russia',
  'Republic of Korea': 'South Korea',
  'South Sudan': 'S. Sudan',
  'Dominican Republic': 'Dominican Rep.',
  'Equatorial Guinea': 'Eq. Guinea',
  'Viet Nam': 'Vietnam',
  'United Republic of Tanzania': 'Tanzania',
  'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
};
const countries = new Map([...Object.keys(countryByName).map(name => [name, name]), ...Object.entries(aliases)]
  .map(([key, name]) => [key.toLowerCase(), name]));

export function locate(title) {
  // Accept only an entire recognized country list, never substring matches
  // such as Niger in Nigeria. Preserve regional publications without a pin.
  const separators=[...(title||'').matchAll(/[-–—]/g)];
  const comma=title?.match(/,/);
  if(comma && !separators.some(m=>m.index<comma.index))separators.unshift(comma);
  for (const match of separators) {
    const suffix = title.slice(match.index+1).trim().replace(/\.$/,'').toLowerCase();
    const lookup = text => countries.get(text) || countries.get(text.replace(/^the /,''));
    const names=lookup(suffix)?[lookup(suffix)]:suffix.split(/,\s*(?:and )?| and /).map(lookup);
    if(names.every(name=>countryByName[name])) return [...new Set(names)].map(name=>countryByName[name]);
  }
  return [];
}

export async function whoData(signal) {
  const { data } = await fetchWhoReports(20, signal);
  return data.map(report => ({
    id: report.id || report.title,
    title: report.title,
    date: report.publication_date,
    url: report.source_url,
    places: locate(report.title),
    modified: report.last_modified,
    summary: report.summary || report.overview || '',
  }));
}

export async function cdcData(signal) {
  const result = await fetchLatestCDCSurveillance(signal);
  // Use the published aggregate. Regional rows overlap individual states.
  const rows = result.records.filter(row => row.reporting_area === 'U.S. Residents');
  return { rows, fetched: result.fetched_at, week: result.reporting_week, year: Number(result.reporting_year), complete: result.pagination?.complete };
}

const interval = 5 * 60 * 1000;
export function useFeed(fetcher, enabled = true) {
  const [request, setRequest] = useState(0);
  const refresh = useCallback(() => setRequest(n => n + 1), []);
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let active = false;
    let last = 0;
    let controller;
    async function update() {
      if (active || document.hidden || Date.now() - last < interval) return;
      active = true;
      last = Date.now();
      controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 95000);
      setState(prev => ({ ...prev, loading: true, error: false }));
      try {
        const data = await fetcher(controller.signal);
        if (!disposed) setState({ data, time: new Date(), loading: false });
      } catch {
        if (!disposed) setState(prev => ({ ...prev, loading: false, error: true }));
      } finally {
        clearTimeout(timer);
        active = false;
      }
    }
    const start = setTimeout(update, 0);
    const poll = setInterval(update, interval);
    document.addEventListener('visibilitychange', update);
    return () => {
      disposed = true;
      clearTimeout(start);
      clearInterval(poll);
      controller?.abort();
      document.removeEventListener('visibilitychange', update);
    };
  }, [fetcher, request, enabled]);
  return { ...state, refresh };
}
