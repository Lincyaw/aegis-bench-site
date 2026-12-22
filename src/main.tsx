import './ui/base.css';
import { renderApplication } from './Application';
import { router } from './router';

// A build for the authenticated console always uses its server. The static demo uses its service worker in a secure context.
if (window.isSecureContext && import.meta.env.VITE_CONSOLE_SERVER !== '1') {
  const { worker } = await import('./mocks/browser');
  await worker.start({ serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` }, onUnhandledFrame: 'bypass', quiet: true });
}

renderApplication(router);
