import type { ReaderSelection } from './types';

const IGNORE_SELECTOR = [
  'script',
  'style',
  'textarea',
  'option',
  'input',
  'select',
  '[data-reader-ui]',
  '[data-reader-selection-ignore]',
].join(',');

function boundaryElement(
  container: Node | null,
  offset: number,
): Element | null {
  if (!container) return null;
  if (container.nodeType === 1) return container as Element;
  const parent = container.parentElement;
  if (!parent) return null;
  const child = container.childNodes.item(offset);
  if (child && child.nodeType === 1) return child as Element;
  return parent;
}

export function readSelection(
  content: HTMLElement,
): ReaderSelection | null {
  if (typeof window === 'undefined' || !window.getSelection) return null;
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }
  const range = selection.getRangeAt(0);
  if (!range || range.collapsed) return null;
  if (
    !content.contains(range.startContainer) ||
    !content.contains(range.endContainer)
  ) {
    return null;
  }
  const text = selection.toString();
  if (!text || !text.trim()) return null;
  const startElement = boundaryElement(range.startContainer, range.startOffset);
  const endElement = boundaryElement(range.endContainer, range.endOffset);
  if (
    startElement?.closest(IGNORE_SELECTOR) ||
    endElement?.closest(IGNORE_SELECTOR)
  ) {
    return null;
  }
  const ancestorNode = range.commonAncestorContainer;
  const commonAncestor =
    ancestorNode.nodeType === 1
      ? (ancestorNode as Element)
      : ancestorNode.parentElement;
  if (commonAncestor?.closest(IGNORE_SELECTOR)) return null;
  let rect: DOMRect | null = null;
  if (typeof range.getBoundingClientRect === 'function') {
    try {
      rect = range.getBoundingClientRect();
    } catch {
      rect = null;
    }
  }
  return {
    text,
    range,
    rect,
    startElement,
    endElement,
    commonAncestor,
  };
}

export function clearWindowSelection(): void {
  if (typeof window === 'undefined' || !window.getSelection) return;
  try {
    const selection = window.getSelection();
    if (selection && selection.removeAllRanges) selection.removeAllRanges();
  } catch {
    /* Selection cleanup is best-effort. */
  }
}
