import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import RouteAI from './pages/RouteAI';
import PageShell from './components/layout/PageShell';

export default function App() {
  return (
    <BrowserRouter>
      <PageShell>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/route-ai" element={<RouteAI />} />
        </Routes>
      </PageShell>
    </BrowserRouter>
  );
}
