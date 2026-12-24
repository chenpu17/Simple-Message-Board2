// 客户端卡片与回复 DOM 渲染（与 SSR Askama 模板 1:1 保持一致）与相对时间刷新

import {
    escapeHtmlClient,
    escapeTextareaHtml,
    escapeAttributeClient,
    formatDisplayTimeClient,
    getAvatarGradient,
    getIdSuffix,
    getSearchTerm
} from './utils.js';
import { t, getCurrentLanguage, registerLanguageChangeHook } from './i18n.js';

export function formatRelativeTime(isoString) {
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

    return date.toLocaleString(getCurrentLanguage() === 'en' ? 'en' : 'zh-CN', { hour12: false });
}

export function updateRelativeTimes(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('[data-timestamp]').forEach((el) => {
        const iso = el.dataset.timestamp;
        if (iso) {
            el.textContent = formatRelativeTime(iso);
            const parsed = new Date(iso);
            if (!Number.isNaN(parsed.getTime())) {
                el.title = parsed.toLocaleString(getCurrentLanguage() === 'en' ? 'en' : 'zh-CN', { hour12: false });
            }
        }
    });
}

let relativeTimeInterval = null;
export function initializeRelativeTime() {
    updateRelativeTimes();
    if (relativeTimeInterval) clearInterval(relativeTimeInterval);
    relativeTimeInterval = setInterval(() => updateRelativeTimes(document), 60000);
    registerLanguageChangeHook(() => updateRelativeTimes(document));
}

function getPageContext() {
    const urlParams = new URLSearchParams(window.location.search);
    const currentPage = parseInt(urlParams.get('page'), 10) || Number(document.body?.dataset?.currentPage) || 1;
    const pageSize = Number(document.body?.dataset?.pageSize) || 20;
    const searchTerm = getSearchTerm();
    const tagFilter = urlParams.get('tag') || document.body?.dataset?.tagFilter || '';
    const maxMessageLength = Number(document.body?.dataset?.maxMessageLength) || 5000;
    return { currentPage, pageSize, searchTerm, tagFilter, maxMessageLength };
}

export function renderReplyItemHtml(reply, ctx = getPageContext()) {
    const safeMarkdown = escapeAttributeClient(reply.content);
    const fallbackHtml = escapeHtmlClient(reply.content);
    const displayTime = formatDisplayTimeClient(reply.created_at);
    const safeTimestamp = escapeAttributeClient(reply.created_at || '');
    const gradient = getAvatarGradient(reply.id);
    const suffix = getIdSuffix(reply.id);
    const searchHidden = ctx.searchTerm ? `<input type="hidden" name="q" value="${escapeAttributeClient(ctx.searchTerm)}">` : '';
    const tagHidden = ctx.tagFilter ? `<input type="hidden" name="tag" value="${escapeAttributeClient(ctx.tagFilter)}">` : '';

    return `
        <div class="reply-item group/item flex gap-3 py-3 first:pt-0 last:pb-0" data-reply-id="${reply.id}">
            <div class="flex-shrink-0 mt-1">
                <div class="w-6 h-6 text-[9px] rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-bold shadow-sm select-none ring-2 ring-background/50">
                    #${suffix}
                </div>
            </div>
            <div class="flex-1 min-w-0">
                <p class="text-[10px] font-medium text-muted-foreground mb-1" data-timestamp="${safeTimestamp}">${escapeHtmlClient(displayTime)}</p>
                <div class="reply-content prose prose-slate max-w-none text-xs dark:prose-invert" data-markdown="${safeMarkdown}">${fallbackHtml}</div>
            </div>
            <form action="/delete-reply" method="post" class="delete-reply-form flex-shrink-0 self-start opacity-0 group-hover/item:opacity-100 focus-within:opacity-100 transition-opacity">
                <input type="hidden" name="id" value="${reply.id}">
                <input type="hidden" name="page" value="${ctx.currentPage}">
                <input type="hidden" name="page_size" value="${ctx.pageSize}">
                ${searchHidden}
                ${tagHidden}
                <button type="submit" class="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition" data-i18n-title="deleteButton" title="${escapeAttributeClient(t('deleteButton'))}">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
            </form>
        </div>
    `.trim();
}

