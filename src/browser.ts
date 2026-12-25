import api from './index';

declare global {
  interface Window {
    MarkdownReader?: typeof api;
  }
}

const root =
  typeof globalThis !== 'undefined'
    ? (globalThis as typeof globalThis & { MarkdownReader?: typeof api })
    : undefined;

if (root) {
  root.MarkdownReader = api;
}
