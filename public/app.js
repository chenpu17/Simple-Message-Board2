const LANGUAGE_KEY = 'lang';
let currentLanguage = 'zh';
const HTML_PARAM_KEYS = new Set(['term']);

const LANGUAGE_OPTIONS = {
    zh: { label: '中文', locale: 'zh-CN' },
    en: { label: 'English', locale: 'en' }
};

const translations = {
    zh: {
        headerTitle: '简易留言板',
        headerSubtitle: function ({ max }) { return '支持 Markdown 留言，按 Ctrl + Enter 快速提交。最多保留 ' + max + ' 条。'; },
        statsTotal: function ({ total }) { return '共 ' + total + ' 条留言'; },
        statsMatches: function ({ total }) { return '共 ' + total + ' 条匹配'; },
        statsHistoryTotal: function ({ total }) { return '历史 ' + total + ' 条'; },
        dashboardLink: '数据看板',
        submitButton: '提交留言',
        toolbarHeading1: 'H1',
        toolbarHeading2: 'H2',
        toolbarBold: 'B',
        toolbarItalic: 'I',
        toolbarListUl: '• 列表',
        toolbarListOl: '1. 列表',
        toolbarInlineCode: '内联代码',
        toolbarCodeBlock: '代码块',
        toolbarQuote: '引用',
        toolbarLink: '链接',
        textareaPlaceholder: '试试使用 **Markdown** 语法，支持代码块、列表等格式。',
        tagsPlaceholder: '添加标签（用逗号或空格分隔）',
        searchTitle: '搜索留言',
        searchSubtitle: '支持模糊匹配并保留分页',
        searchButton: '搜索',
        searchClear: '清除',
        searchPlaceholder: '输入关键字',
        searchFilter: function ({ term }) { return '已筛选：' + term; },
        languageZh: '中文',
        languageEn: 'English',
        themeLight: '亮色',
        themeDark: '暗色',
        themeCyberpunk: '霓虹',
        paginationLabel: function ({ current, totalpages }) { return '第 ' + current + ' / ' + totalpages + ' 页'; },
        paginationPrev: '上一页',
        paginationNext: '下一页',
        emptyDefault: '还没有留言，快来留下第一条消息吧～',
        emptySearch: function ({ term }) { return '没有找到包含 "' + term + '" 的留言。'; },
        copyButton: '复制',
        copyTable: '复制表格',
        copyQuote: '复制引用',
        tableLabel: '表格',
        copySuccess: '已复制',
        copiedTable: '已复制表格 (TSV)',
        copiedQuote: '已复制引用',
        copyFailure: '复制失败',
        deleteButton: '删除',
        codeFallback: '代码',
        replyButton: '添加答复',
        replyPlaceholder: '输入答复内容...',
        replySubmit: '发送',
        replyCancel: '取消',
        confirmDeleteTitle: '确认删除',
        confirmDeleteMessage: '确定要删除这条留言吗？此操作无法撤销。',
        confirmDeleteReply: '确定要删除这条答复吗？',
        confirmYes: '确认删除',
        confirmNo: '取消',
        submitSuccess: '留言发布成功',
        timeJustNow: '刚刚',
        timeMinutesAgo: function ({ n }) { return n + ' 分钟前'; },
        timeHoursAgo: function ({ n }) { return n + ' 小时前'; },
        timeDaysAgo: function ({ n }) { return n + ' 天前'; },
        expandText: '展开全文',
        expandWithLines: function ({ lines }) { return '展开全文（约还有 ' + lines + ' 行）'; },
        collapseText: '收起',
        expandReply: '展开',
        collapseReply: '收起',
        repliesHeaderCount: function ({ n }) { return '回复 (' + n + ')'; },
        expandRepliesAll: '展开回复',
        collapseRepliesAll: '收起回复',
        tabEdit: '编辑',
        tabPreview: '预览',
        shareLink: '复制链接',
        shareCopied: '链接已复制',
        filterTags: '标签筛选',
        clearFilter: '清除筛选',
        // Dashboard translations
        dashboardTitle: '数据看板',
        dashboardSubtitle: '留言板运营数据统计与分析',
        dashboardBack: '返回首页',
        statTotalEver: '历史总留言',
        statCurrentMessages: '当前留言数',
        statTotalReplies: '总答复数',
        statAvgLength: '平均字数',
        chartDailyTrend: '每日留言趋势（最近30天）',
        chartHourlyDist: '活跃时段分布（24小时）',
        chartMessages: '留言数',
        chartReplies: '答复数',
        tagRankingTitle: '标签使用排行',
        tagRankingEmpty: '暂无标签数据',
        tagUsageCount: function ({ n }) { return n + ' 次'; },
        topMessagesTitle: '热门留言',
        topMessagesEmpty: '暂无热门留言',
        replyCountLabel: function ({ n }) { return n + ' 条答复'; }
    },
    en: {
        headerTitle: 'Simple Message Board',
        headerSubtitle: function ({ max }) { return 'Supports Markdown posts. Press Ctrl + Enter to submit. Keeps up to ' + max + ' entries.'; },
        statsTotal: function ({ total }) { return 'Total ' + total + ' messages'; },
        statsMatches: function ({ total }) { return total + ' result' + (total === 1 ? '' : 's') + ' found'; },
        statsHistoryTotal: function ({ total }) { return total + ' ever posted'; },
        dashboardLink: 'Dashboard',
        submitButton: 'Submit Message',
        toolbarHeading1: 'H1',
        toolbarHeading2: 'H2',
        toolbarBold: 'Bold',
        toolbarItalic: 'Italic',
        toolbarListUl: '• List',
        toolbarListOl: '1. List',
        toolbarInlineCode: 'Inline Code',
        toolbarCodeBlock: 'Code Block',
        toolbarQuote: 'Quote',
        toolbarLink: 'Link',
        textareaPlaceholder: 'Try **Markdown** syntax — code blocks, lists, etc.',
        tagsPlaceholder: 'Add tags (comma or space separated)',
        searchTitle: 'Search Messages',
        searchSubtitle: 'Supports fuzzy matching and keeps pagination',
        searchButton: 'Search',
        searchClear: 'Clear',
        searchPlaceholder: 'Enter keywords',
        searchFilter: function ({ term }) { return 'Filter: ' + term; },
        languageZh: 'Chinese',
        languageEn: 'English',
        themeLight: 'Light',
        themeDark: 'Dark',
        themeCyberpunk: 'Neon',
        paginationLabel: function ({ current, totalpages }) { return 'Page ' + current + ' / ' + totalpages; },
        paginationPrev: 'Previous',
        paginationNext: 'Next',
        emptyDefault: 'No messages yet — be the first!',
        emptySearch: function ({ term }) { return 'No messages found containing "' + term + '".'; },
        copyButton: 'Copy',
        copyTable: 'Copy Table',
        copyQuote: 'Copy Quote',
        tableLabel: 'Table',
        copySuccess: 'Copied',
        copiedTable: 'Copied table (TSV)',
        copiedQuote: 'Copied quote',
        copyFailure: 'Copy failed',
        deleteButton: 'Delete',
        codeFallback: 'Code',
        replyButton: 'Add Reply',
        replyPlaceholder: 'Enter your reply...',
        replySubmit: 'Send',
        replyCancel: 'Cancel',
        confirmDeleteTitle: 'Confirm Delete',
        confirmDeleteMessage: 'Are you sure you want to delete this message? This action cannot be undone.',
        confirmDeleteReply: 'Are you sure you want to delete this reply?',
        confirmYes: 'Delete',
        confirmNo: 'Cancel',
        submitSuccess: 'Message posted successfully',
        timeJustNow: 'just now',
        timeMinutesAgo: function ({ n }) { return n + ' min ago'; },
        timeHoursAgo: function ({ n }) { return n + ' hr ago'; },
        timeDaysAgo: function ({ n }) { return n + ' day' + (n === 1 ? '' : 's') + ' ago'; },
        expandText: 'Show more',
        expandWithLines: function ({ lines }) { return 'Show more (~' + lines + ' more lines)'; },
        collapseText: 'Show less',
        expandReply: 'Expand',
        collapseReply: 'Collapse',
        repliesHeaderCount: function ({ n }) { return 'Replies (' + n + ')'; },
        expandRepliesAll: 'Show replies',
        collapseRepliesAll: 'Hide replies',
        tabEdit: 'Edit',
        tabPreview: 'Preview',
        shareLink: 'Copy link',
        shareCopied: 'Link copied',
        filterTags: 'Filter by tag',
        clearFilter: 'Clear filter',
        // Dashboard translations
        dashboardTitle: 'Analytics Dashboard',
        dashboardSubtitle: 'Message board statistics and analytics',
        dashboardBack: 'Back to Home',
        statTotalEver: 'Total Ever',
        statCurrentMessages: 'Current Messages',
        statTotalReplies: 'Total Replies',
        statAvgLength: 'Avg. Length',
        chartDailyTrend: 'Daily Trend (Last 30 Days)',
        chartHourlyDist: 'Hourly Distribution (24h)',
        chartMessages: 'Messages',
        chartReplies: 'Replies',
        tagRankingTitle: 'Tag Ranking',
        tagRankingEmpty: 'No tag data available',
        tagUsageCount: function ({ n }) { return n + ' uses'; },
        topMessagesTitle: 'Top Messages',
        topMessagesEmpty: 'No popular messages yet',
        replyCountLabel: function ({ n }) { return n + ' repl' + (n === 1 ? 'y' : 'ies'); }
    }
};

