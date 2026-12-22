import { useLayoutEffect, useRef, useState, type UIEvent } from 'react';

const SCROLL_TOLERANCE = 2;

/** Keep the reader's snapshot when polling replaces a rolling window, including while a step is open. */
export function useLogViewport<T, E extends HTMLElement>(entries: readonly T[], active: boolean, view?: string | null) {
  const [snapshot, setSnapshot] = useState<{ entries: readonly T[] }>();
  const viewport = useRef<E>(null);
  const top = useRef(0);
  const jump = useRef(false);
  const rows = snapshot?.entries ?? entries;
  const paused = Boolean(snapshot);
  function pause() {
    if (!paused && active) {
      setSnapshot({ entries });
    }
  }
  function onScroll({ currentTarget }: UIEvent<E>) {
    top.current = currentTarget.scrollTop;
    if (currentTarget.scrollHeight - currentTarget.clientHeight - currentTarget.scrollTop > SCROLL_TOLERANCE) {
      pause();
    }
  }
  useLayoutEffect(() => {
    const list = viewport.current;
    if (list) {
      list.scrollTop = jump.current || active && !snapshot ? list.scrollHeight : top.current;
      top.current = list.scrollTop;
      jump.current = false;
    }
  }, [active, rows, snapshot, view]);
  function jumpOnce() {
    jump.current = true;
    setSnapshot({ entries });
  }
  function resume() {
    jump.current = true;
    setSnapshot(undefined);
  }
  return { rows, viewport, onScroll, paused, pause, resume, jumpOnce };
}
