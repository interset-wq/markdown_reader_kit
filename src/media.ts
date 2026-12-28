import type {
  ImageResolver,
  LinkResolver,
  ReaderLabels,
  ResolveContext,
} from './types';
import { formatLabel } from './i18n';
import {
  appendCacheBust,
  defaultResolveUrl,
  isExternalUrl,
  validateResolvedImageUrl,
  validateResolvedLinkUrl,
} from './url';

export interface MediaDeps {
  baseUrl: string;
  labels: ReaderLabels;
  imageResolver?: ImageResolver;
  linkResolver?: LinkResolver;
  imagePlaceholder?: boolean;
}

function mergeRel(element: Element, values: string[]): void {
  const existing = (element.getAttribute('rel') || '')
    .split(/\s+/)
    .filter(Boolean);
  for (const value of values) {
    if (!existing.includes(value)) existing.push(value);
  }
  element.setAttribute('rel', existing.join(' '));
}

export function processLinks(root: ParentNode, deps: MediaDeps): void {
  root.querySelectorAll('a[href]').forEach((element) => {
    const raw = element.getAttribute('href') || '';
    if (!raw) return;
    // In-page anchors (footnotes, TOC, heading links) must always stay local.
    if (raw.startsWith('#')) return;

    const context: ResolveContext = {
      raw,
      baseUrl: deps.baseUrl,
      kind: 'link',
      retry: false,
      attempt: 0,
      element,
    };

    let resolved: string | null = null;
    let usedResolver = false;
    if (deps.linkResolver) {
      try {
        const result = deps.linkResolver(raw, context);
        if (result !== undefined) {
          usedResolver = true;
          if (result === null || result === false) {
            resolved = null;
          } else if (typeof result === 'string') {
            resolved = result;
          } else if (typeof result === 'object') {
            resolved = result.href ?? null;
          } else {
            resolved = null;
          }
        }
      } catch {
        usedResolver = true;
        resolved = null;
      }
    }
    if (!usedResolver) {
      resolved = defaultResolveUrl(raw, deps.baseUrl);
    }

    if (resolved === null) {
      element.removeAttribute('href');
      element.classList.add('reader-link-unavailable');
      return;
    }

    const safe = validateResolvedLinkUrl(resolved);
    if (!safe) {
      element.removeAttribute('href');
      element.classList.add('reader-link-unsafe');
      return;
    }

    element.setAttribute('href', safe);
    if (isExternalUrl(safe)) {
      mergeRel(element, ['noopener', 'noreferrer']);
    }
  });
}

type ImageResolveOutcome =
  | { kind: 'url'; url: string }
  | { kind: 'default' }
  | { kind: 'unavailable' };

function invokeImageResolver(
  raw: string,
  element: Element,
  deps: MediaDeps,
  retry: boolean,
  attempt: number,
): ImageResolveOutcome {
  if (!deps.imageResolver) return { kind: 'default' };
  const context: ResolveContext = {
    raw,
    baseUrl: deps.baseUrl,
    kind: 'image',
    retry,
    attempt,
    element,
  };
  try {
    const result = deps.imageResolver(raw, context);
    if (result === undefined) return { kind: 'default' };
    if (result === null || result === false) return { kind: 'unavailable' };
    if (typeof result === 'string') return { kind: 'url', url: result };
    if (typeof result === 'object') {
      if (result.unavailable) return { kind: 'unavailable' };
      if (result.src == null) return { kind: 'unavailable' };
      return { kind: 'url', url: String(result.src) };
    }
    return { kind: 'unavailable' };
  } catch {
    return { kind: 'unavailable' };
  }
}