function decodeEntities(value = '') {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = value;
    return textarea.value;
}

function getParams(el) {
    const params = {};
    for (const [name, raw] of Object.entries(el.dataset)) {
        if (name.startsWith('i18n')) {
            continue;
        }
        let value = raw;
        if (HTML_PARAM_KEYS.has(name)) {
            value = decodeEntities(value);
        }
        const numeric = Number(value);
        params[name] = Number.isFinite(numeric) && value !== '' ? numeric : value;
    }
    return params;
}

function t(key, vars = {}, lang = currentLanguage) {
    const dict = translations[lang] || translations.zh;
    const value = dict[key] ?? translations.zh[key];
    if (typeof value === 'function') {
        return value(vars);
    }
    return value !== undefined ? value : key;
}

function applyLanguage(mode) {
    currentLanguage = mode;
    const languageOption = LANGUAGE_OPTIONS[mode] || LANGUAGE_OPTIONS.zh;
    document.documentElement.setAttribute('lang', languageOption.locale);
    const themeMode = document.documentElement.classList.contains('cyberpunk')
        ? 'cyberpunk'
        : (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

    document.querySelectorAll('[data-i18n]').forEach((element) => {
        const key = element.dataset.i18n;
        if (!key) return;
        const params = getParams(element);
        let value = t(key, params, mode);
        if (element.dataset.uppercase === 'true' && typeof value === 'string') {
            value = value.toUpperCase();
        }
        // data-i18n should only be used on text-only elements
        // For complex structures with icons, wrap the text in a separate span with data-i18n
        element.textContent = value;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
        const key = element.dataset.i18nPlaceholder;
        if (!key) return;
        const params = getParams(element);
        element.setAttribute('placeholder', t(key, params, mode));
    });

    document.querySelectorAll('[data-i18n-title]').forEach((element) => {
        const key = element.dataset.i18nTitle;
        if (!key) return;
        const params = getParams(element);
        const value = t(key, params, mode);
        element.setAttribute('title', value);
        element.setAttribute('aria-label', value);
    });

    document.title = t('headerTitle', {}, mode);
    updateThemeToggle(themeMode);
    updateLanguageToggle(mode);
    refreshDynamicLabels();
}

function initializeLanguage() {
    const toggle = document.getElementById('language-toggle');
    let stored = null;
    try {
        stored = localStorage.getItem(LANGUAGE_KEY);
    } catch (error) {
        stored = null;
    }
    const initial = stored && LANGUAGE_OPTIONS[stored] ? stored : 'zh';
    applyLanguage(initial);
    if (stored !== initial) {
        persistLanguage(initial);
    }

    toggle?.addEventListener('click', () => {
        const next = currentLanguage === 'zh' ? 'en' : 'zh';
        persistLanguage(next);
        applyLanguage(next);
    });
}

function updateLanguageToggle(mode) {
    const toggle = document.getElementById('language-toggle');
    if (!toggle) return;
    const label = toggle.querySelector('.language-toggle-label');
    const option = LANGUAGE_OPTIONS[mode] || LANGUAGE_OPTIONS.zh;
    if (label) {
        label.textContent = option.label;
    }
}

function persistLanguage(value) {
    try {
        localStorage.setItem(LANGUAGE_KEY, value);
    } catch (error) {
        // ignore
    }
}

function initializeTheme() {
    const root = document.documentElement;
    const themeToggle = document.getElementById('theme-toggle');
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    let stored = null;
    try {
        stored = localStorage.getItem('theme');
    } catch (error) {
        stored = null;
    }

    const initial = ['light', 'dark', 'cyberpunk'].includes(stored)
        ? stored
        : (media && media.matches ? 'dark' : 'light');

    applyTheme(initial);

    themeToggle?.addEventListener('click', () => {
        let nextTheme = 'light';
        // Check specific classes
        const isCyberpunk = root.classList.contains('cyberpunk');
        const isDark = root.classList.contains('dark');
        // If "dark" is present but NOT "cyberpunk", then it's standard Dark Mode.
        const isStandardDark = isDark && !isCyberpunk;
        
        if (isCyberpunk) {
            nextTheme = 'light';
        } else if (isStandardDark) {
            nextTheme = 'cyberpunk';
        } else {
            // Default to dark (from light or unknown)
            nextTheme = 'dark';
        }
        persistTheme(nextTheme);
        applyTheme(nextTheme);
    });

    media?.addEventListener('change', (event) => {
        let saved = null;
        try {
            saved = localStorage.getItem('theme');
        } catch (error) {
            saved = null;
        }
        if (saved && ['light', 'dark', 'cyberpunk'].includes(saved)) return;
        applyTheme(event.matches ? 'dark' : 'light');
    });
}

function applyTheme(mode) {
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'cyberpunk');

    if (mode === 'cyberpunk') {
        root.classList.add('dark', 'cyberpunk');
    } else {
        root.classList.add(mode);
    }

    // 动态加载主题 CSS
    loadThemeCSS(mode);

    updateThemeToggle(mode);
}

function loadThemeCSS(theme) {
    const validThemes = ['light', 'dark', 'cyberpunk'];
    if (!validThemes.includes(theme)) {
        console.warn('Invalid theme:', theme);
        theme = 'light';
    }

    const themeId = 'theme-stylesheet';
    let link = document.getElementById(themeId);

    if (!link) {
        link = document.createElement('link');
        link.id = themeId;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    }

    link.onerror = () => console.error('Failed to load theme:', theme);
    link.href = `/static/themes/theme-${theme}.css`;
}

function updateThemeToggle(mode) {
    const button = document.getElementById('theme-toggle');
    if (!button) return;
    const icon = button.querySelector('span[aria-hidden="true"]');
    const label = button.querySelector('.theme-toggle-label');
    
    let iconText = '☀️';
    let labelKey = 'themeLight';

    if (mode === 'dark') {
        iconText = '🌙';
        labelKey = 'themeDark';
    } else if (mode === 'cyberpunk') {
        iconText = '🔮';
        labelKey = 'themeCyberpunk';
    }

    if (icon) {
        icon.textContent = iconText;
    }
    if (label) {
        label.textContent = t(labelKey);
    }
}

function persistTheme(value) {
    try {
        localStorage.setItem('theme', value);
    } catch (error) {
        // ignore storage errors
    }
}

