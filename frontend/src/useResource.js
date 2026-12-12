import { useEffect, useState } from 'react';

export function useResource(api, path, revision = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setState({ data: null, loading: true, error: '' });
    let pending = false;
    let dirty = false;
    async function load() {
      // Collapse bursts into one follow-up read without losing the last change.
      if (pending) {
        dirty = true;
        return;
      }
      pending = true;
      do {
        dirty = false;
        try {
          const data = await api(path, { signal: controller.signal });
          if (active) setState({ data, loading: false, error: '' });
        } catch (error) {
          if (active && error.name !== 'AbortError')
            setState((previous) =>
              previous.data ? previous : { data: null, loading: false, error: error.message },
            );
        }
      } while (active && dirty);
      pending = false;
    }
    load();
    let retry;
    async function subscribe() {
      let connected = false;
      try {
        const body = await api('/events', { stream: true, signal: controller.signal });
        const reader = body.getReader();
        while (active) {
          const { done } = await reader.read();
          if (done) break;
          // The stream carries only invalidations. Its first byte also reconciles missed changes.
          connected = true;
          if (active) load();
        }
      } catch (error) {
        if (!active || error.status === 401) return;
        connected = false;
        load();
      }
      if (active) retry = setTimeout(subscribe, connected ? 0 : 1500);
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
