import { commandEmbedded, embedAddress, watchEmbedded } from '@lincyaw/presmium/site';
import { clsx } from 'clsx';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTheme } from '../../ui/theme';
import styles from './PresentationFrame.module.css';

/** Where a reader is in a Presmium document: a section, at a step from 0. */
export interface PresentationPlace {
  section: string;
  step: number;
}

/**
 * A Presmium document's web page or slides in a frame, showing only the document. It starts at `start`, takes the
 * site's theme as the reader switches it, and tells `onPlace` where the reader goes; it stays clear until its first
 * page is drawn. The frame loads its address once, so a page that changes `src` gives the frame a new `key`.
 */
export function PresentationFrame({ src, title, start, captions = true, onPlace, className }: {
  src: string;
  title: string;
  start?: Partial<PresentationPlace>;
  /** Whether slides show their captions; a frame in a column of text is too small for them. */
  captions?: boolean;
  onPlace?: (place: PresentationPlace) => void;
  className?: string;
}) {
  const theme = useTheme();
  const frame = useRef<HTMLIFrameElement>(null);
  const [drawn, setDrawn] = useState(false);
  const [address] = useState(() => embedAddress(src, { ...start, appearance: theme, captions }));
  const moved = useEffectEvent((place: PresentationPlace) => onPlace?.(place));
  useEffect(() => {
    if (!frame.current) {
      throw new Error('the frame is not rendered');
    }
    return watchEmbedded(frame.current, state => {
      if (state.drawn) {
        setDrawn(true);
      }
      if (state.section !== undefined) {
        moved({ section: state.section, step: state.step ?? 0 });
      }
    });
  }, []);
  useEffect(() => {
    if (frame.current && drawn) {
      commandEmbedded(frame.current, { appearance: theme });
    }
  }, [theme, drawn]);
  return (
    <iframe
      ref={frame}
      className={clsx(styles.frame, className)}
      src={address}
      title={title}
      data-drawn={drawn}
      allow="fullscreen; autoplay"
    />
  );
}
