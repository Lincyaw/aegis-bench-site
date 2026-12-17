import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { TimelineStep } from '../../api/types';
import { REPLAY_SPEEDS, type ReplaySpeed } from '../replay/playback';
import { clockTime } from '../replay/panel';
import { ArrowIcon, IconButton, SegmentedControl } from '../../ui/controls';
import { MilestoneIcon, PauseIcon, PlayIcon } from '../../ui/icons';
import { milestonesOf } from './stage';
import styles from './StagePlayback.module.css';

/*
 * One line of playback, as a video player has: back to the step before, play or pause, on to the next, the clock, the
 * run's length with a mark for every step and a rule for each moment the run reached, the step, the speed, and whether
 * the camera follows the run or waits where the reader went.
 */

export interface StagePlaybackProps {
  timeline: TimelineStep[];
  steps: number[];
  current: number;
  playing: boolean;
  speed: ReplaySpeed;

  /** The clock of each step, which the line reads out */
  times: Map<number, number>;
  following: boolean;
  onStep: (step: number) => void;
  onPlay: (playing: boolean) => void;
  onSpeed: (speed: ReplaySpeed) => void;
  onFollow: (following: boolean) => void;
}

export function StagePlayback({ timeline, steps, current, playing, speed, times, following, onStep, onPlay, onSpeed, onFollow }: StagePlaybackProps) {
  const { t } = useTranslation();
  const last = steps[steps.length - 1];
  const index = steps.indexOf(current);
  const previous = index > 0 ? steps[index - 1] : undefined;
  const next = steps.at(index + 1);
  const [start, end] = [times.get(steps[0]), times.get(last)];
  const milestones = milestonesOf(timeline, steps);
  const share = steps.length > 1 ? index / (steps.length - 1) : 0;
  return (
    <div className={styles.playback}>
      <IconButton label={t('console.replay.playback.previous')} variant="quiet" size="small" disabled={previous === undefined} onClick={() => previous !== undefined && onStep(previous)}>
        <ArrowIcon direction="left" />
      </IconButton>
      <IconButton label={t(playing ? 'console.replay.playback.pause' : 'console.replay.playback.play')} className={styles.play} variant="quiet" size="small" onClick={() => onPlay(!playing)}>
        {playing ? <PauseIcon /> : <PlayIcon />}
      </IconButton>
      <IconButton label={t('console.replay.playback.next')} variant="quiet" size="small" disabled={next === undefined} onClick={() => next !== undefined && onStep(next)}>
        <ArrowIcon direction="right" />
      </IconButton>
      <span className={clsx(styles.clock, 't-numeric c-muted')}>
        {start !== undefined && end !== undefined ? `${clockTime(start + ((times.get(current) ?? start) - start))} / ${clockTime(end)}` : t('console.replay.stage.stepOf', { step: current, last })}
      </span>
      <div className={styles.track}>
        <div className={styles.rail} style={{ '--share': share } as CSSProperties}>
          <span className={styles.done} />
          {milestones.map(at => (
            <span key={at} className={styles.milestone} style={{ '--at': at / Math.max(1, steps.length - 1) } as CSSProperties} title={t('console.replay.stage.hud.tests')}>
              <MilestoneIcon />
            </span>
          ))}
          <span className={styles.thumb} />
        </div>
        <input
          className={styles.seek} type="range" min={0} max={steps.length - 1} value={index} disabled={steps.length < 2}
          aria-label={t('console.replay.playback.label')} aria-valuetext={t('console.replay.stage.stepOf', { step: current, last })}
          onChange={event => {
            onPlay(false);
            onStep(steps[event.currentTarget.valueAsNumber]);
          }}
        />
      </div>
      <span className={clsx(styles.position, 't-numeric c-faint')}>{t('console.replay.stage.stepOf', { step: current, last })}</span>
      <SegmentedControl
        label={t('console.replay.playback.speed')} choices={REPLAY_SPEEDS.map(value => ({ value, label: t('console.replay.playback.speedValue', { value }) }))}
        value={speed} onChange={onSpeed}
      />
      <button type="button" className={styles.follow} aria-pressed={following} onClick={() => onFollow(!following)}>
        {t(following ? 'console.replay.stage.follow' : 'console.replay.stage.backToCamera')}
      </button>
    </div>
  );
}
