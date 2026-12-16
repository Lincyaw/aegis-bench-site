import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionCell, ConstructionRecord, ConstructionTrafficClass, ConstructionVersion, TrafficResponse } from '../../api/types';
import { CodeView } from '../../ui/code';
import { TextLink } from '../../ui/controls';
import { CheckIcon, CloseIcon } from '../../ui/icons';
import { PathText } from '../../ui/name';
import { PatchView } from '../../ui/patch';
import { CountBar, KindMark, ResultMark, VerdictMark, VisibleMark } from '../traffic/TrafficMarks';
import type { MatrixSelection } from './ConstructionMatrix';
import { cellOf, groupOfVersion, trafficCode, versionName } from './labels';
import styles from './ConstructionDetails.module.css';

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.part}><h3 className="t-micro c-faint">{title}</h3>{children}</section>;
}

function Response({ response }: { response: TrafficResponse }) {
  return <span className={styles.response} data-passed={response.passed}>{response.passed ? <CheckIcon /> : <CloseIcon />}<span className="t-mono">{response.text}</span></span>;
}

/** How the inputs of a class answered on two versions, side by side: the reference fix and the one under scrutiny. */
function Responses({ record, trafficClass, version }: { record: ConstructionRecord; trafficClass: ConstructionTrafficClass; version: ConstructionVersion }) {
  const { t } = useTranslation();
  const fix = record.versions.find(item => item.kind === 'fix');
  if (!fix) {
    throw new Error('construction has no reference fix');
  }
  return (
    <div className={styles.samples}>
      {trafficClass.samples.map(sample => (
        <div key={sample.request} className={styles.sample}>
          <span className="t-mono">{sample.request}</span>
          {[fix, version].filter((item, index, all) => all.indexOf(item) === index).map(item => {
            const response = sample.responses[item.id];
            return response && (
              <span key={item.id} className={styles.answer}>
                <span className="t-micro c-faint">{versionName(t, record, item)}</span>
                <Response response={response} />
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Signatures({ cell }: { cell: ConstructionCell }) {
  const { t } = useTranslation();
  return (
    <>
      {cell.signatures.map(signature => (
        <div key={signature.text} className={styles.bar}>
          <span className="t-mono">{signature.text}</span>
          <CountBar count={signature.count} most={cell.total} />
          <span className="t-numeric">{signature.count}</span>
        </div>
      ))}
      <span className={styles.stability}>
        <span className="t-small c-muted">{t('console.construction.repeats', { count: cell.repeats })}</span>
        <VerdictMark qualified={cell.consistent} label={t(cell.consistent ? 'console.construction.consistent' : 'console.construction.inconsistent')} />
        <span className="t-small c-muted">{t(cell.consistent ? 'console.construction.consistent' : 'console.construction.inconsistent')}</span>
      </span>
    </>
  );
}

/** Each version's result for one traffic class, a small column per version. */
function ResultsByVersion({ record, trafficClass }: { record: ConstructionRecord; trafficClass: ConstructionTrafficClass }) {
  const { t } = useTranslation();
  return (
    <div className={styles.strip}>
      {record.versions.map(version => {
        const cell = cellOf(record, version.id, trafficClass.id);
        return (
          <span key={version.id} className={styles.stripItem}>
            <span className="t-micro c-muted">{versionName(t, record, version)}</span>
            <ResultMark result={cell.result} />
            {cell.failed > 0 && <span className="t-micro c-faint">{cell.failed}/{cell.total}</span>}
          </span>
        );
      })}
    </div>
  );
}

/** One traffic class on one version: is the failure the defect's, and is it the same each time. */
export function CellDetail({ record, version, trafficClass }: { record: ConstructionRecord; version: ConstructionVersion; trafficClass: ConstructionTrafficClass }) {
  const { t } = useTranslation();
  const cell = cellOf(record, version.id, trafficClass.id);
  return (
    <div className={styles.detail}>
      <dl className={styles.audit}>
        {cell.expected && <><dt>{t('console.construction.expectation')}</dt><dd>{t(`console.construction.expected.${cell.expected}`)}</dd></>}
        <dt>{t('console.construction.measured')}</dt>
        <dd>
          <ResultMark result={cell.result} />
          <span>{t(`traffic.result.${cell.result}`)}{cell.result !== 'notRun' && <> · {t('traffic.failedOf', { failed: cell.failed, total: cell.total })}</>}</span>
        </dd>
        <dt>{t('console.construction.versionVerdict')}</dt>
        <dd>
          <VerdictMark qualified={version.qualified} label={t(version.qualified ? 'console.construction.meets' : 'console.construction.investigate')} />
          <span>{t(`console.construction.versionReason.${version.reason}`)}</span>
        </dd>
        <dt>{t('console.construction.trafficVerdict')}</dt>
        <dd>
          <VerdictMark qualified={trafficClass.qualified} label={t(trafficClass.qualified ? 'console.construction.meets' : 'console.construction.investigate')} />
          <span>{t(`console.construction.classReason.${trafficClass.reason}`)}</span>
        </dd>
      </dl>
      {cell.result !== 'notRun' && <Part title={t(cell.signatures.length ? 'traffic.signatures' : 'console.construction.stability')}><Signatures cell={cell} /></Part>}
      {trafficClass.samples.length > 0 && <Part title={t('traffic.request')}><Responses record={record} trafficClass={trafficClass} version={version} /></Part>}
      {cell.log.length > 0 && <Part title={t('console.construction.log')}><CodeView text={cell.log.join('\n')} language={undefined} /></Part>}
    </div>
  );
}

/** A traffic class: what it aims at, how it fares on each version, what its inputs are made of, and samples of them. */
export function TrafficClassDetail({ record, trafficClass }: { record: ConstructionRecord; trafficClass: ConstructionTrafficClass }) {
  const { t } = useTranslation();
  const target = record.versions.find(version => version.kind === 'onlyBlock' && version.block === trafficClass.block)
    ?? record.versions.find(version => version.kind === 'release');
  if (!target) {
    throw new Error('construction has no release');
  }
  const targetCell = cellOf(record, target.id, trafficClass.id);
  return (
    <div className={styles.detail}>
      <span className={styles.facts}>
        <KindMark kind={trafficClass.kind} />
        <span className="t-small c-muted">{t(`traffic.kind.${trafficClass.kind}`)}</span>
        {trafficClass.code && <span className="t-small c-muted">{t('traffic.target', { code: trafficClass.code })}</span>}
        {trafficClass.visibleToAgent && <><VisibleMark /><span className="t-small c-muted">{t('traffic.symptom')}</span></>}
        <span className="t-small c-muted">{t('traffic.inputs', { count: trafficClass.inputCount })}</span>
        {trafficClass.source && <TextLink className="t-small" href={trafficClass.source.url} external>{trafficClass.source.label}</TextLink>}
      </span>
      <span className={styles.facts}>
        <VerdictMark qualified={trafficClass.qualified} label={t(trafficClass.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')} />
        <span className="t-small">{t(`console.construction.classReason.${trafficClass.reason}`)}</span>
      </span>
      <Part title={t('console.construction.versionResults')}><ResultsByVersion record={record} trafficClass={trafficClass} /></Part>
      {trafficClass.kind === 'failToPass' && <Part title={t('traffic.signatures')}><Signatures cell={targetCell} /></Part>}
      <Part title={t('console.construction.parameters')}>
        {trafficClass.parameters.map(parameter => {
          const most = Math.max(...parameter.values.map(value => value.count));
          return (
            <div key={parameter.name} className={styles.parameter}>
              <span className="t-micro c-muted">{parameter.name}</span>
              {parameter.values.map(value => (
                <div key={value.value} className={styles.bar}>
                  <span className="t-mono">{value.value}</span>
                  <span className={styles.share}><span style={{ inlineSize: `${Math.round(value.count / most * 100)}%` }} /></span>
                  <span className="t-numeric">{value.count}</span>
                </div>
              ))}
            </div>
          );
        })}
      </Part>
      <Part title={t('console.construction.samples')}><Responses record={record} trafficClass={trafficClass} version={target} /></Part>
    </div>
  );
}

/** A version: the block it leaves in, whether its defects are planted right, and how to bring it back. */
export function VersionDetail({ record, version }: { record: ConstructionRecord; version: ConstructionVersion }) {
  const { t } = useTranslation();
  const group = groupOfVersion(record, version);
  return (
    <div className={styles.detail}>
      <span className="t-small c-muted">
        {version.kind === 'onlyBlock' && t('console.construction.onlyBlock', { code: versionName(t, record, version) })}
        {version.kind === 'onlyBlock' && ' · '}
        {group.commits.map(commit => commit.hash).join(' · ')}
      </span>
      <span className={styles.facts}>
        <VerdictMark qualified={version.qualified} label={t(version.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')} />
        <span className="t-small">{t(`console.construction.versionReason.${version.reason}`)}</span>
      </span>
      {group.defects && (
        <Part title={t('console.construction.defectList')}>
          {group.defects.map(defect => (
            <div key={defect.id} className={styles.defect}>
              <span className="t-label">{defect.id}</span>
              <span className="t-small">{defect.summary}</span>
              {defect.source && <TextLink className="t-micro" href={defect.source.url} external>{defect.source.label}</TextLink>}
            </div>
          ))}
        </Part>
      )}
      {group.files && (
        <Part title={t('console.construction.files')}>
          {group.files.map(file => (
            <div key={file.path} className={styles.file}>
              <span className="t-mono"><PathText text={file.path} /></span>
              <span className="t-mono c-ok">+{file.additions}</span>
              <span className="t-mono c-bad">-{file.deletions}</span>
            </div>
          ))}
        </Part>
      )}
      {group.patch && <Part title={t('console.construction.patch')}><PatchView text={group.patch.join('\n')} /></Part>}
      {group.reproduction && (
        <Part title={t('console.construction.reproduction')}>
          <div className={styles.file}><span className="t-micro c-faint">{t('console.construction.branch')}</span><span className="t-mono">{group.reproduction.branch}</span></div>
          <div className={styles.file}><span className="t-micro c-faint">{t('console.construction.base')}</span><span className="t-mono">{group.reproduction.base}</span></div>
          <CodeView text={group.reproduction.command} language="shellscript" />
        </Part>
      )}
      <Part title={t('console.construction.onVersion')}>
        <div className={styles.strip}>
          {record.trafficClasses.map(item => (
            <span key={item.id} className={styles.stripItem}>
              <span className="t-micro c-muted">{trafficCode(t, item)}</span>
              <ResultMark result={cellOf(record, version.id, item.id).result} />
            </span>
          ))}
        </div>
      </Part>
    </div>
  );
}

/** The detail the matrix has open: a cell when both a version and a class are named, otherwise the row's version or the column's class. */
export function ConstructionDetail({ record, selection }: { record: ConstructionRecord; selection: MatrixSelection }) {
  const version = record.versions.find(item => item.id === selection.version);
  const trafficClass = record.trafficClasses.find(item => item.id === selection.traffic);
  if (version && trafficClass) {
    return <CellDetail record={record} version={version} trafficClass={trafficClass} />;
  }
  if (version) {
    return <VersionDetail record={record} version={version} />;
  }
  if (trafficClass) {
    return <TrafficClassDetail record={record} trafficClass={trafficClass} />;
  }
  throw new Error(`construction has no version ${selection.version ?? ''} or traffic class ${selection.traffic ?? ''}`);
}

/** The open detail's title: the version and the class for a cell, the code and name of a row or a column. */
export function ConstructionDetailTitle({ record, selection }: { record: ConstructionRecord; selection: MatrixSelection }) {
  const { t } = useTranslation();
  const version = record.versions.find(item => item.id === selection.version);
  const trafficClass = record.trafficClasses.find(item => item.id === selection.traffic);
  if (version && trafficClass) {
    return <>{t('console.construction.cell', { version: versionName(t, record, version), traffic: trafficCode(t, trafficClass) })} <span className="c-muted">{trafficClass.name}</span></>;
  }
  if (version) {
    return <>{t('console.construction.versionLabel', { name: versionName(t, record, version) })} <span className="c-muted">{groupOfVersion(record, version).commits[0]?.title}</span></>;
  }
  if (trafficClass) {
    return <>{t('console.construction.trafficLabel', { name: trafficCode(t, trafficClass) })} <span className="c-muted">{trafficClass.name}</span></>;
  }
  return null;
}
