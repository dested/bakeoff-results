import './index.css';
import './app/api';
import { createRoot } from 'react-dom/client';
import { boot } from './app/controller';
import App from './ui/App';

boot(document.getElementById('table') as HTMLCanvasElement);
createRoot(document.getElementById('root')!).render(<App />);
