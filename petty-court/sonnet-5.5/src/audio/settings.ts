// Tiny shared state so engines, haptics and index.ts agree without importing each other.
const s = { sound: true, music: true, haptics: true };
export const settings = s;
