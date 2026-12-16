import { diffLines } from 'diff';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localeValues } from '../../api/schema';
import type { Locale, ReportDraft } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { Button, CopyButton, ToggleChip } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { changedIn, mergeWork, type ReportWork } from './revisions';
import styles from './ReportDocument.module.css';

/** Compare the text before choosing which languages to carry over. Applying the choice never saves it. */
export function ReportRevisionDialog({ work, latest, onApply, onClose }: {
  work: ReportWork; latest: ReportDraft; onApply: (work: ReportWork) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [choices, setChoices] = useState<Partial<Record<Locale, 'mine' | 'latest'>>>({});
  const conflict = work.base.revision !== latest.revision;
  const different = localeValues.filter(language => changedIn({ ...work, base: latest }, language));
  const selected = (language: Locale) => {
    if (choices[language]) {
      return choices[language];
    }
    if (!changedIn(work, language)) {
      return 'latest';
    }
    if (!changedIn({ ...work, sources: latest.sources, selections: latest.selections }, language)) {
      return 'mine';
    }
    return undefined;
  };
  return (
    <Dialog wide title={t(conflict ? 'console.report.merge.title' : 'console.report.compare')} onClose={onClose}>
      <p className="t-small c-muted">{t('console.report.merge.versions', {
        base: work.base.revision, latest: latest.revision, name: latest.updatedBy, time: dateTimeOf(locale, latest.updatedAt),
      })}</p>
      <p className="t-small">{t(!latest.canEdit ? 'console.report.merge.locked' : conflict ? 'console.report.merge.note' : 'console.report.merge.compareNote')}</p>
      {different.map(language => (
        <section key={language} className={styles.section}>
          <div className={styles.tools}>
            <h3 className="t-label">{t(`console.report.languages.${language}`)}</h3>
            <CopyButton compact label={t('console.report.merge.copy')} text={() => work.sources[language]} />
            {conflict && latest.canEdit && (['latest', 'mine'] as const).map(value => (
              <ToggleChip key={value} pressed={selected(language) === value} onToggle={() => setChoices({ ...choices, [language]: value })}>
                {t(`console.report.merge.${value}`)}
              </ToggleChip>
            ))}
          </div>
          {work.sources[language] !== latest.sources[language] && (
            <pre className={styles.diff}>{diffLines(latest.sources[language], work.sources[language]).map((part, index) => (
              part.added ? <ins key={index}>{part.value}</ins> : part.removed ? <del key={index}>{part.value}</del> : part.value
            ))}</pre>
          )}
          <p className="t-small c-muted">{t('console.report.merge.latest')} · {latest.selections[language].join(' · ') || t('console.report.merge.none')}</p>
          <p className="t-small">{t('console.report.merge.mine')} · {work.selections[language].join(' · ') || t('console.report.merge.none')}</p>
        </section>
      ))}
      <div className={styles.tools}>
        <Button variant="quiet" onClick={onClose}>{t('console.cancelChange')}</Button>
        {conflict && latest.canEdit ? (
          <Button variant="solid" disabled={different.some(language => !selected(language))}
            onClick={() => onApply(mergeWork(work, latest, different.filter(language => selected(language) === 'mine')))}>
            {t('console.report.merge.apply')}
          </Button>
        ) : (
          <Button variant="line" onClick={() => onApply(mergeWork(work, latest, []))}>{t('console.report.merge.reset')}</Button>
        )}
      </div>
    </Dialog>
  );
}
