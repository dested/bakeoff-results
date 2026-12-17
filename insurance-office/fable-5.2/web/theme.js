// Runs before the first paint, so that a dark portal never opens with a white flash.
if (/[?&]film/.test(location.search)) document.documentElement.dataset.film = '1';
try { if (!/[?&]film/.test(location.search)) document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light'; } catch { /* light, then */ }
