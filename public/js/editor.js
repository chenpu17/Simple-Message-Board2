// 编辑器增强：实时字数统计、草稿自动保存与恢复、标签自动补全、响应式标签与移动端标签抽屉

import { escapeHtmlClient, escapeAttributeClient, getSearchTerm } from './utils.js';
import { t, registerLanguageChangeHook } from './i18n.js';
import { applyMarkdown } from './markdown.js';

const DRAFT_CONTENT_KEY = 'mb_draft_content';
const DRAFT_TAGS_KEY = 'mb_draft_tags';

let cachedTags = null;

export async function refreshTagCache() {
    try {
        const res = await fetch('/api/tags', { headers: { Accept: 'application/json' } });
        if (res.ok) {
            cachedTags = await res.json();
        }
    } catch (_) {
        // ignore network errors
    }
    return cachedTags || [];
}

function updateCharCounter() {
    const textarea = document.getElementById('message');
    const counter = document.getElementById('char-counter');
    if (!textarea || !counter) return;

    const maxLen = Number(document.body?.dataset?.maxMessageLength) || Number(textarea.getAttribute('maxlength')) || 5000;
    const count = [...textarea.value].length;
    counter.textContent = `${count} / ${maxLen}`;

    counter.classList.remove('text-destructive', 'text-amber-500', 'text-muted-foreground/75', 'font-semibold');
    if (count >= maxLen) {
        counter.classList.add('text-destructive', 'font-semibold');
    } else if (count >= Math.floor(maxLen * 0.9)) {
        counter.classList.add('text-amber-500', 'font-semibold');
    } else {
        counter.classList.add('text-muted-foreground/75');
    }
}

export function clearDraft() {
    try {
        localStorage.removeItem(DRAFT_CONTENT_KEY);
        localStorage.removeItem(DRAFT_TAGS_KEY);
    } catch (_) {
        // ignore storage errors
    }
    const indicator = document.getElementById('draft-indicator');
    if (indicator) {
        indicator.textContent = '';
        indicator.classList.add('hidden');
    }
    updateCharCounter();
}

function initializeDraftAutosave() {
    const textarea = document.getElementById('message');
    const tagsInput = document.getElementById('tags-input');
    const indicator = document.getElementById('draft-indicator');
    if (!textarea) return;

    // 恢复上次未提交的草稿
    try {
        const savedContent = localStorage.getItem(DRAFT_CONTENT_KEY);
        const savedTags = localStorage.getItem(DRAFT_TAGS_KEY);
        if (savedContent && !textarea.value) {
            textarea.value = savedContent;
            if (indicator) {
                indicator.textContent = t('draftRestored');
                indicator.dataset.draftState = 'restored';
                indicator.classList.remove('hidden');
            }
        }
        if (savedTags && tagsInput && !tagsInput.value) {
            tagsInput.value = savedTags;
        }
    } catch (_) {
        // ignore
    }

    updateCharCounter();

    let saveTimer = null;
    const scheduleSave = () => {
        updateCharCounter();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                const content = textarea.value;
                const tags = tagsInput ? tagsInput.value : '';
                if (content.trim() || tags.trim()) {
                    localStorage.setItem(DRAFT_CONTENT_KEY, content);
                    localStorage.setItem(DRAFT_TAGS_KEY, tags);
                    if (indicator) {
                        indicator.textContent = t('draftSaved');
                        indicator.dataset.draftState = 'saved';
                        indicator.classList.remove('hidden');
                    }
                } else {
                    localStorage.removeItem(DRAFT_CONTENT_KEY);
                    localStorage.removeItem(DRAFT_TAGS_KEY);
                    if (indicator) {
                        indicator.textContent = '';
                        indicator.classList.add('hidden');
                    }
                }
            } catch (_) {
                // ignore
            }
        }, 300);
    };

    textarea.addEventListener('input', scheduleSave);
    tagsInput?.addEventListener('input', scheduleSave);

    registerLanguageChangeHook(() => {
        if (!indicator || indicator.classList.contains('hidden')) return;
        const state = indicator.dataset.draftState;
        indicator.textContent = t(state === 'restored' ? 'draftRestored' : 'draftSaved');
    });
}

