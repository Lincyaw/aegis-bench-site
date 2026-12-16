import { Fragment, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionRecord, ConstructionTrafficClass, ConstructionVersion } from '../../api/types';
import { TextLink } from '../../ui/controls';
import { Hint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { Pager } from '../../ui/navigation';
import { DropdownDetail } from '../../ui/split';
import { CountBar, KindMark, ResultMark, VerdictMark, VisibleMark } from '../traffic/TrafficMarks';
import { cellOf, groupOfVersion, trafficCode, versionName } from './labels';
import styles from './ConstructionMatrix.module.css';

/** What the matrix has open: a row's version, a column's traffic class, both for a cell, and the block whose commits it lists. */
export interface MatrixSelection {
  version?: string;
  traffic?: string;
  expand?: string;
}

/** The part of the matrix's rows or columns in view: where it starts and how many it holds. */
export interface MatrixPage {
  offset: number;
  size: number;
}

/** Keep the selected measurement visible between the two sticky columns, including when the split is resized. */
function revealColumn(scroller: HTMLElement, button: HTMLElement) {
  const header = scroller.querySelector('thead tr');
  if (!header?.firstElementChild || !header.lastElementChild) {
    return;
  }
  const left = header.firstElementChild.getBoundingClientRect().right;
  const right = header.lastElementChild.getBoundingClientRect().left;
  const bounds = button.getBoundingClientRect();
  if (bounds.left < left || bounds.right > right) {
    scroller.scrollLeft += (bounds.left + bounds.right - left - right) / 2;
  }
}

function focusSelection(container: HTMLElement): boolean {
  const selected = container.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
  if (!selected) {
    return false;
  }
  selected.focus({ preventScroll: true });
  selected.scrollIntoView({ block: 'center', inline: 'nearest' });
  if (!selected.closest('th[scope="row"]')) {
    revealColumn(container, selected);
  }
  return true;
}

/**
 * Versions against traffic equivalence classes. Each cell shows the class's result on the version; each row ends with
 * whether the version is detected on its own and each column with whether the class behaves as expected. A row opens
 * its version beside the matrix, a column head its class, a cell both; a block's row also lists its commits in place.
 * Where details drop down, `detail` opens under the matrix, which scrolls sideways on its own and cannot hold it in a row.
 * A large matrix shows a page of its rows and of its columns, turned by the pagers under it; between them the version
 * and verdict columns stay in place while the traffic columns scroll.
 */
export function ConstructionMatrix({ record, selection, rows, columns, detail, onSelect, onExpand, onRows, onColumns, onLocate }: {
  record: ConstructionRecord;
  selection: MatrixSelection;
  rows: MatrixPage;
  columns: MatrixPage;
  detail: ReactNode | undefined;
  onSelect: (selection: Pick<MatrixSelection, 'version' | 'traffic'>) => void;
  onExpand: (group: string) => void;
  onRows: (offset: number) => void;
  onColumns: (offset: number) => void;
  onLocate: () => void;
}) {
  const { t } = useTranslation();
  const mostInputs = Math.max(...record.trafficClasses.map(item => item.inputCount));
  const mostCommits = Math.max(...record.groups.map(item => item.commits.length));
  const versions = record.versions.slice(rows.offset, rows.offset + rows.size);
  const classes = record.trafficClasses.slice(columns.offset, columns.offset + columns.size);
  const scroller = useRef<HTMLDivElement>(null);
  const locating = useRef(false);
  useLayoutEffect(() => {
    const container = scroller.current;
    const selected = container?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!container || !selected) {
      return;
    }
    if (locating.current) {
      locating.current = false;
      focusSelection(container);
    }
    if (selection.traffic === undefined) {
      return;
    }
    const resize = new ResizeObserver(() => revealColumn(container, selected));
    resize.observe(container);
    return () => resize.disconnect();
  }, [rows.offset, columns.offset, selection.traffic, selection.version]);
  function locate() {
    if (scroller.current && !focusSelection(scroller.current)) {
      locating.current = true;
      onLocate();
    }
  }
  return (
    <>
    <div className={styles.scroller} ref={scroller} onFocus={event => {
      if (event.target.matches(':focus-visible') && event.target.closest('[data-traffic]')) {
        revealColumn(event.currentTarget, event.target);
      }
    }}>
      <table className={styles.matrix} aria-label={t('console.construction.matrix')} style={{ '--columns': classes.length } as CSSProperties}>
        <thead>
          <tr>
            <th scope="col" className={styles.versionHead}><span className="t-micro c-muted">{t('console.construction.version')} · {t('console.construction.measured')}</span></th>
            {classes.map(item => (
              <th key={item.id} scope="col" aria-label={item.name} className={styles.column} data-traffic={item.id} data-open={selection.traffic === item.id && selection.version === undefined ? '' : undefined}>
                <Hint content={<ClassHint trafficClass={item} />}>
                  <button type="button" className={styles.columnButton} aria-label={t('console.construction.trafficLabel', { name: `${trafficCode(t, item)} · ${item.name}` })} onClick={() => onSelect({ traffic: item.id })} aria-pressed={selection.traffic === item.id && selection.version === undefined}>
                    <span className={styles.code}><span>{trafficCode(t, item)}</span></span>
                    <span className={styles.kind}><KindMark kind={item.kind} />{item.visibleToAgent && <VisibleMark />}</span>
                    <CountBar count={item.inputCount} most={mostInputs} />
                  </button>
                </Hint>
              </th>
            ))}
            <th scope="col" className={styles.verdictHead}><span className="t-micro c-muted">{t('console.construction.versionVerdict')}</span></th>
          </tr>
        </thead>
        <tbody>
          {versions.map(version => {
            const group = groupOfVersion(record, version);
            const expanded = version.kind === 'onlyBlock' && selection.expand === group.id;
            const name = versionName(t, record, version);
            return (
              <Fragment key={version.id}>
                <tr className={styles.row} data-open={selection.version === version.id && selection.traffic === undefined ? '' : undefined}>
                  <th scope="row" className={styles.rowHead}>
                    {version.kind === 'onlyBlock' ? (
                      <button type="button" className={styles.expand} aria-expanded={expanded} aria-label={t('console.construction.commitsOf', { code: name })} onClick={() => onExpand(group.id)}>
                        <ChevronIcon />
                      </button>
                    ) : <span className={styles.expandSpace} />}
                    <button type="button" className={styles.rowButton} aria-label={t('console.construction.versionLabel', { name })} onClick={() => onSelect({ version: version.id })} aria-pressed={selection.version === version.id && selection.traffic === undefined}>
                      <span className={styles.code}>{name}</span>
                      <span className={styles.title}>{group.commits[0]?.title}</span>
                    </button>
                    <Hint content={t('console.construction.commits', { count: group.commits.length })}>
                      <button type="button" className={styles.count} onClick={() => version.kind === 'onlyBlock' ? onExpand(group.id) : onSelect({ version: version.id })} aria-label={t('console.construction.commits', { count: group.commits.length })}><CountBar count={group.commits.length} most={mostCommits} /></button>
                    </Hint>
                  </th>
                  {classes.map(item => {
                    const cell = cellOf(record, version.id, item.id);
                    const open = selection.version === version.id && selection.traffic === item.id;
                    return (
                      <td key={item.id} data-traffic={item.id} aria-label={t(`traffic.result.${cell.result}`)} className={styles.cell} data-column-open={selection.traffic === item.id && selection.version === undefined ? '' : undefined}>
                        <Hint content={<CellHint record={record} version={version} trafficClass={item} />}>
                          <button type="button" className={styles.cellButton} aria-pressed={open}
                            aria-label={`${t('console.construction.cell', { version: name, traffic: trafficCode(t, item) })} · ${t(`traffic.result.${cell.result}`)}`}
                            onClick={() => onSelect({ version: version.id, traffic: item.id })}>
                            <ResultMark result={cell.result} />
                          </button>
                        </Hint>
                      </td>
                    );
                  })}
                  <td className={styles.verdict} aria-label={t(version.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}>
                    <VerdictButton qualified={version.qualified} name={t('console.construction.versionLabel', { name })}
                      reason={t(`console.construction.versionReason.${version.reason}`)} onClick={() => onSelect({ version: version.id })} />
                  </td>
                </tr>
                {expanded && group.commits.map(commit => (
                  <tr key={commit.hash} className={styles.commit}>
                    <td colSpan={classes.length + 2}><span className="t-mono c-faint">{commit.hash}</span><span className="t-small">{commit.title}</span></td>
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={styles.footHead}><span className="t-micro c-muted">{t('console.construction.trafficVerdict')}</span></th>
            {classes.map(item => (
              <td key={item.id} className={styles.cell} data-traffic={item.id} aria-label={t(item.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}>
                <VerdictButton qualified={item.qualified} name={t('console.construction.trafficLabel', { name: trafficCode(t, item) })}
                  reason={t(`console.construction.classReason.${item.reason}`)} onClick={() => onSelect({ traffic: item.id })} />
              </td>
            ))}
            <td className={styles.verdict} aria-hidden="true" />
          </tr>
        </tfoot>
      </table>
    </div>
    {(detail || record.trafficClasses.length > columns.size || record.versions.length > rows.size) && (
      <div className={styles.pagers}>
        {detail && <TextLink className="t-small" onClick={locate}>{t('console.construction.revealSelection')}</TextLink>}
        {record.versions.length > rows.size && (
          <Pager
            label={t('console.construction.rowRange', { from: rows.offset + 1, to: rows.offset + versions.length, total: record.versions.length })}
            atStart={rows.offset === 0} atEnd={rows.offset + rows.size >= record.versions.length}
            onPrevious={() => onRows(rows.offset - rows.size)} onNext={() => onRows(rows.offset + rows.size)}
          />
        )}
        {record.trafficClasses.length > columns.size && (
          <Pager
            label={t('console.construction.columnRange', { from: columns.offset + 1, to: columns.offset + classes.length, total: record.trafficClasses.length })}
            atStart={columns.offset === 0} atEnd={columns.offset + columns.size >= record.trafficClasses.length}
            onPrevious={() => onColumns(columns.offset - columns.size)} onNext={() => onColumns(columns.offset + columns.size)}
          />
        )}
      </div>
    )}
    <DropdownDetail open={detail !== undefined}>{detail}</DropdownDetail>
    </>
  );
}

function ClassHint({ trafficClass }: { trafficClass: ConstructionTrafficClass }) {
  const { t } = useTranslation();
  return (
    <div className={styles.hint}>
      <span className="t-label">{trafficClass.name}</span>
      <span className="t-small">{t(`traffic.kind.${trafficClass.kind}`)} · {t(`traffic.kindHint.${trafficClass.kind}`)}</span>
      {trafficClass.visibleToAgent && <span className="t-small">{t('traffic.visibleToAgent')}</span>}
      <span className="t-small c-muted">{t('traffic.inputs', { count: trafficClass.inputCount })}</span>
    </div>
  );
}

function CellHint({ record, version, trafficClass }: { record: ConstructionRecord; version: ConstructionVersion; trafficClass: ConstructionTrafficClass }) {
  const { t } = useTranslation();
  const cell = cellOf(record, version.id, trafficClass.id);
  return (
    <div className={styles.hint}>
      <span className="t-label">{t(`traffic.result.${cell.result}`)} · {t('console.construction.cell', { version: versionName(t, record, version), traffic: trafficCode(t, trafficClass) })}</span>
      <span className="t-small">{trafficClass.name}</span>
      {cell.result !== 'notRun' && <span className="t-small c-muted">{t('traffic.failedOf', { failed: cell.failed, total: cell.total })}</span>}
      {cell.signatures.slice(0, 2).map(signature => <span key={signature.text} className="t-mono">{signature.text}</span>)}
    </div>
  );
}

function VerdictButton({ qualified, reason, name, onClick }: { qualified: boolean; reason: string; name: string; onClick: () => void }) {
  const { t } = useTranslation();
  const label = t(qualified ? 'console.construction.meets' : 'console.construction.investigate');
  return (
    <Hint content={reason}>
      <button type="button" className={styles.mark} aria-label={`${name} · ${label}`} onClick={onClick}>
        <VerdictMark qualified={qualified} label={label} />
        <span className="t-micro">{label}</span>
      </button>
    </Hint>
  );
}
