import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { explainError } from '../api/client.js';
import useAuthStore from '../store/authStore.js';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { setToken, setUser } = useAuthStore();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/register', { name, email, password });
      setToken(res.data.token);
      setUser(res.data.user);
      navigate('/');
    } catch (err) {
      setError(explainError(err, 'Registration failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: '400px',
        margin: '160px auto',
        padding: '4rem',
        background: "rgb(245,245,245)",
        borderRadius: "10px",
        textAlign: "center"
      }}
    >
      <h2 style={{ marginBottom: "1.5rem" }}>Register</h2>

      {busy && <p style={{ color: '#6b7280', fontSize: 14 }}>Creating your account... if the server was asleep this can take up to a minute.</p>}
        {error && <p style={{ color: 'red' }}>{error}</p>}

      <form
        onSubmit={handleRegister}
        autoComplete="off"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "10px"
        }}
      >
        <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={e => setName(e.target.value)}
          style={{
            width: '100%',
            padding: '10px',
            border: "1px solid #d1d5db",
            borderRadius: "4px"
          }}
        />

        <input
          type="email"
          name="register-email"
          autoComplete="off"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          style={{
            width: '100%',
            padding: '10px',
            border: "1px solid #d1d5db",
            borderRadius: "4px"
          }}
        />

        <input
          type="password"
          name="register-password"
          autoComplete="new-password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          style={{
            width: '100%',
            padding: '10px',
            border: "1px solid #d1d5db",
            borderRadius: "4px"
          }}
        />

        <button
          type="submit"
          disabled={busy}
          style={{
            padding: '0.8rem',
            background: "#6baed6",
            border: "0px",
            borderRadius: "2rem",
            color: "white",
            cursor: "pointer",
            marginTop: "10px"
          }}
        >
          Register
        </button>
      </form>

      <p style={{ marginTop: "1rem" }}>
        Already have an account? <a href="/login">Login</a>
      </p>
    </div>
  );
};

export default Register;

