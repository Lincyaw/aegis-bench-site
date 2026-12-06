import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConstructionTrafficGroup, ConstructionTrafficInput, ConstructionVersion } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { Tag } from '../../ui/content';
import { InfoHint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { ConstructionDot } from './ConstructionProgress';
import styles from './Construction.module.css';

export function TrafficResults({ row, versions }: { row: ConstructionTrafficInput; versions: ConstructionVersion[] }) {
  const locale = useLocale();
  return (
    <>
      {versions.map(version => (
        <td key={version.id} className={styles.result}>{row.results[version.id] && <ConstructionDot status={row.results[version.id]} />}</td>
      ))}
      <td className={styles.number}>{groupedNumber(locale, row.count)}</td>
    </>
  );
}

export function ConstructionTraffic({ groups, versions, opened, onOpen }: {
  groups: ConstructionTrafficGroup[];
  versions: ConstructionVersion[];
  opened: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t('console.construction.stage.traffic');
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 className="t-heading">{title}</h2>
        <Tag>{groupedNumber(locale, groups.length)}</Tag>
        <InfoHint label={title}>{t('console.construction.trafficHint')}</InfoHint>
      </header>
      {groups.length === 0 ? <p className="t-small c-muted">{t('console.construction.noTraffic')}</p> : (
        <div className={styles.scroller}>
          <table className={styles.table} aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{title}</th>
                {versions.map(version => <th key={version.id} scope="col" className={styles.result}><span className="t-mono">{version.label}</span></th>)}
                <th scope="col" className={styles.number}>{t('console.construction.inputs')}</th>
                <th scope="col">{t('console.construction.qualified')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map(group => (
                <Fragment key={group.id}>
                  <tr>
                    <th scope="row">
                      {group.inputs.length > 0 ? (
                        <button type="button" className={styles.expand} aria-expanded={opened === group.id} onClick={() => onOpen(group.id)}>
                          <ChevronIcon />{group.label}
                        </button>
                      ) : group.label}
                    </th>
                    <TrafficResults row={group} versions={versions} />
                    <td rowSpan={1 + (opened === group.id && group.inputs.length > 0 ? group.inputs.length + Number(Boolean(group.source)) : 0)}>{group.qualified !== undefined && <span className={styles.verdict} data-passed={group.qualified}>{t(group.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}</span>}</td>
                  </tr>
                  {opened === group.id && group.inputs.length > 0 && (
                    <>
                      {group.source && <tr className={styles.input}><th colSpan={versions.length + 2} scope="row">{group.source}</th></tr>}
                      {group.inputs.map(input => (
                        <tr key={input.label} className={styles.input}>
                          <th scope="row" className="t-mono c-muted">{input.label}</th>
                          <TrafficResults row={input} versions={versions} />
                        </tr>
                      ))}
                    </>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
