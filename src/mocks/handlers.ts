import { delay } from 'msw';
import { consoleHandlers } from './consoleHandlers';
import { answeringUnreachableRecords, http } from './protocol';
import { publicHandlers } from './publicHandlers';
import { reportHandlers } from './reportHandlers';
import { currentSettings } from './settings';
import { workspaceHandlers } from './workspaceHandlers';

/** The catalogue also serves workspace and console operations. A separate benchmark does not load them. */
export const handlers = [answeringUnreachableRecords([
  http.get('/site', ({ response }) => response(200).json({ contactEmail: currentSettings().workspace.contactEmail })),
  ...publicHandlers(delay), ...workspaceHandlers, ...reportHandlers, ...consoleHandlers,
])];
