// WebGPU resources are allocated once. Both directions of the ping-pong
// exchange have pre-built bind groups.
export async function gpuDevice(canvas) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter)
    throw Error('This garden needs WebGPU. Open it in Chrome with graphics acceleration enabled.')
  const device = await adapter.requestDevice()
  const context = canvas.getContext('webgpu')
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })
  device.onuncapturederror = (event) => console.error(event.error.message)

  function texture(w, h) {
    return device.createTexture({
      size: [w, h],
      format: 'rgba16float',
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    })
  }
  const linear = device.createSampler({
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    magFilter: 'linear',
    minFilter: 'linear'
  })
  function buffer(size, usage = GPUBufferUsage.STORAGE) {
    return device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST })
  }
  function bindings(pipeline, resources) {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.map((r, binding) => {
        const resource =
          r instanceof GPUBuffer ? { buffer: r } : r instanceof GPUTexture ? r.createView() : r
        return { binding, resource }
      })
    })
  }
  function kernel(code) {
    const module = device.createShaderModule({ code })
    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module, entryPoint: 'main' }
    })
    return (resources, width, height = 1) => {
      const group = bindings(pipeline, resources)
      return (pass, n = width) => {
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(n, height)
      }
    }
  }
  function render(code, resources) {
    const module = device.createShaderModule({ code })
    const pipeline = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format }] }
    })
    const groups = resources.map((list) => bindings(pipeline, list))
    return (encoder, idx) => {
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: context.getCurrentTexture().createView(),
            loadOp: 'clear',
            storeOp: 'store'
          }
        ]
      })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, groups[idx])
      pass.draw(3)
      pass.end()
    }
  }
  const info = adapter.info
  const software =
    info?.isFallbackAdapter || /swiftshader|llvmpipe/i.test([info?.architecture, info?.description].join())
  return { device, texture, buffer, kernel, render, linear, software }
}
