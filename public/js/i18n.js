// 国际化（中/英双语切换与文案字典）

const LANGUAGE_KEY = 'lang';
let currentLanguage = 'zh';
const NUMERIC_PARAM_KEYS = new Set(['count', 'total', 'max', 'current', 'n', 'lines']);
const languageChangeHooks = new Set();

const LANGUAGE_OPTIONS = {
    zh: { label: '中文', locale: 'zh-CN' },
    en: { label: 'English', locale: 'en' }
};

const translations = {
    zh: {
        headerTitle: '简易留言板',
        headerSubtitle: ({ max }) => `支持 Markdown 与代码高亮，按 Ctrl / ⌘ + Enter 快速提交，最多保留 ${max} 条。`,
        statsTotal: ({ count, total }) => `共 ${count ?? total ?? 0} 条留言`,
        statsEver: ({ count, total }) => `历史 ${count ?? total ?? 0} 条`,
        statsMatches: ({ total }) => `共 ${total} 条匹配`,
        tagsHeading: '标签',
        clearFilter: '重置',
        clearTagFilter: '查看全部标签',
        dataMenu: '数据',
        exportMarkdown: '导出 Markdown',
        exportJson: '导出 JSON 备份',
        importJson: '导入 JSON 备份',
        dashboardLink: '数据看板',
        adminLocked: '管理锁定',
        adminUnlocked: '管理已解锁',
        adminModalTitle: '管理员口令验证',
        adminModalDesc: '当前站点已开启管理保护，输入 ADMIN_TOKEN 后可执行编辑、置顶、删除与导入操作。',
        adminTokenPlaceholder: '输入管理口令...',
        adminLockAction: '退出解锁',
        adminUnlockAction: '验证解锁',
        adminUnlockSuccess: '管理员已解锁',
        adminLockSuccess: '已退出管理员状态',
        adminInvalidToken: '管理口令不正确',
        submitButton: '提交留言',
        messagePlaceholder: '试试使用 **Markdown** 语法，支持代码块、表格、列表等格式（自动保存草稿）...',
        tagsPlaceholder: '添加标签（逗号或空格分隔）',
        searchPlaceholder: '搜索留言与回复内容...',
        pageSizeLabel: '每页',
        searchButton: '搜索',
        emptyDefault: '还没有留言，快来留下第一条消息吧～',
        emptySearch: ({ term }) => `没有找到包含 "${term}" 的留言`,
        emptyHint: '在上方输入框中写下你的想法，或调整筛选条件',
        pinnedBadge: '📌 置顶',
        editedBadge: '（已编辑）',
        cancelButton: '取消',
        saveButton: '保存修改',
        editButton: '编辑',
        pinButton: '置顶',
        unpinButton: '取消置顶',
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
        replyPlaceholder: '输入答复内容...（支持 Markdown，Ctrl/⌘ + Enter 发送）',
        replySubmit: '发送',
        replyCancel: '取消',
        confirmDeleteTitle: '确认删除',
        confirmDeleteMessage: '确定要删除这条留言吗？此操作无法撤销。',
        confirmDeleteReply: '确定要删除这条答复吗？',
        confirmYes: '确认删除',
        confirmNo: '取消',
        submitSuccess: '留言发布成功',
        submitFailed: '提交留言失败',
        emptyContentError: '留言内容不能为空',
        editSuccess: '留言已更新',
        editFailed: '更新留言失败',
        pinSuccess: '已置顶留言',
        unpinSuccess: '已取消置顶',
        pinFailed: '置顶操作失败',
        deleteSuccess: '已删除',
        deleteFailed: '删除失败',
        replySuccess: '答复已发布',
        replyFailed: '发布答复失败',
        importSuccess: ({ n }) => `成功导入 ${n} 条留言`,
        importFailed: '导入失败：请检查 JSON 备份文件格式',
        draftSaved: '草稿已保存',
        draftRestored: '已恢复草稿',
        timeJustNow: '刚刚',
        timeMinutesAgo: ({ n }) => `${n} 分钟前`,
        timeHoursAgo: ({ n }) => `${n} 小时前`,
        timeDaysAgo: ({ n }) => `${n} 天前`,
        expandText: '展开全文',
        expandWithLines: ({ lines }) => `展开全文（约还有 ${lines} 行）`,
        collapseText: '收起',
        expandReply: '展开',
        collapseReply: '收起',
        repliesHeaderCount: ({ n }) => `回复 (${n})`,
        expandRepliesAll: '展开回复',
        collapseRepliesAll: '收起回复',
        tabEdit: '编辑',
        tabPreview: '预览',
        shareLink: '复制链接',
        shareCopied: '链接已复制',
        themeLight: '亮色',
        themeDark: '暗色',
        themeCyberpunk: '霓虹',
        paginationSummary: ({ current, total }) => `第 ${current} / ${total} 页`,
        prevPage: '上一页',
        nextPage: '下一页',
        githubStar: 'Star',
        githubStarTitle: '在 GitHub 上给项目点个 Star',
        footerStarPrompt: '觉得好用？在 GitHub 点个 Star 支持一下'
    },
    en: {
        headerTitle: 'Simple Message Board',
        headerSubtitle: ({ max }) => `Markdown & code highlighting supported. Press Ctrl / ⌘ + Enter to post. Keeps up to ${max} messages.`,
        statsTotal: ({ count, total }) => `${count ?? total ?? 0} messages`,
        statsEver: ({ count, total }) => `${count ?? total ?? 0} ever`,
        statsMatches: ({ total }) => `${total} result${total === 1 ? '' : 's'}`,
        tagsHeading: 'Tags',
        clearFilter: 'Reset',
        clearTagFilter: 'All tags',
        dataMenu: 'Data',
        exportMarkdown: 'Export Markdown',
        exportJson: 'Export JSON Backup',
        importJson: 'Import JSON Backup',
        dashboardLink: 'Dashboard',
        adminLocked: 'Admin Locked',
        adminUnlocked: 'Admin Unlocked',
        adminModalTitle: 'Admin Verification',
        adminModalDesc: 'Admin protection is enabled. Enter ADMIN_TOKEN to edit, pin, delete, or import messages.',
        adminTokenPlaceholder: 'Enter admin token...',
        adminLockAction: 'Lock Admin',
        adminUnlockAction: 'Unlock',
        adminUnlockSuccess: 'Admin unlocked',
        adminLockSuccess: 'Admin locked',
        adminInvalidToken: 'Invalid admin token',
        submitButton: 'Post',
        messagePlaceholder: 'Write with **Markdown** — code blocks, tables, lists supported (draft auto-saved)...',
        tagsPlaceholder: 'Add tags (comma or space separated)',
        searchPlaceholder: 'Search messages & replies...',
        pageSizeLabel: 'Per page',
        searchButton: 'Search',
        emptyDefault: 'No messages yet — be the first!',
        emptySearch: ({ term }) => `No messages found containing "${term}"`,
        emptyHint: 'Write your message above or adjust your filters',
        pinnedBadge: '📌 Pinned',
        editedBadge: '(edited)',
        cancelButton: 'Cancel',
        saveButton: 'Save',
        editButton: 'Edit',
        pinButton: 'Pin',
        unpinButton: 'Unpin',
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
        replyPlaceholder: 'Write a reply... (Markdown supported, Ctrl/⌘ + Enter)',
        replySubmit: 'Send',
        replyCancel: 'Cancel',
        confirmDeleteTitle: 'Confirm Delete',
        confirmDeleteMessage: 'Are you sure you want to delete this message? This cannot be undone.',
        confirmDeleteReply: 'Are you sure you want to delete this reply?',
        confirmYes: 'Delete',
        confirmNo: 'Cancel',
        submitSuccess: 'Message posted',
        submitFailed: 'Failed to post message',
        emptyContentError: 'Message content cannot be empty',
        editSuccess: 'Message updated',
        editFailed: 'Failed to update message',
        pinSuccess: 'Message pinned',
        unpinSuccess: 'Message unpinned',
        pinFailed: 'Failed to toggle pin',
        deleteSuccess: 'Deleted',
        deleteFailed: 'Failed to delete',
        replySuccess: 'Reply posted',
        replyFailed: 'Failed to post reply',
        importSuccess: ({ n }) => `Imported ${n} messages`,
        importFailed: 'Import failed: invalid JSON format',
        draftSaved: 'Draft saved',
        draftRestored: 'Draft restored',
        timeJustNow: 'just now',
        timeMinutesAgo: ({ n }) => `${n} min ago`,
        timeHoursAgo: ({ n }) => `${n} hr ago`,
        timeDaysAgo: ({ n }) => `${n} day${n === 1 ? '' : 's'} ago`,
        expandText: 'Show more',
        expandWithLines: ({ lines }) => `Show more (~${lines} more lines)`,
        collapseText: 'Show less',
        expandReply: 'Expand',
        collapseReply: 'Collapse',
        repliesHeaderCount: ({ n }) => `Replies (${n})`,
        expandRepliesAll: 'Show replies',
        collapseRepliesAll: 'Hide replies',
        tabEdit: 'Edit',
        tabPreview: 'Preview',
        shareLink: 'Copy link',
        shareCopied: 'Link copied',
        themeLight: 'Light',
        themeDark: 'Dark',
        themeCyberpunk: 'Neon',
        paginationSummary: ({ current, total }) => `Page ${current} / ${total}`,
        prevPage: 'Previous',
        nextPage: 'Next',
        githubStar: 'Star',
        githubStarTitle: 'Star this project on GitHub',
        footerStarPrompt: 'Enjoying it? Support us with a Star on GitHub'
    }
};

