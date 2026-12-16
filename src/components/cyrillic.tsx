"use client";
import { useEffect } from "react";
import { toCyrillic } from "@/lib/translit";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "KBD", "TEXTAREA", "INPUT", "NOSCRIPT"]);
const ATTRS = ["placeholder", "title", "aria-label"];

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || e.hasAttribute("data-latin") || e.classList.contains("font-mono")) return true;
  }
  return false;
}

function fixText(n: Text) {
  const v = n.nodeValue;
  if (!v || !/[A-Za-z]/.test(v) || skipped(n.parentElement)) return;
  const c = toCyrillic(v);
  if (c !== v) n.nodeValue = c;
}

function fixAttrs(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && /[A-Za-z]/.test(v)) {
      const c = toCyrillic(v);
      if (c !== v) el.setAttribute(a, c);
    }
  }
}

function fixTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return fixText(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (skipped(el)) return;
  fixAttrs(el);
  el.querySelectorAll("[placeholder],[title],[aria-label]").forEach((e) => !skipped(e) && fixAttrs(e));
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) fixText(n as Text);
}

/**
 * "Ўзбекча (кирилл)" mode: converts everything rendered on the page — labels, names from the
 * database, AI answers — from Uzbek Latin to Cyrillic, live, as React updates the page.
 * Elements marked data-latin (hashes, emails, code) are left untouched.
 */
export function useCyrillicDom(active: boolean) {
  useEffect(() => {
    if (!active) return;
    document.documentElement.lang = "uz-Cyrl";
    fixTree(document.body);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "characterData") fixText(m.target as Text);
        else if (m.type === "childList") m.addedNodes.forEach(fixTree);
        else if (m.type === "attributes") fixAttrs(m.target as Element);
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    return () => {
      mo.disconnect();
      document.documentElement.lang = "uz";
    };
  }, [active]);
}
