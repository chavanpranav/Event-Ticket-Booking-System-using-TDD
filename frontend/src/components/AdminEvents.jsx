import { amount, dateLabel } from '../format';
import { EmptyState, Icon } from './ui';
import { EventArtwork } from './EventCard';

export default function AdminEvents({ events, onAction }) {
  if (!events.length)
    return (
      <EmptyState title="Make something happen">
        Create your first event to start bringing people together.
      </EmptyState>
    );
  return (
    <div className="manage-list">
      <div className="manage-labels">
        <span>EVENT</span>
        <span>DATE & VENUE</span>
        <span>PRICE / SEATS</span>
        <span>ACTIONS</span>
      </div>
      {events.map((event) => (
        <article className="manage-row" key={event._id} aria-label={event.name}>
          <div className="manage-identity">
            <div className="manage-art">
              <EventArtwork event={event} compact />
            </div>
            <div>
              <span className="eyebrow">{event.eventCode}</span>
              <h3>{event.name}</h3>
              <span className="muted text-xs capitalize">{event.category}</span>
            </div>
          </div>
          <div className="manage-location">
            <strong>{dateLabel(event.dateTime)}</strong>
            <span>{event.venue}</span>
          </div>
          <div className="manage-numbers">
            <strong>₹{amount(event.ticketPrice)}</strong>
            <span>{event.availableSeats} seats available</span>
          </div>
          <div className="manage-actions">
            <button
              className="icon-button"
              aria-label="Edit event"
              title="Edit event"
              onClick={() => onAction('edit', event)}
            >
              <Icon name="edit" size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Add seats"
              title="Add seats"
              onClick={() => onAction('seats', event)}
            >
              <Icon name="plus" size={18} />
            </button>
            <button
              className="icon-button danger-text"
              aria-label="Delete event"
              title="Delete event"
              onClick={() => onAction('delete', event)}
            >
              <Icon name="trash" size={18} />
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
