import { lazy, Suspense, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { api } from './lib/api.js';
import { StudentProvider } from './lib/student.jsx';
import TopBar from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Hub from './pages/Hub.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';

const Draw = lazy(() => import('./pages/Draw.jsx')); // heavy: loaded only on /draw

export default function App() {
  const [program, setProgram] = useState(null);
  const onDraw = useLocation().pathname === '/draw';

  useEffect(() => {
    api.program().then(setProgram).catch(() => setProgram(null));
  }, []);

  return (
    <StudentProvider>
      <div className={`flex flex-col overflow-x-hidden ${onDraw ? 'h-dvh' : 'min-h-screen'}`}>
        <TopBar program={program} />
        <main className={`flex-1 ${onDraw ? 'min-h-0' : ''}`}>
          <Routes>
            <Route path="/" element={<Hub program={program} />} />
            <Route path="/m/:code" element={<Hub program={program} />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/draw" element={<Suspense fallback={null}><Draw /></Suspense>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        {!onDraw && <Footer program={program} />}
      </div>
    </StudentProvider>
  );
}
