// Reader mode is off unless the reader turned it on: the prescript resolves
// localStorage before the first paint and disables transitions for the boot frame. The core
// plugin resets the attribute on every render, so it is re-applied on nav/render
// and via MutationObserver. A manual OFF still wins.
export const ReaderModeInit = () => {
  const ReaderModeInitCmp = () => null

  ReaderModeInitCmp.beforeDOMLoaded = `
(function () {
  var KEY = "glxy96-reader-user-on";
  var root = document.documentElement;
  var mode = "off";
  try {
    if (localStorage.getItem(KEY) === "1") mode = "on";
  } catch (e) {}

  function apply() {
    if (root.getAttribute("reader-mode") !== mode) {
      root.setAttribute("reader-mode", mode);
    }
  }
  apply();

  // Prevent the initial sidebar flash / transition while booting.
  root.classList.add("glxy96-booting");
  function clearBooting() {
    root.classList.remove("glxy96-booting");
  }
  requestAnimationFrame(function () {
    requestAnimationFrame(clearBooting);
  });
  setTimeout(clearBooting, 500);

  function toggle() {
    mode = mode === "on" ? "off" : "on";
    try {
      if (mode === "on") localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch (e) {}
    apply();
    document.dispatchEvent(new CustomEvent("readermodechange", { detail: { mode: mode } }));
  }

  document.addEventListener(
    "click",
    function (event) {
      var button =
        event.target && event.target.closest ? event.target.closest(".readermode") : null;
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toggle();
    },
    true,
  );

  document.addEventListener("nav", apply);
  document.addEventListener("render", apply);
  try {
    new MutationObserver(apply).observe(root, {
      attributes: true,
      attributeFilter: ["reader-mode"],
    });
  } catch (e) {}
})();
`

  ReaderModeInitCmp.css = `
html.glxy96-booting *,
html.glxy96-booting *::before,
html.glxy96-booting *::after {
  transition: none !important;
  animation: none !important;
}
/* Mobile has no hover to reveal the sidebar; never hide it there. */
@media (max-width: 800px) {
  :root[reader-mode="on"] .sidebar.left,
  :root[reader-mode="on"] .sidebar.right,
  :root[reader-mode="off"] .sidebar.left,
  :root[reader-mode="off"] .sidebar.right,
  .sidebar.left,
  .sidebar.right {
    opacity: 1 !important;
  }
  .explorer .mobile-explorer,
  .explorer .mobile-explorer.hide-until-loaded {
    display: flex !important;
  }
  /* 100vw drawer + 16px page gutter would scroll horizontally. */
  .explorer .explorer-content {
    left: -16px !important;
  }
}
`

  return ReaderModeInitCmp
}

export function init() {
  return {}
}
