import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './markdown-viewer/style.css';
import './styles.css';
import { App } from './App';
import { attachViewer } from './markdown-viewer/viewer.ts';

// Enlarging figures and copying code, for Markdown shown anywhere in the app
attachViewer(document, {
  loadText: async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
