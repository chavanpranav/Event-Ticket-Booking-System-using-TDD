import { useCallback, useEffect, useMemo, useState } from 'react';
import { createApi, readSession, saveSession } from './api';
import { useResource } from './useResource';
import AuthPage from './components/AuthPage';
import EventCard from './components/EventCard';
import Filters from './components/Filters';
import BookingList from './components/BookingList';
import AdminEvents from './components/AdminEvents';
import ActionDialog from './components/ActionDialog';
import { Brand, EmptyState, ErrorMessage, Icon, Loading } from './components/ui';

const getView = () =>
  ['discover', 'bookings', 'manage'].includes(window.location.hash.slice(1))
    ? window.location.hash.slice(1)
    : 'discover';

function Workspace({ session, api, onSignOut }) {
  const [view, setView] = useState(getView);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [action, setAction] = useState(null);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(Date.now());
  const admin = session.user.role === 'admin';
  const activeView = view === 'manage' && !admin ? 'discover' : view;
  const path =
    activeView === 'bookings'
      ? '/bookings/me'
      : activeView === 'discover' && query
        ? `/events/search?${query}`
        : '/events';
  const resource = useResource(api, path, revision);
  const events = resource.data?.events || [];
  const bookings = resource.data?.bookings || [];
  useEffect(() => {
    const update = () => setView(getView());
    window.addEventListener('hashchange', update);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.removeEventListener('hashchange', update);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    document.title = `${{ discover: 'Discover', bookings: 'My bookings', manage: 'Manage events' }[activeView]} · Gather`;
  }, [activeView]);
  function navigate(next) {
    setAction(null);
    setNotice('');
    setView(next);
    window.location.hash = next;
  }
  function search(values) {
    setQuery(
      new URLSearchParams(
        Object.entries(values)
          .filter(([, value]) => String(value).trim())
          .map(([key, value]) => [key, String(value).trim()]),
      ).toString(),
    );
    setRevision((n) => n + 1);
  }
  const navigation = [
    { key: 'discover', label: 'Discover', icon: 'compass' },
    { key: 'bookings', label: 'My bookings', icon: 'ticket' },
    ...(admin ? [{ key: 'manage', label: 'Manage events', icon: 'grid' }] : []),
  ];
  return (
    <>
      <div id="app-shell" className="app-shell">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <aside className="sidebar">
          <a
            className="brand-link"
            href="#discover"
            onClick={() => navigate('discover')}
            aria-label="Gather home"
          >
            <Brand />
          </a>
          <div className="sidebar-label">YOUR NEXT EXPERIENCE</div>
          <nav aria-label="Main navigation">
            {navigation.map((item) => (
              <button
                className={`nav-item ${activeView === item.key ? 'active' : ''}`}
                onClick={() => navigate(item.key)}
                key={item.key}
                aria-current={activeView === item.key ? 'page' : undefined}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {activeView === item.key && <span className="nav-dot" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="little-spark">✳</span>
            <h3>
              Good things
              <br />
              happen together.
            </h3>
            <p>
              Make time for a little
              <br />
              more extraordinary.
            </p>
          </div>
          <div className="sidebar-account">
            <span className="avatar">{session.user.name?.slice(0, 1).toUpperCase() || 'G'}</span>
            <span className="account-name">
              <strong>{session.user.name}</strong>
              <small>{admin ? 'Event organizer' : 'Experience seeker'}</small>
            </span>
            <button
              className="icon-button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </aside>
        <div className="workspace">
          <header className="topbar">
            <div className="breadcrumb">
              Your space<span>/</span>
              <strong>{navigation.find((n) => n.key === activeView)?.label}</strong>
            </div>
            <div className="topbar-right">
              <span className="live-dot" />
              <span>Make today memorable</span>
              <span className="avatar small-avatar" aria-hidden="true">
                {session.user.name?.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </header>
          <main id="main-content" className="main-content">
            <div className="page-heading">
              <div>
                <span className="eyebrow">
                  {activeView === 'discover'
                    ? 'LESS ROUTINE. MORE REMARKABLE.'
                    : activeView === 'bookings'
                      ? 'YOUR PLANS, ALL IN ONE PLACE'
                      : 'BRING PEOPLE TOGETHER'}
                </span>
                <h2>
                  {activeView === 'discover'
                    ? 'Find your kind of moment.'
                    : activeView === 'bookings'
                      ? 'Your next good story.'
                      : 'Make it an occasion.'}
                </h2>
                <p>
                  {activeView === 'discover'
                    ? 'Discover experiences that turn an ordinary day into something more.'
                    : activeView === 'bookings'
                      ? 'Upcoming plans and memories made. Every ticket, right here.'
                      : 'Create, refine and manage your upcoming experiences.'}
                </p>
              </div>
              {activeView === 'manage' && (
                <button className="button primary" onClick={() => setAction({ type: 'create' })}>
                  <Icon name="plus" size={18} />
                  Create event
                </button>
              )}
            </div>
            {activeView === 'discover' && (
              <>
                <section className="discovery-hero">
                  <div className="hero-copy">
                    <span className="pill light">
                      <span className="mini-dot" />
                      THE MOMENT IS YOURS
                    </span>
                    <h2>
                      Go out.
                      <br />
                      Come back with <em>a story.</em>
                    </h2>
                    <p>
                      From the front row to your next big idea.
                      <br />
                      Find the experiences that feel like you.
                    </p>
                    <a className="hero-link" href="#event-results">
                      Find your next experience
                      <Icon name="arrow" size={18} />
                    </a>
                  </div>
                  <div className="hero-art" aria-hidden="true">
                    <div className="hero-ring ring-one" />
                    <div className="hero-ring ring-two" />
                    <div className="hero-ring ring-three" />
                    <span className="hero-star">✳</span>
                    <div className="hero-ticket">
                      <span>ADMIT ONE</span>
                      <strong>
                        Good
                        <br />
                        times.
                      </strong>
                      <div className="ticket-dash" />
                      <span>BE THERE. BE YOU.</span>
                      <div className="barcode" />
                    </div>
                  </div>
                </section>
                <Filters onSearch={search} categories={events.map((e) => e.category)} />
              </>
            )}
            {notice && (
              <div className="notice" role="status">
                <Icon name="check" size={18} />
                <span>{notice}</span>
                <button
                  className="icon-button"
                  aria-label="Dismiss notification"
                  onClick={() => setNotice('')}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}
            <section
              id="event-results"
              className="results-section"
              aria-label={activeView === 'bookings' ? 'Your bookings' : 'Events'}
            >
              <div className="section-heading">
                <div>
                  <h3>
                    {activeView === 'discover'
                      ? 'Worth showing up for'
                      : activeView === 'bookings'
                        ? 'Your bookings'
                        : 'Upcoming events'}
                  </h3>
                  <span className="result-count">
                    {resource.loading
                      ? 'Finding your moments…'
                      : activeView === 'bookings'
                        ? `${bookings.length} ${bookings.length === 1 ? 'booking' : 'bookings'}`
                        : `${events.length} ${events.length === 1 ? 'experience' : 'experiences'} to explore`}
                  </span>
                </div>
                <button
                  className="text-button"
                  onClick={() => setRevision((n) => n + 1)}
                  disabled={resource.loading}
                >
                  Refresh
                </button>
              </div>
              {resource.loading ? (
                <Loading />
              ) : resource.error ? (
                <div className="resource-error">
                  <ErrorMessage>{resource.error}</ErrorMessage>
                  <button className="button secondary" onClick={() => setRevision((n) => n + 1)}>
                    Try again
                  </button>
                </div>
              ) : activeView === 'bookings' ? (
                <BookingList
                  bookings={bookings}
                  now={now}
                  onCancel={(booking) => setAction({ type: 'cancel', booking })}
                  onDiscover={() => navigate('discover')}
                />
              ) : activeView === 'manage' ? (
                <AdminEvents
                  events={events}
                  onAction={(type, event) => setAction({ type, event })}
                />
              ) : events.length ? (
                <div className="events-grid">
                  {events.map((event) => (
                    <EventCard
                      key={event._id}
                      event={event}
                      now={now}
                      onBook={(event) => setAction({ type: 'book', event })}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="No events found">
                  Try a different search or reset your filters. Your next great experience could be
                  just around the corner.
                </EmptyState>
              )}
            </section>
            <footer className="workspace-footer">
              <span>Gather moments. Keep the memories.</span>
              <span>© {new Date().getFullYear()} Gather</span>
            </footer>
          </main>
        </div>
      </div>
      {action && (
        <ActionDialog
          key={`${action.type}-${action.event?._id || action.booking?._id || 'new'}`}
          action={action}
          api={api}
          onClose={() => setAction(null)}
          onSuccess={(message) => {
            setAction(null);
            setNotice(message);
            setRevision((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [message, setMessage] = useState('');
  const signOut = useCallback((expired = false) => {
    saveSession(null);
    setSession(null);
    setMessage(expired ? 'Your session has expired. Please sign in again.' : '');
    window.location.hash = '';
  }, []);
  const onExpired = useCallback(() => signOut(true), [signOut]);
  const api = useMemo(() => createApi(session?.token, onExpired), [session?.token, onExpired]);
  function authenticated(value) {
    saveSession(value);
    setSession(value);
    setMessage('');
    window.location.hash = 'discover';
  }
  return (
    <>
      <h1 className="sr-only">Event Ticket Booking</h1>
      {session ? (
        <Workspace session={session} api={api} onSignOut={() => signOut()} />
      ) : (
        <AuthPage onAuthenticated={authenticated} message={message} />
      )}
    </>
  );
}
