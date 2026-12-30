import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register automatic offline service worker
try {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Non-fatal in sandboxed iframe environments
    },
  });
} catch {
  // Ignore if SW registration is unavailable
}

createRoot(document.getElementById('root')!).render(<App />);
