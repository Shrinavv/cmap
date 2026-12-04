import { useEffect, useState } from 'react';
import api, { explainError } from '../api/client';

// NEW PAGE: lists the privacy reports saved from the extension ("Save to dashboard").

const gradeColor = { A: '#15803d', B: '#65a30d', C: '#ca8a04', D: '#ea580c', E: '#b91c1c' };
const statusStyle = {
  // CHANGED: observation words, not verdicts. The saved codes (pass/warn/fail) are unchanged.
  pass:    { bg: '#dcfce7', fg: '#166534', label: 'OK' },
  warn:    { bg: '#fef3c7', fg: '#92400e', label: 'Check' },
  fail:    { bg: '#fee2e2', fg: '#991b1b', label: 'Concern' },
  info:    { bg: '#dbeafe', fg: '#1e40af', label: 'Info' },
  na:      { bg: '#f3f4f6', fg: '#4b5563', label: 'N/A' },
  unknown: { bg: '#f3f4f6', fg: '#4b5563', label: 'Unknown' }
};

const StatusBadge = ({ status }) => {
  const s = statusStyle[status] || statusStyle.unknown;
  return (
    <span style={{
      display: 'inline-block', minWidth: 56, textAlign: 'center', padding: '2px 8px', marginRight: 10,
      borderRadius: 4, fontSize: 11, fontWeight: 600, letterSpacing: '0.04em',
      textTransform: 'uppercase', background: s.bg, color: s.fg
    }}>{s.label}</span>
  );
};
const Reports = () => {
  const [reports, setReports] = useState([]);
  const [open, setOpen] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/reports')
      .then((res) => setReports(res.data.reports || []))
      .catch((err) => setError(explainError(err, 'Could not load reports')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ padding: '2rem', maxWidth: '1100px', margin: '0 auto' }}>
      <h1>Website Privacy Reports</h1>
      <p style={{ color: '#6b7280' }}>
        Saved from the extension. Scores are indicative: they show what the browser could observe,
        not a legal finding.
      </p>

      {loading && <p>Loading...</p>}
      {error && <p style={{ color: '#b91c1c' }}>{error}</p>}
      {!loading && !error && reports.length === 0 && (
        <p>No reports yet. Open a website, click the extension, then press "Save to dashboard".</p>
      )}

      {reports.map((r) => {
        const fails = (r.checks || []).filter((c) => c.status === 'fail');
        const tracking = (r.thirdParties || []).filter((t) => t.consentExpected);
        const isOpen = open === r._id;
        return (
          <div key={r._id} style={{ border: '1px solid #e5e7eb', borderRadius: '10px', margin: '14px 0', background: '#fff' }}>
            <div
              onClick={() => setOpen(isOpen ? null : r._id)}
              style={{ display: 'flex', gap: '16px', alignItems: 'center', padding: '16px', cursor: 'pointer' }}
            >
              <div style={{
                width: 56, height: 56, borderRadius: 10, color: '#fff', textAlign: 'center', paddingTop: 6,
                background: gradeColor[r.grade] || '#6b7280', flexShrink: 0
              }}>
                <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>{r.grade}</div>
                <div style={{ fontSize: 11 }}>{r.score}/100</div>
              </div>
              <div style={{ flex: 1 }}>
                <strong>{r.domain}</strong>
                <div style={{ color: '#6b7280', fontSize: 13 }}>
                  {new Date(r.createdAt).toLocaleString()} · {(r.thirdParties || []).length} third parties ·
                  {' '}{tracking.length} tracking · {fails.length} concern{fails.length === 1 ? '' : 's'}
                </div>
              </div>
              <span>{isOpen ? '▲' : '▼'}</span>
            </div>

            {isOpen && (
              <div style={{ padding: '0 16px 16px', borderTop: '1px solid #f3f4f6' }}>
                <h4>Data this site takes</h4>
                <p>{(r.dataCategories || []).join(' · ') || 'Nothing observed'}</p>

                <h4>What the extension observed, against DPDP duties</h4>
                <p style={{ color: '#6b7280', fontSize: 13, margin: '0 0 6px' }}>
                  Observations from one visit, not a legal finding. "Concern" means worth a closer look.
                </p>
                {(r.checks || []).map((c) => (
                  <div key={c.id} style={{ margin: '4px 0' }}>
                    <StatusBadge status={c.status} /> <strong>{c.title}</strong>{' '}
                    <span style={{ color: '#6b7280', fontSize: 12 }}>{c.section}</span>
                  </div>
                ))}

                <h4>Third parties</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead>
                    <tr style={{ textAlign: 'left', background: '#f9fafb' }}>
                      <th style={{ padding: 6 }}>Service</th><th>Purpose</th><th>Calls</th><th>Before choice?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(r.thirdParties || []).map((t, i) => (
                      <tr key={i} style={{ background: t.beforeConsent ? '#fef2f2' : 'transparent' }}>
                        <td style={{ padding: 6 }}>{t.company ? `${t.company} (${t.host})` : t.host}</td>
                        <td>{t.purpose}</td>
                        <td>{t.requests}</td>
                        <td>{t.consentExpected ? (t.beforeConsent ? 'Yes' : 'No') : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default Reports;

