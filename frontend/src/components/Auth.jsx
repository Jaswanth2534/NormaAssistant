import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { Mail, Lock, Loader2, User, Eye, EyeOff } from 'lucide-react';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const upsertUser = async (user, displayName) => {
    try {
      await fetch('http://localhost:5000/api/users/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supabase_id: user.id,
          email: user.email,
          name: displayName || user.user_metadata?.full_name || null,
        }),
      });
    } catch (err) {
      console.warn('User upsert to DB failed (backend may be down):', err);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (isLogin) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // Sync user record to DB
        await upsertUser(data.user, data.user.user_metadata?.full_name);
      } else {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match');
        }
        if (!policyAccepted) {
          throw new Error('You must accept the privacy policy to continue');
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name }
          }
        });
        if (error) throw error;
        // Sync new user record to DB
        if (data.user) await upsertUser(data.user, name);
        setSuccessMsg('Check your email for the confirmation link!');
        setIsLogin(true);
      }
    } catch (error) {
      setErrorMsg(error.message || 'An error occurred during authentication.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setErrorMsg('');
    setSuccessMsg('');
    setName('');
    setPassword('');
    setConfirmPassword('');
    setPolicyAccepted(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const PasswordToggle = ({ show, onToggle }) => (
    <button
      type="button"
      onClick={onToggle}
      style={{
        position: 'absolute',
        right: '10px',
        top: '50%',
        transform: 'translateY(-50%)',
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        color: '#8b949e',
        display: 'flex',
        alignItems: 'center',
        padding: '0',
        transition: 'color 0.2s ease',
      }}
      onMouseEnter={e => e.currentTarget.style.color = '#f0f6fc'}
      onMouseLeave={e => e.currentTarget.style.color = '#8b949e'}
    >
      {show ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  return (
    <div className="auth-container">
      <div className="auth-card fade-in">
        <h2>Norma</h2>
        <p className="auth-header-sub">The Assistant Database Web App</p>

        {errorMsg && <div className="alert alert-error">{errorMsg}</div>}
        {successMsg && <div className="alert alert-success">{successMsg}</div>}

        <form onSubmit={handleAuth}>

          {/* Name — signup only */}
          {!isLogin && (
            <div className="form-group">
              <label htmlFor="name">Full Name</label>
              <div style={{ position: 'relative' }}>
                <User size={18} style={{ position: 'absolute', left: '10px', top: '12px', color: '#8b949e' }} />
                <input
                  id="name"
                  type="text"
                  className="form-control"
                  placeholder="John Doe"
                  style={{ paddingLeft: '36px' }}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', left: '10px', top: '12px', color: '#8b949e' }} />
              <input
                id="email"
                type="email"
                className="form-control"
                placeholder="you@example.com"
                style={{ paddingLeft: '36px' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', left: '10px', top: '12px', color: '#8b949e' }} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                placeholder="••••••••"
                style={{ paddingLeft: '36px', paddingRight: '38px' }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <PasswordToggle show={showPassword} onToggle={() => setShowPassword(v => !v)} />
            </div>
          </div>

          {/* Confirm Password — signup only */}
          {!isLogin && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={18} style={{ position: 'absolute', left: '10px', top: '12px', color: '#8b949e' }} />
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="••••••••"
                  style={{ paddingLeft: '36px', paddingRight: '38px' }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <PasswordToggle show={showConfirmPassword} onToggle={() => setShowConfirmPassword(v => !v)} />
              </div>
            </div>
          )}

          {/* Policy — signup only */}
          {!isLogin && (
            <div className="form-group policy-group">
              <label className="policy-label">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="policy-checkbox"
                />
                <span>
                  I agree that Norma may link and sync my connected accounts (Google, Microsoft) to provide personalised assistance. View our{' '}
                  <a href="#" style={{ color: 'var(--accent-color)' }}>Privacy Policy</a>.
                </span>
              </label>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : (isLogin ? 'Sign In' : 'Create Account')}
          </button>
        </form>

        <div className="auth-toggle">
          {isLogin ? "Don't have an account?" : "Already have an account?"}
          <button type="button" onClick={switchMode}>
            {isLogin ? 'Sign up' : 'Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}
