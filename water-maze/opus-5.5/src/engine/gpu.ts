/** Small helpers so the simulation and renderer read as a list of passes. */
export class Gpu {
  constructor(public device: GPUDevice) {}

  compute(label: string, code: string): Promise<GPUComputePipeline> {
    return this.device.createComputePipelineAsync({
      label,
      layout: 'auto',
      compute: { module: this.device.createShaderModule({ label, code }), entryPoint: 'main' },
    });
  }

  storage(label: string, size: number, extra = 0): GPUBuffer {
    return this.device.createBuffer({
      label,
      size: Math.max(16, Math.ceil(size / 4) * 4),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC | extra,
    });
  }

  uniform(label: string, size: number): GPUBuffer {
    return this.device.createBuffer({ label, size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  }

  bind(pipeline: GPUComputePipeline | GPURenderPipeline, resources: (GPUBuffer | GPUTextureView | GPUSampler)[], group = 0): GPUBindGroup {
    return this.device.createBindGroup({
      label: pipeline.label,
      layout: pipeline.getBindGroupLayout(group),
      entries: resources.map((r, binding) => ({
        binding,
        resource: 'usage' in r && 'mapAsync' in r ? { buffer: r as GPUBuffer } : (r as GPUTextureView | GPUSampler),
      })),
    });
  }
}
