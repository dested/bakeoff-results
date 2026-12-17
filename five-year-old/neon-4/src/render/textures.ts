// Procedural offscreen watercolor paper grain & soft glow textures

export class TextureCache {
  public paperPattern: CanvasPattern | null = null;
  private paperCanvas: HTMLCanvasElement | null = null;

  public ensurePaper(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.paperPattern) return this.paperPattern;
    if (typeof document === 'undefined') return null;

    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return null;

    // Warm cream storybook paper base
    g.fillStyle = '#fcf8f2';
    g.fillRect(0, 0, size, size);

    const img = g.getImageData(0, 0, size, size);
    const d = img.data;
    let seed = 424242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const grain = (rand() - 0.5) * 16;
        const wave = Math.sin(x * 0.14) * Math.cos(y * 0.11) * 4;
        d[idx] = Math.min(255, Math.max(0, 250 + grain + wave));
        d[idx + 1] = Math.min(255, Math.max(0, 245 + grain + wave));
        d[idx + 2] = Math.min(255, Math.max(0, 238 + grain + wave));
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // Subtle tiny organic watercolor fibers
    g.strokeStyle = 'rgba(180, 155, 195, 0.08)';
    g.lineWidth = 1;
    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 14;
      const ang = rand() * Math.PI * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }

    this.paperCanvas = c;
    this.paperPattern = ctx.createPattern(c, 'repeat');
    return this.paperPattern;
  }
}