function applyMarkdown(textarea, action) {
    if (!action) return;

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
    const tick = String.fromCharCode(96);
    const fence = tick.repeat(3);

    const selectAll = function () {
        innerStart = 0;
        innerEnd = replacement.length;
    };

    switch (action) {
        case 'heading-1': {
            const text = selected || '标题';
            replacement = '# ' + text;
            innerStart = 2;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'heading-2': {
            const text = selected || '小标题';
            replacement = '## ' + text;
            innerStart = 3;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'bold': {
            const text = selected || '文本';
            replacement = '**' + text + '**';
            innerStart = 2;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'italic': {
            const text = selected || '文本';
            replacement = '*' + text + '*';
            innerStart = 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'list-ul': {
            const source = selected || '列表项';
            const lines = source.split(/\r?\n/);
            replacement = lines.map((line) => '- ' + (line || '列表项')).join('\n');
            selectAll();
            break;
        }
        case 'list-ol': {
            const source = selected || '列表项';
            const lines = source.split(/\r?\n/);
            replacement = lines.map((line, index) => (index + 1) + '. ' + (line || '列表项')).join('\n');
            selectAll();
            break;
        }
        case 'code': {
            const text = selected || '代码';
            replacement = tick + text + tick;
            innerStart = 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'code-block': {
            const text = selected || '代码';
            replacement = fence + '\n' + text + '\n' + fence + '\n';
            innerStart = fence.length + 1;
            innerEnd = innerStart + text.length;
            break;
        }
        case 'quote': {
            const source = selected || '引用内容';
            const lines = source.split(/\r?\n/);
            replacement = lines.map((line) => '> ' + (line || '引用内容')).join('\n');
            selectAll();
            break;
        }
        case 'link': {
            const text = selected || '链接文本';
            replacement = '[' + text + '](https://example.com)';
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

function initializeMarkdownRendering() {
    if (window.marked) {
        marked.setOptions({
            gfm: true,
            breaks: true,
            smartypants: true,
            highlight: (code, language) => {
                if (window.hljs) {
                    if (language && hljs.getLanguage(language)) {
                        return hljs.highlight(code, { language }).value;
                    }
                    return hljs.highlightAuto(code).value;
                }
                return code;
            }
        });
    }

    renderMarkdownElements(document, '.message-content[data-markdown]');

    // 应用搜索高亮
    applySearchHighlight();
}

function renderMarkdownHtml(markdownText = '') {
    if (!window.marked) {
        return escapeHtmlClient(markdownText).replace(/\r?\n/g, '<br>');
    }

    const rawHtml = marked.parse(markdownText);
    return window.DOMPurify ? DOMPurify.sanitize(rawHtml) : rawHtml;
}

function renderMarkdownElements(root = document, selector = '[data-markdown]') {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const blocks = scope.querySelectorAll(selector);

    blocks.forEach((element) => {
        const markdownText = element.getAttribute('data-markdown') || '';
        element.innerHTML = renderMarkdownHtml(markdownText);
    });

    if (window.hljs) {
        const codeBlocks = scope.querySelectorAll(selector + ' pre code');
        codeBlocks.forEach((block) => {
            if (block.dataset.highlighted !== 'yes') {
                window.hljs.highlightElement(block);
            }
        });
    }

    enhanceCodeBlocks(scope);
    enhanceRichBlocks(scope);
}

const ICON_COPY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
const ICON_LINK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
const ICON_CHEVRON_SVG = '<svg class="collapsible-chevron" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const ICON_REPLIES_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>';

function execCommandCopy(text) {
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

async function copyTextToClipboard(text) {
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
            // Fall through to execCommand fallback
        }
    }
    return execCommandCopy(value);
}

function fallbackCopy(text, onComplete) {
    const ok = execCommandCopy(text);
    if (typeof onComplete === 'function') {
        onComplete(ok ? 'copySuccess' : 'copyFailure');
    }
    return ok;
}

function flashCopyButton(button, success, defaultLabelKey) {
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

function tableToTsv(table) {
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

function serializeCleanNode(node, listDepth = 0) {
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
    if (tag === 'BR') {
        return '\n';
    }
    if (tag === 'HR') {
        return '\n---\n';
    }
    if (tag === 'TABLE') {
        const tsv = tableToTsv(node);
        return tsv ? '\n' + tsv + '\n' : '';
    }
    if (tag === 'PRE') {
        const code = node.querySelector('code') || node;
        const text = (code.textContent || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
        return '\n' + text + '\n';
    }
    if (tag === 'UL' || tag === 'OL') {
        const indent = '  '.repeat(listDepth);
        let idx = 0;
        const items = [];
        Array.from(node.children).forEach((child) => {
            if (child.tagName !== 'LI') return;
            idx += 1;
            const prefix = tag === 'OL' ? idx + '. ' : '- ';
            const parts = [];
            Array.from(child.childNodes).forEach((sub) => {
                if (sub.nodeType === Node.ELEMENT_NODE && (sub.tagName === 'UL' || sub.tagName === 'OL')) {
                    const nested = serializeCleanNode(sub, listDepth + 1).trimEnd();
                    if (nested) parts.push('\n' + nested);
                } else {
                    parts.push(serializeCleanNode(sub, listDepth + 1));
                }
            });
            const body = parts.join('').replace(/^\n+|\n+$/g, '');
            items.push(indent + prefix + body);
        });
        return '\n' + items.join('\n') + '\n';
    }

    const childText = Array.from(node.childNodes)
        .map((child) => serializeCleanNode(child, listDepth))
        .join('');

    const blockTags = new Set([
        'P', 'DIV', 'SECTION', 'ARTICLE', 'BLOCKQUOTE',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI'
    ]);
    if (blockTags.has(tag)) {
        return '\n' + childText + '\n';
    }
    return childText;
}

function extractCleanPlainText(element) {
    if (!element) return '';
    return serializeCleanNode(element, 0)
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function wrapCodeBlock(pre) {
    if (pre.dataset.enhanced === 'true') {
        return;
    }

    const codeElement = pre.querySelector('code') || pre;
    if (!codeElement) {
        return;
    }

    pre.dataset.enhanced = 'true';

    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper group overflow-hidden rounded-xl border border-border bg-muted/30 text-foreground shadow-sm backdrop-blur';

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
    copyButton.innerHTML = ICON_COPY_SVG + '<span class="btn-label" data-i18n="copyButton">' + escapeHtmlClient(t('copyButton')) + '</span>';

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

function enhanceRichBlocks(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;

    // 为引用块添加复制按钮（跳过嵌套引用）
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
        copyBtn.innerHTML = ICON_COPY_SVG + '<span class="btn-label" data-i18n="copyButton">' + escapeHtmlClient(t('copyButton')) + '</span>';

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

    // 为表格添加 TSV 复制工具栏和横向滚动容器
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
        copyBtn.innerHTML = ICON_COPY_SVG + '<span class="btn-label" data-i18n="copyTable">' + escapeHtmlClient(t('copyTable')) + '</span>';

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

function createCopyActionButton(className, iconSvg, labelKey, titleKey) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.dataset.copyIgnore = 'true';
    btn.dataset.i18nTitle = titleKey || labelKey;
    const titleText = t(titleKey || labelKey);
    btn.title = titleText;
    btn.setAttribute('aria-label', titleText);
    btn.innerHTML = iconSvg + (labelKey ? '<span class="btn-label" data-i18n="' + labelKey + '">' + escapeHtmlClient(t(labelKey)) + '</span>' : '');
    return btn;
}

function enhanceMessageActions(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const items = [];
    if (scope.matches && scope.matches('li[data-message-id]')) {
        items.push(scope);
    }
    scope.querySelectorAll('li[data-message-id]').forEach((li) => items.push(li));

    items.forEach((li) => {
        if (li.dataset.actionsEnhanced === 'true') return;
        const contentEl = li.querySelector('.message-content');
        if (!contentEl) return;

        li.dataset.actionsEnhanced = 'true';
        if (!li.id && li.dataset.messageId) {
            li.id = 'msg-' + li.dataset.messageId;
        }

        const cardBody = contentEl.closest('.flex-1') || li;
        const timeEl = cardBody.querySelector('[data-timestamp]') || cardBody.querySelector('p');
        if (!timeEl) return;

        let headerRow = timeEl.parentElement;
        if (!headerRow || headerRow.classList.contains('flex-1')) {
            headerRow = document.createElement('div');
            headerRow.className = 'msg-header-row flex items-center gap-2 mb-2';
            timeEl.classList.remove('mb-2');
            timeEl.parentNode.insertBefore(headerRow, timeEl);
            headerRow.appendChild(timeEl);
        } else {
            headerRow.classList.add('msg-header-row');
        }

        const actions = document.createElement('div');
        actions.className = 'msg-actions';
        actions.dataset.copyIgnore = 'true';

        // 单一复制按钮：原样复制 data-markdown 源码，缺省时回退到纯文本
        const copyBtn = createCopyActionButton('msg-action-btn', ICON_COPY_SVG, 'copyButton', 'copyButton');
        copyBtn.dataset.action = 'copy-text';
        copyBtn.addEventListener('click', async () => {
            const rawMarkdown = contentEl.getAttribute('data-markdown');
            const text = rawMarkdown !== null && rawMarkdown !== ''
                ? rawMarkdown
                : extractCleanPlainText(contentEl);
            const ok = await copyTextToClipboard(text);
            flashCopyButton(copyBtn, ok, 'copyButton');
            showToast(t(ok ? 'copySuccess' : 'copyFailure'), ok ? 'success' : 'error');
        });
        actions.appendChild(copyBtn);

        // 分享锚点链接按钮（统一使用 HTTP 安全的 copyTextToClipboard）
        const shareBtn = createCopyActionButton('msg-action-btn', ICON_LINK_SVG, null, 'shareLink');
        shareBtn.dataset.action = 'share-link';
        shareBtn.addEventListener('click', async () => {
            const url = window.location.origin + window.location.pathname + '#msg-' + li.dataset.messageId;
            const ok = await copyTextToClipboard(url);
            flashCopyButton(shareBtn, ok, null);
            showToast(t(ok ? 'shareCopied' : 'copyFailure'), ok ? 'success' : 'error');
        });
        actions.appendChild(shareBtn);
        timeEl.dataset.shareAdded = 'true';

        headerRow.appendChild(actions);
    });
}

function enhanceReplyActions(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.reply-item').forEach((replyItem) => {
        if (replyItem.dataset.actionsEnhanced === 'true') return;
        const contentEl = replyItem.querySelector('.reply-content');
        if (!contentEl) return;

        replyItem.dataset.actionsEnhanced = 'true';

        const bodyCol = contentEl.closest('.flex-1') || contentEl.parentElement;
        const timeEl = bodyCol ? (bodyCol.querySelector('[data-timestamp]') || bodyCol.querySelector('p')) : null;
        if (!timeEl) return;

        let metaRow = timeEl.parentElement;
        if (!metaRow || !metaRow.classList.contains('reply-meta-row')) {
            metaRow = document.createElement('div');
            metaRow.className = 'reply-meta-row';
            timeEl.parentNode.insertBefore(metaRow, timeEl);
            metaRow.appendChild(timeEl);
        }

        const actions = document.createElement('div');
        actions.className = 'reply-actions';
        actions.dataset.copyIgnore = 'true';

        const copyBtn = createCopyActionButton('reply-action-btn', ICON_COPY_SVG, 'copyButton', 'copyButton');
        copyBtn.dataset.action = 'copy-reply';
        copyBtn.addEventListener('click', async () => {
            const rawMarkdown = contentEl.getAttribute('data-markdown');
            const text = rawMarkdown !== null && rawMarkdown !== ''
                ? rawMarkdown
                : extractCleanPlainText(contentEl);
            const ok = await copyTextToClipboard(text);
            flashCopyButton(copyBtn, ok, 'copyButton');
            showToast(t(ok ? 'copySuccess' : 'copyFailure'), ok ? 'success' : 'error');
        });
        actions.appendChild(copyBtn);

        metaRow.appendChild(actions);
    });
}

function showToast(message, type = 'default') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-lg shadow-black/10 transition-all duration-300 translate-y-8 opacity-0';
    
    // Icon based on type (hardcoded SVG is safe)
    if (type === 'success') {
        const iconSpan = document.createElement('span');
        iconSpan.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
        toast.appendChild(iconSpan);
    } else if (type === 'error') {
        const iconSpan = document.createElement('span');
        iconSpan.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>';
        toast.appendChild(iconSpan);
    }

    // Use textContent to prevent XSS
    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    container.appendChild(toast);

    // Trigger animation
    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-8', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('translate-y-4', 'opacity-0');
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 3000);
}

function enhanceCodeBlocks(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const blocks = scope.querySelectorAll('[data-markdown] pre, #markdown-preview pre');
    blocks.forEach(wrapCodeBlock);
}

function enhanceCodeBlockSingle(pre) {
    wrapCodeBlock(pre);
}

function initializeAutoRefresh() {
    const urlParams = new URLSearchParams(window.location.search);
    const currentPage = parseInt(urlParams.get('page'), 10) || 1;
    const searchQuery = urlParams.get('q') || '';
    const tagFilter = urlParams.get('tag') || '';

    // 禁用自动刷新：如果不在第一页，或有搜索/标签过滤
    if (currentPage !== 1 || searchQuery.trim() !== '' || tagFilter.trim() !== '') {
        return;
    }

    const messageList = document.querySelector('ul.space-y-4');
    if (!messageList) {
        return;
    }

    const existingMessages = messageList.querySelectorAll('li[data-message-id]');
    let latestId = 0;
    existingMessages.forEach((li) => {
        const id = parseInt(li.dataset.messageId, 10);
        if (!Number.isNaN(id) && id > latestId) {
            latestId = id;
        }
    });

    const POLL_INTERVAL = 5000;
    const pageSize = Number(document.body?.dataset.pageSize) || 20;

    const pollNewMessages = async () => {
        try {
            const response = await fetch('/api/messages?since_id=' + latestId + '&limit=' + pageSize);
            if (!response.ok) {
                return;
            }

            const payload = await response.json();
            const messages = Array.isArray(payload) ? payload : payload.messages;
            if (!Array.isArray(messages) || messages.length === 0) {
                return;
            }

            messages.forEach((msg) => {
                if (msg.id > latestId) {
                    latestId = msg.id;
                }
                insertNewMessage(msg, messageList, pageSize);
            });

            updateStatsCounter(messages.length);
        } catch (error) {
            console.error('Failed to poll new messages:', error);
        }
    };

    setInterval(pollNewMessages, POLL_INTERVAL);
}

function renderReplyItemClient(reply, messageId, currentPage, searchTerm, tagFilter, pageSize = Number(document.body?.dataset.pageSize) || 20) {
    const safeMarkdown = escapeAttributeClient(reply.content);
    const fallbackHtml = escapeHtmlClient(reply.content);
    const displayTime = formatDisplayTimeClient(reply.created_at);
    const safeTimestamp = escapeAttributeClient(reply.created_at || '');
    const searchHidden = searchTerm ? '<input type="hidden" name="q" value="' + escapeAttributeClient(searchTerm) + '">' : '';
    const tagHidden = tagFilter ? '<input type="hidden" name="tag" value="' + escapeAttributeClient(tagFilter) + '">' : '';
    const pageSizeHidden = '<input type="hidden" name="page_size" value="' + pageSize + '">';

    return '<div class="reply-item group/item flex gap-3 py-3 first:pt-0 last:pb-0" data-reply-id="' + reply.id + '">' +
        '<div class="flex-shrink-0 mt-1">' +
        '<div class="w-6 h-6 rounded-full bg-muted flex items-center justify-center">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted-foreground"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>' +
        '</div>' +
        '</div>' +
        '<div class="flex-1 min-w-0">' +
        '<p class="text-[10px] font-medium text-muted-foreground mb-1" data-timestamp="' + safeTimestamp + '">' + displayTime + '</p>' +
        '<div class="reply-content prose prose-slate max-w-none text-xs dark:prose-invert" data-markdown="' + safeMarkdown + '">' + fallbackHtml + '</div>' +
        '</div>' +
        '<form action="/delete-reply" method="post" class="flex-shrink-0 self-start opacity-0 group-hover/item:opacity-100 transition-opacity">' +
        '<input type="hidden" name="id" value="' + reply.id + '">' +
        '<input type="hidden" name="page" value="' + currentPage + '">' +
        pageSizeHidden +
        searchHidden +
        tagHidden +
        '<button type="submit" class="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition" data-i18n-title="deleteButton">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>' +
        '</button>' +
        '</form>' +
        '</div>';
}

function renderRepliesSectionClient(replies = [], messageId, currentPage, searchTerm, tagFilter, pageSize = Number(document.body?.dataset.pageSize) || 20) {
    const repliesHtml = replies.length > 0
        ? '<div class="replies-list divide-y divide-border/50">' +
        replies.map((reply) => renderReplyItemClient(reply, messageId, currentPage, searchTerm, tagFilter, pageSize)).join('') +
        '</div>'
        : '';

    const replyCount = replies.length > 0 ? '<span class="text-[10px] text-muted-foreground/70">(' + replies.length + ')</span>' : '';
    const searchHidden = searchTerm ? '<input type="hidden" name="q" value="' + escapeAttributeClient(searchTerm) + '">' : '';
    const tagHidden = tagFilter ? '<input type="hidden" name="tag" value="' + escapeAttributeClient(tagFilter) + '">' : '';
    const pageSizeHidden = '<input type="hidden" name="page_size" value="' + pageSize + '">';

    return '<div class="replies-section border-t border-border/50 mx-5 px-0 pb-5 pt-4">' +
        repliesHtml +
        '<div class="reply-form-container ' + (replies.length > 0 ? 'mt-3' : '') + '">' +
        '<button type="button" class="reply-toggle-btn inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition" data-message-id="' + messageId + '">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>' +
        '<span data-i18n="replyButton">' + t('replyButton') + '</span>' +
        replyCount +
        '</button>' +
        '<form action="/reply" method="post" class="reply-form hidden mt-3" data-message-id="' + messageId + '">' +
        '<input type="hidden" name="message_id" value="' + messageId + '">' +
        '<input type="hidden" name="page" value="' + currentPage + '">' +
        pageSizeHidden +
        searchHidden +
        tagHidden +
        '<div class="flex gap-2">' +
        '<textarea name="content" rows="2" required placeholder="' + t('replyPlaceholder') + '" class="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-xs leading-5 text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none" data-i18n-placeholder="replyPlaceholder"></textarea>' +
        '<div class="flex flex-col gap-1">' +
        '<button type="submit" class="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow transition hover:bg-primary/90">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>' +
        '</button>' +
        '<button type="button" class="reply-cancel-btn inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-muted-foreground shadow-sm transition hover:bg-accent hover:text-accent-foreground">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>' +
        '</button>' +
        '</div>' +
        '</div>' +
        '</form>' +
        '</div>' +
        '</div>';
}

function trimMessageList(listElement, pageSize) {
    const maxItems = Number(pageSize) || Number(document.body?.dataset.pageSize) || 20;
    const items = listElement.querySelectorAll('li[data-message-id]');
    if (items.length <= maxItems) {
        return;
    }
    const toRemove = Array.from(items).slice(maxItems);
    toRemove.forEach((item) => item.remove());
}

function insertNewMessage(message, listElement, pageSize = Number(document.body?.dataset.pageSize) || 20) {
    const existingItem = listElement.querySelector('li[data-message-id="' + message.id + '"]');
    if (existingItem) {
        return;
    }

    const emptyPlaceholder = listElement.querySelector('li[data-i18n="emptyDefault"]');
    if (emptyPlaceholder) {
        emptyPlaceholder.remove();
    }

    const safeMarkdown = escapeAttributeClient(message.content);
    const fallbackHtml = escapeHtmlClient(message.content);
    const displayTime = formatDisplayTimeClient(message.created_at);

    const urlParams = new URLSearchParams(window.location.search);
    const currentPage = parseInt(urlParams.get('page'), 10) || 1;
    const searchTerm = getSearchTerm();
    const tagFilter = urlParams.get('tag') || document.body?.dataset.tagFilter || '';
    const searchHidden = searchTerm ? '<input type="hidden" name="q" value="' + escapeAttributeClient(searchTerm) + '">' : '';
    const tagHidden = tagFilter ? '<input type="hidden" name="tag" value="' + escapeAttributeClient(tagFilter) + '">' : '';

    // 渲染标签
    let tagsHtml = '';
    if (message.tags && message.tags.length > 0) {
        tagsHtml = '<div class="message-tags flex flex-wrap gap-2 mt-4" data-all-tags=\'' + escapeAttributeClient(JSON.stringify(message.tags)) + '\'>';
        message.tags.forEach(function(tag) {
            tagsHtml += '<a href="/?tag=' + tag.id + '" ' +
                'class="tag-item group inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-all hover:brightness-105 hover:shadow-sm active:scale-95" ' +
                'style="background-color: ' + tag.color + '15; color: ' + tag.color + ';" ' +
                'data-usage-count="' + (tag.usage_count || 0) + '">' +
                '<span class="opacity-40 transition-opacity group-hover:opacity-60">#</span>' +
                escapeHtmlClient(tag.name) +
                '</a>';
        });
        tagsHtml += '</div>';
    }

    const repliesSection = renderRepliesSectionClient(
        Array.isArray(message.replies) ? message.replies : [],
        message.id,
        currentPage,
        searchTerm,
        tagFilter,
        pageSize
    );

    const safeTimestamp = escapeAttributeClient(message.created_at || '');
    const pageSizeHidden = '<input type="hidden" name="page_size" value="' + pageSize + '">';

    const li = document.createElement('li');
    li.id = 'msg-' + message.id;
    li.className = 'message-item group/reply rounded-xl border border-border bg-card text-card-foreground shadow-sm transition hover:-translate-y-[1px] hover:shadow-md';
    li.dataset.messageId = message.id;
    li.style.animation = 'slideIn 0.35s ease-out';

    li.innerHTML = '<div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">' +
        '<div class="flex-1 min-w-0">' +
        '<div class="msg-header-row flex items-center gap-2 mb-2">' +
        '<p class="text-xs font-medium text-muted-foreground/60" data-timestamp="' + safeTimestamp + '">' + displayTime + '</p>' +
        '</div>' +
        '<div class="message-content prose prose-slate max-w-none text-sm dark:prose-invert" data-markdown="' + safeMarkdown + '">' + fallbackHtml + '</div>' +
        tagsHtml +
        '</div>' +
        '<form action="/delete" method="post" class="flex shrink-0 items-center justify-end sm:self-start">' +
        '<input type="hidden" name="id" value="' + message.id + '">' +
        '<input type="hidden" name="page" value="' + currentPage + '">' +
        pageSizeHidden +
        searchHidden +
        tagHidden +
        '<button type="submit" class="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-destructive/40 bg-destructive/10 px-3 text-xs font-medium text-destructive shadow-sm transition hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-i18n-title="deleteButton">' +
        '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mr-1.5"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>' +
        '<span data-i18n="deleteButton">' + t('deleteButton') + '</span>' +
        '</button>' +
        '</form>' +
        '</div>' +
        repliesSection;

    listElement.insertBefore(li, listElement.firstChild);

    renderMarkdownElements(li, '.message-content[data-markdown]');

    // 应用响应式标签显示
    const tagsContainer = li.querySelector('.message-tags');
    if (tagsContainer) {
        applyResponsiveTags(tagsContainer);
    }

    initializeReplyForms(li);
    enhanceMessageActions(li);
    enhanceReplyActions(li);
    updateRelativeTimes(li);
    initializeCollapsibleContent(li);
    initializeReplyCompression(li);
    trimMessageList(listElement, pageSize);
}

function escapeAttributeClient(value = '') {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '&#10;');
}

function escapeHtmlClient(value = '') {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '<br>');
}

function formatDisplayTimeClient(isoString) {
    const date = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(date.getTime())) {
        return new Date().toLocaleString('zh-CN', { hour12: false });
    }
    return date.toLocaleString('zh-CN', { hour12: false });
}

function updateStatsCounter(increment) {
    const statsElement = document.querySelector('[data-i18n="statsTotal"]');
    if (statsElement) {
        const currentTotal = parseInt(statsElement.dataset.total, 10) || 0;
        const newTotal = currentTotal + increment;
        statsElement.dataset.total = newTotal;
        statsElement.textContent = t('statsTotal', { total: newTotal });
    }
}

/**
 * 根据屏幕宽度计算可显示的标签数量
 */
function calculateMaxVisibleTags() {
    const width = window.innerWidth;
    if (width < 640) {
        // Mobile: 窄屏最多显示 5 个标签
        return 5;
    } else if (width < 1024) {
        // Tablet: 中等屏幕最多显示 8 个标签
        return 8;
    } else if (width < 1536) {
        // Desktop: 大屏最多显示 12 个标签
        return 12;
    } else {
        // Large Desktop: 超大屏最多显示 15 个标签
        return 15;
    }
}

/**
 * 响应式显示标签 - 根据容器实际宽度和标签实际宽度动态计算
 */
function applyResponsiveTags(container) {
    const tagItems = container.querySelectorAll('.tag-item');

    if (tagItems.length === 0) {
        return;
    }

    // 获取容器可用宽度
    const containerWidth = container.offsetWidth;
    if (containerWidth === 0) {
        // 容器未渲染，稍后重试
        return;
    }

    // 计算每个标签的宽度（包括margin）
    let totalWidth = 0;
    let maxVisible = 0;
    const gap = 8; // gap-2 = 8px
    const moreButtonWidth = 60; // "+N" 按钮的预估宽度

    // 遍历标签，累加宽度直到超出容器
    for (let i = 0; i < tagItems.length; i++) {
        const tag = tagItems[i];
        const tagWidth = tag.offsetWidth || tag.getBoundingClientRect().width;

        // 检查是否是最后几个标签，如果是则需要预留"更多"按钮的空间
        const needMoreButton = (i < tagItems.length - 1);
        const requiredWidth = totalWidth + tagWidth + (needMoreButton ? moreButtonWidth + gap : 0);

        if (requiredWidth > containerWidth) {
            // 超出容器宽度，停止计数
            break;
        }

        totalWidth += tagWidth + gap;
        maxVisible = i + 1;
    }

    // 如果所有标签都能显示，则全部显示
    if (maxVisible >= tagItems.length) {
        tagItems.forEach(tag => tag.style.display = '');
        const moreBtn = container.querySelector('.tag-more-btn');
        if (moreBtn) {
            moreBtn.remove();
        }
        container.dataset.expanded = 'false';
        return;
    }

    // 确保至少显示1个标签
    maxVisible = Math.max(1, maxVisible);

    // 根据是否展开来显示/隐藏标签
    const isExpanded = container.dataset.expanded === 'true';

    tagItems.forEach((tag, index) => {
        if (isExpanded || index < maxVisible) {
            tag.style.display = '';
        } else {
            tag.style.display = 'none';
        }
    });

    // 添加或更新"更多"按钮
    let moreBtn = container.querySelector('.tag-more-btn');
    const hiddenCount = tagItems.length - maxVisible;

    if (!moreBtn) {
        moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'tag-more-btn inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-all bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground';

        // 点击展开/收起
        moreBtn.addEventListener('click', function() {
            const expanded = container.dataset.expanded === 'true';
            if (expanded) {
                // 收起
                tagItems.forEach((tag, index) => {
                    if (index >= maxVisible) {
                        tag.style.display = 'none';
                    }
                });
                container.dataset.expanded = 'false';
                this.innerHTML = '<span>+' + hiddenCount + '</span>';
            } else {
                // 展开
                tagItems.forEach(tag => tag.style.display = '');
                container.dataset.expanded = 'true';
                this.innerHTML = '<span>−</span>';
            }
        });

        container.appendChild(moreBtn);
    }

    // 更新按钮文本
    if (isExpanded) {
        moreBtn.innerHTML = '<span>−</span>';
        moreBtn.style.display = '';
    } else {
        moreBtn.innerHTML = '<span>+' + hiddenCount + '</span>';
        moreBtn.style.display = '';
    }
}

/**
 * 初始化所有留言的响应式标签显示
 */
function initializeResponsiveTags() {
    const tagContainers = document.querySelectorAll('.message-tags');
    tagContainers.forEach(container => {
        applyResponsiveTags(container);
    });
}

// 窗口大小变化时重新计算
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        initializeResponsiveTags();
        remeasureAllCollapsible();
    }, 200);
});

/**
 * 获取当前搜索词
 */
function getSearchTerm() {
    const body = document.body;
    const term = body.dataset.searchTerm || '';
    // 解码 HTML 实体
    const textarea = document.createElement('textarea');
    textarea.innerHTML = term;
    return textarea.value.trim();
}

/**
 * 转义正则表达式特殊字符
 */
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 高亮文本节点中的搜索词
 */
function highlightTextNode(textNode, searchTerm) {
    const text = textNode.nodeValue;
    const regex = new RegExp('(' + escapeRegExp(searchTerm) + ')', 'gi');

    if (!regex.test(text)) {
        return;
    }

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

/**
 * 递归遍历 DOM 节点，对文本节点应用高亮
 * 跳过 code, pre, script, style 等标签
 */
function highlightElement(element, searchTerm) {
    const skipTags = new Set(['CODE', 'PRE', 'SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);

    const walker = document.createTreeWalker(
        element,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode: function(node) {
                // 跳过空白文本节点
                if (!node.nodeValue.trim()) {
                    return NodeFilter.FILTER_REJECT;
                }
                // 检查父节点是否在跳过列表中
                let parent = node.parentNode;
                while (parent && parent !== element) {
                    if (skipTags.has(parent.tagName)) {
                        return NodeFilter.FILTER_REJECT;
                    }
                    parent = parent.parentNode;
                }
                return NodeFilter.FILTER_ACCEPT;
            }
        }
    );

    // 收集所有需要处理的文本节点（避免在遍历时修改 DOM）
    const textNodes = [];
    while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
    }

    // 对每个文本节点应用高亮
    textNodes.forEach((node) => {
        highlightTextNode(node, searchTerm);
    });
}

/**
 * 应用搜索高亮到所有留言内容
 */
function applySearchHighlight() {
    const searchTerm = getSearchTerm();
    if (!searchTerm) {
        return;
    }

    const messageContents = document.querySelectorAll('.message-content');
    messageContents.forEach((content) => {
        highlightElement(content, searchTerm);
    });
}

/**
 * 初始化答复功能
 */
function initializeReplyForms(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;

    // 答复按钮点击显示/隐藏表单
    scope.querySelectorAll('.reply-toggle-btn').forEach((btn) => {
        if (btn.dataset.replyToggleBound === 'true') {
            return;
        }
        btn.dataset.replyToggleBound = 'true';
        btn.addEventListener('click', () => {
            const messageId = btn.dataset.messageId;
            const container = btn.closest('li[data-message-id]') || document;
            const form = container.querySelector(`.reply-form[data-message-id="${messageId}"]`);
            if (form) {
                const isHidden = form.classList.contains('hidden');
                form.classList.toggle('hidden', !isHidden);
                if (isHidden) {
                    const textarea = form.querySelector('textarea');
                    if (textarea) {
                        textarea.focus();
                    }
                }
            }
        });
    });

    // 取消按钮点击隐藏表单
    scope.querySelectorAll('.reply-cancel-btn').forEach((btn) => {
        if (btn.dataset.replyCancelBound === 'true') {
            return;
        }
        btn.dataset.replyCancelBound = 'true';
        btn.addEventListener('click', () => {
            const form = btn.closest('.reply-form');
            if (form) {
                form.classList.add('hidden');
                const textarea = form.querySelector('textarea');
                if (textarea) {
                    textarea.value = '';
                }
            }
        });
    });

    // 答复表单 Ctrl+Enter 提交
    scope.querySelectorAll('.reply-form textarea').forEach((textarea) => {
        if (textarea.dataset.replyKeydownBound === 'true') {
            return;
        }
        textarea.dataset.replyKeydownBound = 'true';
        textarea.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && event.ctrlKey) {
                event.preventDefault();
                textarea.form?.submit();
            }
        });
    });

    // 对答复内容应用 Markdown 渲染
    renderReplyMarkdown(scope);
}

