import { useTranslation } from 'react-i18next';
import type { ConstructionCommit } from '../../api/types';
import { groupedNumber } from '../../i18n/locales';
import { useLocale } from '../../i18n/localeContext';
import { Tag } from '../../ui/content';
import { InfoHint } from '../../ui/hint';
import styles from './Construction.module.css';

export function ConstructionCommits({ commits }: { commits: ConstructionCommit[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const labels = t('console.construction.commitColumns', { returnObjects: true });
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 className="t-heading">{labels.title}</h2>
        <Tag>{groupedNumber(locale, commits.reduce((count, commit) => count + commit.hashes.length, 0))}</Tag>
        <InfoHint label={labels.title}>{t('console.construction.commitHint')}</InfoHint>
      </header>
      {commits.length === 0 ? <p className="t-small c-muted">{t('console.construction.noCommits')}</p> : (
        <div className={styles.scroller}>
          <table className={styles.table} aria-label={labels.title}>
            <thead><tr>{Object.values(labels).map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {commits.map(commit => (
                <tr key={commit.hashes.join(' ')}>
                  <th scope="row" className={styles.commit} data-block={commit.hashes.length > 1 ? '' : undefined}>
                    <span>{commit.title}</span>
                    <span className="t-mono c-faint">{commit.hashes.join(' · ')}</span>
                  </th>
                  <td>{commit.role && <span className={styles.role} data-role={commit.role}>{t(`console.construction.role.${commit.role}`)}</span>}</td>
                  <td className="t-mono c-muted">{commit.issues.join(' · ')}</td>
                  <td className="c-muted">{commit.detection}</td>
                  <td>{commit.covered !== undefined && <span className={styles.verdict} data-passed={commit.covered}>{t(commit.covered ? 'console.construction.covered' : 'console.construction.uncovered')}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
