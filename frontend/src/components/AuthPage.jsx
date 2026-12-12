import { useState } from 'react';
import { createApi } from '../api';
import { Brand, ErrorMessage, Field, Icon } from './ui';

export default function AuthPage({ onAuthenticated, message }) {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = form.get('email').trim(),
      password = form.get('password');
    if (new Blob([password]).size > 72) {
      setError('Your password must be no more than 72 bytes.');
      return;
    }
    setBusy(true);
    setError('');
    const api = createApi();
    try {
      if (register)
        await api('/auth/register', {
          method: 'POST',
          body: { name: form.get('name').trim(), email, password },
        });
      const session = await api('/auth/login', { method: 'POST', body: { email, password } });
      onAuthenticated(session);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Brand />
        <span className="auth-header-note">Good times. Great company.</span>
      </header>
      <main className="auth-layout">
        <section className="auth-story">
          <div className="story-top">
            <span className="pill light">A WORLD OF EXPERIENCES</span>
            <span className="starburst" aria-hidden="true">
              ✳
            </span>
          </div>
          <h2>
            Less scrolling.
            <br />
            More <em>living.</em>
          </h2>
          <p>
            Live music. Fresh ideas. Unforgettable nights.
            <br />
            Your next great moment starts here.
          </p>
          <div className="story-ticket" aria-hidden="true">
            <span className="ticket-mini-label">YOUR NEXT CHAPTER</span>
            <strong>Be there.</strong>
            <div className="ticket-dash" />
            <span>ONE TICKET. ENDLESS POSSIBILITIES.</span>
            <div className="barcode" />
          </div>
          <div className="story-footer">
            <span className="story-line" />
            <span>MAKE ROOM FOR SOMETHING GOOD</span>
          </div>
        </section>
        <section className="auth-form-panel">
          <span className="eyebrow">LET’S GET YOU THERE</span>
          <h2>{register ? 'Make it a memorable one.' : 'Welcome back.'}</h2>
          <p>
            {register
              ? 'Create your account and find your next experience.'
              : 'Sign in to discover events and keep your plans in one place.'}
          </p>
          <form aria-label={register ? 'Create account form' : 'Sign in form'} onSubmit={submit}>
            <ErrorMessage>{error || message}</ErrorMessage>
            {register && (
              <Field
                label="Full name"
                name="name"
                placeholder="Alex Morgan"
                autoComplete="name"
                required
                maxLength={100}
              />
            )}
            <Field
              label="Email address"
              name="email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
              maxLength={254}
            />
            <Field
              label="Password"
              name="password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete={register ? 'new-password' : 'current-password'}
              minLength={8}
              required
            />
            <button className="button primary full" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
              <Icon name="arrow" size={18} />
            </button>
          </form>
          <p className="auth-switch">
            {register ? 'Already part of the crowd?' : 'New around here?'}{' '}
            <button
              type="button"
              onClick={() => {
                setRegister(!register);
                setError('');
              }}
            >
              {register ? 'Back to sign in' : 'Create an account'}
            </button>
          </p>
          <div className="auth-assurance">
            <Icon name="ticket" />
            <span>
              Your experiences. Your account.
              <br />
              <small>Book confidently and manage your plans.</small>
            </span>
          </div>
        </section>
      </main>
      <footer className="auth-footer">
        <span>© {new Date().getFullYear()} Gather. Made for moments that matter.</span>
        <span>Discover · Connect · Experience</span>
      </footer>
    </div>
  );
}
