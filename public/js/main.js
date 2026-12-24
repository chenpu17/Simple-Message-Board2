// 前端主入口模块

import { initializeLanguage } from './i18n.js';
import { initializeTheme } from './theme.js';
import { copyTextToClipboard } from './clipboard.js';
import { initializeMarkdownRendering, initializeMarkdownPreview } from './markdown.js';
import {
    initializeCollapsibleContent,
    initializeReplyCompression,
    remeasureAllCollapsible
} from './collapse.js';
import {
    initializeEditor,
    initializeResponsiveTags,
    initializeMobileTagFilter
} from './editor.js';
import { initializeRelativeTime } from './render.js';
import {
    enhanceMessageActions,
    enhanceReplyActions,
    initializeReplyForms,
    initializeAjaxForms,
    initializeAdminAuth,
    initializeDataMenu,
    initializeMessageAnchors,
    checkSubmitSuccess
} from './actions.js';
import { initializeAutoRefresh } from './polling.js';

// 保留全局工具方法便于调试与兼容
window.copyTextToClipboard = copyTextToClipboard;

let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        initializeResponsiveTags(document);
        remeasureAllCollapsible();
    }, 200);
});

document.addEventListener('DOMContentLoaded', () => {
    initializeLanguage();
    initializeTheme();
    initializeMarkdownRendering();
    initializeMarkdownPreview();
    initializeEditor();
    initializeResponsiveTags(document);
    initializeMobileTagFilter();
    initializeReplyForms(document);
    enhanceMessageActions(document);
    enhanceReplyActions(document);
    initializeAjaxForms();
    initializeAdminAuth();
    initializeDataMenu();
    initializeRelativeTime();
    initializeCollapsibleContent(document);
    initializeReplyCompression(document);
    initializeMessageAnchors();
    checkSubmitSuccess();
    initializeAutoRefresh();

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            remeasureAllCollapsible();
        }).catch(() => {});
    }
});