export function renderTagsHtml(tags = [], ctx = getPageContext()) {
    if (!Array.isArray(tags) || tags.length === 0) return '';
    const searchQuery = ctx.searchTerm ? `&q=${encodeURIComponent(ctx.searchTerm)}` : '';
    const items = tags.map((tag) => {
        const color = escapeAttributeClient(tag.color || '#6366f1');
        return `<a href="/?tag=${tag.id}&page_size=${ctx.pageSize}${searchQuery}" class="tag-item group inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-all hover:brightness-105 hover:shadow-sm active:scale-95" style="background-color: ${color}15; color: ${color};"><span class="opacity-40 transition-opacity group-hover:opacity-60">#</span>${escapeHtmlClient(tag.name)}</a>`;
    }).join('');
    return `<div class="message-tags flex flex-wrap gap-2 mt-3.5">${items}</div>`;
}

export function buildMessageCardElement(message, overrides = {}) {
    const ctx = { ...getPageContext(), ...overrides };
    const safeMarkdown = escapeAttributeClient(message.content);
    const fallbackHtml = escapeHtmlClient(message.content);
    const displayTime = formatDisplayTimeClient(message.created_at);
    const safeTimestamp = escapeAttributeClient(message.created_at || '');
    const gradient = getAvatarGradient(message.id);
    const suffix = getIdSuffix(message.id);
    const isPinned = Boolean(message.is_pinned);
    const tags = Array.isArray(message.tags) ? message.tags : [];
    const tagsCsv = tags.map((tag) => tag.name).join(', ');
    const replies = Array.isArray(message.replies) ? message.replies : [];

    const searchHidden = ctx.searchTerm ? `<input type="hidden" name="q" value="${escapeAttributeClient(ctx.searchTerm)}">` : '';
    const tagHidden = ctx.tagFilter ? `<input type="hidden" name="tag" value="${escapeAttributeClient(ctx.tagFilter)}">` : '';

    const pinBadge = isPinned
        ? `<span class="pin-badge inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary" data-i18n="pinnedBadge">${escapeHtmlClient(t('pinnedBadge'))}</span>`
        : '';
    const editedBadge = message.updated_at
        ? `<span class="edited-badge text-[10px] text-muted-foreground/60" title="${escapeAttributeClient(message.updated_at)}" data-i18n="editedBadge">${escapeHtmlClient(t('editedBadge'))}</span>`
        : '';

    const repliesListHtml = replies.length > 0
        ? `<div class="replies-list divide-y divide-border/50">${replies.map((r) => renderReplyItemHtml(r, ctx)).join('')}</div>`
        : '';
    const replyCountBadge = replies.length > 0
        ? `<span class="reply-count-badge text-[10px] text-muted-foreground/70">(${replies.length})</span>`
        : '';

    const li = document.createElement('li');
    li.id = `msg-${message.id}`;
    li.className = `message-item glass-card-hover group/reply rounded-xl text-card-foreground${isPinned ? ' is-pinned ring-1 ring-primary/35' : ''}`;
    li.dataset.messageId = String(message.id);
    li.dataset.pinned = isPinned ? 'true' : 'false';
    li.dataset.tags = tagsCsv;
    li.style.animation = 'slideIn 0.35s ease-out';

    li.innerHTML = `
        <div class="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-4">
            <div class="hidden sm:block flex-shrink-0 mt-0.5">
                <div class="w-10 h-10 text-xs rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-bold shadow-sm select-none ring-2 ring-background/50">
                    #${suffix}
                </div>
            </div>
            <div class="flex-1 min-w-0">
                <div class="msg-header-row flex items-center gap-2 mb-2">
                    <div class="sm:hidden flex-shrink-0">
                        <div class="w-6 h-6 text-[9px] rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-bold shadow-sm select-none ring-2 ring-background/50">
                            #${suffix}
                        </div>
                    </div>
                    ${pinBadge}
                    <p class="text-xs font-medium text-muted-foreground/70" data-timestamp="${safeTimestamp}">${escapeHtmlClient(displayTime)}</p>
                    ${editedBadge}
                </div>

                <div class="message-content prose prose-slate prose-sm max-w-none dark:prose-invert leading-7 text-foreground/90" data-markdown="${safeMarkdown}">${fallbackHtml}</div>

                <form action="/edit" method="post" class="edit-message-form hidden mt-3 space-y-2.5" data-message-id="${message.id}">
                    <input type="hidden" name="id" value="${message.id}">
                    <input type="hidden" name="page" value="${ctx.currentPage}">
                    <input type="hidden" name="page_size" value="${ctx.pageSize}">
                    ${searchHidden}
                    ${tagHidden}
                    <textarea name="content" rows="4" required maxlength="${ctx.maxMessageLength}" class="block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm leading-6 text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40">${escapeTextareaHtml(message.content)}</textarea>
                    <input type="text" name="tags" value="${escapeAttributeClient(tagsCsv)}" placeholder="${escapeAttributeClient(t('tagsPlaceholder'))}" data-i18n-placeholder="tagsPlaceholder" class="block w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40">
                    <div class="flex items-center justify-end gap-2">
                        <button type="button" class="edit-cancel-btn inline-flex h-8 items-center rounded-md border border-input bg-background px-3 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition" data-i18n="cancelButton">${escapeHtmlClient(t('cancelButton'))}</button>
                        <button type="submit" class="inline-flex h-8 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground shadow hover:bg-primary/90 transition" data-i18n="saveButton">${escapeHtmlClient(t('saveButton'))}</button>
                    </div>
                </form>

                ${renderTagsHtml(tags, ctx)}
            </div>
            <form action="/delete" method="post" class="delete-message-form flex shrink-0 items-center justify-end sm:self-start sm:ml-auto">
                <input type="hidden" name="id" value="${message.id}">
                <input type="hidden" name="page" value="${ctx.currentPage}">
                <input type="hidden" name="page_size" value="${ctx.pageSize}">
                ${searchHidden}
                ${tagHidden}
                <button type="submit" class="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-all active:scale-90 opacity-0 group-hover/reply:opacity-100 focus:opacity-100" data-i18n-title="deleteButton" title="${escapeAttributeClient(t('deleteButton'))}">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                </button>
            </form>
        </div>
        <div class="replies-section border-t border-border/50 mx-5 px-0 pb-4 pt-3.5">
            ${repliesListHtml}
            <div class="reply-form-container ${replies.length > 0 ? 'mt-3' : ''}">
                <button type="button" class="reply-toggle-btn inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition" data-message-id="${message.id}">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>
                    <span data-i18n="replyButton">${escapeHtmlClient(t('replyButton'))}</span>
                    ${replyCountBadge}
                </button>
                <form action="/reply" method="post" class="reply-form hidden mt-3" data-message-id="${message.id}">
                    <input type="hidden" name="message_id" value="${message.id}">
                    <input type="hidden" name="page" value="${ctx.currentPage}">
                    <input type="hidden" name="page_size" value="${ctx.pageSize}">
                    ${searchHidden}
                    ${tagHidden}
                    <div class="flex gap-2">
                        <textarea name="content" rows="2" required placeholder="${escapeAttributeClient(t('replyPlaceholder'))}" data-i18n-placeholder="replyPlaceholder" class="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-xs leading-5 text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40 resize-none"></textarea>
                        <div class="flex flex-col gap-1">
                            <button type="submit" class="inline-flex h-8 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow transition hover:bg-primary/90" data-i18n-title="replySubmit" title="${escapeAttributeClient(t('replySubmit'))}">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
                            </button>
                            <button type="button" class="reply-cancel-btn inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium text-muted-foreground shadow-sm transition hover:bg-accent hover:text-accent-foreground" data-i18n-title="cancelButton" title="${escapeAttributeClient(t('cancelButton'))}">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    `;

    return li;
}

