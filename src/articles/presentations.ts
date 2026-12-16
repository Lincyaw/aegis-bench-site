import type { PresmiumDocument } from '@lincyaw/presmium/vite';
import { documents } from 'virtual:presmium/documents';
import { Handout } from '../components/presentation/handout';

/**
 * The Presmium documents under content/, which the build publishes beside the site: a document is its folder there,
 * index.pmd with its code, pictures and theme. A report's document sits under reports/, one to embed under presentations/.
 */
export const PRESENTATIONS: readonly PresmiumDocument[] = documents;

/** A report may supply its figures as text and tables. Read the companion only when opening that document. */
const HANDOUTS = import.meta.glob<unknown>('/content/reports/*/handout.json', { import: 'default' });

export async function handoutOf(presentation: PresmiumDocument): Promise<Handout> {
  const load = HANDOUTS[`/content/${presentation.dir}/handout.json`];
  if (!load) {
    return {};
  }
  const notes = Handout.parse(await load());
  for (const section of Object.keys(notes)) {
    if (!presentation.sections.some(item => item.id === section)) {
      throw new Error(`No section ${section} in ${presentation.dir}`);
    }
  }
  return notes;
}

/** The document in a folder under content/, such as presentations/loop. */
export function presentationAt(dir: string): PresmiumDocument {
  const found = PRESENTATIONS.find(document => document.dir === dir);
  if (!found) {
    throw new Error(`no Presmium document at content/${dir}`);
  }
  return found;
}