/**
 * 渲染答复内容的 Markdown
 */
function renderReplyMarkdown(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    const replyContents = scope.querySelectorAll('.reply-content[data-markdown]');
    renderMarkdownElements(scope, '.reply-content[data-markdown]');

    // 应用搜索高亮到答复内容
    const searchTerm = getSearchTerm();
    if (searchTerm) {
        replyContents.forEach((content) => {
            highlightElement(content, searchTerm);
        });
    }
}

/**
 * 创建确认对话框 DOM 结构
 */
function createConfirmDialog() {
    if (document.getElementById('confirm-dialog')) {
        return;
    }

    const dialog = document.createElement('div');
    dialog.id = 'confirm-dialog';
    dialog.className = 'fixed inset-0 z-50 hidden';
    dialog.innerHTML = `
        <div class="confirm-backdrop fixed inset-0 bg-black/50 backdrop-blur-sm"></div>
        <div class="confirm-content fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 class="confirm-title text-lg font-semibold text-foreground mb-2"></h3>
            <p class="confirm-message text-sm text-muted-foreground mb-6"></p>
            <div class="flex justify-end gap-3">
                <button type="button" class="confirm-no inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium transition hover:bg-accent hover:text-accent-foreground"></button>
                <button type="button" class="confirm-yes inline-flex h-10 items-center justify-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground transition hover:bg-destructive/90"></button>
            </div>
        </div>
    `;
    document.body.appendChild(dialog);
}

