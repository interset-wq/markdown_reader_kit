import type { CopyInfo, ReaderLabels } from './types';
export interface CodeBlockDeps {
    labels: ReaderLabels;
    onCopy?: (text: string, info: CopyInfo) => void | Promise<void>;
}
export declare function decorateCodeBlocks(root: ParentNode, deps: CodeBlockDeps): void;
export declare function wrapTables(root: ParentNode): void;
export declare function fixPictureElements(root: ParentNode): void;
export declare function decorateFootnotes(root: ParentNode, labels: ReaderLabels): void;
