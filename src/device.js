// What kind of device this is, and the flags a link can carry. Shared by boot.js (which decides what to download
// before the game itself has arrived) and main.js.
export const params = new URLSearchParams(location.search), hash = location.hash.replace('#', '');
// A published Artifact only ever receives a plain #name, never a query string: #stats, #quality-low, #level-2, #play.
export const flag = (k) => params.get(k) ?? (hash.startsWith(k + '-') ? hash.slice(k.length + 1) : hash === k ? '1' : null);

const ua = navigator.userAgent;
export const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ''));
export const small = Math.min(screen.width, screen.height) < 700;
export const deviceTier = mobile ? (small ? 'low' : 'med') : 'high';
// The lit building (path-traced light per vertex) is only drawn where there are shadows: every tier but the lowest.
export const wantLit = deviceTier !== 'low' && !/[?&#]flat\b/.test(location.search + location.hash);
