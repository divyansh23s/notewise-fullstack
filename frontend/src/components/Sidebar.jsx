import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import {
  FileText, LayoutDashboard, Search, LogOut, Menu, X, Plus, Sun, Moon
} from 'lucide-react';

export default function Sidebar({ darkMode, toggleDark }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(true);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { to: '/notes', icon: <FileText size={18} />, label: 'My Notes' },
    { to: '/insights', icon: <LayoutDashboard size={18} />, label: 'Insights' },
  ];

  const isActive = (path) => location.pathname.startsWith(path);

  return (
    <>
      {/* Mobile toggle */}
      <button
        className="sidebar-mobile-toggle"
        onClick={() => setOpen(!open)}
        aria-label="Toggle sidebar"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>

      <aside className={`sidebar ${open ? 'sidebar--open' : 'sidebar--closed'}`}>
        {/* Logo */}
        <div className="sidebar__logo">
          <div className="sidebar__logo-icon">✦</div>
          <span className="sidebar__logo-text">NoteWise</span>
        </div>

        {/* New Note */}
        <button
          className="sidebar__new-btn"
          onClick={async () => {
            const { createNote } = await import('../store/notesStore').then(m => m.useNotesStore.getState());
            const note = await createNote({ title: 'Untitled Note', content: '' });
            navigate(`/notes/${note._id}`);
          }}
        >
          <Plus size={16} />
          New Note
        </button>

        {/* Nav */}
        <nav className="sidebar__nav">
          {navLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={`sidebar__nav-link ${isActive(l.to) ? 'sidebar__nav-link--active' : ''}`}
            >
              {l.icon}
              <span>{l.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar__spacer" />

        {/* Dark mode toggle */}
        <button className="sidebar__theme-btn" onClick={toggleDark}>
          {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
        </button>

        {/* User */}
        <div className="sidebar__user">
          <div className="sidebar__avatar">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="sidebar__user-info">
            <p className="sidebar__user-name">{user?.name}</p>
            <p className="sidebar__user-email">{user?.email}</p>
          </div>
          <button
            className="sidebar__logout"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
