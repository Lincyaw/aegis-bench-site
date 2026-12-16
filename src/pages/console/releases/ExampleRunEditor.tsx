import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useExampleLookup } from '../../../api/consoleClient';
import type { ConsoleBenchmark, EntrantKey, ReleaseExample } from '../../../api/types';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { ExampleIdentity, ExampleList } from '../../../components/release/RunExamples';
import { includesExample } from '../../../components/release/entrants';
import { HintedHeading } from '../../../ui/content';
import { Button, SmallPill, SubmitButton, TextField } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import { ExamplePicker } from './ExamplePicker';
import styles from './ReleasePages.module.css';

export function ExampleRunEditor({ benchmark, entrants, examples, onChange, onInclude }: {
  benchmark: ConsoleBenchmark; entrants: EntrantKey[]; examples: ReleaseExample[];
  onChange: (examples: ReleaseExample[]) => void; onInclude: (example: ReleaseExample) => void;
}) {
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);
  const [picker, setPicker] = useState<ReleaseExample | 'add'>();
  const [preview, setPreview] = useState(false);
  const [before, setBefore] = useState<ReleaseExample[]>();
  const [runId, setRunId] = useState('');
  const lookup = useExampleLookup(benchmark.id);
  const id = runId.trim();
  const position = examples.findIndex(row => row.id === id);
  const candidate = lookup.data?.id === id && position < 0 ? lookup.data : undefined;
  const outside = examples.filter(example => !includesExample(entrants, example));
  const change = (next: ReleaseExample[]) => {
    setBefore(examples);
    onChange(next);
  };
  const pick = (example: ReleaseExample) => {
    change(picker && picker !== 'add' ? examples.map(row => row.id === picker.id ? example : row) : [...examples, example]);
    setPicker(undefined);
    setRunId('');
    lookup.reset();
  };
  const move = (from: number, to: number) => {
    const next = [...examples];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  };
  return (
    <section className={styles.section}>
      <div className={styles.buttons}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.release.exampleRuns')} about={t('console.release.exampleRunsNote')} />
        <SmallPill onClick={() => setPreview(true)}>{t('console.release.order')}</SmallPill>
        {before && <SmallPill onClick={() => { onChange(before); setBefore(undefined); }}>{t('console.release.undo')}</SmallPill>}
      </div>
      {outside.length > 0 && <p className="t-small c-bad" role="alert">{t('console.release.affected', { total: outside.length })}</p>}
      <div ref={list}>
        <ExampleList benchmark={benchmark} examples={examples} actions={(row, index) => (
          <>
            {!includesExample(entrants, row) && (
              <>
                <span className="t-small c-bad">{t('console.release.unranked')}</span>
                <SmallPill onClick={() => onInclude(row)}>{t('console.release.keep')}</SmallPill>
              </>
            )}
            <SmallPill disabled={index === 0} onClick={() => move(index, index - 1)}>{t('console.release.up')}</SmallPill>
            <SmallPill disabled={index === examples.length - 1} onClick={() => move(index, index + 1)}>{t('console.release.down')}</SmallPill>
            <SmallPill onClick={() => setPicker(row)}>{t('console.release.replace')}</SmallPill>
            <SmallPill onClick={() => change(examples.filter(example => example.id !== row.id))}>{t('console.release.remove')}</SmallPill>
          </>
        )} />
      </div>
      <form className={styles.lookup} onSubmit={event => {
        event.preventDefault();
        if (position >= 0) {
          list.current?.querySelectorAll('li')[position]?.focus();
        } else if (id) {
          lookup.mutate(id);
        }
      }}>
        <TextField label={t('console.release.exampleRunId')} type="text" autoComplete="off" value={runId} onChange={value => { setRunId(value); lookup.reset(); }} />
        <SubmitButton variant="line" pending={lookup.isPending} disabled={!id}>{t(position >= 0 ? 'console.release.locate' : 'console.release.verify')}</SubmitButton>
        <Button variant="line" onClick={() => setPicker('add')}>{t('console.release.choose')}</Button>
      </form>
      {position >= 0 && <p role="status" className="t-small">{t('console.release.duplicate', { position: position + 1 })}</p>}
      <ChangeFailure error={lookup.error} reasons={{ 404: t('console.release.missing', { id }), 422: t('console.release.foreign', { id }) }} />
      {candidate && (
        <div className={styles.candidate}>
          <ExampleIdentity benchmark={benchmark} example={candidate} />
          {includesExample(entrants, candidate)
            ? <SmallPill onClick={() => pick(candidate)}>{t('console.release.addExampleRun')}</SmallPill>
            : <SmallPill onClick={() => onInclude(candidate)}>{t('console.release.include')}</SmallPill>}
        </div>
      )}
      {picker && (
        <ExamplePicker benchmark={benchmark} entrants={entrants} selected={examples} replacing={picker === 'add' ? undefined : picker}
          onPick={pick} onClose={() => setPicker(undefined)} />
      )}
      {preview && (
        <Dialog wide title={t('console.release.order')} onClose={() => setPreview(false)}>
          <ExampleList benchmark={benchmark} examples={examples} />
        </Dialog>
      )}
    </section>
  );
}