export function buildEmptyStateElement(searchTerm = '') {
    const li = document.createElement('li');
    li.className = 'empty-state animate-fade-in flex flex-col items-center justify-center gap-5 rounded-2xl border border-dashed border-border bg-gradient-to-b from-card/80 to-card/40 p-14 text-center';
    const iconSvg = searchTerm
        ? '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'
        : '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
    const heading = searchTerm
        ? `<p class="text-base font-semibold text-foreground" data-i18n="emptySearch" data-term="${escapeAttributeClient(searchTerm)}">${escapeHtmlClient(t('emptySearch', { term: searchTerm }))}</p>`
        : `<p class="text-base font-semibold text-foreground" data-i18n="emptyDefault">${escapeHtmlClient(t('emptyDefault'))}</p>`;

    li.innerHTML = `
        <div class="relative rounded-full bg-gradient-to-br from-muted to-muted/50 p-5 shadow-inner">
            <svg xmlns="http://www.w3.org/2000/svg" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-muted-foreground/50">${iconSvg}</svg>
        </div>
        <div class="space-y-1.5">
            ${heading}
            <p class="text-xs text-muted-foreground" data-i18n="emptyHint">${escapeHtmlClient(t('emptyHint'))}</p>
        </div>
    `;
    return li;
}

// 按置顶优先 + ID 倒序将留言插入列表合适位置
export function insertMessageCardInOrder(li, listElement) {
    if (!li || !listElement) return;
    listElement.querySelector('.empty-state')?.remove();

    const isPinned = li.dataset.pinned === 'true';
    const msgId = Number(li.dataset.messageId) || 0;
    const items = Array.from(listElement.querySelectorAll(':scope > li[data-message-id]')).filter((el) => el !== li);

    for (const existing of items) {
        const existingPinned = existing.dataset.pinned === 'true';
        const existingId = Number(existing.dataset.messageId) || 0;

        if (isPinned && !existingPinned) {
            listElement.insertBefore(li, existing);
            return;
        }
        if (isPinned === existingPinned && msgId > existingId) {
            listElement.insertBefore(li, existing);
            return;
        }
    }
    listElement.appendChild(li);
}

