const paths = {
  pause:
    '<rect x="5" y="3" width="5" height="18" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="3" width="5" height="18" rx="1.5" fill="currentColor" stroke="none"/>',
  play: '<path d="M6 4 20 12 6 20Z" fill="currentColor"/>',
  sound: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13-.9c2.4 1.8 2.4 6 0 7.8M18.7 5c4.4 3.7 4.4 10.3 0 14"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9H3Zm13 1 5 5m0-5-5 5"/>',
  send: '<path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h14"/>',
  drag: '<path d="M5 2.5 20 13l-7 .9-4 6.6-4-18Z"/>',
  help: '<path d="M8 8a4 4 0 1 1 6 3.5c-1.8 1-2 1.8-2 3.4m0 4.6v-.4" stroke-width="2.2"/>',
  speed: '<path d="m4.5 6 6.5 6-6.5 6m8-12 6.5 6-6.5 6" stroke-width="2"/>',
  map: '<circle cx="5" cy="16" r="2.6"/><circle cx="10" cy="5" r="2.6"/><circle cx="19" cy="13" r="2.6"/><path d="M6.1 13.5 9 7.5m3-.7 5 4.5M7.7 15.6l8.6-2"/>',
  close: '<path d="M6 6 18 18M6 18 18 6"/>',
  back: '<path d="M19 12H4m7-7-7 7 7 7"/>',
  reset: '<path d="M4 11a8 8 0 1 1 .9 6.2M4 4v7h7"/>',
  shuffle:
    '<path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.8 0 3.1-1.3 4.2-3m3.6-6c1.2-1.8 2.7-3 4.2-3h3m-3-3 3 3-3 3"/>',
  next: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  eye: '<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
};
export const icon = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + '</svg>';
export function sigil(i) {
  const shapes = [
    'M12 1 23 22 12 16 1 22ZM12 8 9 15 12 13 15 15Z',
    'M2 3 11 8V22L3 13 1 7 7 12ZM22 3 13 8V22L21 13 23 7 17 12Z',
    'M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z',
    'M12 0 22 12 12 24 2 12ZM12 5 8 12 12 19 16 12Z',
    'M12 1 21 6V18L12 23 3 18V6ZM12 6 7 9V15L12 18 17 15V9Z',
    'M1 2 12 7 23 2 18 12 23 22 12 17 1 22 6 12Z',
  ];
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + shapes[i] + '"/></svg>'
  );
}
