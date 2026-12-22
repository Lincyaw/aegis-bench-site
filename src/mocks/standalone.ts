import { getResponse } from 'msw';
import { openBrowserRecords } from './browserRecords';
import { answeringUnreachableRecords } from './protocol';
import { publicHandlers } from './publicHandlers';
import { openedIndexes } from './records';

/** Answer the standalone client's public requests in this tab, without installing a service worker on its host. */
export async function openStandaloneBenchmark(base: string) {
  await openBrowserRecords(base, true);
  const handlers = [answeringUnreachableRecords(publicHandlers())];
  return {
    id: openedIndexes().catalog.benchmarks[0],
    respond: async (request: Request) => {
      const response = await getResponse(handlers, request, { baseUrl: window.location.origin });
      if (!response) {
        throw new Error(`No public operation for ${request.url}`);
      }
      return response;
    },
  };
}
