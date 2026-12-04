import { useEffect, useState } from 'react';
import api, { explainError } from '../api/client';
import CookieTable from '../components/CookieTable.jsx';

const Dashboard = () => {
  const [cookies, setCookies] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/cookies')
      .then(res => setCookies(res.data.cookies))
      .catch(err => setError(explainError(err, 'Could not load your cookies')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: '1rem' }}>
      <h1>My Synced Cookies</h1>
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}
      {!loading && !error && cookies.length === 0 && (
        <p>No cookies synced yet. In the extension, open the Account tab and press "Sync cookie list".</p>
      )}
      <CookieTable cookies={cookies} />
    </div>
  );
};

export default Dashboard;
