import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionRecord, ConstructionTrafficClass, ConstructionVersion } from '../../api/types';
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

/**
 * Versions against traffic equivalence classes. Each cell shows the class's result on the version; each row ends with
 * whether the version is detected on its own and each column with whether the class behaves as expected. A row opens
 * its version beside the matrix, a column head its class, a cell both; a block's row also lists its commits in place.
 * Where details drop down, `detail` opens under the matrix, which scrolls sideways on its own and cannot hold it in a row.
 * A large matrix shows a page of its rows and of its columns, turned by the pagers under it; between them the version
 * and verdict columns stay in place while the traffic columns scroll.
 */
export function ConstructionMatrix({ record, selection, rows, columns, detail, onSelect, onExpand, onRows, onColumns }: {
  record: ConstructionRecord;
  selection: MatrixSelection;
  rows: MatrixPage;
  columns: MatrixPage;
  detail: ReactNode | undefined;
  onSelect: (selection: Pick<MatrixSelection, 'version' | 'traffic'>) => void;
  onExpand: (group: string) => void;
  onRows: (offset: number) => void;
  onColumns: (offset: number) => void;
}) {
  const { t } = useTranslation();
  const mostInputs = Math.max(...record.trafficClasses.map(item => item.inputCount));
  const mostCommits = Math.max(...record.groups.map(item => item.commits.length));
  const versions = record.versions.slice(rows.offset, rows.offset + rows.size);
  const classes = record.trafficClasses.slice(columns.offset, columns.offset + columns.size);
  return (
    <>
    <div className={styles.scroller}>
      <table className={styles.matrix} aria-label={t('console.construction.matrix')} style={{ '--columns': classes.length } as CSSProperties}>
        <thead>
          <tr>
            <th scope="col" className={styles.versionHead}><span className="t-micro c-faint">{t('console.construction.version')}</span></th>
            {classes.map(item => (
              <th key={item.id} scope="col" aria-label={item.name} className={styles.column} data-open={selection.traffic === item.id && selection.version === undefined ? '' : undefined}>
                <Hint content={<ClassHint trafficClass={item} />}>
                  <button type="button" className={styles.columnButton} onClick={() => onSelect({ traffic: item.id })} aria-pressed={selection.traffic === item.id && selection.version === undefined}>
                    <span className={styles.code}>{trafficCode(t, item)}{item.visibleToAgent && <VisibleMark />}</span>
                    <KindMark kind={item.kind} />
                    <CountBar count={item.inputCount} most={mostInputs} />
                  </button>
                </Hint>
              </th>
            ))}
            <th scope="col" className={styles.verdictHead}><span className="t-micro c-faint">{t('console.construction.verdict')}</span></th>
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
                    <button type="button" className={styles.rowButton} onClick={() => onSelect({ version: version.id })} aria-pressed={selection.version === version.id && selection.traffic === undefined}>
                      <span className={styles.code}>{name}</span>
                      <span className={styles.title}>{group.commits[0]?.title}</span>
                    </button>
                    <Hint content={t('console.construction.commits', { count: group.commits.length })}>
                      <button type="button" className={styles.count} aria-label={t('console.construction.commits', { count: group.commits.length })}><CountBar count={group.commits.length} most={mostCommits} /></button>
                    </Hint>
                  </th>
                  {classes.map(item => {
                    const cell = cellOf(record, version.id, item.id);
                    const open = selection.version === version.id && selection.traffic === item.id;
                    return (
                      <td key={item.id} aria-label={t(`traffic.result.${cell.result}`)} className={styles.cell} data-column-open={selection.traffic === item.id && selection.version === undefined ? '' : undefined}>
                        <Hint content={<CellHint record={record} version={version} trafficClass={item} />}>
                          <button type="button" className={styles.cellButton} aria-pressed={open} onClick={() => onSelect({ version: version.id, traffic: item.id })}>
                            <ResultMark result={cell.result} />
                          </button>
                        </Hint>
                      </td>
                    );
                  })}
                  <td className={styles.verdict} aria-label={t(version.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}>
                    <Hint content={<VerdictHint qualified={version.qualified} reason={t(`console.construction.versionReason.${version.reason}`)} />}>
                      <button type="button" className={styles.mark}><VerdictMark qualified={version.qualified} label={t(version.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')} /></button>
                    </Hint>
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
            <th scope="row" className={styles.footHead}><span className="t-micro c-faint">{t('console.construction.verdict')}</span></th>
            {classes.map(item => (
              <td key={item.id} className={styles.cell} aria-label={t(item.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}>
                <Hint content={<VerdictHint qualified={item.qualified} reason={t(`console.construction.classReason.${item.reason}`)} />}>
                  <button type="button" className={styles.mark}><VerdictMark qualified={item.qualified} label={t(item.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')} /></button>
                </Hint>
              </td>
            ))}
            <td className={styles.verdict} aria-hidden="true" />
          </tr>
        </tfoot>
      </table>
    </div>
    {(record.trafficClasses.length > columns.size || record.versions.length > rows.size) && (
      <div className={styles.pagers}>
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
      <span className="t-label">{t(`traffic.result.${cell.result}`)} · {t('console.construction.cell', { version: versionName(t, record, version), traffic: trafficCode(t, trafficClass) || t(`traffic.kind.${trafficClass.kind}`) })}</span>
      <span className="t-small">{trafficClass.name}</span>
      {cell.result !== 'notRun' && <span className="t-small c-muted">{t('traffic.failedOf', { failed: cell.failed, total: cell.total })}</span>}
      {cell.signatures.slice(0, 2).map(signature => <span key={signature.text} className="t-mono">{signature.text}</span>)}
    </div>
  );
}

function VerdictHint({ qualified, reason }: { qualified: boolean; reason: string }) {
  const { t } = useTranslation();
  return (
    <div className={styles.hint}>
      <span className="t-label">{t(qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}</span>
      <span className="t-small">{reason}</span>
    </div>
  );
}
