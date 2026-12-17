// Dev helper: headless Chromium on the GPU through D3D12 (WSL). Not used by the game.
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
const require = createRequire('/tmp/w/');
export async function launch({ gpu = 'NVIDIA', args = [] } = {}) {
  const { chromium } = require('playwright-core');
  return chromium.launch({
    executablePath: homedir() + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', headless: true,
    args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...args],
    env: gpu === 'soft' ? { ...process.env, GALLIUM_DRIVER: 'llvmpipe', LIBGL_ALWAYS_SOFTWARE: '1', LP_NUM_THREADS: '6' } : { ...process.env, LD_LIBRARY_PATH: '/usr/lib/wsl/lib', GALLIUM_DRIVER: 'd3d12', MESA_D3D12_DEFAULT_ADAPTER_NAME: gpu },
  });
}
