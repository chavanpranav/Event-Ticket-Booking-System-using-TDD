import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../src/App';

const future = new Date(Date.now() + 7 * 86400000).toISOString();
const past = new Date(Date.now() - 86400000).toISOString();
const user = { _id: 'user-1', name: 'Alex Morgan', email: 'alex@example.com', role: 'user' };
const event = {
  _id: 'event-1',
  eventCode: 'JAZZ-01',
  name: 'Midnight Jazz',
  venue: 'The Glasshouse',
  category: 'jazz',
  dateTime: future,
  ticketPrice: 25,
  availableSeats: 8,
};
let events, bookings, unauthorized, failLogin;
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const session = (role = 'user') =>
  sessionStorage.setItem(
    'gather.session',
    JSON.stringify({ token: 'test-token', user: { ...user, role } }),
  );
const change = (label, value, root = screen) =>
  fireEvent.change(root.getByLabelText(label), { target: { value } });

beforeEach(() => {
  sessionStorage.clear();
  window.location.hash = '';
  events = [
    { ...event },
    { ...event, _id: 'sold', name: 'Sold Out Show', availableSeats: 0 },
    { ...event, _id: 'past', name: 'Past Show', dateTime: past },
  ];
  bookings = [
    {
      _id: 'booking-1',
      userId: user._id,
      eventId: event._id,
      event: { ...event },
      tickets: 2,
      totalPrice: 50,
      bookedAt: new Date().toISOString(),
      status: 'confirmed',
    },
  ];
  unauthorized = false;
  failLogin = false;
  global.fetch = jest.fn(async (url, options = {}) => {
    const method = options.method || 'GET';
    const body = options.body ? JSON.parse(options.body) : {};
    if (url === '/api/auth/register') return reply({ user }, 201);
    if (url === '/api/auth/login')
      return failLogin
        ? reply({ error: 'Invalid email or password.' }, 401)
        : reply({ token: 'test-token', user });
    if (unauthorized) return reply({ error: 'Invalid or expired token.' }, 401);
    if (url.startsWith('/api/events/search')) return reply({ events: [] });
    if (url === '/api/events' && method === 'GET') return reply({ events });
    if (url === '/api/bookings/me') return reply({ bookings });
    if (url.endsWith('/book')) {
      events = events.map((e) =>
        e._id === event._id ? { ...e, availableSeats: e.availableSeats - body.tickets } : e,
      );
      return reply(
        {
          booking: {
            ...bookings[0],
            tickets: body.tickets,
            totalPrice: body.tickets * event.ticketPrice,
          },
        },
        201,
      );
    }
    if (url.endsWith('/cancel')) {
      bookings = bookings.map((b) => ({ ...b, status: 'cancelled' }));
      return reply({ booking: bookings[0] });
    }
    if (url === '/api/events' && method === 'POST') {
      const created = { _id: 'new-event', ...body };
      events = [...events, created];
      return reply({ event: created }, 201);
    }
    if (url.endsWith('/add-seats')) {
      events = events.map((e) =>
        e._id === 'new-event' ? { ...e, availableSeats: e.availableSeats + body.seats } : e,
      );
      return reply({ event: events.find((e) => e._id === 'new-event') });
    }
    if (method === 'PUT') {
      events = events.map((e) => (e._id === 'new-event' ? { ...e, ...body } : e));
      return reply({ event: events.find((e) => e._id === 'new-event') });
    }
    if (method === 'DELETE') {
      events = events.filter((e) => e._id !== 'new-event');
      return reply(null, 204);
    }
    throw new Error(`Unexpected API request: ${method} ${url}`);
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  delete global.fetch;
  sessionStorage.clear();
});

test('signs in, loads protected events and signs out without retaining credentials', async () => {
  render(<App />);
  const form = within(screen.getByRole('form', { name: 'Sign in form' }));
  change('Email address', user.email, form);
  change('Password', 'long-password', form);
  fireEvent.click(form.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('article', { name: event.name })).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    '/api/events',
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
    }),
  );
  expect(sessionStorage.getItem('gather.session')).not.toContain('long-password');
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.getByRole('form', { name: 'Sign in form' })).toBeInTheDocument();
  expect(sessionStorage.getItem('gather.session')).toBeNull();
});
test('registers using the assessment API and signs the new user in', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
  const form = within(screen.getByRole('form', { name: 'Create account form' }));
  change('Full name', user.name, form);
  change('Email address', user.email, form);
  change('Password', 'long-password', form);
  fireEvent.click(form.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('article', { name: event.name })).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    '/api/auth/register',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ name: user.name, email: user.email, password: 'long-password' }),
    }),
  );
});
test('displays a failed login clearly and permits retry', async () => {
  failLogin = true;
  render(<App />);
  change('Email address', user.email);
  change('Password', 'wrong-password');
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  expect(sessionStorage.getItem('gather.session')).toBeNull();
});
test('combines search filters through the search API and displays an empty state', async () => {
  session();
  render(<App />);
  await screen.findByRole('article', { name: event.name });
  change('Search events', 'Jazz');
  change('Venue', 'Glasshouse');
  change('Category', 'jazz');
  change('Minimum price', '10');
  change('Maximum price', '40');
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(await screen.findByText('No events found')).toBeInTheDocument();
  expect(screen.getByLabelText('Category')).toHaveValue('jazz');
  const call = fetch.mock.calls.find(([url]) => url.startsWith('/api/events/search'));
  expect(new URL(call[0], 'http://localhost').searchParams.get('name')).toBe('Jazz');
  expect(new URL(call[0], 'http://localhost').searchParams.get('venue')).toBe('Glasshouse');
  expect(new URL(call[0], 'http://localhost').searchParams.get('maxPrice')).toBe('40');
});
test('rejects reversed filter ranges before sending a search request', async () => {
  session();
  render(<App />);
  await screen.findByRole('article', { name: event.name });
  change('Minimum price', '50');
  change('Maximum price', '10');
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/minimum price/i);
  expect(fetch.mock.calls.some(([url]) => url.includes('/search'))).toBe(false);
});
test('disables booking for sold-out and already-started events', async () => {
  session();
  render(<App />);
  const sold = await screen.findByRole('article', { name: 'Sold Out Show' });
  expect(within(sold).getByRole('button', { name: 'Sold out' })).toBeDisabled();
  expect(
    within(screen.getByRole('article', { name: 'Past Show' })).getByRole('button', {
      name: 'Event started',
    }),
  ).toBeDisabled();
});
test('books a chosen ticket quantity, shows the total and refreshes availability', async () => {
  session();
  render(<App />);
  fireEvent.click(
    within(await screen.findByRole('article', { name: event.name })).getByRole('button', {
      name: 'Book tickets',
    }),
  );
  const dialog = within(screen.getByRole('dialog'));
  change('Number of tickets', '3', dialog);
  expect(dialog.getByText('75.00')).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Confirm booking' }));
  expect(await screen.findByText('Booking confirmed. See you there!')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    '/api/events/event-1/book',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ tickets: 3 }) }),
  );
  await waitFor(() =>
    expect(
      within(screen.getByRole('article', { name: event.name })).getByText('5 seats left'),
    ).toBeInTheDocument(),
  );
});
test('shows booking event details and cancels only eligible bookings after confirmation', async () => {
  bookings.push({
    ...bookings[0],
    _id: 'old-booking',
    event: { ...event, name: 'Past Booking', dateTime: past },
  });
  session();
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'My bookings' }));
  const card = await screen.findByRole('article', { name: 'Booking for Midnight Jazz' });
  expect(
    within(screen.getByRole('article', { name: 'Booking for Past Booking' })).queryByRole(
      'button',
      { name: 'Cancel booking' },
    ),
  ).not.toBeInTheDocument();
  fireEvent.click(within(card).getByRole('button', { name: 'Cancel booking' }));
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm cancellation' }),
  );
  expect(
    await screen.findByText('Booking cancelled. Your seats have been released.'),
  ).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledWith(
    '/api/bookings/booking-1/cancel',
    expect.objectContaining({ method: 'POST' }),
  );
});
test('updates the dashboard and open ticket dialog after other users book and cancel', async () => {
  session();
  const original = fetch.getMockImplementation();
  let notify;
  fetch.mockImplementation((url, options) => {
    if (options.headers.Accept !== 'text/event-stream') return original(url, options);
    return {
      ok: true,
      body: {
        getReader: () => ({
          read: () =>
            new Promise((resolve) => {
              notify = () => resolve({ value: Buffer.from('data: changed\n\n'), done: false });
            }),
        }),
      },
    };
  });
  render(<App />);
  const card = within(await screen.findByRole('article', { name: event.name }));
  fireEvent.click(card.getByRole('button', { name: 'Book tickets' }));
  for (const seats of [7, 8]) {
    events = [{ ...event, availableSeats: seats }];
    expect(notify).toBeDefined();
    notify();
    expect(await screen.findByText(`${seats} seats currently available.`)).toBeInTheDocument();
    expect(card.getByText(`${seats} seats left`)).toBeInTheDocument();
  }
});

