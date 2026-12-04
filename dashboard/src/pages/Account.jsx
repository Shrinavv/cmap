import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { explainError } from '../api/client.js';
import useAuthStore from '../store/authStore.js';

// NEW PAGE: "My account". Lets a person delete their account and every piece of data linked to it.
const Account = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleDelete = async (e) => {
    e.preventDefault();
    setError('');
    if (!sure) { setError('Please tick the box to confirm.'); return; }
    setBusy(true);
    try {
      await api.post('/auth/delete-account', { password });
      logout();
      navigate('/login');
    } catch (err) {
      setError(explainError(err, 'Could not delete the account'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '700px', margin: '0 auto' }}>
      <h1>My account</h1>
      <p style={{ color: '#6b7280' }}>Signed in as <strong>{user?.email}</strong></p>

      <div style={{ marginTop: 30, padding: 25, border: '2px solid #ef4444', borderRadius: 12, background: '#fff' }}>
        <h2 style={{ marginTop: 0, color: '#b91c1c' }}>Delete my account</h2>
        <p>
          This permanently deletes your login, your synced cookie list, your saved reports, your consents and
          your grievances from our server. It cannot be undone.
        </p>
        <p style={{ color: '#6b7280', fontSize: 14 }}>
          A complaint email that was already sent to a website cannot be taken back.
        </p>

        <form onSubmit={handleDelete} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="password"
            placeholder="Type your password to confirm"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ padding: 10, border: '1px solid #d1d5db', borderRadius: 4 }}
          />
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />{' '}
            I understand this cannot be undone.
          </label>
          {error && <p style={{ color: '#b91c1c', margin: 0 }}>{error}</p>}
          <button
            type="submit"
            disabled={busy}
            style={{ padding: '0.8rem', background: '#dc2626', color: '#fff', border: 0, borderRadius: '2rem', cursor: busy ? 'wait' : 'pointer' }}
          >
            {busy ? 'Deleting...' : 'Delete my account and data'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Account;
