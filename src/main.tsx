import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary fallbackTitle="読み込みエラーが発生しました" onReset={() => window.location.reload()}>
    <App />
  </ErrorBoundary>
);
