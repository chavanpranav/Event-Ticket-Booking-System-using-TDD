const Decimal = require('decimal.js');

class BookingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function createBookingService({ Event, Booking }) {
  async function bookTickets({ eventId, userId, tickets }) {
    return Event.db.transaction(async session => {
      const bookedAt = new Date();
      const event = await Event.findOneAndUpdate({
        _id: eventId,
        dateTime: { $gt: bookedAt },
        availableSeats: { $gte: tickets },
      }, { $inc: { availableSeats: -tickets } }, { session, returnDocument: 'after' });
      if (!event) {
        const existing = await Event.findById(eventId).session(session);
        if (!existing) throw new BookingError(404, 'Event not found.');
        if (existing.dateTime <= bookedAt) throw new BookingError(409, 'Event has already started.');
        throw new BookingError(409, 'Not enough seats available.');
      }
      const totalPrice = new Decimal(event.ticketPrice).times(tickets).toNumber();
      if (!Number.isFinite(totalPrice) || totalPrice > Number.MAX_SAFE_INTEGER) {
        throw new BookingError(409, 'Booking total exceeds the supported price range.');
      }
      const [booking] = await Booking.create([{
        userId,
        eventId: event._id,
        tickets,
        totalPrice,
        bookedAt,
        status: 'confirmed',
      }], { session });
      return booking;
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
  }

  async function addSeats({ eventId, seats }) {
    const event = await Event.findOneAndUpdate({
      _id: eventId,
      availableSeats: { $lte: Number.MAX_SAFE_INTEGER - seats },
    }, { $inc: { availableSeats: seats } }, { returnDocument: 'after' });
    if (!event) {
      if (!await Event.exists({ _id: eventId })) throw new BookingError(404, 'Event not found.');
      throw new BookingError(409, 'Seat count exceeds the supported integer range.');
    }
    return event;
  }

  return { bookTickets, addSeats };
}

module.exports = { createBookingService, BookingError };
