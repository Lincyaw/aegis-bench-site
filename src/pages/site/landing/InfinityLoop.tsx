import { useCallback, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { useBenchmarks, useStages, type Stage } from '../../../api/client';
import { LandingMotion } from '../../../components/landing/landingMotion';
import { Closing as LoopEnd, Hero as Cover, LifecycleIntro, StagePanel } from '../../../components/landing/LandingSections';
import { LoopBackdrop, StageChooser, StageRail, type StageChoice } from '../../../components/landing/LandingStage';
import { benchmarksAt } from '../../../components/lifecycle/stages';
import { useLocalizedNavigate } from '../../../i18n/localeContext';
import { benchmarkPath } from '../../../routes/site';
import { SiteNav } from '../SiteLayout';
import { FOOTER_LINKS } from '../siteNav';
import styles from './LandingPage.module.css';

export { Panel, Pair } from '../../../components/landing/LandingSections';

/** Only a document that imports this layout loads three.js and mounts the scroll story. */
export function Layout({ children }: { children: ReactNode }) {
  const stages = useStages();
  const navigate = useLocalizedNavigate();
  const root = useRef<HTMLDivElement>(null);
  const motion = useRef<LandingMotion | null>(null);
  const [currentStage, setCurrentStage] = useState<number | null>(null);
  const [choice, setChoice] = useState<StageChoice | null>(null);
  const closeChoice = useCallback(() => setChoice(null), []);
  useLayoutEffect(() => {
    if (!root.current) {
      throw new Error('The landing page is not rendered');
    }
    const mounted = new LandingMotion(root.current, stages, setCurrentStage);
    motion.current = mounted;
    return () => {
      mounted.unmount();
      motion.current = null;
    };
  }, [stages]);
  const openStage = (stage: Stage, anchor: HTMLElement) => {
    if (stage.benchmarks.length === 1) {
      navigate(benchmarkPath(stage.benchmarks[0].id));
    } else {
      setChoice({ stage, anchor });
    }
  };
  const scrollToStage = (index: number) => {
    if (!motion.current) {
      throw new Error('The landing motion is not mounted');
    }
    motion.current.scrollToStage(index);
  };
  return (
    <div ref={root}>
      <LoopBackdrop stages={stages} onOpenStage={openStage} />
      <SiteNav sections={null} />
      <StageRail stages={stages} current={currentStage} onSelect={scrollToStage} />
      <main className={styles.loop}>{children}</main>
      <StageChooser choice={choice} onClose={closeChoice} />
    </div>
  );
}

export function Hero(props: Omit<ComponentProps<typeof Cover>, 'benchmarks'>) {
  const benchmarks = useBenchmarks();
  return <Cover {...props} benchmarks={benchmarks} />;
}

/** Keep the overview, stations and rail in the same order as the catalogue. */
export function Lifecycle({ title }: { title: string }) {
  const stages = useStages();
  const benchmarks = useBenchmarks();
  return (
    <>
      <LifecycleIntro title={title} />
      {stages.map((stage, index) => <StagePanel key={stage.id} stage={stage} index={index} benchmarks={benchmarksAt(stage, benchmarks)} />)}
    </>
  );
}

export function Closing({ children }: { children?: ReactNode }) {
  return <LoopEnd footerLinks={FOOTER_LINKS}>{children}</LoopEnd>;
}
