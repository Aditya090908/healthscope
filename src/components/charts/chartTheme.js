import { RISK_COLORS } from '../../utils/risk.js';

const THEMES = {
  dark: {
    grid: '#24364D',
    axis: '#AEC4DC',
    cursor: 'rgba(169, 208, 179, 0.08)',
    accent: '#B1D7BE',
    previous: '#C9896C',
    text: '#F3FAFF',
    land: '#2B4749',
    border: '#5B7B76',
  },
  light: {
    grid: '#D7E4EE',
    axis: '#4D6278',
    cursor: 'rgba(4, 111, 143, 0.07)',
    accent: '#256152',
    previous: '#B37860',
    text: '#0C1828',
    land: '#F4F2E4',
    border: '#9AB7C8',
  },
};

export function getChartTheme(theme) {
  const key = theme === 'light' ? 'light' : 'dark';
  return { ...THEMES[key], risk: RISK_COLORS[key], mode: key };
}
