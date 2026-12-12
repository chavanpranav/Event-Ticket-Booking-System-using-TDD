const Decimal = require('decimal.js');

const transactionOptions = {
  readPreference: 'primary',
  readConcern: { level: 'snapshot' },
  writeConcern: { w: 'majority' },
};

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
    }, transactionOptions);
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

  async function listBookings(userId) {
    const bookings = await Booking.find({ userId }).sort({ bookedAt: -1, _id: -1 }).lean();
    const eventIds = [...new Set(bookings.map(booking => String(booking.eventId)))];
    const events = await Event.find({ _id: { $in: eventIds } })
      .select('name venue category dateTime eventCode').lean();
    const byId = new Map(events.map(event => [String(event._id), event]));
    return bookings.map(booking => ({ ...booking, event: byId.get(String(booking.eventId)) || null }));
  }

  async function cancelBooking({ bookingId, userId }) {
    return Event.db.transaction(async session => {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) throw new BookingError(404, 'Booking not found.');
      if (String(booking.userId) !== userId) throw new BookingError(403, 'Only the booking owner can cancel it.');
      if (booking.status !== 'confirmed') throw new BookingError(409, 'Booking is already cancelled.');

      const cancelled = await Booking.findOneAndUpdate({
        _id: bookingId, userId, status: 'confirmed',
      }, { $set: { status: 'cancelled' } }, { session, returnDocument: 'after', runValidators: true });
      if (!cancelled) throw new BookingError(409, 'Booking is already cancelled.');

      const now = new Date();
      const event = await Event.findOneAndUpdate({
        _id: booking.eventId,
        dateTime: { $gt: now },
        availableSeats: { $lte: Number.MAX_SAFE_INTEGER - booking.tickets },
      }, { $inc: { availableSeats: booking.tickets } }, { session, returnDocument: 'after' });
      if (!event) {
        const existing = await Event.findById(booking.eventId).session(session);
        if (!existing) throw new BookingError(409, 'The booked event no longer exists.');
        if (existing.dateTime <= now) throw new BookingError(409, 'Event has already started.');
        throw new BookingError(409, 'Restoring seats would exceed the supported integer range.');
      }
      return cancelled;
    }, transactionOptions);
  }

  return { bookTickets, addSeats, listBookings, cancelBooking };
}

module.exports = { createBookingService, BookingError };