/**
 * 显示确认对话框
 */
function showConfirmDialog(title, message, onConfirm) {
    createConfirmDialog();
    const dialog = document.getElementById('confirm-dialog');
    const titleEl = dialog.querySelector('.confirm-title');
    const messageEl = dialog.querySelector('.confirm-message');
    const yesBtn = dialog.querySelector('.confirm-yes');
    const noBtn = dialog.querySelector('.confirm-no');
    const backdrop = dialog.querySelector('.confirm-backdrop');

    titleEl.textContent = title;
    messageEl.textContent = message;
    yesBtn.textContent = t('confirmYes');
    noBtn.textContent = t('confirmNo');

    dialog.classList.remove('hidden');

    const close = () => {
        dialog.classList.add('hidden');
        document.removeEventListener('keydown', handleKeydown);
        backdrop.onclick = null;
        noBtn.onclick = null;
        yesBtn.onclick = null;
    };

    const handleKeydown = (e) => {
        if (e.key === 'Escape') close();
        // Only trigger on Enter if confirm button is focused
        if (e.key === 'Enter' && document.activeElement === yesBtn) {
            onConfirm();
            close();
        }
    };

    document.addEventListener('keydown', handleKeydown);
    backdrop.onclick = close;
    noBtn.onclick = close;
    yesBtn.onclick = () => { onConfirm(); close(); };
    yesBtn.focus();
}