export function trimMessageList(listElement, pageSize) {
    const maxItems = Number(pageSize) || Number(document.body?.dataset?.pageSize) || 20;
    const items = listElement.querySelectorAll(':scope > li[data-message-id]');
    if (items.length <= maxItems) return;
    Array.from(items).slice(maxItems).forEach((item) => item.remove());
}

export function updateStatsCounters({ total, totalEver, delta } = {}) {
    const statsTotalEl = document.querySelector('[data-i18n="statsTotal"]');
    if (statsTotalEl) {
        const current = parseInt(statsTotalEl.dataset.count ?? statsTotalEl.dataset.total, 10) || 0;
        const next = typeof total === 'number' ? total : Math.max(0, current + (delta || 0));
        statsTotalEl.dataset.count = String(next);
        statsTotalEl.textContent = t('statsTotal', { count: next });
    }

    const statsEverEl = document.querySelector('[data-i18n="statsEver"]');
    if (statsEverEl) {
        const current = parseInt(statsEverEl.dataset.count ?? statsEverEl.dataset.total, 10) || 0;
        const next = typeof totalEver === 'number'
            ? totalEver
            : (delta && delta > 0 ? current + delta : current);
        statsEverEl.dataset.count = String(next);
        statsEverEl.textContent = t('statsEver', { count: next });
    }
}
