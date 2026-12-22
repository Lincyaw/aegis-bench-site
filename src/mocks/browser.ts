import { setupWorker } from 'msw/browser';
import { openBrowserRecords } from './browserRecords';
import { handlers } from './handlers';

await openBrowserRecords(import.meta.env.BASE_URL);

/*
 * During development every exchange is checked against the spec; the published demo answers without the check, so
 * the validator stays out of its bundle.
 */
export const worker = setupWorker(...(import.meta.env.DEV ? [(await import('./contract')).contractHandler(handlers)] : handlers));
