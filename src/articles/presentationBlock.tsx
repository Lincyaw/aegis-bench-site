import { PresentationFrame } from '../components/presentation/PresentationFrame';
import { presentationAt } from './presentations';
import styles from './blocks.module.css';

/**
 * Part of a Presmium document in the text: its slides, from a section at a step, as a figure the reader steps through
 * and can make full screen. `document` is the document's folder under content/, such as presentations/loop. The
 * captions stay off in the column; the text around the figure says what the narration would.
 */
export function Presentation({ document, section, step }: { document: string; section?: string; step?: number }) {
  const presentation = presentationAt(document);
  if (!presentation.slides) {
    throw new Error(`content/${document} has no slides`);
  }
  return (
    <figure className={styles.presentation} style={{ aspectRatio: `${presentation.shape.width} / ${presentation.shape.height}` }}>
      <PresentationFrame src={presentation.slides} title={presentation.title} start={{ section, step }} captions={false} />
    </figure>
  );
}
