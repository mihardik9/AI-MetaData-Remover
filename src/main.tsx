import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import { RouterProvider } from './lib/router';
import './index.css';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <RouterProvider>
      <App />
    </RouterProvider>
  </StrictMode>
);

if (root.hasAttribute('data-prerendered')) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
