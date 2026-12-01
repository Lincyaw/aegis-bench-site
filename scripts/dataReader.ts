import { readFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { asyncBufferFromFile, asyncBufferFromUrl } from 'hyparquet';
import type { DataReader, FileOpener } from '../src/mocks/records';

/** The status of an answer that asks to come back later, after the seconds its Retry-After header gives. */
export const TOO_MANY_REQUESTS = 429;

/** A file's answer from another host; an answer asking to come back later is waited out, as its Retry-After says. */
export async function fetchWaitingOutLimits(url: URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  if (response.status !== TOO_MANY_REQUESTS) {
    return response;
  }
  const seconds = Number(response.headers.get('Retry-After'));
  if (!Number.isFinite(seconds)) {
    throw new Error(`${url.href} answered ${TOO_MANY_REQUESTS} without saying when to come back`);
  }
  await setTimeout(seconds * 1000);
  return fetchWaitingOutLimits(url, init);
}

/** Reads the data directory at a file URL from disk, and a file kept elsewhere from its URL. */
export function dataReaderAt(directory: URL): DataReader {
  return async path => {
    const url = new URL(path, directory);
    if (url.protocol === 'file:') {
      return readFile(url, 'utf8');
    }
    const response = await fetchWaitingOutLimits(url);
    if (!response.ok) {
      throw new Error(`${url.href} answered ${response.status}`);
    }
    return response.text();
  };
}

/** Opens a file of the data directory at a file URL on disk, and a file kept elsewhere by range requests to its URL. */
export function fileOpenerAt(directory: URL): FileOpener {
  return path => {
    const url = new URL(path, directory);
    return url.protocol === 'file:'
      ? asyncBufferFromFile(fileURLToPath(url))
      : asyncBufferFromUrl({ url: url.href, fetch: (_input, init) => fetchWaitingOutLimits(url, init) });
  };
}
