/**
 * Where `npm run mock` listens, and where the dev and preview servers forward the API outside a secure context. Two
 * checkouts served side by side on one host give each its own port through MOCK_PORT.
 */
export const MOCK_HOST = '127.0.0.1';
export const MOCK_PORT = Number(process.env.MOCK_PORT ?? 4010);
export const MOCK_ORIGIN = `http://${MOCK_HOST}:${MOCK_PORT}`;
