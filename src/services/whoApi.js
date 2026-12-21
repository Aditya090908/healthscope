
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export function reportUrl(value) {
  if (!value) return null;
  const prefix = '/emergencies/disease-outbreak-news/item/';
  try {
    const path = /^\/?[\w-]+$/.test(value) ? prefix + value.replace(/^\//, '') : value;
    const url = new URL(path, 'https://www.who.int');
    return url.origin === 'https://www.who.int' && url.pathname.startsWith(prefix) ? url.href : null;
  } catch {
    return null;
  }
}

export async function fetchWhoReports(limit = 20, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/outbreaks?limit=${limit}`, { signal }
  );

  if (!response.ok) {
    throw new Error(
      `WHO API request failed: ${response.status}`
    );
  }

  const result = await response.json();

  if (!Array.isArray(result.data)) {
    throw new Error('Invalid WHO API response');
  }

  return result;
}
