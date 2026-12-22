import { asyncBufferFromUrl } from 'hyparquet';
import { DATA_DIRECTORY, openRecords } from './records';

/** Local records follow the deployment base. A pinned Hugging Face file has its own absolute URL. */
export function openBrowserRecords(base: string, publicOnly = false) {
  const directory = new URL(`${base}${DATA_DIRECTORY}/`, window.location.href);
  return openRecords(async path => {
    const url = new URL(path, directory);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${url.href} answered ${response.status}`);
    }
    return response.text();
  }, path => asyncBufferFromUrl({ url: new URL(path, directory).href }), undefined, publicOnly);
}
