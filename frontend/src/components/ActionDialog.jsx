import { useState } from 'react';
import { amount, dateLabel, localDateTime, timeLabel } from '../format';
import { Dialog, ErrorMessage, Field, Icon } from './ui';

const titles = {
  book: 'You’re one step closer.',
  cancel: 'Cancel this booking?',
  create: 'Create an experience.',
  edit: 'Edit your event.',
  seats: 'Make room for more.',
  delete: 'Delete this event?',
};
export default function ActionDialog({ action, api, onClose, onSuccess }) {
  const { type, event, booking } = action;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState('1');
  const subject = event || booking?.event;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const form = new FormData(e.currentTarget);
    let path,
      method = 'POST',
      body,
      message;
    if (type === 'book' || type === 'seats') {
      const count = Number(quantity);
      if (!Number.isSafeInteger(count) || count < 1) {
        setError('Enter a positive whole number.');
        return;
      }
      if (
        type === 'book' &&
        (count > event.availableSeats || new Date(event.dateTime) <= new Date())
      ) {
        setError(
          'These tickets are no longer available. Please close this window and refresh the events.',
        );
        return;
      }
      path = `/events/${event._id}/${type === 'book' ? 'book' : 'add-seats'}`;
      body = type === 'book' ? { tickets: count } : { seats: count };
      message = type === 'book' ? 'Booking confirmed. See you there!' : 'Seats added.';
    } else if (type === 'cancel') {
      path = `/bookings/${booking._id}/cancel`;
      message = 'Booking cancelled. Your seats have been released.';
    } else if (type === 'delete') {
      path = `/events/${event._id}`;
      method = 'DELETE';
      message = 'Event deleted.';
    } else {
      const date = new Date(form.get('dateTime'));
      if (date.getTime() < new Date().setSeconds(0, 0)) {
        setError('Event date and time cannot be in the past.');
        return;
      }
      const price = Number(form.get('ticketPrice')),
        seats = Number(form.get('availableSeats'));
      if (
        !Number.isFinite(date.getTime()) ||
        !Number.isFinite(price) ||
        price < 0 ||
        !Number.isSafeInteger(seats) ||
        seats < 0
      ) {
        setError('Enter a valid date, a nonnegative price and a whole-number seat count.');
        return;
      }
      body = {
        eventCode: form.get('eventCode').trim(),
        name: form.get('name').trim(),
        venue: form.get('venue').trim(),
        category: form.get('category').trim(),
        dateTime: date.toISOString(),
        ticketPrice: price,
        availableSeats: seats,
      };
      if (['eventCode', 'name', 'venue', 'category'].some((key) => !body[key])) {
        setError('Please complete all event details.');
        return;
      }
      path = type === 'edit' ? `/events/${event._id}` : '/events';
      method = type === 'edit' ? 'PUT' : 'POST';
      message = type === 'edit' ? 'Event updated.' : 'Event created.';
    }
    setBusy(true);
    try {
      await api(path, { method, ...(body ? { body } : {}) });
      onSuccess(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={titles[type]} onClose={onClose} busy={busy}>
      <form onSubmit={submit}>
        <ErrorMessage>{error}</ErrorMessage>
        {['create', 'edit'].includes(type) ? (
          <div className="event-form-grid">
            <Field
              label="Event code"
              name="eventCode"
              defaultValue={event?.eventCode || ''}
              placeholder="e.g. JAZZ-001"
              required
            />
            <Field
              label="Event name"
              name="name"
              defaultValue={event?.name || ''}
              placeholder="Give your event a great name"
              required
            />
            <Field
              label="Venue"
              name="venue"
              defaultValue={event?.venue || ''}
              placeholder="Where is it happening?"
              required
            />
            <Field
              label="Category"
              name="category"
              defaultValue={event?.category || ''}
              list="event-categories"
              placeholder="e.g. concert"
              required
            />
            <datalist id="event-categories">
              {['concert', 'conference', 'sports', 'theatre'].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <div className="span-two">
              <Field
                label="Date and time"
                name="dateTime"
                type="datetime-local"
                defaultValue={event ? localDateTime(event.dateTime) : ''}
                required
                hint="Shown in your local timezone."
              />
            </div>
            <Field
              label="Ticket price"
              name="ticketPrice"
              type="number"
              min="0"
              step="any"
              defaultValue={event?.ticketPrice ?? ''}
              placeholder="₹ 0.00"
              required
            />
            <Field
              label="Available seats"
              name="availableSeats"
              type="number"
              min="0"
              step="1"
              defaultValue={event?.availableSeats ?? ''}
              placeholder="0"
              required
            />
          </div>
        ) : (
          <>
            <div className="dialog-event">
              <span className="dialog-event-icon">
                <Icon name="ticket" size={26} />
              </span>
              <div>
                <h3>{subject?.name || 'Your booking'}</h3>
                {subject && (
                  <p>
                    {dateLabel(subject.dateTime)} · {timeLabel(subject.dateTime)}
                    <br />
                    {subject.venue}
                  </p>
                )}
              </div>
            </div>
            {type === 'book' && (
              <>
                <Field
                  label="Number of tickets"
                  type="number"
                  min="1"
                  max={event.availableSeats}
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  required
                  hint={`${event.availableSeats} seats currently available.`}
                />
                <div className="order-summary">
                  <span>Price per ticket</span>
                  <span>₹{amount(event.ticketPrice)}</span>
                  <strong>Estimated total</strong>
                  <strong>
                    ₹<span>{amount(event.ticketPrice * (Number(quantity) || 0))}</span>
                  </strong>
                </div>
                <p className="dialog-note">
                  Your final price and availability are confirmed when you book. You can cancel
                  before the event begins.
                </p>
              </>
            )}
            {type === 'seats' && (
              <Field
                label="Seats to add"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                hint={`This will add to the ${event.availableSeats} available seats.`}
              />
            )}
            {type === 'cancel' && (
              <p className="dialog-note">
                Your {booking.tickets} {booking.tickets === 1 ? 'ticket will' : 'tickets will'} be
                released back to the event. Your cancelled booking will stay in your history.
              </p>
            )}
            {type === 'delete' && (
              <div className="warning-note">
                This permanently removes the event. Existing booking records will remain, but those
                bookings can no longer be cancelled online. This action cannot be undone.
              </div>
            )}
          </>
        )}
        <footer className="dialog-actions">
          <button type="button" className="button secondary" onClick={onClose} disabled={busy}>
            Go back
          </button>
          <button
            type="submit"
            className={`button ${['cancel', 'delete'].includes(type) ? 'danger' : 'primary'}`}
            disabled={busy}
          >
            {busy
              ? 'Saving…'
              : {
                  book: 'Confirm booking',
                  cancel: 'Confirm cancellation',
                  create: 'Save event',
                  edit: 'Save event',
                  seats: 'Confirm seat addition',
                  delete: 'Delete permanently',
                }[type]}
            {!busy && !['cancel', 'delete'].includes(type) && <Icon name="arrow" size={17} />}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
