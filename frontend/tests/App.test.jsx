import { render, screen } from '@testing-library/react';
import App from '../src/App';

test('renders the project shell with an accessible title', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' }))
    .toBeInTheDocument();
});
