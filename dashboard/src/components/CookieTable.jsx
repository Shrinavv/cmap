// CHANGED: the "Value" column is gone (values are no longer stored on the server) and a
// "Purpose" column now shows what the extension classified each cookie as.
const purposeLabels = {
  essential: 'Essential', security: 'Security', payment: 'Payments', preferences: 'Preferences',
  consent_record: 'Cookie choice', support_chat: 'Support chat', error_monitoring: 'Error monitoring',
  tag_manager: 'Tag manager', fonts_cdn: 'Fonts / CDN', analytics: 'Analytics', social: 'Social media',
  advertising: 'Advertising', session_recording: 'Session recording', unknown: 'Unknown'
};
const consentPurposes = new Set(['analytics', 'social', 'advertising', 'session_recording']);

const CookieTable = ({ cookies }) => (
  <div style={{ overflowX: 'auto' }}>
    <table border="1" cellPadding="10" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
      <thead>
        <tr>
          <th style={{ width: '25%' }}>Domain</th>
          <th style={{ width: '25%' }}>Name</th>
          <th style={{ width: '20%' }}>Purpose</th>
          <th style={{ width: '20%' }}>Expiration</th>
          <th style={{ width: '10%' }}>Secure</th>
        </tr>
      </thead>
      <tbody>
        {cookies.map((cookie, i) => (
          <tr key={cookie._id || i}>
            <td style={{ wordBreak: 'break-word' }}>{cookie.domain}</td>
            <td style={{ wordBreak: 'break-word' }}>{cookie.name || 'N/A'}</td>
            <td style={{ color: consentPurposes.has(cookie.purpose) ? '#b91c1c' : 'inherit' }}>
              {purposeLabels[cookie.purpose] || 'Not classified'}
              {cookie.company ? <div style={{ fontSize: 12, color: '#6b7280' }}>{cookie.company}</div> : null}
            </td>
            <td style={{ wordBreak: 'break-word' }}>{cookie.expirationDate}</td>
            <td>{cookie.secure ? 'Yes' : 'No'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default CookieTable;
