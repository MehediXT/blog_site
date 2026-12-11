export const THEME_KEY = 'ilm-theme';

/**
 * Runs before first paint (inlined in the root layout) so the page never
 * flashes the wrong theme. A saved choice wins; otherwise follow the system.
 */
export const themeScript = `(function(){try{var s=localStorage.getItem('${THEME_KEY}');var t=s==='light'||s==='dark'?s:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){}})();`;
