import { z } from 'zod';

/** Catalogue and benchmark links may also point to previews on localhost or a LAN address. */
export const SiteAddress = z.url({ protocol: /^https?$/u });
