import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MermaidLike, MermaidRenderResult } from '../src/types';

const fixturesDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures',
);

export function readFixture(name: string): string {
  return fs.readFileSync(path.join(fixturesDir, name), 'utf8');
}

export function createContent(): HTMLElement {
  document.body.innerHTML = '<main id="content"></main>';
  return document.getElementById('content')!;
}

export function dispatchImageEvent(
  img: HTMLImageElement,
  type: 'load' | 'error',
): void {
  img.dispatchEvent(new Event(type));
}

export interface FakeMermaidOptions {
  svg?: string;
  parseError?: Error;
  renderError?: Error;
  renderResult?: MermaidRenderResult | string;
  withParse?: boolean;
  onRender?: (id: string, source: string) => void;
  onInitialize?: (config: Record<string, unknown>) => void;
}

export interface FakeMermaid extends MermaidLike {
  initCalls: Record<string, unknown>[];
  parseCalls: string[];
  renderCalls: Array<{ id: string; source: string }>;
  bindCalls: Element[];
}

export function createFakeMermaid(
  options: FakeMermaidOptions = {},
): FakeMermaid {
  const initCalls: Record<string, unknown>[] = [];
  const parseCalls: string[] = [];
  const renderCalls: Array<{ id: string; source: string }> = [];
  const bindCalls: Element[] = [];
  const fake: FakeMermaid = {
    initCalls,
    parseCalls,
    renderCalls,
    bindCalls,
    initialize(config) {
      initCalls.push(config);
      options.onInitialize?.(config);
    },
    render(id, source) {
      renderCalls.push({ id, source });
      options.onRender?.(id, source);
      if (options.renderError) return Promise.reject(options.renderError);
      if (options.renderResult !== undefined) {
        const result = options.renderResult;
        if (typeof result === 'string') return result;
        return {
          svg: result.svg,
          bindFunctions: (element: Element) => {
            bindCalls.push(element);
            result.bindFunctions?.(element);
          },
        };
      }
      const svg =
        options.svg ??
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><g class="node"><rect width="120" height="40"></rect><text x="10" y="25">${source.slice(0, 20).replace(/[<>&]/g, '')}</text></g></svg>`;
      return {
        svg,
        bindFunctions: (element: Element) => {
          bindCalls.push(element);
        },
      };
    },
  };
  if (options.withParse !== false) {
    fake.parse = (source: string) => {
      parseCalls.push(source);
      if (options.parseError) return Promise.reject(options.parseError);
      return Promise.resolve(true);
    };
  }
  return fake;
}

export function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
