import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/');
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <nav className="nav" aria-label="Main navigation">
        <Link className="nav-brand" to="/" onClick={closeMenu}>
          <span aria-hidden="true">🔍</span> Lost &amp; Found <em>Citywide</em>
        </Link>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕ Close' : '☰ Menu'}
        </button>

        <div className={`nav-collapse ${menuOpen ? 'open' : ''}`}>
          <div className="nav-links">
            <NavLink to="/" end onClick={closeMenu}>
              Browse
            </NavLink>
            <NavLink to="/report" onClick={closeMenu}>
              Report Item
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/my-reports" onClick={closeMenu}>
                  My Reports
                </NavLink>
                <NavLink to="/profile" onClick={closeMenu}>
                  Profile
                </NavLink>
              </>
            )}
          </div>

          <div className="nav-actions">
            {isAuthenticated ? (
              <>
                <Link className="nav-user-pill" to="/profile" onClick={closeMenu}>
                  {user.name.split(' ')[0]}
                </Link>
                <button
                  type="button"
                  className="btn-nav btn-nav-outline"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link className="btn-nav btn-nav-outline" to="/login" onClick={closeMenu}>
                  Log in
                </Link>
                <Link className="btn-nav btn-nav-solid" to="/signup" onClick={closeMenu}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
