/* Render all $…$ and \[…\] formulas once KaTeX has loaded. */
(function () {
  "use strict";
  if (!window.renderMathInElement) return;
  renderMathInElement(document.body, {
    delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "$", right: "$", display: false }],
    ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "select", "option"],
    throwOnError: false
  });
})();