function initializeTagAutocomplete() {
    const tagsInput = document.getElementById('tags-input');
    const dropdown = document.getElementById('tag-suggestions');
    if (!tagsInput || !dropdown) return;

    const getTokens = (raw) => raw.split(/[,，\s]+/).map((s) => s.trim()).filter(Boolean);

    const renderSuggestions = async () => {
        const tags = cachedTags ?? await refreshTagCache();
        if (!Array.isArray(tags) || tags.length === 0) {
            dropdown.classList.add('hidden');
            dropdown.classList.remove('flex');
            return;
        }

        const raw = tagsInput.value;
        const endsWithSeparator = /[,，\s]$/.test(raw);
        const tokens = getTokens(raw);
        const currentToken = endsWithSeparator ? '' : (tokens[tokens.length - 1] || '');
        const existingSet = new Set(
            (endsWithSeparator ? tokens : tokens.slice(0, -1)).map((s) => s.toLowerCase())
        );

        const matches = tags
            .filter((tag) => {
                const lower = tag.name.toLowerCase();
                if (existingSet.has(lower)) return false;
                if (!currentToken) return true;
                return lower.includes(currentToken.toLowerCase());
            })
            .slice(0, 12);

        if (matches.length === 0) {
            dropdown.classList.add('hidden');
            dropdown.classList.remove('flex');
            return;
        }

        dropdown.innerHTML = '';
        matches.forEach((tag) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition hover:brightness-105 cursor-pointer';
            btn.style.backgroundColor = `${tag.color}18`;
            btn.style.color = tag.color;
            btn.innerHTML = `<span class="opacity-50">#</span><span>${escapeHtmlClient(tag.name)}</span><span class="opacity-60 text-[10px]">${tag.count}</span>`;
            btn.addEventListener('mousedown', (event) => {
                event.preventDefault();
                const prefixTokens = endsWithSeparator ? tokens : tokens.slice(0, -1);
                prefixTokens.push(tag.name);
                tagsInput.value = `${prefixTokens.join(', ')}, `;
                tagsInput.focus();
                tagsInput.dispatchEvent(new Event('input'));
                renderSuggestions();
            });
            dropdown.appendChild(btn);
        });

        dropdown.classList.remove('hidden');
        dropdown.classList.add('flex');
    };

    tagsInput.addEventListener('focus', renderSuggestions);
    tagsInput.addEventListener('input', renderSuggestions);
    tagsInput.addEventListener('blur', () => {
        setTimeout(() => {
            dropdown.classList.add('hidden');
            dropdown.classList.remove('flex');
        }, 150);
    });
}

export function initializeEditor() {
    initializeDraftAutosave();
    initializeTagAutocomplete();

    const textarea = document.getElementById('message');
    if (!textarea) return;

    // 支持 Windows/Linux Ctrl+Enter 与 macOS Cmd+Enter
    textarea.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            if (typeof textarea.form?.requestSubmit === 'function') {
                textarea.form.requestSubmit();
            } else {
                textarea.form?.submit();
            }
        }
    });

    document.querySelectorAll('.toolbar-btn').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            applyMarkdown(textarea, button.getAttribute('data-action'));
        });
    });
}

export function applyResponsiveTags(container) {
    if (!container) return;
    const tagItems = container.querySelectorAll('.tag-item');
    if (tagItems.length === 0) return;

    const containerWidth = container.offsetWidth;
    if (containerWidth === 0) return;

    let totalWidth = 0;
    let maxVisible = 0;
    const gap = 8;
    const moreButtonWidth = 60;

    for (let i = 0; i < tagItems.length; i++) {
        const tag = tagItems[i];
        tag.style.display = '';
        const tagWidth = tag.offsetWidth || tag.getBoundingClientRect().width;
        const needMoreButton = i < tagItems.length - 1;
        const requiredWidth = totalWidth + tagWidth + (needMoreButton ? moreButtonWidth + gap : 0);
        if (requiredWidth > containerWidth) break;
        totalWidth += tagWidth + gap;
        maxVisible = i + 1;
    }

    if (maxVisible >= tagItems.length) {
        tagItems.forEach((tag) => { tag.style.display = ''; });
        container.querySelector('.tag-more-btn')?.remove();
        container.dataset.expanded = 'false';
        return;
    }

    maxVisible = Math.max(1, maxVisible);
    const isExpanded = container.dataset.expanded === 'true';

    tagItems.forEach((tag, index) => {
        tag.style.display = (isExpanded || index < maxVisible) ? '' : 'none';
    });

    let moreBtn = container.querySelector('.tag-more-btn');
    const hiddenCount = tagItems.length - maxVisible;
    container.dataset.maxVisible = String(maxVisible);
    container.dataset.hiddenCount = String(hiddenCount);

    if (!moreBtn) {
        moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'tag-more-btn inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-all bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground';
        moreBtn.addEventListener('click', function () {
            const expanded = container.dataset.expanded === 'true';
            const limit = Number(container.dataset.maxVisible) || 1;
            const hidden = Number(container.dataset.hiddenCount) || 0;
            const currentItems = container.querySelectorAll('.tag-item');
            if (expanded) {
                currentItems.forEach((tag, index) => {
                    if (index >= limit) tag.style.display = 'none';
                });
                container.dataset.expanded = 'false';
                this.innerHTML = `<span>+${hidden}</span>`;
            } else {
                currentItems.forEach((tag) => { tag.style.display = ''; });
                container.dataset.expanded = 'true';
                this.innerHTML = '<span>−</span>';
            }
        });
        container.appendChild(moreBtn);
    }

    moreBtn.innerHTML = isExpanded ? '<span>−</span>' : `<span>+${hiddenCount}</span>`;
    moreBtn.style.display = '';
}

