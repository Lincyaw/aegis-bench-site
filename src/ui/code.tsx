import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import type { ThemedToken } from 'shiki/core';
import type { BundledLanguage } from 'shiki/langs';
import styles from './code.module.css';
import { linesOf, useHighlightedLines } from './highlight';

/** A line's text in its tokens' colours, or plain while its grammar loads. */
export function LineText({ tokens, text }: { tokens: ThemedToken[] | undefined; text: string }) {
  return tokens ? tokens.map((token, index) => <span key={index} style={{ color: token.color }}>{token.content}</span>) : text;
}

/**
 * A file's text with its lines numbered and coloured by `language`; it scrolls both ways inside its own box, so long
 * lines keep their shape, and on a narrow screen the box stops at a height.
 */
export function CodeView({ text, language, className, startLine = 1, mark }: {
  text: string; language: BundledLanguage | undefined; className?: string; startLine?: number; mark?: { from: number; to: number };
}) {
  const tokens = useHighlightedLines(text, language);
  return (
    <CodeBox className={className}>
      {linesOf(text).map((line, index) => {
        const number = startLine + index;
        const marked = mark && number >= mark.from && number <= mark.to;
        return (
          <span key={number} className={styles.line} data-marked={marked ? '' : undefined}>
            <span className={styles.number} aria-hidden="true">{number}</span>
            <span className={styles.text}><LineText tokens={tokens?.[index]} text={line} />{'\n'}</span>
          </span>
        );
      })}
    </CodeBox>
  );
}

/** The box code sits in: the panel's look, the code face without ligatures, and its own scroll both ways. */
export function CodeBox({ children, className }: { children: ReactNode; className?: string }) {
  return <pre className={clsx(styles.code, className)}><code className={styles.lines}>{children}</code></pre>;
}
