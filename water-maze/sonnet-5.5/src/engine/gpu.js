export async function initGPU() {
  if (!navigator.gpu) throw new Error('This needs WebGPU (desktop Chrome or Edge).');
  const adapter =
    (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })) ?? (await navigator.gpu.requestAdapter());
  if (!adapter) throw new Error('No WebGPU adapter is available.');
  const wanted = ['maxStorageBufferBindingSize', 'maxBufferSize'];
  const requiredLimits = {};
  for (const k of wanted) requiredLimits[k] = adapter.limits[k];
  const features = adapter.features.has('timestamp-query') ? ['timestamp-query'] : [];
  const device = await adapter.requestDevice({ requiredLimits, requiredFeatures: features });
  const info = adapter.info ?? {};
  const software = /swiftshader|llvmpipe|software|cpu/i.test(`${info.architecture} ${info.device} ${info.description}`) || !!adapter.isFallbackAdapter;
  return { adapter, device, software, format: navigator.gpu.getPreferredCanvasFormat() };
}
