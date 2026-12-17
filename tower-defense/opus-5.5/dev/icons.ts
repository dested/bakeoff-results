// Dev only: photographs jars and pests for the shelf. Loaded into the running game by scripts; the PNGs are committed in public/icons.
import { jarThumbs } from '../src/render/thumbs'; import { renderBugIcons } from '../src/render/bugs/index';
(window as any).makeIcons = (which: string) => { const v = (window as any).__game.view; return which === 'jars' ? jarThumbs(v.r, v.stage.scene.environment, 224) : renderBugIcons(v.r, 160); };