export function getCurrentLanguage() {
    return currentLanguage;
}

export function registerLanguageChangeHook(fn) {
    if (typeof fn === 'function') {
        languageChangeHooks.add(fn);
    }
}

function getParams(el) {
    const params = {};
    for (const [name, raw] of Object.entries(el.dataset)) {
        if (name.startsWith('i18n')) continue;
        if (NUMERIC_PARAM_KEYS.has(name)) {
            const numeric = Number(raw);
            params[name] = Number.isFinite(numeric) && raw !== '' ? numeric : raw;
        } else {
            params[name] = raw;
        }
    }
    return params;
}

export function t(key, vars = {}, lang = currentLanguage) {
    const dict = translations[lang] || translations.zh;
    const value = dict[key] ?? translations.zh[key];
    if (typeof value === 'function') {
        return value(vars);
    }
    return value !== undefined ? value : key;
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
    } catch (_) {
        // ignore storage errors
    }
}

export function applyLanguage(mode) {
    currentLanguage = LANGUAGE_OPTIONS[mode] ? mode : 'zh';
    const languageOption = LANGUAGE_OPTIONS[currentLanguage];
    document.documentElement.setAttribute('lang', languageOption.locale);

    document.querySelectorAll('[data-i18n]').forEach((element) => {
        const key = element.dataset.i18n;
        if (!key) return;
        const params = getParams(element);
        let value = t(key, params, currentLanguage);
        if (element.dataset.uppercase === 'true' && typeof value === 'string') {
            value = value.toUpperCase();
        }
        element.textContent = value;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
        const key = element.dataset.i18nPlaceholder;
        if (!key) return;
        const params = getParams(element);
        element.setAttribute('placeholder', t(key, params, currentLanguage));
    });

    document.querySelectorAll('[data-i18n-title]').forEach((element) => {
        const key = element.dataset.i18nTitle;
        if (!key) return;
        const params = getParams(element);
        const value = t(key, params, currentLanguage);
        element.setAttribute('title', value);
        element.setAttribute('aria-label', value);
    });

    document.title = t('headerTitle', {}, currentLanguage);
    updateLanguageToggle(currentLanguage);
    languageChangeHooks.forEach((hook) => {
        try {
            hook(currentLanguage);
        } catch (_) {
            // ignore hook errors
        }
    });
}

export function initializeLanguage() {
    const toggle = document.getElementById('language-toggle');
    let stored = null;
    try {
        stored = localStorage.getItem(LANGUAGE_KEY);
    } catch (_) {
        stored = null;
    }
    const initial = stored && LANGUAGE_OPTIONS[stored] ? stored : 'zh';
    applyLanguage(initial);

    toggle?.addEventListener('click', () => {
        const next = currentLanguage === 'zh' ? 'en' : 'zh';
        persistLanguage(next);
        applyLanguage(next);
    });
}
