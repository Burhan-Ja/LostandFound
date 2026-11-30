import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

export default function ProfilePage() {
  const { user, updateUserState, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [city, setCity] = useState(user?.city || 'Karachi');
  const [phone, setPhone] = useState(user?.phone || '');
  const [password, setPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password && password.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        email: email.trim(),
        city: city.trim() || 'Karachi',
        phone: phone.trim(),
      };
      if (password) body.password = password;

      const res = await apiRequest('/api/users/me', {
        method: 'PUT',
        body,
      });
      updateUserState(res.user);
      setPassword('');
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    const confirmed = window.confirm(
      'Delete your account and all of your reports permanently? This cannot be undone.'
    );
    if (!confirmed) return;

    setDeleting(true);
    setError('');
    try {
      await apiRequest('/api/users/me', { method: 'DELETE' });
      logout();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not delete account.');
      setDeleting(false);
    }
  }

  return (
    <div className="page-container">
      <div className="form-card">
        <h2>My Profile</h2>
        <p>Update your account details or password, or permanently delete your account.</p>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleSave} noValidate>
          <div className="form-group">
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="profile-email">Email address</label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="profile-city">City</label>
              <input
                id="profile-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-phone">Phone</label>
              <input
                id="profile-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="profile-password">New password (leave blank to keep current)</label>
            <input
              id="profile-password"
              type="password"
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <div className="danger-zone">
          <h3>Danger Zone</h3>
          <p>
            Deleting your account permanently removes your profile and all reports you posted.
          </p>
          <button
            type="button"
            className="btn btn-danger-outline"
            disabled={deleting}
            onClick={handleDeleteAccount}
          >
            {deleting ? 'Deleting account...' : 'Delete My Account'}
          </button>
        </div>
      </div>
    </div>
  );
}
