import { categoryStyle, dateLabel, timeLabel, amount } from '../format';
import { Icon } from './ui';

export function EventArtwork({ event, compact = false }) {
  const category = categoryStyle(event.category);
  return (
    <div className={`event-art art-${category} ${compact ? 'art-compact' : ''}`} aria-hidden="true">
      <div className="art-orbit" />
      <div className="art-shape" />
      <div className="art-lines" />
      <span className="art-caption">GATHER / {event.category}</span>
      <span className="art-word">
        {category === 'concert'
          ? 'LIVE'
          : category === 'conference'
            ? 'IDEAS'
            : category === 'sports'
              ? 'PLAY'
              : category === 'theatre'
                ? 'STAGE'
                : 'MEET'}
      </span>
      <span className="art-bottom">
        BE PART OF THE MOMENT <Icon name="arrow" size={17} />
      </span>
    </div>
  );
}
export default function EventCard({ event, now, onBook }) {
  const started = new Date(event.dateTime).getTime() <= now;
  const soldOut = event.availableSeats < 1;
  return (
    <article className="event-card" aria-label={event.name}>
      <div className="event-visual">
        <EventArtwork event={event} />
        <span className="event-date-stamp">
          <b>{new Date(event.dateTime).getDate()}</b>
          <span>{new Date(event.dateTime).toLocaleDateString('en', { month: 'short' })}</span>
        </span>
      </div>
      <div className="event-card-body">
        <div className="card-meta">
          <span className={`category-tag tag-${categoryStyle(event.category)}`}>
            {event.category}
          </span>
          <span className={soldOut ? 'muted' : 'seat-count'}>
            {soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
          </span>
        </div>
        <h3>{event.name}</h3>
        <p className="event-detail">
          <Icon name="pin" size={16} />
          {event.venue}
        </p>
        <p className="event-detail">
          <Icon name="calendar" size={16} />
          {dateLabel(event.dateTime)}
          <span className="detail-dot">·</span>
          {timeLabel(event.dateTime)}
        </p>
        <div className="card-footer">
          <div className="price">
            <small>PER TICKET</small>
            <strong>{event.ticketPrice === 0 ? 'Free' : <>₹{amount(event.ticketPrice)}</>}</strong>
          </div>
          <button
            className="button primary small"
            disabled={soldOut || started}
            onClick={() => onBook(event)}
          >
            {started ? 'Event started' : soldOut ? 'Sold out' : 'Book tickets'}
            {!started && !soldOut && <Icon name="arrow" size={16} />}
          </button>
        </div>
      </div>
    </article>
  );
}
