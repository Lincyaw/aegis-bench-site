import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { IconButton, SearchField, SmallPill } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { FitIcon, ZoomIcon } from '../../ui/icons';
import { PresentationFrame, type PresentationPlace } from './PresentationFrame';
import type { FigureTable, Handout } from './handout';
import noteStyles from './readingNotes.css?inline';
import enlargement from './enlargement.css?inline';
import styles from './FigureReader.module.css';

export type FigureAction = 'enlarge' | 'data';

/** Add reading aids to the original web sections. Presmium owns the drawings and their playback controls. */
export function ReadingNotes({ document, notes, onOpen }: {
  document: Document; notes: Handout; onOpen: (section: string, action: FigureAction, trigger: HTMLButtonElement) => void;
}) {
  const { t } = useTranslation();
  const sections = useMemo(() => Array.from(document.querySelectorAll('section[data-section]')).flatMap(target => {
    const section = target.getAttribute('data-section');
    const note = section && Object.hasOwn(notes, section) && notes[section];
    return section && note ? [{ target, section, note }] : [];
  }), [document, notes]);
  return (
    <>
      {createPortal(<style>{noteStyles}</style>, document.head)}
      {sections.map(({ target, section, note }) => createPortal(
        <div data-report-note="">
          <div>
            <span>{t('reports.figures.page', { page: note.page })}</span>
            <button type="button" onClick={event => onOpen(section, 'enlarge', event.currentTarget)}>{t('reports.figures.enlarge')}</button>
            {note.table && <button type="button" onClick={event => onOpen(section, 'data', event.currentTarget)}>{t('reports.figures.data')}</button>}
          </div>
          <p>{note.summary}</p>
        </div>, target, section,
      ))}
    </>
  );
}

/** Keep the original viewer in place. A second, caption-free frame lets the reader pan a magnified page. */
export function EnlargedFigure({ title, slides, shape, place, onClose }: {
  title: string; slides: string; shape: { width: number; height: number }; place: PresentationPlace; onClose: () => void;
}) {
  const { t } = useTranslation();
  const [scale, setScale] = useState<number | undefined>(1);
  const preview = useRef<HTMLDivElement>(null);
  const enlarge = () => {
    const current = scale ?? (preview.current?.clientWidth ?? shape.width) / shape.width;
    setScale(Math.min(3, current + 0.25));
  };
  const size = { '--aspect': shape.width / shape.height, '--page-width': scale && `${Math.round(shape.width * scale)}px` } as CSSProperties;
  return (
    <Dialog title={title} wide onClose={onClose}>
      <div className={styles.tools}>
        <IconButton label={t('reports.figures.zoomOut')} disabled={scale === undefined || scale <= 0.25} onClick={() => setScale(Math.max(0.25, (scale ?? 1) - 0.25))}>
          <ZoomIcon direction="out" />
        </IconButton>
        <SmallPill aria-label={t('reports.figures.original')} onClick={() => setScale(1)}>
          {scale ? `${Math.round(scale * 100)}%` : t('reports.figures.original')}
        </SmallPill>
        <IconButton label={t('reports.figures.zoomIn')} disabled={scale === 3} onClick={enlarge}>
          <ZoomIcon direction="in" />
        </IconButton>
        <IconButton label={t('reports.figures.fit')} pressed={scale === undefined} onClick={() => setScale(undefined)}><FitIcon /></IconButton>
      </div>
      <div className={styles.viewport} role="region" aria-label={title} style={size}>
        <div className={styles.preview} ref={preview} inert>
          <PresentationFrame src={slides} title={title} start={place} captions={false}
            supplements={document => createPortal(<style>{enlargement}</style>, document.head)} />
        </div>
      </div>
    </Dialog>
  );
}

/** Filtering each axis independently leaves a single cell addressable even on a phone. */
export function FigureData({ title, table, onClose }: { title: string; table: FigureTable; onClose: () => void }) {
  const { t } = useTranslation();
  const [row, setRow] = useState('');
  const [column, setColumn] = useState('');
  const rows = table.rows.filter(item => item.label.toLowerCase().includes(row.trim().toLowerCase()));
  const columns = table.columns.flatMap((label, index) => label.toLowerCase().includes(column.trim().toLowerCase()) ? [{ label, index }] : []);
  const empty = !rows.length || !columns.length;
  return (
    <Dialog title={t('reports.figures.table', { title })} wide onClose={onClose}>
      <p className="t-small c-muted">{table.caption}</p>
      <div className={styles.tools}>
        <SearchField label={t('reports.figures.search', { label: table.rowLabel })} value={row} onChange={setRow} />
        <SearchField label={t('reports.figures.search', { label: table.columnLabel })} value={column} onChange={setColumn} />
        <SmallPill disabled={!row && !column} onClick={() => { setRow(''); setColumn(''); }}>{t('reports.figures.reset')}</SmallPill>
        <span role="status" className="t-micro c-muted">{empty ? t('reports.figures.empty') : t('reports.figures.size', { rows: rows.length, columns: columns.length })}</span>
      </div>
      {!empty && (
        <div className={styles.scroll}>
          <table className="t-small" aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{table.rowLabel}</th>
                {columns.map(item => <th key={item.index} scope="col">{item.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(item => (
                <tr key={item.label}>
                  <th scope="row">{item.label}</th>
                  {columns.map(({ index }) => <td key={index}>{item.values[index]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
