import { createRoot } from 'react-dom/client';
import './index.css';
import './app/api.ts';
import App from './ui/App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
