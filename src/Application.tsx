import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, type RouterProviderProps } from 'react-router-dom';
import { HintProvider } from './ui/hint';

export function renderApplication(router: RouterProviderProps['router']) {
  const root = document.getElementById('root');
  if (!root) {
    throw new Error('index.html has no #root element');
  }
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <HintProvider>
          <RouterProvider router={router} />
        </HintProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}
