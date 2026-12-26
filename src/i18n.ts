import type { ReaderLabels } from './types';

export const enLabels: ReaderLabels = {
  tocLabel: 'Table of contents',
  tocTitle: 'Contents',
  headingAnchorLabel: 'Permalink to {title}',
  footnoteLabel: 'Footnotes',
  footnoteBackLabel: 'Back to reference {n}',
  alertNote: 'Note',
  alertTip: 'Tip',
  alertImportant: 'Important',
  alertWarning: 'Warning',
  alertCaution: 'Caution',
  copy: 'Copy',
  copied: 'Copied',
  copyCode: 'Copy code',
  copySource: 'Copy source',
  copyMermaidSource: 'Copy Mermaid source',
  mermaidDiagram: 'Mermaid diagram',
  mermaidRendering: 'Rendering Mermaid diagram…',
  mermaidTooLarge:
    'Mermaid diagram is too large to render (max {maxChars} characters, {maxLines} lines); showing source',
  mermaidRenderFailed: 'Mermaid diagram failed to render; showing source',
  mermaidLoadFailed: 'Mermaid diagram failed to load; showing source',
  mermaidLoadError: 'Could not load mermaid.js',
  mermaidNoRender: 'mermaid.js did not export render',
  imageUnavailable: 'Image unavailable',
  imageUnavailableNamed: 'Image unavailable: {alt}',
  imageUnavailableHint: 'Image unavailable (offline or link expired)',
  imageLoadFailedTitle: 'Image failed to load (may be offline or link expired)',
  retry: 'Retry',
  retrying: 'Retrying…',
  reloading: 'Reloading…',
  imageStillFailed: 'Still could not load; check your network and retry',
  renderFailed: 'Render failed',
};

export const zhCNLabels: ReaderLabels = {
  tocLabel: '目录',
  tocTitle: '目录',
  headingAnchorLabel: '{title} 的永久链接',
  footnoteLabel: '脚注',
  footnoteBackLabel: '返回正文引用 {n}',
  alertNote: '说明',
  alertTip: '提示',
  alertImportant: '重要',
  alertWarning: '警告',
  alertCaution: '注意',
  copy: '复制',
  copied: '已复制',
  copyCode: '复制代码',
  copySource: '复制源码',
  copyMermaidSource: '复制 Mermaid 源码',
  mermaidDiagram: 'Mermaid 图表',
  mermaidRendering: '正在渲染 Mermaid 图表…',
  mermaidTooLarge:
    'Mermaid 图表过大，无法渲染（上限 {maxChars} 个字符、{maxLines} 行）；已显示源码',
  mermaidRenderFailed: 'Mermaid 图表渲染失败；已显示源码',
  mermaidLoadFailed: 'Mermaid 图表加载失败；已显示源码',
  mermaidLoadError: '无法加载 mermaid.js',
  mermaidNoRender: 'mermaid.js 未导出 render',
  imageUnavailable: '图片不可用',
  imageUnavailableNamed: '图片不可用：{alt}',
  imageUnavailableHint: '图片不可用（离线或链接已失效）',
  imageLoadFailedTitle: '图片加载失败（可能离线或链接已失效）',
  retry: '重试',
  retrying: '重试中…',
  reloading: '重新加载中…',
  imageStillFailed: '仍然无法加载，请检查网络后重试',
  renderFailed: '渲染失败',
};

export const LABEL_KEYS: Array<keyof ReaderLabels> = [
  'tocLabel',
  'tocTitle',
  'headingAnchorLabel',
  'footnoteLabel',
  'footnoteBackLabel',
  'alertNote',
  'alertTip',
  'alertImportant',
  'alertWarning',
  'alertCaution',
  'copy',
  'copied',
  'copyCode',
  'copySource',
  'copyMermaidSource',
  'mermaidDiagram',
  'mermaidRendering',
  'mermaidTooLarge',
  'mermaidRenderFailed',
  'mermaidLoadFailed',
  'mermaidLoadError',
  'mermaidNoRender',
  'imageUnavailable',
  'imageUnavailableNamed',
  'imageUnavailableHint',
  'imageLoadFailedTitle',
  'retry',
  'retrying',
  'reloading',
  'imageStillFailed',
  'renderFailed',
];

export function labelsForLocale(locale?: string): ReaderLabels {
  const normalized = String(locale || 'en').trim().toLowerCase();
  if (normalized === 'zh' || normalized.startsWith('zh-')) {
    return { ...zhCNLabels };
  }
  return { ...enLabels };
}

export function resolveLabels(
  locale?: string,
  overrides?: Partial<ReaderLabels>,
): ReaderLabels {
  const base = labelsForLocale(locale);
  if (!overrides) return base;
  for (const key of LABEL_KEYS) {
    const value = overrides[key];
    if (typeof value === 'string' && value.length > 0) {
      base[key] = value;
    }
  }
  return base;
}

export function formatLabel(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  let out = template;
  for (const [name, value] of Object.entries(params)) {
    out = out.split(`{${name}}`).join(String(value));
  }
  return out;
}
