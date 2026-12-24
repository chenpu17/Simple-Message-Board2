// 剪贴板复制（兼容普通 HTTP 局域网与 HTTPS）与富文本纯文本提取

import { t } from './i18n.js';

export function execCommandCopy(text) {
    const value = String(text ?? '');
    const activeEl = document.activeElement;
    const selection = window.getSelection ? window.getSelection() : null;
    const savedRanges = [];

    if (selection && selection.rangeCount > 0) {
        for (let i = 0; i < selection.rangeCount; i++) {
            savedRanges.push(selection.getRangeAt(i).cloneRange());
        }
    }

    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.cssText = 'position:fixed;top:0;left:-9999px;width:1px;height:1px;padding:0;border:0;opacity:0;pointer-events:none;font-size:16px;';
    document.body.appendChild(textarea);

    let ok = false;
    try {
        if (typeof textarea.focus === 'function') {
            try {
                textarea.focus({ preventScroll: true });
            } catch (_) {
                textarea.focus();
            }
        }
        textarea.select();
        textarea.setSelectionRange(0, value.length);
        ok = Boolean(document.execCommand('copy'));
    } catch (_) {
        ok = false;
    } finally {
        document.body.removeChild(textarea);
        if (selection) {
            try {
                selection.removeAllRanges();
                savedRanges.forEach((range) => selection.addRange(range));
            } catch (_) {
                // ignore selection restore errors
            }
        }
        if (activeEl && activeEl !== document.body && typeof activeEl.focus === 'function') {
            try {
                activeEl.focus({ preventScroll: true });
            } catch (_) {
                // ignore focus restore errors
            }
        }
    }
    return ok;
}

export async function copyTextToClipboard(text) {
    const value = String(text ?? '');
    if (
        window.isSecureContext &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
    ) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch (_) {
            // fall back to execCommand
        }
    }
    return execCommandCopy(value);
}

export function flashCopyButton(button, success, defaultLabelKey) {
    if (!button) return;
    const labelEl = button.querySelector('.btn-label');
    if (button._copyResetTimer) {
        clearTimeout(button._copyResetTimer);
    }

    button.classList.remove('is-copied', 'is-copy-error');
    button.classList.add(success ? 'is-copied' : 'is-copy-error');
    if (labelEl) {
        labelEl.textContent = success ? t('copySuccess') : t('copyFailure');
    }

    button._copyResetTimer = setTimeout(() => {
        button.classList.remove('is-copied', 'is-copy-error');
        if (labelEl && defaultLabelKey) {
            labelEl.textContent = t(defaultLabelKey);
        }
        button._copyResetTimer = null;
    }, 1600);
}

export function tableToTsv(table) {
    if (!table) return '';
    const rows = Array.from(table.querySelectorAll('tr')).filter(
        (row) => row.closest('table') === table
    );
    const lines = rows.map((row) => {
        const cells = Array.from(row.children).filter(
            (cell) => cell.tagName === 'TH' || cell.tagName === 'TD'
        );
        return cells
            .map((cell) => (cell.textContent || '').replace(/\s+/g, ' ').trim())
            .join('\t');
    }).filter((line) => line.length > 0);
    return lines.join('\n');
}

export function serializeCleanNode(node, listDepth = 0) {
    if (!node) return '';
    if (node.nodeType === Node.TEXT_NODE) {
        return node.nodeValue || '';
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
    }
    if (
        node.dataset?.copyIgnore === 'true' ||
        node.getAttribute('data-copy-ignore') === 'true' ||
        node.tagName === 'SCRIPT' ||
        node.tagName === 'STYLE' ||
        node.tagName === 'BUTTON'
    ) {
        return '';
    }

    const tag = node.tagName;
    if (tag === 'BR') return '\n';
    if (tag === 'HR') return '\n---\n';
    if (tag === 'TABLE') {
        const tsv = tableToTsv(node);
        return tsv ? `\n${tsv}\n` : '';
    }
    if (tag === 'PRE') {
        const code = node.querySelector('code') || node;
        const text = (code.textContent || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
        return `\n${text}\n`;
    }
    if (tag === 'UL' || tag === 'OL') {
        const indent = '  '.repeat(listDepth);
        let idx = 0;
        const items = [];
        Array.from(node.children).forEach((child) => {
            if (child.tagName !== 'LI') return;
            idx += 1;
            const prefix = tag === 'OL' ? `${idx}. ` : '- ';
            const parts = [];
            Array.from(child.childNodes).forEach((sub) => {
                if (sub.nodeType === Node.ELEMENT_NODE && (sub.tagName === 'UL' || sub.tagName === 'OL')) {
                    const nested = serializeCleanNode(sub, listDepth + 1).trimEnd();
                    if (nested) parts.push(`\n${nested}`);
                } else {
                    parts.push(serializeCleanNode(sub, listDepth + 1));
                }
            });
            const body = parts.join('').replace(/^\n+|\n+$/g, '');
            items.push(indent + prefix + body);
        });
        return `\n${items.join('\n')}\n`;
    }

    const childText = Array.from(node.childNodes)
        .map((child) => serializeCleanNode(child, listDepth))
        .join('');

    const blockTags = new Set([
        'P', 'DIV', 'SECTION', 'ARTICLE', 'BLOCKQUOTE',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI'
    ]);
    if (blockTags.has(tag)) {
        return `\n${childText}\n`;
    }
    return childText;
}

export function extractCleanPlainText(element) {
    if (!element) return '';
    return serializeCleanNode(element, 0)
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