test('allows admins to create, edit, add seats and delete through the existing APIs', async () => {
  session('admin');
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Manage events' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create event' }));
  let form = within(screen.getByRole('dialog'));
  change('Event code', 'NEW-01', form);
  change('Event name', 'New Experience', form);
  change('Venue', 'New Hall', form);
  change('Category', 'concert', form);
  change('Date and time', '2001-06-01T18:00', form);
  change('Ticket price', '30', form);
  change('Available seats', '50', form);
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect(form.getByText(/cannot be in the past/i)).toBeInTheDocument();
  change('Date and time', '2035-06-01T18:00', form);
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  let row = await screen.findByRole('article', { name: 'New Experience' });
  fireEvent.click(within(row).getByRole('button', { name: 'Edit event' }));
  form = within(screen.getByRole('dialog'));
  change('Event name', 'Updated Experience', form);
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  row = await screen.findByRole('article', { name: 'Updated Experience' });
  fireEvent.click(within(row).getByRole('button', { name: 'Add seats' }));
  form = within(screen.getByRole('dialog'));
  change('Seats to add', '5', form);
  fireEvent.click(form.getByRole('button', { name: 'Confirm seat addition' }));
  await screen.findByText('Seats added.');
  fireEvent.click(
    within(screen.getByRole('article', { name: 'Updated Experience' })).getByRole('button', {
      name: 'Delete event',
    }),
  );
  fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete permanently' }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('article', { name: 'Updated Experience' })).not.toBeInTheDocument(),
  );
  expect(fetch).toHaveBeenCalledWith(
    '/api/events/new-event',
    expect.objectContaining({ method: 'PUT' }),
  );
  expect(fetch).toHaveBeenCalledWith(
    '/api/events/new-event/add-seats',
    expect.objectContaining({ body: JSON.stringify({ seats: 5 }) }),
  );
  expect(fetch).toHaveBeenCalledWith(
    '/api/events/new-event',
    expect.objectContaining({ method: 'DELETE' }),
  );
});
test('hides admin controls for regular users and clears an expired session', async () => {
  session();
  render(<App />);
  await screen.findByRole('article', { name: event.name });
  expect(screen.queryByRole('button', { name: 'Manage events' })).not.toBeInTheDocument();
  unauthorized = true;
  fireEvent.click(screen.getByRole('button', { name: 'My bookings' }));
  expect(await screen.findByRole('form', { name: 'Sign in form' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(/session.*expired/i);
  expect(sessionStorage.getItem('gather.session')).toBeNull();
});
