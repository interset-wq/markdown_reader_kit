import type { ReaderLabels } from './types';

export const ALERT_TYPES = [
  'note',
  'tip',
  'important',
  'warning',
  'caution',
] as const;

export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_LABEL_KEYS: Record<AlertType, keyof ReaderLabels> = {
  note: 'alertNote',
  tip: 'alertTip',
  important: 'alertImportant',
  warning: 'alertWarning',
  caution: 'alertCaution',
};

/**
 * Add localized titles and accessible names to GFM alert callouts after
 * sanitization. The callout wrapper itself is emitted by the Markdown plugin;
 * titles are created with DOM APIs and textContent so label overrides cannot
 * inject markup.
 */
export function decorateAlerts(
  root: ParentNode,
  labels: ReaderLabels,
): void {
  const doc = root.ownerDocument || document;
  const alerts = Array.from(root.querySelectorAll('.markdown-alert'));
  for (const alert of alerts) {
    const type = ALERT_TYPES.find((candidate) =>
      alert.classList.contains(`markdown-alert-${candidate}`),
    );
    if (!type) continue;

    const title = labels[ALERT_LABEL_KEYS[type]];
    alert.setAttribute('role', 'note');
    alert.setAttribute('aria-label', title);

    const hasTitle = Array.from(alert.children).some((child) =>
      child.classList.contains('markdown-alert-title'),
    );
    if (hasTitle) continue;

    const heading = doc.createElement('p');
    heading.className = 'markdown-alert-title';
    heading.textContent = title;
    alert.insertBefore(heading, alert.firstChild);
  }
}
