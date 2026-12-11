import type { PresmiumDocument } from '@lincyaw/presmium/vite';
import { documents } from 'virtual:presmium/documents';

/**
 * The Presmium documents under content/, which the build publishes beside the site: a document is its folder there,
 * index.pmd with its code, pictures and theme. A report's document sits under reports/, one to embed under presentations/.
 */
export const PRESENTATIONS: readonly PresmiumDocument[] = documents;

/** The document in a folder under content/, such as presentations/loop. */
export function presentationAt(dir: string): PresmiumDocument {
  const found = PRESENTATIONS.find(document => document.dir === dir);
  if (!found) {
    throw new Error(`no Presmium document at content/${dir}`);
  }
  return found;
}
