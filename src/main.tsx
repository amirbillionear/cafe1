import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { registerAssetServiceWorker } from './assetCache.ts';
import './index.css';

registerAssetServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
