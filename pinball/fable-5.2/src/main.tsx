import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/ibm-plex-mono/500.css';
import './ui/index.css';
import { App } from './ui/App';
import { Engine } from './app/engine';

const engine = new Engine();
createRoot(document.getElementById('root')!).render(<App engine={engine} film={new URLSearchParams(location.search).get('film') === '1'} />);
(window as any).__engine = engine;
