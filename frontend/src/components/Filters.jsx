import { useState } from 'react';
import { ErrorMessage, Field, Icon } from './ui';

const empty = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};
export default function Filters({ onSearch, categories = [] }) {
  const [values, setValues] = useState(empty);
  const options = new Set(['concert', 'conference', 'sports', 'theatre', ...categories]);
  if (values.category) options.add(values.category);
  const [error, setError] = useState('');
  function apply(e) {
    e.preventDefault();
    setError('');
    if (
      values.minPrice !== '' &&
      values.maxPrice !== '' &&
      Number(values.minPrice) > Number(values.maxPrice)
    ) {
      setError('The minimum price must not exceed the maximum price.');
      return;
    }
    if (values.startDate && values.endDate && values.startDate > values.endDate) {
      setError('The start date must not be after the end date.');
      return;
    }
    onSearch(values);
  }
  const props = (key) => ({
    value: values[key],
    onChange: (e) => setValues({ ...values, [key]: e.target.value }),
  });
  return (
    <form className="filters-panel" onSubmit={apply} aria-label="Event filters">
      <div className="search-row">
        <div className="search-field">
          <Icon name="search" />
          <label className="sr-only" htmlFor="event-search">
            Search events
          </label>
          <input
            id="event-search"
            placeholder="What would you like to experience?"
            maxLength={200}
            {...props('name')}
          />
        </div>
        <span className="search-divider" />
        <Field label="Category" {...props('category')}>
          <option value="">All categories</option>
          {[...options].map((c) => (
            <option value={c} key={c}>
              {c.charAt(0).toUpperCase() + c.slice(1)}
            </option>
          ))}
        </Field>
        <button className="button primary" type="submit">
          <Icon name="filter" size={17} />
          Apply filters
        </button>
      </div>
      <div className="advanced-filters">
        <Field label="Venue" placeholder="Any venue" maxLength={200} {...props('venue')} />
        <Field label="From date" type="date" {...props('startDate')} />
        <Field label="To date" type="date" {...props('endDate')} />
        <Field
          label="Minimum price"
          type="number"
          min="0"
          step="any"
          placeholder="₹ Min"
          {...props('minPrice')}
        />
        <Field
          label="Maximum price"
          type="number"
          min="0"
          step="any"
          placeholder="₹ Max"
          {...props('maxPrice')}
        />
        <button
          className="text-button reset-button"
          type="button"
          onClick={() => {
            setValues(empty);
            setError('');
            onSearch(empty);
          }}
        >
          Reset
        </button>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </form>
  );
}
