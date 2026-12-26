// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
// Small helpers for the page.

export const $ = (id) => document.getElementById(id);

export const pickOne = (choices) => choices[Math.floor(Math.random() * choices.length)];

const HTML_ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);

// Writes a text only when it changes, so the browser has nothing to lay out on most frames
export function setText(element, text) {
  if (element.textContent !== text) {
    element.textContent = text;
  }
}
