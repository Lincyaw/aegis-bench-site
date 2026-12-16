import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { Locale } from '../../api/types';
import { SegmentedControl, SmallPill } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import styles from './ReportDocument.module.css';

const WIDTHS = { phone: 390, desktop: 1200 };
export type ReportDevice = keyof typeof WIDTHS;

/** Use a real viewport so media queries in run cards and article blocks match the selected screen. */
export function ReportViewport({ language, revision, device, setDevice, children, close }: {
  language: Locale; revision: string; device: ReportDevice; setDevice: (device: ReportDevice) => void; children: ReactNode; close: () => void;
}) {
  const { t } = useTranslation();
  const [target, setTarget] = useState<HTMLElement>();
  const screen = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [actual, setActual] = useState(false);
  const width = WIDTHS[device];
  const scale = available > 0 && !actual ? Math.min(1, available / width) : 1;
  useLayoutEffect(() => {
    const element = screen.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setAvailable(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const label = t('console.report.previewTitle', { language: t(`console.report.languages.${language}`), revision });
  return (
    <Dialog wide title={label} onClose={close}>
      <div className={styles.tools}>
        <SegmentedControl label={t('console.report.screen')} value={device} onChange={value => { setDevice(value); setActual(false); }}
          choices={(['desktop', 'phone'] as const).map(value => ({ value, label: t(`console.report.screens.${value}`, { width: WIDTHS[value] }) }))} />
        {available < width && <SmallPill pressed={actual} onClick={() => setActual(!actual)}>{t(actual ? 'console.report.fit' : 'console.report.actual')}</SmallPill>}
      </div>
      <div ref={screen} className={styles.screen} data-fit={!actual}>
        <iframe className={styles.frame} title={label} width={width} style={{ transform: `scale(${scale})`, height: `${100 / scale}%` }}
          srcDoc="<!doctype html><html><head></head><body></body></html>"
          onLoad={event => {
            const frame = event.currentTarget.contentDocument;
            if (frame) {
              frame.documentElement.lang = language;
              frame.documentElement.dataset.theme = document.documentElement.dataset.theme;
              for (const style of document.head.querySelectorAll('link[rel="stylesheet"], style')) {
                frame.head.append(style.cloneNode(true));
              }
              setTarget(frame.body);
            }
          }} />
        {target && createPortal(<div className={styles.frameContent} onClickCapture={event => {
          const view = target.ownerDocument.defaultView;
          const link = view && event.target instanceof view.Element && event.target.closest('a');
          if (link && link.href) {
            event.preventDefault();
            window.open(link.href, '_blank', 'noopener,noreferrer');
          }
        }}>{children}</div>, target)}
      </div>
    </Dialog>
  );
}
