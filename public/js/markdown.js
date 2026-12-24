// Markdown 安全渲染、代码高亮、富块复制包装、搜索高亮与实时预览

import { escapeHtmlClient, getSearchTerm, showToast } from './utils.js';
import { t } from './i18n.js';
import { copyTextToClipboard, flashCopyButton, tableToTsv, extractCleanPlainText } from './clipboard.js';

export const ICON_COPY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
export const ICON_LINK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
export const ICON_CHEVRON_SVG = '<svg class="collapsible-chevron" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
export const ICON_REPLIES_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>';
export const ICON_EDIT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
export const ICON_PIN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>';

export function applyMarkdown(textarea, action) {
    if (!textarea || !action) return;

    textarea.focus();

    let start = textarea.selectionStart;
    let end = textarea.selectionEnd;
    if (start === null || start === undefined || Number.isNaN(start)) {
        start = textarea.value.length;
    }
    if (end === null || end === undefined || Number.isNaN(end)) {
        end = start;
    }

    const value = textarea.value;
    const selected = value.slice(start, end);
    let replacement = selected;
    let innerStart = 0;
    let innerEnd = replacement.length;
    const tick = '`';
    const fence = '```';

    const selectAll = () => {
        innerStart = 0;
        innerEnd = replacement.length;
    };

    switch (action) {
        case 'heading-1': {
            const text = selected || '标题';
            replacement = `# ${text}`;
            innerStart = 2;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'heading-2': {
            const text = selected || '小标题';
            replacement = `## ${text}`;
            innerStart = 3;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'bold': {
            const text = selected || '文本';
            replacement = `**${text}**`;
            innerStart = 2;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'italic': {
            const text = selected || '文本';
            replacement = `*${text}*`;
            innerStart = 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'list-ul': {
            const source = selected || '列表项';
            replacement = source.split(/\r?\n/).map((line) => `- ${line || '列表项'}`).join('\n');
            selectAll();
            break;
        }
        case 'list-ol': {
            const source = selected || '列表项';
            replacement = source.split(/\r?\n/).map((line, i) => `${i + 1}. ${line || '列表项'}`).join('\n');
            selectAll();
            break;
        }
        case 'code': {
            const text = selected || '代码';
            replacement = `${tick}${text}${tick}`;
            innerStart = 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'code-block': {
            const text = selected || '代码';
            replacement = `${fence}\n${text}\n${fence}\n`;
            innerStart = fence.length + 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'quote': {
            const source = selected || '引用内容';
            replacement = source.split(/\r?\n/).map((line) => `> ${line || '引用内容'}`).join('\n');
            selectAll();
            break;
        }
        case 'link': {
            const text = selected || '链接文本';
            replacement = `[${text}](https://example.com)`;
            innerStart = 1;
            innerEnd = innerStart + text.length;
            break;
        }
        default:
            return;
    }

    const before = value.slice(0, start);
    const after = value.slice(end);
    textarea.value = before + replacement + after;

    const offset = before.length;
    textarea.setSelectionRange(offset + innerStart, offset + innerEnd);
    textarea.focus();
    textarea.dispatchEvent(new Event('input'));
}

// 安全渲染：如果 DOMPurify 或 marked 未加载，绝不直接插入未净化 HTML，回退为转义纯文本
export function renderMarkdownHtml(markdownText = '') {
    if (!window.marked || !window.DOMPurify) {
        return escapeHtmlClient(markdownText);
    }

    const rawHtml = window.marked.parse(String(markdownText ?? ''));
    return window.DOMPurify.sanitize(rawHtml);
}

export function wrapCodeBlock(pre) {
    if (!pre || pre.dataset.enhanced === 'true') return;

    const codeElement = pre.querySelector('code') || pre;
    if (!codeElement) return;

    pre.dataset.enhanced = 'true';

    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper group overflow-hidden rounded-xl border border-border bg-muted/30 text-foreground shadow-sm backdrop-blur my-3';

    const header = document.createElement('div');
    header.className = 'flex items-center justify-between border-b border-border/70 bg-muted/50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground';
    header.dataset.copyIgnore = 'true';

    const title = document.createElement('span');
    const languageMatch = (codeElement.className || '').match(/language-([\w-]+)/i);
    if (languageMatch && languageMatch[1]) {
        title.textContent = languageMatch[1].toUpperCase();
    } else {
        title.dataset.i18n = 'codeFallback';
        title.dataset.uppercase = 'true';
        title.textContent = t('codeFallback').toUpperCase();
    }
    header.appendChild(title);

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-2';

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'code-copy-btn inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1 text-[11px] font-medium tracking-wide text-foreground shadow-sm transition hover:bg-accent hover:text-accent-foreground focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring';
    copyButton.innerHTML = `${ICON_COPY_SVG}<span class="btn-label" data-i18n="copyButton">${escapeHtmlClient(t('copyButton'))}</span>`;

    copyButton.addEventListener('click', async () => {
        const originalText = codeElement.textContent || '';
        const ok = await copyTextToClipboard(originalText);
        flashCopyButton(copyButton, ok, 'copyButton');
        showToast(t(ok ? 'copySuccess' : 'copyFailure'), ok ? 'success' : 'error');
    });

    actions.appendChild(copyButton);
    header.appendChild(actions);

    const body = document.createElement('div');
    body.className = 'relative bg-background/80 transition-colors';

    pre.classList.add('m-0', 'max-h-[60vh]', 'overflow-auto', 'bg-transparent', 'p-4', 'text-sm', 'leading-6');

    const parent = pre.parentNode;
    if (parent) {
        wrapper.appendChild(header);
        parent.replaceChild(wrapper, pre);
        body.appendChild(pre);
        wrapper.appendChild(body);
    }
}

export function enhanceCodeBlocks(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('[data-markdown] pre, #markdown-preview pre').forEach(wrapCodeBlock);
}

export function enhanceRichBlocks(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;

    scope.querySelectorAll('[data-markdown] blockquote').forEach((bq) => {
        if (bq.dataset.enhanced === 'true') return;
        if (bq.parentElement?.closest('blockquote')) return;
        bq.dataset.enhanced = 'true';

        const wrapper = document.createElement('div');
        wrapper.className = 'quote-copy-wrapper';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'block-copy-btn';
        copyBtn.dataset.copyIgnore = 'true';
        copyBtn.dataset.i18nTitle = 'copyQuote';
        copyBtn.title = t('copyQuote');
        copyBtn.setAttribute('aria-label', t('copyQuote'));
        copyBtn.innerHTML = `${ICON_COPY_SVG}<span class="btn-label" data-i18n="copyButton">${escapeHtmlClient(t('copyButton'))}</span>`;

        copyBtn.addEventListener('click', async (event) => {
            event.stopPropagation();
            const text = extractCleanPlainText(bq);
            const ok = await copyTextToClipboard(text);
            flashCopyButton(copyBtn, ok, 'copyButton');
            showToast(t(ok ? 'copiedQuote' : 'copyFailure'), ok ? 'success' : 'error');
        });

        const parent = bq.parentNode;
        if (parent) {
            parent.replaceChild(wrapper, bq);
            wrapper.appendChild(bq);
            wrapper.appendChild(copyBtn);
        }
    });

    scope.querySelectorAll('[data-markdown] table').forEach((table) => {
        if (table.dataset.enhanced === 'true') return;
        if (table.parentElement?.closest('table')) return;
        table.dataset.enhanced = 'true';

        const wrapper = document.createElement('div');
        wrapper.className = 'table-copy-wrapper';

        const header = document.createElement('div');
        header.className = 'table-copy-header';
        header.dataset.copyIgnore = 'true';

        const title = document.createElement('span');
        title.dataset.i18n = 'tableLabel';
        title.textContent = t('tableLabel');

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'block-copy-btn';
        copyBtn.dataset.copyIgnore = 'true';
        copyBtn.dataset.i18nTitle = 'copyTable';
        copyBtn.title = t('copyTable');
        copyBtn.setAttribute('aria-label', t('copyTable'));
        copyBtn.innerHTML = `${ICON_COPY_SVG}<span class="btn-label" data-i18n="copyTable">${escapeHtmlClient(t('copyTable'))}</span>`;

        copyBtn.addEventListener('click', async (event) => {
            event.stopPropagation();
            const tsv = tableToTsv(table);
            const ok = await copyTextToClipboard(tsv);
            flashCopyButton(copyBtn, ok, 'copyTable');
            showToast(t(ok ? 'copiedTable' : 'copyFailure'), ok ? 'success' : 'error');
        });

        header.appendChild(title);
        header.appendChild(copyBtn);

        const scrollBox = document.createElement('div');
        scrollBox.className = 'table-scroll-container';

        const parent = table.parentNode;
        if (parent) {
            parent.replaceChild(wrapper, table);
            scrollBox.appendChild(table);
            wrapper.appendChild(header);
            wrapper.appendChild(scrollBox);
        }
    });
}

export function renderMarkdownElements(root = document, selector = '[data-markdown]') {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const blocks = scope.querySelectorAll(selector);

    blocks.forEach((element) => {
        const markdownText = element.getAttribute('data-markdown') || '';
        element.innerHTML = renderMarkdownHtml(markdownText);
    });

    if (window.hljs) {
        scope.querySelectorAll(`${selector} pre code`).forEach((block) => {
            if (block.dataset.highlighted !== 'yes') {
                window.hljs.highlightElement(block);
            }
        });
    }

    enhanceCodeBlocks(scope);
    enhanceRichBlocks(scope);
}

function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightTextNode(textNode, searchTerm) {
    const text = textNode.nodeValue;
    const regex = new RegExp(`(${escapeRegExp(searchTerm)})`, 'gi');
    if (!regex.test(text)) return;

    const fragment = document.createDocumentFragment();
    const parts = text.split(regex);
    parts.forEach((part) => {
        if (part.toLowerCase() === searchTerm.toLowerCase()) {
            const mark = document.createElement('mark');
            mark.className = 'search-highlight';
            mark.textContent = part;
            fragment.appendChild(mark);
        } else if (part) {
            fragment.appendChild(document.createTextNode(part));
        }
    });
    textNode.parentNode.replaceChild(fragment, textNode);
}

export function highlightElement(element, searchTerm) {
    if (!element || !searchTerm) return;
    const skipTags = new Set(['CODE', 'PRE', 'SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'BUTTON']);

    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            let parent = node.parentNode;
            while (parent && parent !== element) {
                if (
                    skipTags.has(parent.tagName) ||
                    parent.dataset?.copyIgnore === 'true' ||
                    (parent.getAttribute && parent.getAttribute('data-copy-ignore') === 'true')
                ) {
                    return NodeFilter.FILTER_REJECT;
                }
                parent = parent.parentNode;
            }
            return NodeFilter.FILTER_ACCEPT;
        }
    });

    const textNodes = [];
    while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
    }
    textNodes.forEach((node) => highlightTextNode(node, searchTerm));
}

export function applySearchHighlight(root = document) {
    const searchTerm = getSearchTerm();
    if (!searchTerm) return;
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.message-content').forEach((content) => {
        highlightElement(content, searchTerm);
    });
}

export function renderReplyMarkdown(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const replyContents = scope.querySelectorAll('.reply-content[data-markdown]');
    renderMarkdownElements(scope, '.reply-content[data-markdown]');

    const searchTerm = getSearchTerm();
    if (searchTerm) {
        replyContents.forEach((content) => highlightElement(content, searchTerm));
    }
}

export function initializeMarkdownRendering() {
    if (window.marked) {
        window.marked.setOptions({
            gfm: true,
            breaks: true
        });
    }
    renderMarkdownElements(document, '.message-content[data-markdown]');
    applySearchHighlight(document);
}

export function initializeMarkdownPreview() {
    const textarea = document.getElementById('message');
    const toolbarWrapper = document.getElementById('markdown-toolbar');
    if (!textarea || !toolbarWrapper) return;

    const tabs = document.createElement('div');
    tabs.className = 'flex border-b border-border mb-0';
    tabs.innerHTML = `
        <button type="button" class="tab-btn active px-4 py-1.5 text-xs font-medium border-b-2 border-primary text-primary" data-tab="edit" data-i18n="tabEdit">${escapeHtmlClient(t('tabEdit'))}</button>
        <button type="button" class="tab-btn px-4 py-1.5 text-xs font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground" data-tab="preview" data-i18n="tabPreview">${escapeHtmlClient(t('tabPreview'))}</button>
    `;

    const preview = document.createElement('div');
    preview.id = 'markdown-preview';
    preview.className = 'hidden prose prose-slate max-w-none text-sm dark:prose-invert min-h-[110px] p-4 border border-input rounded-b-lg bg-background';

    toolbarWrapper.parentNode.insertBefore(tabs, toolbarWrapper);
    textarea.parentNode.insertBefore(preview, textarea.nextSibling);

    const updatePreview = () => {
        const text = textarea.value || '';
        preview.innerHTML = renderMarkdownHtml(text);
        if (window.hljs) {
            preview.querySelectorAll('pre code').forEach((block) => window.hljs.highlightElement(block));
        }
        enhanceCodeBlocks(preview);
    };

    tabs.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const isEdit = btn.dataset.tab === 'edit';
            tabs.querySelectorAll('.tab-btn').forEach((b) => {
                b.classList.toggle('active', b === btn);
                b.classList.toggle('border-primary', b === btn);
                b.classList.toggle('text-primary', b === btn);
                b.classList.toggle('border-transparent', b !== btn);
                b.classList.toggle('text-muted-foreground', b !== btn);
            });
            toolbarWrapper.classList.toggle('hidden', !isEdit);
            textarea.classList.toggle('hidden', !isEdit);
            preview.classList.toggle('hidden', isEdit);
            if (!isEdit) updatePreview();
        });
    });

    textarea.addEventListener('input', () => {
        const previewTab = tabs.querySelector('[data-tab="preview"]');
        if (previewTab?.classList.contains('active')) {
            updatePreview();
        }
    });
}
