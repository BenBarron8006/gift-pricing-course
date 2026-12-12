import { marked } from "../vendor/marked.esm.js";
import katex from "../vendor/katex/katex.mjs";

// Math is pulled out before Markdown runs so `_` and `*` inside it survive.
export function render(src) {
  const math = [];
  const stash = (tex, display) => {
    math.push({ tex, display });
    return `@@MATH${math.length - 1}@@`;
  };
  let s = src.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => stash(t, true));
  s = s.replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g, (_, pre, t) => pre + stash(t, false));
  let html = marked.parse(s);
  html = html.replace(/@@MATH(\d+)@@/g, (_, i) => {
    const { tex, display } = math[+i];
    try {
      return katex.renderToString(tex, { displayMode: display, throwOnError: false });
    } catch {
      return tex;
    }
  });
  // Callouts: a blockquote starting with **Try it:**, **Watch out:** etc. keeps default styling.
  return html;
}

export function inline(src) {
  const html = render(src).trim();
  return html.startsWith("<p>") && html.endsWith("</p>") && html.indexOf("<p>", 1) === -1
    ? html.slice(3, -4)
    : html;
}
