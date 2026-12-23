import { serve } from '@hono/node-server';
import { swaggerUI } from '@hono/swagger-ui';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { getResponse } from 'msw';
import openapi from '../src/api/openapi.json';
import { API_ROOT } from '../src/api/server';
import { contractHandler } from '../src/mocks/contract';
import { handlers } from '../src/mocks/handlers';
import { DATA_DIRECTORY, openRecords } from '../src/mocks/records';
import { lockConsole } from '../src/mocks/session';
import { dataReaderAt, fileOpenerAt } from './dataReader';
import { MOCK_HOST, MOCK_ORIGIN, MOCK_PORT } from './mockAddress';

/*
 * The mock server outside the browser: the same handlers behind the same contract, reachable with curl or from the
 * API's documentation page, so the spec can be tried out on its own.
 */

export const OPENAPI_PATH = '/openapi.json';
export const DOCS_PATH = '/docs';

/** The environment variable that, when set, holds the password the console opens to. */
export const CONSOLE_PASSWORD_VARIABLE = 'CONSOLE_PASSWORD';

// The site's public directory holds the data directory the build publishes.
const dataDirectory = new URL(`../public/${DATA_DIRECTORY}/`, import.meta.url);
await openRecords(dataReaderAt(dataDirectory), fileOpenerAt(dataDirectory));

// A server that shows real records opens its console only to the password it is given.
const consolePassword = process.env[CONSOLE_PASSWORD_VARIABLE];
if (consolePassword) {
  lockConsole(consolePassword);
}

const mockServer = [contractHandler(handlers)];
const app = new Hono();
app.get(OPENAPI_PATH, context => context.json(openapi));
app.get(DOCS_PATH, swaggerUI({ url: OPENAPI_PATH }));
app.use(`${API_ROOT}/console/runs/:runId/replay`, compress());
app.use(`${API_ROOT}/console/runs/:runId/grading-evidence`, compress());
app.use(`${API_ROOT}/runs/:runId/grading-evidence`, compress());
app.use(`${API_ROOT}/runs/:runId/trajectory/*`, compress());
app.all(`${API_ROOT}/*`, async context => {
  const response = await getResponse(mockServer, context.req.raw, { baseUrl: new URL(context.req.url).origin });
  if (!response) {
    throw new Error(`the contract handler left ${context.req.url} unanswered`);
  }
  return response;
});
serve({ fetch: app.fetch, hostname: MOCK_HOST, port: MOCK_PORT }, () => {
  console.log(`API: ${MOCK_ORIGIN}${API_ROOT}  documentation: ${MOCK_ORIGIN}${DOCS_PATH}`);
});
