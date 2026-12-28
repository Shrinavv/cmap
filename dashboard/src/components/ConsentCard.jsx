// One card per website: "what you chose on this site's cookie banner, and when".
// Old records (from before per-website records) have no domain and show their type instead.
const ConsentCard = ({ consent, onWithdraw, onComplain }) => {
  const c = consent;
  const title = c.domain
    ? c.domain
    : `${(c.consentType || 'Unknown').charAt(0).toUpperCase() + (c.consentType || 'unknown').slice(1)} consent (old record)`;

  const what = c.action === 'accept' ? 'You clicked Accept'
    : c.action === 'reject' ? 'You clicked Reject'
    : c.action === 'withdrawn' ? 'You marked your consent as withdrawn'
    : null;

  const btn = (bg) => ({
    background: bg, color: 'white', border: 'none', padding: '8px 16px',
    borderRadius: '6px', cursor: 'pointer', marginRight: 8
  });

  return (
    <div style={{ border: '1px solid #e5e7eb', padding: '18px', margin: '12px 0', borderRadius: '8px', background: '#fff' }}>
      <h4 style={{ margin: '0 0 6px' }}>{title}</h4>
      <p style={{ margin: '4px 0' }}>
        Status: <strong>{c.consentGiven ? '✅ Granted' : '❌ Not granted / withdrawn'}</strong>
      </p>
      {what && (
        <p style={{ margin: '4px 0', color: '#4b5563', fontSize: 14 }}>
          {what} on {new Date(c.timestamp).toLocaleString()}
          {c.history && c.history.length > 1 ? ` · ${c.history.length} changes recorded` : ''}
        </p>
      )}

      <div style={{ marginTop: 10 }}>
        {c.consentGiven && (
          <button onClick={() => onWithdraw(c)} style={btn('#dc2626')}>Withdraw consent</button>
        )}
        {c.domain && (
          <button onClick={() => onComplain(c.domain)} style={btn('#374151')}>File a grievance about this site</button>
        )}
      </div>
    </div>
  );
};

export default ConsentCard;
