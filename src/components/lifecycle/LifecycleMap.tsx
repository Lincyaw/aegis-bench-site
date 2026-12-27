import * as Popover from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Half, Stage } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { benchmarkPath, stagePath } from '../../routes/site';
import { Hint } from '../../ui/hint';
import hint from '../../ui/hint.module.css';
import { REDUCED_MOTION_QUERY, useMediaQuery } from '../../ui/media';
import { stageName } from '../result/presentation';
import { MAP, labelPlacement, lobePath, nodePlacement, numberOffset } from './loop';
import { HALF_LABELS, type StageLabel } from './stages';
import styles from './LifecycleMap.module.css';

/** The two lobes of the loop, each coloured by its half. */
export function LoopLobes() {
  return (['dev', 'ops'] as const).map(half => <path key={half} d={lobePath(half, MAP.cx, MAP.cy, MAP.a)} className={styles.lobe} data-half={half} />);
}

/** The home page previews a stage in place. Other maps open the directory entry and its goals. */
export function LifecycleMap({ stages, labels, current, onSelect }: {
  stages: Stage[]; labels: Record<string, StageLabel>; current?: string; onSelect?: (stage: Stage) => void;
}) {
  const { t } = useTranslation();
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  return (
    <div className={clsx(styles.map, onSelect && styles.tour)}>
      <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true">
        <LoopLobes />
        {!reducedMotion && (
          <circle r="3.5" className={styles.agent}>
            <animateMotion dur="28s" repeatCount="indefinite" path={`${lobePath('dev', MAP.cx, MAP.cy, MAP.a, 64)} ${lobePath('ops', MAP.cx, MAP.cy, MAP.a, 64).replace('M', 'L')}`} />
          </circle>
        )}
      </svg>
      <span className={clsx(styles.halfName, 't-micro c-faint')} data-half="dev">{t(HALF_LABELS.dev)}</span>
      <span className={clsx(styles.halfName, 't-micro c-faint')} data-half="ops">{t(HALF_LABELS.ops)}</span>
      {stages.map(stage => (
        <StageNode
          key={stage.id} stage={stage} current={stage.id === current}
          onSelect={onSelect && (() => onSelect(stage))}
          caption={<StageCaption stage={stage} label={labels[stage.id]} showName={!!onSelect} />}
        />
      ))}
    </div>
  );
}

/** The loop small, as a mark of where one stage sits; its nodes still open their benchmarks. */
export function LifecycleMiniMap({ stages, current }: { stages: Stage[]; current: string }) {
  return (
    <div className={clsx(styles.map, styles.mini)}>
      <svg viewBox={`0 0 ${MAP.width} ${MAP.height}`} aria-hidden="true"><LoopLobes /></svg>
      {stages.map(stage => <StageNode key={stage.id} stage={stage} current={stage.id === current} />)}
    </div>
  );
}

/** A labelled stage also carries its number, which takes the label's place on a narrow map, where labels have no room. */
export function StageCaption({ stage, label, showName }: { stage: Stage; label: StageLabel | undefined; showName: boolean }) {
  const [dx, dy] = numberOffset(stage.id);
  const number = <span className={clsx(styles.number, (label || showName) && styles.labelledNumber, 't-mono c-faint')} style={{ transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }}>{stage.id}</span>;
  if (!label && !showName) {
    return number;
  }
  const { above, towardLeft } = labelPlacement(stage.id);
  return (
    <>
      <span className={clsx(styles.label, above ? styles.above : styles.below, towardLeft ? styles.left : styles.right)}>
        {label && <span className="t-micro c-main">{label.primary}</span>}
        <span className="t-micro c-faint">{label?.secondary ?? stageName(stage)}</span>
      </span>
      {number}
    </>
  );
}

/** Expose the same stage name and availability on touch, hover and keyboard focus. */
export function StageNode({ stage, current = false, caption, onSelect }: {
  stage: Stage; current?: boolean; caption?: ReactNode; onSelect?: () => void;
}) {
  const { t } = useTranslation();
  const name = stageName(stage);
  const published = stage.benchmarks.length > 0;
  const direct = onSelect && stage.benchmarks.length === 1 ? stage.benchmarks[0] : undefined;
  const label = direct
    ? t('lifecycle.stageWith', { stage: name, benchmarks: [direct.name] })
    : published
      ? t('lifecycle.benchmarksAt', { stage: name, count: stage.benchmarks.length })
      : t('lifecycle.stageBuilding', { stage: name });
  const node = {
    className: clsx(styles.node, !published && styles.building),
    'aria-current': current || undefined,
    'aria-label': label,
    onFocus: onSelect,
    onPointerEnter: onSelect,
    children: caption && <span className={styles.caption}>{caption}</span>,
  };
  return (
    <div className={styles.stage} style={nodePlacement(stage.id)} data-half={stage.half}>
      {direct ? (
        <Hint content={label}><LocaleLink {...node} to={benchmarkPath(direct.id)} /></Hint>
      ) : onSelect && !published ? (
        <Hint content={label}><button {...node} type="button" onClick={onSelect} /></Hint>
      ) : (
        <Popover.Root>
          <Hint content={label}><Popover.Trigger {...node} /></Hint>
          <Popover.Portal>
            <Popover.Content className={clsx(hint.popover, styles.chooser)} sideOffset={6} collisionPadding={12} aria-label={label}>
              <p className="t-micro c-muted">{label}</p>
              {stage.benchmarks.map(benchmark => (
                <Popover.Close asChild key={benchmark.id}>
                  <LocaleLink to={benchmarkPath(benchmark.id)}>
                    <span className="t-label">{benchmark.name}</span>
                    <span className="t-small c-muted">{benchmark.summary}</span>
                  </LocaleLink>
                </Popover.Close>
              ))}
              {published && (
                <Popover.Close asChild>
                  <LocaleLink className="t-micro c-muted" to={stagePath(stage.id)}>{t('lifecycle.openStage', { stage: name })}</LocaleLink>
                </Popover.Close>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}

/** A dot in a half's colour, as on the loop. */
export function HalfDot({ half }: { half: Half }) {
  return <span className={styles.dot} data-half={half} aria-hidden="true" />;
}

/** A dashed dot: a stage still under construction. */
export function BuildingDot() {
  return <span className={clsx(styles.dot, styles.buildingDot)} aria-hidden="true" />;
}
