import { createContext, useContext, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** The public counterpart a page named, and the address, without its query, of the page that named it. */
export interface NamedCounterpart {
  page: string;
  to: string;
}

/**
 * Lets a page name the public page of what it shows when it knows better than its address, as a run's or a model's
 * page does once it has read whether the public site shows it.
 */
export const PublicCounterpartContext = createContext<((named: NamedCounterpart | undefined) => void) | null>(null);

/**
 * Names the console's link to the public site while the page is open; naming none leaves the link to the address.
 * The name holds for the address it was given on, so a page waiting on the next run's data never lends it the last
 * run's.
 */
export function useNamePublicCounterpart(to: string | undefined): void {
  const name = useContext(PublicCounterpartContext);
  const { pathname } = useLocation();
  if (!name) {
    throw new Error('A page names its public counterpart inside the console layout');
  }
  useEffect(() => {
    name(to === undefined ? undefined : { page: pathname, to });
    return () => name(undefined);
  }, [name, pathname, to]);
}
