import { amount, dateLabel, timeLabel } from '../format';
import { EmptyState, Icon } from './ui';
import { EventArtwork } from './EventCard';

export default function BookingList({ bookings, now, onCancel, onDiscover }) {
  if (!bookings.length)
    return (
      <EmptyState
        title="Your next story is waiting"
        action={
          <button className="button primary" onClick={onDiscover}>
            Explore events
            <Icon name="arrow" size={17} />
          </button>
        }
      >
        You haven’t booked an experience yet. Find something worth showing up for.
      </EmptyState>
    );
  return (
    <div className="booking-list">
      {bookings.map((booking) => {
        const event = booking.event;
        const cancelled = booking.status === 'cancelled';
        const started = event && new Date(event.dateTime).getTime() <= now;
        const canCancel = !cancelled && event && !started;
        return (
          <article
            key={booking._id}
            className={`booking-card ${cancelled ? 'booking-cancelled' : ''}`}
            aria-label={`Booking for ${event?.name || 'Unavailable event'}`}
          >
            <div className="booking-art">
              {event ? <EventArtwork event={event} compact /> : <Icon name="ticket" size={40} />}
            </div>
            <div className="booking-main">
              <div className="card-meta">
                <span
                  className={`status-pill ${cancelled ? 'status-muted' : started ? 'status-past' : ''}`}
                >
                  {cancelled ? 'Cancelled' : started ? 'Past event' : 'Confirmed'}
                </span>
                <span className="booking-reference">#{booking._id.slice(-8).toUpperCase()}</span>
              </div>
              <h3>{event?.name || 'Event no longer available'}</h3>
              {event ? (
                <>
                  <p className="event-detail">
                    <Icon name="calendar" size={16} />
                    {dateLabel(event.dateTime)} · {timeLabel(event.dateTime)}
                  </p>
                  <p className="event-detail">
                    <Icon name="pin" size={16} />
                    {event.venue}
                  </p>
                </>
              ) : (
                <p className="muted">
                  Your booking record is preserved. This event cannot be cancelled online.
                </p>
              )}
              <div className="booking-facts">
                <span>
                  <Icon name="ticket" size={16} />
                  {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                </span>
                <span>Booked {dateLabel(booking.bookedAt)}</span>
              </div>
            </div>
            <div className="booking-end">
              <small>TOTAL BOOKED</small>
              <strong>₹{amount(booking.totalPrice)}</strong>
              {canCancel && (
                <button className="text-button danger-text" onClick={() => onCancel(booking)}>
                  Cancel booking
                </button>
              )}
              {cancelled && <span className="muted text-xs">Seats released</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
