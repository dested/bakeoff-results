// Simple software sprites for browsers with WebGL disabled. The same instance
// data, orbits, combat and labels still run. The animated plasma needs WebGL2.
function sprite(type, r, g, b) {
  const el = document.createElement('canvas'),
    size = type === 'sun' ? 192 : 40;
  el.width = el.height = size;
  const ctx = el.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 2, size / 2);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  const color = 'rgb(' + r + ',' + g + ',' + b + ')';
  if (type === 'sun') {
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.185, color);
    gradient.addColorStop(0.221, '#fff');
    gradient.addColorStop(0.23, color);
    gradient.addColorStop(0.32, 'rgba(' + r + ',' + g + ',' + b + ',.24)');
  } else if (type === 'unit') {
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.24, color);
    gradient.addColorStop(0.54, 'rgba(' + r + ',' + g + ',' + b + ',.16)');
  } else gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(-1, -1, 2, 2);
  return el;
}
export class CanvasLayer {
  constructor(type) {
    this.type = type;
    this.cache = new Map();
    this.data = new Float32Array(11 * 4096);
    this.index = 0;
  }
  draw(ctx, w, h) {
    const d = this.data,
      z = ctx.canvas.width / w;
    ctx.globalCompositeOperation = this.type === 'sky' ? 'source-over' : 'lighter';
    for (let i = 0; i < this.index; i += 11) {
      const x = (d[i] + ctx.ox) * z,
        y = (d[i + 1] + ctx.oy) * z;
      const c = Math.cos(d[i + 4]) * z,
        s = Math.sin(d[i + 4]) * z;
      ctx.setTransform(c, s, -s, c, x, y);
      ctx.globalAlpha = d[i + 8] < 1 ? d[i + 8] : 1;
      const width = d[i + 2],
        height = d[i + 3];
      const r = Math.round(d[i + 5] * 16) * 16,
        g = Math.round(d[i + 6] * 16) * 16,
        b = Math.round(d[i + 7] * 16) * 16;
      const type = this.type === 'particles' ? ['unit', 'glow', 'ring'][d[i + 9]] : this.type;
      if (type === 'ring') {
        ctx.beginPath();
        ctx.arc(0, 0, width * 0.82, 0, 2 * Math.PI);
        ctx.strokeStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
        ctx.lineWidth = 1.2 / z;
        ctx.stroke();
      } else {
        const key = type + (r * 262144 + g * 512 + b);
        let image = ctx.sky;
        if (type !== 'sky') {
          image = this.cache.get(key);
          if (!image) {
            if (this.cache.size > 100) this.cache.clear();
            this.cache.set(key, (image = sprite(type, r, g, b)));
          }
        }
        if (image.width) ctx.drawImage(image, -width, -height, width * 2, height * 2);
      }
    }
    ctx.globalAlpha = 1;
    this.index = 0;
  }
}
