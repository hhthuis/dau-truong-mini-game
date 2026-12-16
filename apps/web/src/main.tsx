import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import './styles/global.css';
const App = lazy(() => import('./App').then((module) => ({ default: module.App })));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Suspense fallback={<p role="status">Đang tải…</p>}>
      <App />
    </Suspense>
  </React.StrictMode>,
);
