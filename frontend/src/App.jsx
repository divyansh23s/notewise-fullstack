import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Sidebar from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import NotesListPage from './pages/NotesListPage';
import NoteEditorPage from './pages/NoteEditorPage';
import InsightsPage from './pages/InsightsPage';
import SharedNotePage from './pages/SharedNotePage';
import { useAuthStore } from './store/authStore';

function AppLayout({ darkMode, toggleDark }) {
  return (
    <div className="app-layout">
      <Sidebar darkMode={darkMode} toggleDark={toggleDark} />
      <main className="app-main">
        <Routes>
          <Route path="/notes" element={<NotesListPage />} />
          <Route path="/notes/:id" element={<NoteEditorPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="*" element={<Navigate to="/notes" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const token = useAuthStore((s) => s.token);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('nw_dark') === 'true';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('nw_dark', darkMode);
  }, [darkMode]);

  const toggleDark = () => setDarkMode((d) => !d);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            fontSize: '14px',
          },
        }}
      />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={token ? <Navigate to="/notes" replace /> : <LoginPage />} />
        <Route path="/signup" element={token ? <Navigate to="/notes" replace /> : <SignupPage />} />
        <Route path="/shared/:shareId" element={<SharedNotePage />} />

        {/* Protected app routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/*" element={<AppLayout darkMode={darkMode} toggleDark={toggleDark} />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
