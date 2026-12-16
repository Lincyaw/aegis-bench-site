import { QueryErrorResetBoundary } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { HuggingFaceUnreachableError } from '../../api/errors';
import { Button, TextLink } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import styles from './HuggingFace.module.css';

/** The link that opens records kept on Hugging Face, with the ⓘ that says what is kept there. */
export function HuggingFaceLink({ about, url }: { about: string; url: string }) {
  const { t } = useTranslation();
  return (
    <p className={styles.link}>
      <TextLink className="t-micro" href={url} external>{t('ui.openOnHuggingFace')}</TextLink>
      <InfoHint label={t('ui.about', { subject: t('ui.openOnHuggingFace') })}>{about}</InfoHint>
    </p>
  );
}

/** Says in place that records kept on Hugging Face could not be read, and links them there. */
export function UnreachableRecords({ error, context, backTo, backLabel, onRetry }: {
  error: HuggingFaceUnreachableError; context?: string; backTo?: string; backLabel?: string; onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.unreachable} role="status">
      {context && <span className="t-mono c-muted">{context}</span>}
      <p className="t-small">{t('ui.huggingFaceUnreachable')}</p>
      {(onRetry || backTo) && <div className={styles.actions}>
        {onRetry && <Button variant="line" size="medium" onClick={onRetry}>{t('ui.retry')}</Button>}
        {backTo && <TextLink className="t-small" to={backTo}>{backLabel}</TextLink>}
      </div>}
      <HuggingFaceLink about={t('ui.huggingFaceUnreachableNote')} url={error.huggingFaceUrl} />
    </div>
  );
}

/**
 * Shows its children, or, when records they need are kept on Hugging Face and cannot be read, says so in their place;
 * any other failure goes on to the page's error. `resetKey` names what the children show, so choosing another tries again.
 */
export function HuggingFaceBoundary({ resetKey, context, backTo, backLabel, children }: {
  resetKey: string; context?: string; backTo?: string; backLabel?: string; children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          resetKeys={[resetKey]}
          onReset={reset}
          fallbackRender={({ error, resetErrorBoundary }) => {
            if (!(error instanceof HuggingFaceUnreachableError)) {
              throw error;
            }
            return <UnreachableRecords error={error} context={context} backTo={backTo} backLabel={backLabel} onRetry={() => resetErrorBoundary()} />;
          }}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