export function syncTagSidebars(tags) {
    if (!Array.isArray(tags)) return;
    const desktopSidebar = document.getElementById('desktop-tag-sidebar');
    const desktopList = document.getElementById('desktop-tag-list');
    const mobileBtn = document.getElementById('mobile-tag-btn');
    const mobileList = document.getElementById('mobile-tag-list');

    const hasTags = tags.length > 0;
    if (desktopSidebar) {
        desktopSidebar.classList.toggle('2xl:block', hasTags);
    }
    if (mobileBtn) {
        mobileBtn.classList.toggle('hidden', !hasTags);
        mobileBtn.classList.toggle('inline-flex', hasTags);
    }

    const urlParams = new URLSearchParams(window.location.search);
    const pageSize = Number(document.body?.dataset?.pageSize) || 20;
    const searchTerm = getSearchTerm();
    const searchQuery = searchTerm ? `&q=${encodeURIComponent(searchTerm)}` : '';
    const activeTag = urlParams.get('tag') || document.body?.dataset?.tagFilter || '';

    if (desktopList) {
        desktopList.innerHTML = tags.map((tag) => {
            const isActive = String(tag.id) === String(activeTag);
            const color = escapeAttributeClient(tag.color || '#6366f1');
            const name = escapeHtmlClient(tag.name);
            const safeTitle = escapeAttributeClient(tag.name);
            const activeClass = isActive
                ? 'font-medium shadow-sm ring-1 ring-inset'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground';
            const activeStyle = isActive
                ? ` style="background-color: ${color}15; color: ${color}; --tw-ring-color: ${color}40;"`
                : '';
            const countStyle = isActive
                ? `background-color: ${color}; color: white;`
                : 'background-color: hsl(var(--muted)); color: hsl(var(--muted-foreground));';
            return `
                <a href="/?tag=${tag.id}&page_size=${pageSize}${searchQuery}"
                   class="group flex items-center justify-between gap-2 py-2 px-2.5 text-xs transition-all rounded-md ${activeClass}"${activeStyle}
                   title="${safeTitle}">
                    <span class="flex items-center gap-2 min-w-0 flex-1">
                        <span class="inline-block h-1.5 w-1.5 rounded-full flex-shrink-0 shadow-sm" style="background-color: ${color};"></span>
                        <span class="truncate">${name}</span>
                    </span>
                    <span class="flex-shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors" style="${countStyle}">${tag.count}</span>
                </a>
            `.trim();
        }).join('');
    }

    if (mobileList) {
        const clearLink = activeTag
            ? `<a href="/?page_size=${pageSize}${searchQuery}" class="flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium text-primary bg-primary/10 mb-2" data-i18n="clearTagFilter">${escapeHtmlClient(t('clearTagFilter'))}</a>`
            : '';
        mobileList.innerHTML = clearLink + tags.map((tag) => {
            const isActive = String(tag.id) === String(activeTag);
            const color = escapeAttributeClient(tag.color || '#6366f1');
            const name = escapeHtmlClient(tag.name);
            const activeClass = isActive
                ? 'font-semibold ring-1 ring-inset'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground';
            const activeStyle = isActive
                ? ` style="background-color: ${color}18; color: ${color}; --tw-ring-color: ${color}45;"`
                : '';
            return `
                <a href="/?tag=${tag.id}&page_size=${pageSize}${searchQuery}"
                   class="flex items-center justify-between gap-2 py-2.5 px-3 text-xs rounded-md transition ${activeClass}"${activeStyle}>
                    <span class="flex items-center gap-2 min-w-0 flex-1">
                        <span class="inline-block h-2 w-2 rounded-full flex-shrink-0" style="background-color: ${color};"></span>
                        <span class="truncate">${name}</span>
                    </span>
                    <span class="rounded-md px-1.5 py-0.5 text-[10px] font-bold" style="background-color: hsl(var(--muted)); color: hsl(var(--muted-foreground));">${tag.count}</span>
                </a>
            `.trim();
        }).join('');
    }
}

export function initializeResponsiveTags(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('.message-tags').forEach((container) => applyResponsiveTags(container));
}

export function initializeMobileTagFilter() {
    const btn = document.getElementById('mobile-tag-btn');
    const drawer = document.getElementById('mobile-tag-drawer');
    if (!btn || !drawer) return;

    const closeDrawer = () => drawer.classList.add('hidden');

    btn.addEventListener('click', () => {
        drawer.classList.remove('hidden');
    });

    drawer.addEventListener('click', (e) => {
        if (e.target === drawer || e.target.closest('[data-close-drawer]')) {
            closeDrawer();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !drawer.classList.contains('hidden')) {
            closeDrawer();
        }
    });
}