/**
 * 初始化删除确认功能
 */
function initializeDeleteConfirm() {
    document.addEventListener('submit', (e) => {
        const form = e.target;
        if (form.action?.includes('/delete-reply')) {
            e.preventDefault();
            showConfirmDialog(
                t('confirmDeleteTitle'),
                t('confirmDeleteReply'),
                () => form.submit()
            );
        } else if (form.action?.includes('/delete')) {
            e.preventDefault();
            showConfirmDialog(
                t('confirmDeleteTitle'),
                t('confirmDeleteMessage'),
                () => form.submit()
            );
        }
    });
}

/**
 * 检测并显示提交成功提示
 */
function checkSubmitSuccess() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('submitted') === '1') {
        showToast(t('submitSuccess'), 'success');
        params.delete('submitted');
        const newUrl = params.toString()
            ? window.location.pathname + '?' + params.toString()
            : window.location.pathname;
        window.history.replaceState({}, '', newUrl);
    }
}

/**
 * 格式化相对时间
 */
function formatRelativeTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
        return isoString;
    }

    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);

    if (diffMs < 0 || diffMin < 1) return t('timeJustNow');
    if (diffMin < 60) return t('timeMinutesAgo', { n: diffMin });
    if (diffHr < 24) return t('timeHoursAgo', { n: diffHr });
    if (diffDay < 7) return t('timeDaysAgo', { n: diffDay });

    return date.toLocaleString(currentLanguage === 'en' ? 'en' : 'zh-CN', { hour12: false });
}

/**
 * 更新所有相对时间显示
 */
function updateRelativeTimes(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('[data-timestamp]').forEach((el) => {
        const iso = el.dataset.timestamp;
        if (iso) {
            el.textContent = formatRelativeTime(iso);
            el.title = new Date(iso).toLocaleString('zh-CN', { hour12: false });
        }
    });
}

/**
 * 初始化相对时间显示（含自动更新）
 */
let relativeTimeInterval = null;
function initializeRelativeTime() {
    updateRelativeTimes();
    // Clear existing interval if any
    if (relativeTimeInterval) clearInterval(relativeTimeInterval);
    // Auto-update every minute
    relativeTimeInterval = setInterval(updateRelativeTimes, 60000);
}

const MESSAGE_COLLAPSE_CONFIG = {
    threshold: 300,
    collapsedHeight: 220,
    expandedHeight: 420,
    scrollClass: 'message-scrollable',
    btnModifier: '',
    isReply: false
};

