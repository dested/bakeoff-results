struct View {
  res : vec2f, scale : f32, pitch : f32,           // canvas pixels, pixels per cell, pixels per maze cell
  org : vec2f, M : f32, N : f32,                   // canvas position of the grid origin
  eye : vec2f, dist : f32, depth : f32,            // viewer, and how deep the maze is carved (pixels)
  light : vec3f, time : f32,
  full : f32, nx : u32, ny : u32, stride : u32,    // particles per pixel in full water
  hover : vec4f,                                   // the wall under the pointer: cell x, y, direction, on
  exposure : f32, seed : f32, samples : f32, shutter : f32,
};