function resolveImageUrl(
  raw: string,
  element: Element,
  deps: MediaDeps,
  retry: boolean,
  attempt: number,
  previousResolved?: string,
): string | null {
  const outcome = invokeImageResolver(raw, element, deps, retry, attempt);
  if (outcome.kind === 'unavailable') return null;
  if (outcome.kind === 'url') return validateResolvedImageUrl(outcome.url);
  if (retry && attempt > 0) {
    const base = previousResolved || defaultResolveUrl(raw, deps.baseUrl);
    return validateResolvedImageUrl(appendCacheBust(base, attempt));
  }
  return validateResolvedImageUrl(defaultResolveUrl(raw, deps.baseUrl));
}

function resolveSrcset(
  raw: string,
  element: Element,
  deps: MediaDeps,
): string {
  const resolved: string[] = [];
  for (const part of raw.split(',')) {
    const item = part.trim();
    if (!item) continue;
    const bits = item.split(/\s+/);
    const url = bits.shift() || '';
    if (!url) continue;
    const next = resolveImageUrl(url, element, deps, false, 0);
    if (!next) continue;
    resolved.push(bits.length ? `${next} ${bits.join(' ')}` : next);
  }
  return resolved.join(', ');
}

function resolveImageAttribute(
  element: Element,
  attribute: string,
  deps: MediaDeps,
): void {
  const raw = element.getAttribute(attribute);
  if (!raw) return;
  const next = resolveImageUrl(raw, element, deps, false, 0);
  if (next) {
    element.setAttribute(attribute, next);
  } else {
    element.removeAttribute(attribute);
  }
}

interface ImageState {
  rawSrc: string;
  resolvedSrc: string;
  attempt: number;
  retrying: boolean;
  placeholder: HTMLElement | null;
}

const finalizeTriggers = new WeakMap<Element, () => void>();

/**
 * Called after the staged DOM is attached. A cached broken image can already
 * be `complete` with `naturalWidth === 0` without emitting a fresh error event.
 */
export function finalizeImages(root: ParentNode): void {
  root.querySelectorAll('img').forEach((img) => {
    const trigger = finalizeTriggers.get(img);
    if (!trigger) return;
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
      trigger();
    }
  });
}

