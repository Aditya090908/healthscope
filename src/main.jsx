import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Logo from './components/common/Logo.jsx';
import Explorer from './explore/Explorer.jsx';
import useHashRoute from './hooks/useHashRoute.js';
import useMotion from './hooks/useMotion.js';
import { MotionContext } from './components/common/Reveal.jsx';
import { AppProvider } from './context/AppContext.jsx';

const Dashboard = lazy(() => import('./App.jsx'));

function Site() {
  const route = useHashRoute();
  const motion = useMotion();
  return <MotionContext.Provider value={motion.enabled}>
    {route.name === 'explore' ? <Explorer motion={motion} /> :
    <Suspense fallback={<div role="status" className="flex items-center gap-4 p-8"><Logo/> Opening dashboard…</div>}>
      <AppProvider><Dashboard route={route} /></AppProvider>
    </Suspense>
    }
  </MotionContext.Provider>;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
