import { useEffect, useState } from 'react';
import { pingServer } from '../api/client.js';

// NEW: a yellow bar at the top. It calls /health when the page opens, which also wakes a sleeping
// free server. It only shows if the server does not answer quickly, and it goes away by itself.
const ServerStatus = () => {
  const [state, setState] = useState('checking');   // checking | ok | slow | down
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    let stopped = false;
    let slowTimer;
    let tick;

    const run = async (tries) => {
      slowTimer = setTimeout(() => { if (!stopped) setState('slow'); }, 3000);
      const r = await pingServer(8000);
      clearTimeout(slowTimer);
      if (stopped) return;
      if (r.ok) { setState('ok'); return; }
      if (tries < 8) { setState('slow'); run(tries + 1); }   // keep knocking: waking up can take ~1 minute
      else setState('down');
    };
    run(0);
    tick = setInterval(() => setSeconds((s) => s + 1), 1000);

    return () => { stopped = true; clearTimeout(slowTimer); clearInterval(tick); };
  }, []);

  if (state === 'ok' || state === 'checking') return null;

  const box = {
    background: state === 'down' ? '#fee2e2' : '#fef3c7',
    color: state === 'down' ? '#991b1b' : '#92400e',
    padding: '10px 16px', textAlign: 'center', fontSize: 14
  };

  return (
    <div style={box} role="status">
      {state === 'slow'
        ? `The server is waking up (${seconds}s). This free server sleeps when nobody uses it and takes about a minute to start. Please wait...`
        : 'We cannot reach the server right now. Please check your internet and refresh the page in a minute.'}
    </div>
  );
};

export default ServerStatus;
