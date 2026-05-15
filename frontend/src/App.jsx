import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import RouteAI   from './pages/RouteAI';
import Reports   from './pages/Reports';
import PageShell from './components/layout/PageShell';
import DemoPanel from './components/shared/DemoPanel';

const isDemo = new URLSearchParams(window.location.search).get('demo') === 'true';

export default function App() {
  return (
    <BrowserRouter>
      <PageShell>
        <Routes>
          <Route path="/"          element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/route-ai"  element={<RouteAI />} />
          <Route path="/reports"   element={<Reports />} />
        </Routes>
        {isDemo && <DemoPanel />}
      </PageShell>
    </BrowserRouter>
  );
}
