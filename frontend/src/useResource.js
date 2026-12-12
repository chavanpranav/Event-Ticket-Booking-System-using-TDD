import { useEffect, useState } from 'react';

export function useResource(api, path, revision = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({ data: null, loading: true, error: '' });
    let sequence = 0;
    function load() {
      const current = ++sequence;
      api(path, { signal: controller.signal })
      .then((data) => {
        if (active && current === sequence) setState({ data, loading: false, error: '' });
      })
      .catch((error) => {
        if (active && current === sequence && error.name !== 'AbortError')
          setState(previous => previous.data ? previous : { data: null, loading: false, error: error.message });
      });
    }
    load();
    let retry;
    async function subscribe() {
      try {
        const body = await api('/events', { stream: true, signal: controller.signal });
        const reader = body.getReader();
        while (active) {
          const { done } = await reader.read();
          if (done) break;
          if (active) load();
        }
      } catch (error) {
        if (!active || error.status === 401) return;
        load();
      }
      if (active) retry = setTimeout(subscribe, 1500);
    }
    if (path.startsWith('/events')) subscribe();
    return () => {
      active = false;
      clearTimeout(retry);
      controller.abort();
    };
  }, [api, path, revision]);
  return state;
}
