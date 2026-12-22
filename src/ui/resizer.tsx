import type { KeyboardEvent, PointerEvent } from 'react';
import { clsx } from 'clsx';
import styles from './resizer.module.css';

/*
 * Columns the reader sizes, as in an editor: a thin handle between two columns drags the one it belongs to wider or
 * narrower, the arrow keys move it a step at a time, and a double click puts it back. A horizontal handle sizes a row
 * the same way, a terminal's height above the handle. useStoredSize keeps the size.
 */

/** How far one press of an arrow key moves a handle. */
export const RESIZE_STEP = 16;

/**
 * A handle that sizes the column or row on one side of it. `grows` says which way a drag widens it: toward the end for
 * what lies before the handle, toward the start for what lies after it.
 */
export function ResizeHandle({ label, size, min, max, grows, onResize, onReset, orientation = 'vertical', className }: {
  label: string;
  size: number;
  min: number;
  max: number;
  className?: string;
  grows: 'end' | 'start';
  onResize: (size: number) => void;
  onReset: () => void;

  /** A vertical handle moves side to side, a horizontal one up and down */
  orientation?: 'vertical' | 'horizontal';
}) {
  const horizontal = orientation === 'horizontal';
  const sign = grows === 'end' ? 1 : -1;
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const handle = event.currentTarget;
    const [origin, from] = [horizontal ? event.clientY : event.clientX, size];
    handle.setPointerCapture(event.pointerId);
    const move = (moving: globalThis.PointerEvent) => onResize(from + sign * ((horizontal ? moving.clientY : moving.clientX) - origin));
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = horizontal
      ? { ArrowDown: 1, ArrowUp: -1 }[event.key]
      : { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (direction !== undefined) {
      event.preventDefault();
      onResize(size + sign * direction * RESIZE_STEP);
    }
  };
  return (
    <div
      className={clsx(styles.handle, className)} data-orientation={orientation} role="separator" aria-orientation={orientation} aria-label={label}
      aria-valuenow={Math.round(size)} aria-valuemin={min} aria-valuemax={max} tabIndex={0}
      onPointerDown={onPointerDown} onKeyDown={onKeyDown} onDoubleClick={onReset}
    />
  );
}
