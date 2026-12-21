import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Explorer from './explore/Explorer.jsx';
import useHashRoute from './hooks/useHashRoute.js';
import { AppProvider } from './context/AppContext.jsx';

const Dashboard = lazy(() => import('./App.jsx'));

function Site() {
  const route = useHashRoute();
  if (route.name === 'explore') return <Explorer />;
  return (
    <Suspense fallback={<p role="status" className="p-8">Opening dashboard…</p>}>
      <AppProvider><Dashboard route={route} /></AppProvider>
    </Suspense>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