function setupImage(img: HTMLImageElement, deps: MediaDeps): void {
  const doc = img.ownerDocument || document;
  const rawSrc = img.getAttribute('src');
  if (!rawSrc) {
    // DOMPurify strips javascript:/data:text/html image sources, leaving an
    // image without a usable source. Do not leave a broken image behind.
    img.remove();
    return;
  }

  const state: ImageState = {
    rawSrc,
    resolvedSrc: '',
    attempt: 0,
    retrying: false,
    placeholder: null,
  };

  const labels = deps.labels;

  function showPlaceholder(): HTMLElement | null {
    if (deps.imagePlaceholder === false) {
      img.classList.add('image-error');
      return null;
    }
    if (state.placeholder && state.placeholder.isConnected) {
      return state.placeholder;
    }
    // Remove the failing/blocked source so browsers do not keep requesting it
    // while the placeholder is visible. Retry uses state.rawSrc/state.resolvedSrc.
    img.removeAttribute('src');
    img.removeAttribute('srcset');
    if (img.parentElement?.tagName.toLowerCase() === 'picture') {
      img.parentElement
        .querySelectorAll('source[srcset]')
        .forEach((source) => source.removeAttribute('srcset'));
    }
    img.classList.add('image-error');
    img.hidden = true;
    img.setAttribute('aria-hidden', 'true');
    img.title = labels.imageLoadFailedTitle;

    const alt = img.getAttribute('alt') || '';
    const holder = doc.createElement('span');
    holder.className = 'image-offline';
    holder.setAttribute('role', 'group');
    holder.setAttribute(
      'aria-label',
      alt
        ? formatLabel(labels.imageUnavailableNamed, { alt })
        : labels.imageUnavailable,
    );

    const label = doc.createElement('span');
    label.className = 'image-offline-label';
    label.textContent = alt
      ? formatLabel(labels.imageUnavailableNamed, { alt })
      : labels.imageUnavailableHint;

    const retry = doc.createElement('button');
    retry.type = 'button';
    retry.className = 'image-retry';
    retry.textContent = labels.retry;
    retry.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      retryImage(holder, label, retry);
    });

    holder.appendChild(label);
    holder.appendChild(retry);
    img.insertAdjacentElement('afterend', holder);
    state.placeholder = holder;
    return holder;
  }

  function retryImage(
    holder: HTMLElement,
    label: HTMLElement,
    retry: HTMLButtonElement,
  ): void {
    if (state.retrying) return;
    state.attempt += 1;
    const next = resolveImageUrl(
      state.rawSrc,
      img,
      deps,
      true,
      state.attempt,
      state.resolvedSrc,
    );
    if (!next) {
      label.textContent = labels.imageStillFailed;
      return;
    }

    state.retrying = true;
    retry.disabled = true;
    retry.textContent = labels.retrying;
    label.textContent = labels.reloading;
    holder.classList.add('image-offline-loading');

    let settled = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
      state.retrying = false;
      holder.classList.remove('image-offline-loading');
      if (ok) {
        state.resolvedSrc = next;
        img.hidden = false;
        img.removeAttribute('aria-hidden');
        img.classList.remove('image-error');
        img.title = '';
        holder.remove();
        state.placeholder = null;
      } else {
        retry.disabled = false;
        retry.textContent = labels.retry;
        label.textContent = labels.imageStillFailed;
      }
    };
    const onLoad = (): void => finish(true);
    const onError = (): void => finish(false);

    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
    img.setAttribute('src', next);
  }

  img.addEventListener('error', () => {
    if (state.retrying) return;
    showPlaceholder();
  });

  const initial = resolveImageUrl(rawSrc, img, deps, false, 0);
  if (!initial) {
    showPlaceholder();
    if (deps.imagePlaceholder === false) img.remove();
    return;
  }

  state.resolvedSrc = initial;
  img.setAttribute('loading', 'lazy');
  img.setAttribute('decoding', 'async');
  img.setAttribute('src', initial);

  const checkComplete = (): void => {
    if (deps.imagePlaceholder === false) return;
    if (!state.placeholder && img.complete && img.naturalWidth === 0) {
      showPlaceholder();
    }
  };
  finalizeTriggers.set(img, checkComplete);
  if (img.isConnected) checkComplete();
}

export function processImages(root: ParentNode, deps: MediaDeps): void {
  root.querySelectorAll('img[srcset], picture source[srcset]').forEach((el) => {
    const raw = el.getAttribute('srcset') || '';
    const next = resolveSrcset(raw, el, deps);
    if (next) el.setAttribute('srcset', next);
    else el.removeAttribute('srcset');
  });

  root.querySelectorAll('picture source[src], video[poster]').forEach((el) => {
    resolveImageAttribute(el, el.hasAttribute('poster') ? 'poster' : 'src', deps);
  });

  root
    .querySelectorAll('video[src], audio[src], track[src], source[src]')
    .forEach((el) => {
      // <picture><source> is resolved through the image hook above.
      if (el.tagName.toLowerCase() === 'source' && el.closest('picture')) return;
      const raw = el.getAttribute('src');
      if (!raw) return;
      const next = validateResolvedLinkUrl(defaultResolveUrl(raw, deps.baseUrl));
      if (next) el.setAttribute('src', next);
      else el.removeAttribute('src');
    });

  root.querySelectorAll('image').forEach((el) => {
    for (const attribute of ['href', 'xlink:href']) {
      const raw = el.getAttribute(attribute);
      if (!raw) continue;
      const next = resolveImageUrl(raw, el, deps, false, 0);
      if (next) el.setAttribute(attribute, next);
      else el.removeAttribute(attribute);
    }
  });

  root.querySelectorAll('img').forEach((img) => {
    setupImage(img as HTMLImageElement, deps);
  });
}

export type { LinkResolver };
