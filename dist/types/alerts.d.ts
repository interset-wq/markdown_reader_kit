import type { ReaderLabels } from './types';
export declare const ALERT_TYPES: readonly ['note', 'tip', 'important', 'warning', 'caution'];
export type AlertType = (typeof ALERT_TYPES)[number];
export declare const ALERT_LABEL_KEYS: Record<AlertType, keyof ReaderLabels>;
/**
 * Add localized titles and accessible names to GFM alert callouts after
 * sanitization. The callout wrapper itself is emitted by the Markdown plugin;
 * titles are created with DOM APIs and textContent so label overrides cannot
 * inject markup.
 */
export declare function decorateAlerts(root: ParentNode, labels: ReaderLabels): void;
