import { useLayoutEffect, useRef } from 'react';
import { DataNoticeBar } from '../components/common/DataStatus.jsx';
import { NotificationsMenu, SettingsMenu, ThemeToggle } from '../components/common/HeaderMenus.jsx';
import Logo from '../components/common/Logo.jsx';
import SearchBox from '../components/common/SearchBox.jsx';
import CountryPanel from '../components/country/CountryPanel.jsx';
import PrintReport from '../components/print/PrintReport.jsx';
import { NAV_ITEMS } from './navigation.js';
import { MotionContext } from '../components/common/Reveal.jsx';
import useDashboardMotion from './useDashboardMotion.js';
import './dashboard.css';

export default function AppShell({ route, children }) {
  const motion = useDashboardMotion(route);
  const section = NAV_ITEMS.findIndex(({ id }) => route.name === id);
  const navigation = useRef(null);

  useLayoutEffect(() => {
    // Keep the current destination visible when arriving via search or a deep link.
    const nav = navigation.current;
    const link = nav.querySelector('[aria-current]');
    if (!link) return;
    const bounds = nav.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.left < bounds.left || item.right > bounds.right) {
      nav.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2;
    }
  }, [section]);

  return (
    <>
      <div className="dashboard-shell healthscope-print-hide flex min-h-screen flex-col" data-motion={motion ? 'on' : 'off'}>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-canvas">
          Skip to content
        </a>
        <DataNoticeBar />
        <header className="dashboard-header sticky top-0 z-30 border-b border-line bg-canvas/95">
          <div className="mx-auto flex dashboard-width flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 sm:px-6">
            <Logo className="order-1" />
            <nav ref={navigation} aria-label="Primary" className="order-5 -mx-1 w-full overflow-x-auto">
              <ul className="flex min-w-max items-center gap-1 px-1 lg:px-0">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const active = route.name === id;
                  return (
                    <li key={id}>
                      <a
                        href={`#/${id}`}
                        aria-current={active ? 'page' : undefined}
                        className="dashboard-link flex items-center gap-2 whitespace-nowrap px-3 py-3 font-medium transition-colors"
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="order-4 w-full md:order-2 md:ml-auto md:w-[22rem]">
              <SearchBox />
            </div>
            <div className="order-2 ml-auto flex items-center gap-2 md:order-3 md:ml-0">
              <ThemeToggle />
              <NotificationsMenu />
              <SettingsMenu />
            </div>
          </div>
        </header>

        <main id="main" className="mx-auto w-full dashboard-width flex-1 px-4 py-8 sm:px-6">
          {section >= 0 && (
            <p key={route.name} className="dashboard-kicker">
              <span>{String(section + 1).padStart(2, '0')}</span> {NAV_ITEMS[section].label}
            </p>
          )}
          <MotionContext.Provider value={motion}>{children}</MotionContext.Provider>
        </main>

        <footer className="border-t border-line px-4 py-6 text-xs text-ink-muted sm:px-6">
          <div className="mx-auto flex dashboard-width flex-wrap items-center justify-between gap-3">
            <p>Global dashboard metrics are simulated. WHO reports and provisional CDC records use official feeds. Map boundaries by Natural Earth.</p>
            <p>HealthScope · Built by Aditya Kumar. MIT License.</p>
          </div>
        </footer>
        <CountryPanel />
      </div>

      <PrintReport />
    </>
  );
}
