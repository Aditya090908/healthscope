import { RISK_COLORS } from '../../utils/risk.js';

const THEMES = {
  dark: {
    grid: '#24364D',
    axis: '#AEC4DC',
    cursor: 'rgba(87, 230, 255, 0.08)',
    accent: '#57E6FF',
    previous: '#827AC1',
    text: '#F3FAFF',
    land: '#19314B',
    border: '#456281',
  },
  light: {
    grid: '#D7E4EE',
    axis: '#4D6278',
    cursor: 'rgba(4, 111, 143, 0.07)',
    accent: '#046F8F',
    previous: '#949BCB',
    text: '#0C1828',
    land: '#FFFFFF',
    border: '#9AB7C8',
  },
};

export function getChartTheme(theme) {
  const key = theme === 'light' ? 'light' : 'dark';
  return { ...THEMES[key], risk: RISK_COLORS[key], mode: key };
}
