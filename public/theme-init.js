// Picks the saved theme before the first paint so the page never flashes the wrong colors. Dark is the default.
// Kept as a separate file (not inline) so the Content-Security-Policy can forbid inline scripts.
try {
  var t = localStorage.getItem('openwarranty:theme')
  document.documentElement.classList.toggle('dark', t !== 'light')
} catch (e) {}
