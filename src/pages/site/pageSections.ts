import { createContext, useContext, useEffect } from 'react';
import type { PageSections } from '../../ui/navigation';

/** A lazy home document can mount after the router's initial jump. Preserve restored history positions. */
export function useDocumentAnchor() {
  useEffect(() => {
    const fragment = location.hash.slice(1);
    if (!fragment || window.scrollY) {
      return;
    }
    try {
      document.getElementById(decodeURIComponent(fragment))?.scrollIntoView();
    } catch (error) {
      if (!(error instanceof URIError)) {
        throw error;
      }
      // A heading may contain a literal percent sign.
      document.getElementById(fragment)?.scrollIntoView();
    }
  }, []);
}

/** Lets a page hand its section links to the floating nav once the page's own section bar has scrolled away. */
export const PageSectionsContext = createContext<((sections: PageSections | null) => void) | null>(null);

export function useHandPageSections(): (sections: PageSections | null) => void {
  const handToNav = useContext(PageSectionsContext);
  if (!handToNav) {
    throw new Error('A page hands its sections to the nav inside the site layout');
  }
  return handToNav;
}
