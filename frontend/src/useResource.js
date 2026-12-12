import { useEffect, useState } from 'react';

export function useResource(api, path, revision = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({ data: null, loading: true, error: '' });
    api(path, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ data, loading: false, error: '' });
      })
      .catch((error) => {
        if (active && error.name !== 'AbortError')
          setState({ data: null, loading: false, error: error.message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, path, revision]);
  return state;
}