const REPLY_COLLAPSE_CONFIG = {
    threshold: 180,
    collapsedHeight: 120,
    expandedHeight: 280,
    scrollClass: 'reply-scrollable',
    btnModifier: 'collapsible-btn--reply',
    isReply: true
};

function getHiddenLineEstimate(content, collapsedHeight) {
    const lineHeight = parseFloat(window.getComputedStyle(content).lineHeight) || 24;
    const hiddenPx = Math.max(0, content.scrollHeight - collapsedHeight);
    return Math.max(1, Math.round(hiddenPx / lineHeight));
}

function updateCollapseButtonLabel(content, btn, cfg) {
    if (!btn) return;
    const expanded = content.dataset.expanded === 'true';
    const labelEl = btn.querySelector('.collapsible-label');
    let text;
    if (cfg.isReply) {
        text = expanded ? t('collapseReply') : t('expandReply');
    } else if (expanded) {
        text = t('collapseText');
    } else {
        const hiddenLines = Number(content.dataset.hiddenLines) || getHiddenLineEstimate(content, cfg.collapsedHeight);
        text = hiddenLines > 0 ? t('expandWithLines', { lines: hiddenLines }) : t('expandText');
    }
    if (labelEl) {
        labelEl.textContent = text;
    } else {
        btn.textContent = text;
    }
    btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function applyCollapseState(content, btn, cfg, expanded) {
    if (expanded) {
        content.style.maxHeight = cfg.expandedHeight + 'px';
        content.style.overflowY = 'auto';
        content.dataset.expanded = 'true';
        content.classList.remove('is-collapsed');
        content.classList.add('is-expanded');
    } else {
        content.scrollTop = 0;
        content.style.maxHeight = cfg.collapsedHeight + 'px';
        content.style.overflowY = 'hidden';
        content.dataset.expanded = 'false';
        content.classList.remove('is-expanded');
        content.classList.add('is-collapsed');
    }
    updateCollapseButtonLabel(content, btn, cfg);
}

function findBelowFoldSearchMatch(content, collapsedHeight) {
    const marks = content.querySelectorAll('mark.search-highlight');
    if (marks.length === 0) return null;
    const containerRect = content.getBoundingClientRect();
    for (const mark of marks) {
        const offsetTop = mark.getBoundingClientRect().top - containerRect.top + content.scrollTop;
        if (offsetTop >= collapsedHeight - 24) {
            return { mark, offsetTop };
        }
    }
    return null;
}

function setupCollapsibleBox(content, cfg) {
    // 跳过隐藏元素（如被折叠的较早回复），待其显示后再测量
    if (content.offsetParent === null) {
        return;
    }

    const fullHeight = content.scrollHeight;
    const existingWrapper = content.closest('.collapsible-wrapper');
    const existingControls = existingWrapper ? existingWrapper.querySelector(':scope > .collapsible-controls') : null;
    const existingBtn = existingControls ? existingControls.querySelector('.collapsible-btn') : null;

    // 高度未超出迟滞阈值时，确保完整显示且不显示折叠按钮
    if (fullHeight <= cfg.threshold) {
        content.dataset.originalHeight = String(fullHeight);
        content.dataset.hiddenLines = '0';
        content.style.maxHeight = '';
        content.style.overflowY = '';
        content.classList.remove('is-collapsed', 'is-expanded');
        if (existingControls) {
            existingControls.classList.add('hidden');
        }
        return;
    }

    content.dataset.collapsible = 'true';
    content.dataset.collapseKind = cfg.isReply ? 'reply' : 'message';
    content.dataset.originalHeight = String(fullHeight);
    content.dataset.hiddenLines = String(getHiddenLineEstimate(content, cfg.collapsedHeight));
    content.classList.add('relative', cfg.scrollClass);

    let wrapper = existingWrapper;
    let controls = existingControls;
    let btn = existingBtn;

    if (!wrapper) {
        wrapper = document.createElement('div');
        wrapper.className = 'collapsible-wrapper relative';

        controls = document.createElement('div');
        controls.className = 'collapsible-controls';
        controls.dataset.copyIgnore = 'true';

        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = ('collapsible-btn ' + cfg.btnModifier).trim();
        btn.innerHTML = '<span class="collapsible-label"></span>' + ICON_CHEVRON_SVG;

        controls.appendChild(btn);
        content.parentNode.insertBefore(wrapper, content);
        wrapper.appendChild(content);
        wrapper.appendChild(controls);

        btn.addEventListener('click', () => {
            content.dataset.userToggled = 'true';
            const nextExpanded = content.dataset.expanded !== 'true';
            applyCollapseState(content, btn, cfg, nextExpanded);
        });
    } else if (controls) {
        controls.classList.remove('hidden');
    }

    // 异步图片加载完成后重新测量高度
    content.querySelectorAll('img').forEach((img) => {
        if (img.dataset.collapseLoadBound === 'true') return;
        img.dataset.collapseLoadBound = 'true';
        if (!img.complete) {
            img.addEventListener('load', () => setupCollapsibleBox(content, cfg), { once: true });
        }
    });

    if (content.dataset.userToggled === 'true') {
        updateCollapseButtonLabel(content, btn, cfg);
        return;
    }

    // 如果搜索高亮位于折叠线以下，自动展开并滚到首个匹配处
    const matchInfo = findBelowFoldSearchMatch(content, cfg.collapsedHeight);
    if (matchInfo) {
        applyCollapseState(content, btn, cfg, true);
        content.scrollTop = Math.max(0, matchInfo.offsetTop - 60);
    } else {
        applyCollapseState(content, btn, cfg, false);
    }
}

/**
 * 初始化长留言自动折叠功能（带内部滚动）
 */
function initializeCollapsibleContent(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.message-content').forEach((content) => {
        setupCollapsibleBox(content, MESSAGE_COLLAPSE_CONFIG);
    });
}

/**
 * 初始化单条长回复折叠功能（带内部滚动）
 */
function initializeCollapsibleReplies(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.reply-content').forEach((content) => {
        setupCollapsibleBox(content, REPLY_COLLAPSE_CONFIG);
    });
}

function updateRepliesHeaderButton(btn, expanded) {
    if (!btn) return;
    const labelEl = btn.querySelector('.replies-toggle-label');
    const text = expanded ? t('collapseRepliesAll') : t('expandRepliesAll');
    if (labelEl) {
        labelEl.textContent = text;
    } else {
        btn.textContent = text;
    }
    btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

function buildRepliesCollapsedPreview(items) {
    const preview = document.createElement('div');
    preview.className = 'replies-collapsed-preview';

    const avatars = document.createElement('span');
    avatars.className = 'replies-mini-avatars';

    const sampleItems = items.slice(-3);
    sampleItems.forEach((item) => {
        const idStr = String(item.dataset.replyId || '');
        const label = idStr ? '#' + idStr.slice(-2) : '•';
        const avatar = document.createElement('span');
        avatar.className = 'replies-mini-avatar';

        const sourceAvatar = item.querySelector('[class*="bg-gradient-to-br"]');
        if (sourceAvatar) {
            avatar.classList.add('bg-gradient-to-br', 'text-white');
            Array.from(sourceAvatar.classList).forEach((cls) => {
                if (cls.startsWith('from-') || cls.startsWith('to-')) {
                    avatar.classList.add(cls);
                }
            });
        }

        avatar.textContent = label;
        avatars.appendChild(avatar);
    });

    if (items.length > 3) {
        const more = document.createElement('span');
        more.className = 'replies-mini-more';
        more.textContent = '+' + (items.length - 3);
        avatars.appendChild(more);
    }

    preview.appendChild(avatars);

    const latestItem = items[items.length - 1];
    const latestContent = latestItem?.querySelector('.reply-content');
    const rawSnippet = latestContent
        ? (extractCleanPlainText(latestContent) || latestContent.getAttribute('data-markdown') || '')
        : '';
    const snippetText = rawSnippet.replace(/\s+/g, ' ').trim();
    if (snippetText) {
        const snippet = document.createElement('span');
        snippet.className = 'replies-latest-preview';
        snippet.textContent = snippetText;
        snippet.title = snippetText;
        preview.appendChild(snippet);
    }

    return preview;
}

/**
 * 初始化整个回复区的一键折叠头部与有界内部滚动（max-height: 360px）
 * - 默认始终保持展开在 360px 有界滚动容器内（无论 1、4 还是 100 条回复，都不会突然消失或无限拉长页面）
 * - 点击头部「收起回复」可一键折叠为紧凑单行（带迷你头像堆叠 + 最新回复 1 行预览）
 * - 搜索命中回复时自动展开并滚到匹配位置
 */
function initializeRepliesContainer(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.replies-list').forEach((list) => {
        if (list.dataset.repliesContainerReady === 'true') return;
        const items = Array.from(list.children).filter((el) => el.classList.contains('reply-item'));
        if (items.length === 0) return;

        list.dataset.repliesContainerReady = 'true';
        list.classList.add('replies-scrollable');

        const replyCount = items.length;
        const firstSearchMatch = list.querySelector('mark.search-highlight');

        const headerBar = document.createElement('div');
        headerBar.className = 'replies-header-bar';
        headerBar.dataset.copyIgnore = 'true';

        const headerMain = document.createElement('div');
        headerMain.className = 'replies-header-main';

        const info = document.createElement('span');
        info.className = 'replies-header-info';
        info.innerHTML = ICON_REPLIES_SVG + '<span class="replies-header-count" data-i18n="repliesHeaderCount" data-n="' + replyCount + '">' + escapeHtmlClient(t('repliesHeaderCount', { n: replyCount })) + '</span>';

        const collapsedPreview = buildRepliesCollapsedPreview(items);
        headerMain.appendChild(info);
        headerMain.appendChild(collapsedPreview);

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'replies-toggle-btn';
        toggleBtn.dataset.action = 'toggle-replies';
        toggleBtn.innerHTML = '<span class="replies-toggle-label"></span><svg class="replies-toggle-chevron" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

        const setExpanded = (expanded, scrollMatchEl = null) => {
            list.dataset.repliesExpanded = expanded ? 'true' : 'false';
            list.hidden = !expanded;
            list.classList.toggle('is-collapsed', !expanded);
            headerBar.classList.toggle('is-collapsed', !expanded);
            if (!expanded) {
                list.scrollTop = 0;
            }
            updateRepliesHeaderButton(toggleBtn, expanded);
            if (expanded) {
                initializeCollapsibleReplies(list);
                if (scrollMatchEl) {
                    const listRect = list.getBoundingClientRect();
                    const matchRect = scrollMatchEl.getBoundingClientRect();
                    const offsetTop = matchRect.top - listRect.top + list.scrollTop;
                    list.scrollTop = Math.max(0, offsetTop - 48);
                }
            }
        };

        toggleBtn.addEventListener('click', () => {
            const nextExpanded = list.dataset.repliesExpanded !== 'true';
            setExpanded(nextExpanded);
        });

        headerBar.appendChild(headerMain);
        headerBar.appendChild(toggleBtn);
        if (list.parentNode) {
            list.parentNode.insertBefore(headerBar, list);
        }

        setExpanded(true, firstSearchMatch);
    });
}

