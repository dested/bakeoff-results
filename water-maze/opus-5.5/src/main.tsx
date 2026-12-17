import { createRoot } from 'react-dom/client';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import './styles.css';
import { App } from './ui/App.tsx';

// No StrictMode: its double mount would build the whole GPU pipeline twice.
createRoot(document.getElementById('root')!).render(<App />);
