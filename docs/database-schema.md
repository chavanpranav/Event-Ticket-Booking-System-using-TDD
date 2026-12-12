# Database schema reference

The user supplied this schema for the assessment. Field names below are preserved exactly for subsequent modules.

![User-provided database schema](database-schema.png)

| Collection | Fields |
| --- | --- |
| Users | `_id` (primary key), `name`, `email` (unique), `password` (hashed), `role` |
| Events | `_id` (primary key), `eventCode` (unique), `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `availableSeats` |
| Bookings | `_id` (primary key), `userId` (user reference), `eventId` (event reference), `tickets`, `totalPrice`, `bookedAt`, `status` |

One user can have many bookings. One event can have many bookings. The assessment defines booking statuses as `confirmed` and `cancelled`, and requires `totalPrice` to preserve the ticket price at booking time.

Module 1 establishes the connection only. Mongoose models, indexes, authentication, event management and booking rules will be implemented test-first in their requested modules. MongoDB creates a database/collection when data is first written, so a successful connection alone need not create visible domain collections.