function initializeReplyCompression(root = document) {
    initializeRepliesContainer(root);
    initializeCollapsibleReplies(root);
}

function remeasureAllCollapsible() {
    initializeCollapsibleContent(document);
    initializeCollapsibleReplies(document);
}

function refreshDynamicLabels() {
    document.querySelectorAll('.message-content[data-collapsible="true"]').forEach((content) => {
        const wrapper = content.closest('.collapsible-wrapper');
        const btn = wrapper?.querySelector(':scope > .collapsible-controls .collapsible-btn');
        updateCollapseButtonLabel(content, btn, MESSAGE_COLLAPSE_CONFIG);
    });
    document.querySelectorAll('.reply-content[data-collapsible="true"]').forEach((content) => {
        const wrapper = content.closest('.collapsible-wrapper');
        const btn = wrapper?.querySelector(':scope > .collapsible-controls .collapsible-btn');
        updateCollapseButtonLabel(content, btn, REPLY_COLLAPSE_CONFIG);
    });
    document.querySelectorAll('.replies-list[data-replies-container-ready="true"]').forEach((list) => {
        const container = list.parentElement || list;
        const btn = container.querySelector(':scope > .replies-header-bar .replies-toggle-btn');
        const expanded = list.dataset.repliesExpanded === 'true';
        updateRepliesHeaderButton(btn, expanded);
    });
}

/**
 * 初始化 Markdown 预览功能
 */
function initializeMarkdownPreview() {
    const textarea = document.getElementById('message');
    if (!textarea) return;

    const toolbarWrapper = document.getElementById('markdown-toolbar');
    if (!toolbarWrapper) return;

    // 创建标签切换
    const tabs = document.createElement('div');
    tabs.className = 'flex border-b border-border mb-0';
    tabs.innerHTML = `
        <button type="button" class="tab-btn active px-4 py-2 text-sm font-medium border-b-2 border-primary text-primary" data-tab="edit">${t('tabEdit')}</button>
        <button type="button" class="tab-btn px-4 py-2 text-sm font-medium border-b-2 border-transparent text-muted-foreground hover:text-foreground" data-tab="preview">${t('tabPreview')}</button>
    `;

    // 创建预览区域
    const preview = document.createElement('div');
    preview.id = 'markdown-preview';
    preview.className = 'hidden prose prose-slate max-w-none text-sm dark:prose-invert min-h-[140px] p-4 border border-input rounded-b-lg bg-background';

    toolbarWrapper.parentNode.insertBefore(tabs, toolbarWrapper);
    textarea.parentNode.insertBefore(preview, textarea.nextSibling);

    // 标签切换逻辑
    tabs.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const isEdit = btn.dataset.tab === 'edit';
            tabs.querySelectorAll('.tab-btn').forEach(b => {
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

    function updatePreview() {
        const text = textarea.value || '';
        preview.innerHTML = renderMarkdownHtml(text);
        enhanceCodeBlocks(preview);
        if (window.hljs) {
            const codeBlocks = preview.querySelectorAll('pre code');
            codeBlocks.forEach((block) => window.hljs.highlightElement(block));
        }
    }

    textarea.addEventListener('input', () => {
        const previewTab = tabs.querySelector('[data-tab="preview"]');
        if (previewTab?.classList.contains('active')) {
            updatePreview();
        }
    });
}

/**
 * 初始化留言锚点功能
 */
function initializeMessageAnchors() {
    // 为每条留言添加锚点 ID
    document.querySelectorAll('li[data-message-id]').forEach(li => {
        li.id = 'msg-' + li.dataset.messageId;
    });

    // 检查 URL hash 并滚动到目标留言
    scrollToTargetMessage();

    // 添加分享按钮
    addShareButtons();
}

function scrollToTargetMessage() {
    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#msg-')) return;

    // Use getElementById to avoid CSS selector injection
    const msgId = hash.slice(1);
    const target = document.getElementById(msgId);
    if (target) {
        setTimeout(() => {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target.classList.add('ring-2', 'ring-primary', 'ring-offset-2');
            setTimeout(() => {
                target.classList.remove('ring-2', 'ring-primary', 'ring-offset-2');
            }, 2000);
        }, 300);
    }
}

function addShareButtons(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('li[data-message-id]').forEach(li => {
        const timeEl = li.querySelector('[data-timestamp]');
        if (!timeEl || timeEl.dataset.shareAdded) return;
        timeEl.dataset.shareAdded = 'true';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msg-action-btn ml-2';
        btn.dataset.copyIgnore = 'true';
        btn.innerHTML = ICON_LINK_SVG;
        btn.title = t('shareLink');
        btn.setAttribute('aria-label', t('shareLink'));

        btn.addEventListener('click', async () => {
            const url = window.location.origin + window.location.pathname + '#msg-' + li.dataset.messageId;
            const ok = await copyTextToClipboard(url);
            flashCopyButton(btn, ok, null);
            showToast(t(ok ? 'shareCopied' : 'copyFailure'), ok ? 'success' : 'error');
        });

        timeEl.parentNode.insertBefore(btn, timeEl.nextSibling);
    });
}

/**
 * 初始化移动端标签筛选
 */
function initializeMobileTagFilter() {
    const btn = document.getElementById('mobile-tag-btn');
    const drawer = document.getElementById('mobile-tag-drawer');
    if (!btn || !drawer) return;

    btn.addEventListener('click', () => {
        drawer.classList.remove('hidden');
    });

    // Close drawer when clicking outside or on close button
    drawer.addEventListener('click', (e) => {
        if (e.target === drawer || e.target.closest('[data-close-drawer]')) {
            drawer.classList.add('hidden');
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initializeLanguage();
    initializeTheme();
    initializeMarkdownRendering();
    initializeAutoRefresh();
    initializeResponsiveTags();
    initializeReplyForms();
    enhanceMessageActions(document);
    enhanceReplyActions(document);
    initializeDeleteConfirm();
    checkSubmitSuccess();
    initializeRelativeTime();
    initializeCollapsibleContent();
    initializeReplyCompression();
    initializeMarkdownPreview();
    initializeMessageAnchors();
    initializeMobileTagFilter();

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
            remeasureAllCollapsible();
        }).catch(() => {});
    }

    const textarea = document.getElementById('message');
    if (textarea) {
        textarea.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && event.ctrlKey) {
                event.preventDefault();
                textarea.form?.submit();
            }
        });

        const toolbarButtons = document.querySelectorAll('.toolbar-btn');
        toolbarButtons.forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault();
                const action = button.getAttribute('data-action');
                applyMarkdown(textarea, action);
            });
        });
    }
});
