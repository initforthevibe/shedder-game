import { cleanText } from "./clean";

/** Attributes a reader sees or hears. */
const ATTRS = ["alt", "aria-label", "title", "placeholder"] as const;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION"]);

function cleanTextNode(node: Text): void {
  const parent = node.parentElement;
  if (parent && SKIP_TAGS.has(parent.tagName)) return;
  const before = node.nodeValue ?? "";
  const after = cleanText(before);
  if (after !== before) node.nodeValue = after;
}

function cleanAttrs(el: Element): void {
  for (const name of ATTRS) {
    const v = el.getAttribute(name);
    if (v === null) continue;
    const after = cleanText(v);
    if (after !== v) el.setAttribute(name, after);
  }
}

/** Cleans `root` and everything below it. Exported for the tests. */
export function cleanSubtree(root: Node): void {
  if (root.nodeType === 3) {
    cleanTextNode(root as Text);
    return;
  }
  if (root.nodeType !== 1) return;
  const el = root as Element;
  if (SKIP_TAGS.has(el.tagName)) return;
  cleanAttrs(el);
  const doc = el.ownerDocument;
  const walker = doc.createTreeWalker(el, 1 | 4); // elements and text
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === 3) cleanTextNode(n as Text);
    else if (!SKIP_TAGS.has((n as Element).tagName)) cleanAttrs(n as Element);
    n = walker.nextNode();
  }
}

/**
 * Cleans the document now and after every change to it (a MutationObserver runs in a microtask
 * after React's commit, before the next paint, so nothing flashes). The pass is idempotent and
 * only writes what changes; its own writes are dropped from the observer's queue. Returns a stop
 * function.
 */
export function startCleanCopyPass(doc: Document): () => void {
  const clean = () => {
    cleanSubtree(doc.documentElement);
    if (doc.title) {
      const t = cleanText(doc.title);
      if (t !== doc.title) doc.title = t;
    }
  };
  clean();
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") cleanSubtree(r.target);
      else if (r.type === "attributes") cleanAttrs(r.target as Element);
      else r.addedNodes.forEach((n) => cleanSubtree(n));
    }
    const t = cleanText(doc.title);
    if (t !== doc.title) doc.title = t;
    observer.takeRecords(); // our own writes
  });
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });
  return () => observer.disconnect();
}
