// 长留言折叠、长回复折叠与回复区一键收起/有界内部滚动

import { escapeHtmlClient } from './utils.js';
import { t, registerLanguageChangeHook } from './i18n.js';
import { extractCleanPlainText } from './clipboard.js';
import { ICON_CHEVRON_SVG, ICON_REPLIES_SVG } from './markdown.js';

export const MESSAGE_COLLAPSE_CONFIG = {
    threshold: 300,
    collapsedHeight: 220,
    expandedHeight: 420,
    scrollClass: 'message-scrollable',
    btnModifier: '',
    isReply: false
};

export const REPLY_COLLAPSE_CONFIG = {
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
        content.style.maxHeight = `${cfg.expandedHeight}px`;
        content.style.overflowY = 'auto';
        content.dataset.expanded = 'true';
        content.classList.remove('is-collapsed');
        content.classList.add('is-expanded');
    } else {
        content.scrollTop = 0;
        content.style.maxHeight = `${cfg.collapsedHeight}px`;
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

export function setupCollapsibleBox(content, cfg) {
    if (!content || content.offsetParent === null) return;

    const fullHeight = content.scrollHeight;
    const existingWrapper = content.closest('.collapsible-wrapper');
    const existingControls = existingWrapper ? existingWrapper.querySelector(':scope > .collapsible-controls') : null;
    const existingBtn = existingControls ? existingControls.querySelector('.collapsible-btn') : null;

    if (fullHeight <= cfg.threshold) {
        content.dataset.collapsible = 'false';
        delete content.dataset.userToggled;
        delete content.dataset.expanded;
        content.dataset.originalHeight = String(fullHeight);
        content.dataset.hiddenLines = '0';
        content.style.maxHeight = '';
        content.style.overflowY = '';
        content.classList.remove('is-collapsed', 'is-expanded', cfg.scrollClass);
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
        btn.className = `collapsible-btn ${cfg.btnModifier}`.trim();
        btn.innerHTML = `<span class="collapsible-label"></span>${ICON_CHEVRON_SVG}`;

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

    content.querySelectorAll('img').forEach((img) => {
        if (img.dataset.collapseLoadBound === 'true') return;
        img.dataset.collapseLoadBound = 'true';
        if (!img.complete) {
            img.addEventListener('load', () => setupCollapsibleBox(content, cfg), { once: true });
        }
    });

    if (content.dataset.userToggled === 'true') {
        applyCollapseState(content, btn, cfg, content.dataset.expanded === 'true');
        return;
    }

    const matchInfo = findBelowFoldSearchMatch(content, cfg.collapsedHeight);
    if (matchInfo) {
        applyCollapseState(content, btn, cfg, true);
        content.scrollTop = Math.max(0, matchInfo.offsetTop - 60);
    } else {
        applyCollapseState(content, btn, cfg, false);
    }
}

export function initializeCollapsibleContent(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.message-content').forEach((content) => {
        setupCollapsibleBox(content, MESSAGE_COLLAPSE_CONFIG);
    });
}

export function initializeCollapsibleReplies(root = document) {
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

    items.slice(-3).forEach((item) => {
        const idStr = String(item.dataset.replyId || '');
        const label = idStr ? `#${idStr.slice(-2)}` : '•';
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
        more.textContent = `+${items.length - 3}`;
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

export function initializeRepliesContainer(root = document) {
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
        info.innerHTML = `${ICON_REPLIES_SVG}<span class="replies-header-count" data-i18n="repliesHeaderCount" data-n="${replyCount}">${escapeHtmlClient(t('repliesHeaderCount', { n: replyCount }))}</span>`;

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
            setExpanded(list.dataset.repliesExpanded !== 'true');
        });

        headerBar.appendChild(headerMain);
        headerBar.appendChild(toggleBtn);
        if (list.parentNode) {
            list.parentNode.insertBefore(headerBar, list);
        }

        setExpanded(true, firstSearchMatch);
    });
}

// AJAX 新增/删除回复后同步刷新回复区头部计数与折叠预览
export function refreshRepliesContainer(messageLi) {
    if (!messageLi) return;
    const section = messageLi.querySelector('.replies-section');
    if (!section) return;

    const list = section.querySelector('.replies-list');
    const items = list ? Array.from(list.children).filter((el) => el.classList.contains('reply-item')) : [];
    const headerBar = section.querySelector(':scope > .replies-header-bar');
    const toggleBtn = section.querySelector('.reply-toggle-btn');

    // 更新添加答复按钮上的数量徽标
    if (toggleBtn) {
        let badge = toggleBtn.querySelector('.reply-count-badge');
        if (items.length > 0) {
            if (!badge) {
                badge = document.createElement('span');
                badge.className = 'reply-count-badge text-[10px] text-muted-foreground/70';
                toggleBtn.appendChild(badge);
            }
            badge.textContent = `(${items.length})`;
        } else if (badge) {
            badge.remove();
        }
    }

    if (items.length === 0) {
        headerBar?.remove();
        list?.remove();
        section.querySelector('.reply-form-container')?.classList.remove('mt-3');
        return;
    }

    section.querySelector('.reply-form-container')?.classList.add('mt-3');

    if (list && list.dataset.repliesContainerReady !== 'true') {
        initializeRepliesContainer(section);
        return;
    }

    if (headerBar) {
        const countEl = headerBar.querySelector('.replies-header-count');
        if (countEl) {
            countEl.dataset.n = String(items.length);
            countEl.textContent = t('repliesHeaderCount', { n: items.length });
        }
        const oldPreview = headerBar.querySelector('.replies-collapsed-preview');
        const newPreview = buildRepliesCollapsedPreview(items);
        if (oldPreview) {
            oldPreview.replaceWith(newPreview);
        } else {
            headerBar.querySelector('.replies-header-main')?.appendChild(newPreview);
        }
    }
}

export function expandRepliesList(messageLi) {
    if (!messageLi) return;
    const list = messageLi.querySelector('.replies-list');
    const headerBar = messageLi.querySelector('.replies-header-bar');
    const toggleBtn = headerBar?.querySelector('.replies-toggle-btn');
    if (!list || list.dataset.repliesExpanded === 'true') return;
    list.dataset.repliesExpanded = 'true';
    list.hidden = false;
    list.classList.remove('is-collapsed');
    headerBar?.classList.remove('is-collapsed');
    updateRepliesHeaderButton(toggleBtn, true);
    initializeCollapsibleReplies(list);
}

export function initializeReplyCompression(root = document) {
    initializeRepliesContainer(root);
    initializeCollapsibleReplies(root);
}

export function remeasureAllCollapsible() {
    initializeCollapsibleContent(document);
    initializeCollapsibleReplies(document);
}

export function refreshCollapseLabels() {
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

registerLanguageChangeHook(refreshCollapseLabels);
