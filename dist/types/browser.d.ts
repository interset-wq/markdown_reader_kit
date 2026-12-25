import api from './index';
declare global {
    interface Window {
        MarkdownReader?: typeof api;
    }
}
