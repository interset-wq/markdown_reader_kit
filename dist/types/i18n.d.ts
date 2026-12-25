import type { ReaderLabels } from './types';
export declare const enLabels: ReaderLabels;
export declare const zhCNLabels: ReaderLabels;
export declare const LABEL_KEYS: Array<keyof ReaderLabels>;
export declare function labelsForLocale(locale?: string): ReaderLabels;
export declare function resolveLabels(locale?: string, overrides?: Partial<ReaderLabels>): ReaderLabels;
export declare function formatLabel(template: string, params?: Record<string, string | number>): string;
