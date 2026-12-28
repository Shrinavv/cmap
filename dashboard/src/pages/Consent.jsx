import { useEffect, useState } from 'react';
import api, { explainError } from '../api/client';
import ConsentCard from '../components/ConsentCard';

const Consent = () => {
  const [consents, setConsents] = useState([]);
  const [grievances, setGrievances] = useState([]);
  // CHANGED: the extension opens /consent?domain=example.com, so prefill the field from the URL
  const [domain, setDomain] = useState(new URLSearchParams(window.location.search).get('domain') || '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const [messageBad, setMessageBad] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [consentRes, grievanceRes] = await Promise.all([
        api.get('/consent'),
        api.get('/consent/grievances')
      ]);
      setConsents(consentRes.data.consents || []);
      setGrievances(grievanceRes.data.grievances || []);
    } catch (err) {
      setLoadError(explainError(err, 'Could not load your consents and grievances'));
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // NEW: Withdraw. This marks YOUR record as withdrawn. It cannot cancel the website's own consent,
  // so we say what to do next.
  const handleWithdraw = async (consent) => {
    setMessageBad(false);
    try {
      await api.post('/consent/withdraw', { consentId: consent._id });
      setMessage(
        `Marked as withdrawn for ${consent.domain || 'this record'}. The website itself is not told. ` +
        `To stop tracking, use the website's "cookie settings" link and delete its cookies in the extension (Cookies tab). ` +
        `If it keeps tracking you, file a grievance below.`
      );
      fetchData();
    } catch (err) {
      setMessageBad(true);
      setMessage('❌ ' + explainError(err, 'Could not withdraw consent'));
    }
  };

  // NEW: "File a grievance about this site" fills in the form and scrolls to it
  const handleComplain = (d) => {
    setDomain(d);
    setSubject(`Cookie consent on ${d}`);
    const el = document.getElementById('grievance-form');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitGrievance = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setMessageBad(false);

    try {
      await api.post('/consent/grievance', { domain, subject, description });
      setMessage("✅ Grievance saved. We will try to find the website's contact email and send it. The status below will update.");
      setDomain(''); setSubject(''); setDescription('');
      fetchData();
    } catch (err) {
      setMessageBad(true);
      setMessage('❌ ' + explainError(err, 'Failed to file grievance'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '1100px', margin: '0 auto' }}>
      <h1>DPDP Consent & Grievance Management</h1>
      {loadError && <p style={{ color: '#b91c1c' }}>{loadError}</p>}

      {/* Consents */}
      <h2 style={{ margin: '30px 0 15px' }}>Your cookie choices</h2>
      <p style={{ color: '#6b7280', fontSize: 14, marginTop: -8 }}>
        What you clicked on each website's cookie banner. This is your own record, not a legal consent register held by the website.
      </p>
      {consents.length === 0 ? (
        <p>
          Nothing recorded yet. In the extension, open the Account tab and turn on "Record my cookie choices",
          then click Accept or Reject on a website's cookie banner. You can also press "Record my cookie choice" in the report.
        </p>
      ) : (
        consents.map(c => <ConsentCard key={c._id} consent={c} onWithdraw={handleWithdraw} onComplain={handleComplain} />)
      )}

      {/* File Grievance */}
      <div id="grievance-form" style={{ marginTop: '50px', padding: '25px', border: '2px solid #ef4444', borderRadius: '12px', background: '#fff' }}>
        <h2 style={{ color: '#b91c1c' }}>File a Grievance</h2>
        <form onSubmit={handleSubmitGrievance}>
          <input
            type="text"
            placeholder="Domain (e.g. google.com)"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            required
            style={{ width: '50%', padding: '12px', margin: '10px 0', fontSize: '16px',border:"2px solid #d1d5db",borderRadius:"4px" }}
          /><br></br>
          <input
            type="text"
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            style={{ width: '95%', padding: '12px', margin: '10px 0', fontSize: '16px',border:"2px solid #d1d5db",borderRadius:"4px" }}
          />
          <textarea
            placeholder="Describe your grievance in detail..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows="5"
            required
            style={{ width: '95%', padding: '12px', margin: '10px 0', fontSize: '16px',border:"2px solid #d1d5db",borderRadius:"4px",resize:"none" }}
          />

          <button type="submit" disabled={loading} style={{padding:'12px 25px', background:'#dc2626', color:'white', border:'none', borderRadius:'6px',
              fontSize: '16px'}}>
            {loading ? 'Submitting...' : 'Submit & Notify Website'}
          </button>
        </form>
        {message && <p style={{marginTop:'15px', color: messageBad ? '#b91c1c' : 'green'}}>{message}</p>}
      </div>

      {/* User's Grievances - View Only */}
      <h2 style={{ margin: '50px 0 20px' }}>Your Grievances</h2>
      {grievances.length === 0 ? (
        <p>You have not filed any grievances yet.</p>
      ) : (
        grievances.map(g => (
          <div key={g._id} style={{ border: '1px solid #ddd', padding: '20px', margin: '15px 0', borderRadius: '10px', background: '#f9fafb' }}>
            <h4>{g.subject}</h4>
            <p><strong>Domain:</strong> {g.domain}</p>
            <p>{g.description}</p>
            <p><strong>Status:</strong> <span style={{ color: g.status === 'resolved' ? 'green' : g.status === 'rejected' ? 'red' : 'orange' }}>{g.status.toUpperCase()}</span></p>
            
            {g.fiduciaryReply && (
              <div style={{ marginTop: '15px', padding: '15px', background: '#fff', borderLeft: '4px solid #3b82f6' }}>
                <strong>Reply from Website:</strong><br />
                {g.fiduciaryReply}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
};

export default Consent;
