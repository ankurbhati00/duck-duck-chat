export const THEME_KEY = "ddc-theme"

/**
 * Runs in <head> before the first paint so the page never flashes the wrong
 * theme. A saved choice wins; otherwise the system setting is used.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`
