// 留言与回复交互动作：复制、分享、置顶、内联编辑、AJAX 提交/回复/删除、数据导出导入、管理口令弹窗

import {
    escapeHtmlClient,
    getSearchTerm,
    showToast,
    showConfirmDialog,
    apiFetch,
    registerAdminModalOpener
} from './utils.js';
import { t, registerLanguageChangeHook } from './i18n.js';
import { copyTextToClipboard, flashCopyButton, extractCleanPlainText } from './clipboard.js';
import {
    ICON_COPY_SVG,
    ICON_LINK_SVG,
    ICON_EDIT_SVG,
    ICON_PIN_SVG,
    renderMarkdownElements,
    renderReplyMarkdown,
    applySearchHighlight
} from './markdown.js';
import {
    initializeCollapsibleContent,
    initializeReplyCompression,
    refreshRepliesContainer,
    expandRepliesList
} from './collapse.js';
import {
    applyResponsiveTags,
    clearDraft,
    refreshTagCache,
    syncTagSidebars
} from './editor.js';
import {
    buildMessageCardElement,
    buildEmptyStateElement,
    renderReplyItemHtml,
    renderTagsHtml,
    insertMessageCardInOrder,
    trimMessageList,
    updateStatsCounters,
    updateRelativeTimes
} from './render.js';

function createActionButton(className, iconSvg, labelKey, titleKey) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.dataset.copyIgnore = 'true';
    btn.dataset.i18nTitle = titleKey || labelKey;
    const titleText = t(titleKey || labelKey);
    btn.title = titleText;
    btn.setAttribute('aria-label', titleText);
    btn.innerHTML = iconSvg + (labelKey ? `<span class="btn-label" data-i18n="${labelKey}">${escapeHtmlClient(t(labelKey))}</span>` : '');
    return btn;
}

function updatePinButtonVisual(pinBtn, isPinned) {
    if (!pinBtn) return;
    const key = isPinned ? 'unpinButton' : 'pinButton';
    pinBtn.classList.toggle('is-pinned-active', isPinned);
    pinBtn.dataset.i18nTitle = key;
    const labelText = t(key);
    pinBtn.title = labelText;
    pinBtn.setAttribute('aria-label', labelText);
    const labelSpan = pinBtn.querySelector('.btn-label');
    if (labelSpan) {
        labelSpan.dataset.i18n = key;
        labelSpan.textContent = labelText;
    }
}

export function enhanceMessageActions(root = document) {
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
            li.id = `msg-${li.dataset.messageId}`;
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

        // 1. 复制原文按钮
        const copyBtn = createActionButton('msg-action-btn', ICON_COPY_SVG, 'copyButton', 'copyButton');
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

        // 2. 编辑按钮
        const editBtn = createActionButton('msg-action-btn', ICON_EDIT_SVG, 'editButton', 'editButton');
        editBtn.dataset.action = 'edit-message';
        editBtn.addEventListener('click', () => {
            const form = li.querySelector('.edit-message-form');
            if (!form) return;
            const willShow = form.classList.contains('hidden');
            form.classList.toggle('hidden', !willShow);
            if (willShow) {
                const ta = form.querySelector('textarea[name="content"]');
                const tagsField = form.querySelector('input[name="tags"]');
                if (ta) {
                    ta.value = contentEl.getAttribute('data-markdown') || '';
                    ta.focus();
                    ta.setSelectionRange(ta.value.length, ta.value.length);
                }
                if (tagsField) {
                    tagsField.value = li.dataset.tags || '';
                }
            }
        });
        actions.appendChild(editBtn);

        // 3. 置顶 / 取消置顶按钮
        const isPinned = li.dataset.pinned === 'true';
        const pinKey = isPinned ? 'unpinButton' : 'pinButton';
        const pinBtn = createActionButton('msg-action-btn', ICON_PIN_SVG, pinKey, pinKey);
        pinBtn.dataset.action = 'toggle-pin';
        updatePinButtonVisual(pinBtn, isPinned);
        pinBtn.addEventListener('click', async () => {
            const messageId = li.dataset.messageId;
            if (!messageId) return;
            pinBtn.disabled = true;
            try {
                const body = new URLSearchParams({ id: messageId });
                const { ok, data } = await apiFetch('/pin', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: body.toString()
                });
                if (!ok || !data?.ok) {
                    showToast(data?.error || t('pinFailed'), 'error');
                    return;
                }
                const nextPinned = Boolean(data.is_pinned);
                li.dataset.pinned = nextPinned ? 'true' : 'false';
                li.classList.toggle('is-pinned', nextPinned);
                li.classList.toggle('ring-1', nextPinned);
                li.classList.toggle('ring-primary/35', nextPinned);
                updatePinButtonVisual(pinBtn, nextPinned);

                const existingBadge = headerRow.querySelector('.pin-badge');
                if (nextPinned && !existingBadge) {
                    const badge = document.createElement('span');
                    badge.className = 'pin-badge inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary';
                    badge.dataset.i18n = 'pinnedBadge';
                    badge.textContent = t('pinnedBadge');
                    headerRow.insertBefore(badge, timeEl);
                } else if (!nextPinned && existingBadge) {
                    existingBadge.remove();
                }

                const listEl = document.getElementById('message-list');
                if (listEl) {
                    insertMessageCardInOrder(li, listEl);
                }
                showToast(t(nextPinned ? 'pinSuccess' : 'unpinSuccess'), 'success');
            } catch (_) {
                showToast(t('pinFailed'), 'error');
            } finally {
                pinBtn.disabled = false;
            }
        });
        actions.appendChild(pinBtn);

        // 4. 分享锚点链接按钮
        const shareBtn = createActionButton('msg-action-btn', ICON_LINK_SVG, null, 'shareLink');
        shareBtn.dataset.action = 'share-link';
        shareBtn.addEventListener('click', async () => {
            const url = `${window.location.origin}${window.location.pathname}${window.location.search}#msg-${li.dataset.messageId}`;
            const ok = await copyTextToClipboard(url);
            flashCopyButton(shareBtn, ok, null);
            showToast(t(ok ? 'shareCopied' : 'copyFailure'), ok ? 'success' : 'error');
        });
        actions.appendChild(shareBtn);

        headerRow.appendChild(actions);
    });
}

export function enhanceReplyActions(root = document) {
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

        const copyBtn = createActionButton('reply-action-btn', ICON_COPY_SVG, 'copyButton', 'copyButton');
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

export function initializeReplyForms(root = document) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;

    scope.querySelectorAll('.reply-toggle-btn').forEach((btn) => {
        if (btn.dataset.replyToggleBound === 'true') return;
        btn.dataset.replyToggleBound = 'true';
        btn.addEventListener('click', () => {
            const messageId = btn.dataset.messageId;
            const container = btn.closest('li[data-message-id]') || document;
            const form = container.querySelector(`.reply-form[data-message-id="${messageId}"]`);
            if (form) {
                const willShow = form.classList.contains('hidden');
                form.classList.toggle('hidden', !willShow);
                if (willShow) {
                    form.querySelector('textarea')?.focus();
                }
            }
        });
    });

    scope.querySelectorAll('.reply-cancel-btn').forEach((btn) => {
        if (btn.dataset.replyCancelBound === 'true') return;
        btn.dataset.replyCancelBound = 'true';
        btn.addEventListener('click', () => {
            const form = btn.closest('.reply-form');
            if (form) {
                form.classList.add('hidden');
                const ta = form.querySelector('textarea');
                if (ta) ta.value = '';
            }
        });
    });

    scope.querySelectorAll('.reply-form textarea').forEach((textarea) => {
        if (textarea.dataset.replyKeydownBound === 'true') return;
        textarea.dataset.replyKeydownBound = 'true';
        textarea.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                if (typeof textarea.form?.requestSubmit === 'function') {
                    textarea.form.requestSubmit();
                } else {
                    textarea.form?.submit();
                }
            } else if (event.key === 'Escape') {
                textarea.closest('.reply-form')?.classList.add('hidden');
            }
        });
    });

    // 内联编辑表单取消与快捷键
    scope.querySelectorAll('.edit-cancel-btn').forEach((btn) => {
        if (btn.dataset.editCancelBound === 'true') return;
        btn.dataset.editCancelBound = 'true';
        btn.addEventListener('click', () => {
            btn.closest('.edit-message-form')?.classList.add('hidden');
        });
    });

    scope.querySelectorAll('.edit-message-form textarea, .edit-message-form input[name="tags"]').forEach((field) => {
        if (field.dataset.editKeydownBound === 'true') return;
        field.dataset.editKeydownBound = 'true';
        field.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                if (typeof field.form?.requestSubmit === 'function') {
                    field.form.requestSubmit();
                } else {
                    field.form?.submit();
                }
            } else if (event.key === 'Escape') {
                field.closest('.edit-message-form')?.classList.add('hidden');
            }
        });
    });

    renderReplyMarkdown(scope);
}

export function initializeMessageCardInteractions(li) {
    if (!li) return;
    renderMarkdownElements(li, '.message-content[data-markdown]');
    applySearchHighlight(li);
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
}

function serializeForm(form) {
    const params = new URLSearchParams();
    const formData = new FormData(form);
    for (const [k, v] of formData.entries()) {
        params.append(k, String(v));
    }
    return params.toString();
}

export function initializeAjaxForms() {
    // 1. 新建留言 AJAX 提交（失败不丢草稿，成功无刷新插入卡片）
    const messageForm = document.getElementById('message-form');
    if (messageForm) {
        messageForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const textarea = document.getElementById('message');
            const tagsInput = document.getElementById('tags-input');
            const submitBtn = document.getElementById('submit-message-btn');
            const content = textarea?.value.trim() || '';
            if (!content) {
                showToast(t('emptyContentError'), 'error');
                textarea?.focus();
                return;
            }

            if (submitBtn) submitBtn.disabled = true;
            try {
                const { ok, data } = await apiFetch('/submit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: serializeForm(messageForm)
                });
                if (!ok || !data?.ok) {
                    showToast(data?.error || t('submitFailed'), 'error');
                    return;
                }

                if (textarea) textarea.value = '';
                if (tagsInput) tagsInput.value = '';
                clearDraft();

                // 如果停留在预览标签，切回编辑标签
                const editTab = messageForm.querySelector('.tab-btn[data-tab="edit"]');
                if (editTab && !editTab.classList.contains('active')) {
                    editTab.click();
                }

                const urlParams = new URLSearchParams(window.location.search);
                const currentPage = parseInt(urlParams.get('page'), 10) || Number(document.body?.dataset?.currentPage) || 1;
                const searchQuery = urlParams.get('q') || document.body?.dataset?.searchTerm || '';
                const tagFilter = urlParams.get('tag') || document.body?.dataset?.tagFilter || '';
                const pageSize = Number(document.body?.dataset?.pageSize) || 20;

                // 如果当前在非首页或处于搜索/标签过滤视图，跳转回首页以展示刚提交的留言
                if (currentPage > 1 || searchQuery.trim() !== '' || tagFilter.trim() !== '') {
                    window.location.href = `/?submitted=1&page_size=${pageSize}`;
                    return;
                }

                const listEl = document.getElementById('message-list');
                if (listEl && data.message) {
                    const existing = listEl.querySelector(`li[data-message-id="${data.message.id}"]`);
                    if (!existing) {
                        const li = buildMessageCardElement(data.message);
                        insertMessageCardInOrder(li, listEl);
                        initializeMessageCardInteractions(li);
                        trimMessageList(listEl, pageSize);
                    }
                }

                updateStatsCounters({
                    total: data.total_messages,
                    totalEver: data.total_messages_ever
                });
                refreshTagCache().then(syncTagSidebars);
                showToast(t('submitSuccess'), 'success');
            } catch (_) {
                showToast(t('submitFailed'), 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    // 2. 事件委托处理：内联编辑、新增答复、删除留言、删除答复
    document.addEventListener('submit', async (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;

        // 编辑留言
        if (form.classList.contains('edit-message-form')) {
            event.preventDefault();
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;
            try {
                const { ok, data } = await apiFetch('/edit', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: serializeForm(form)
                });
                if (!ok || !data?.ok || !data.message) {
                    showToast(data?.error || t('editFailed'), 'error');
                    return;
                }
                const li = form.closest('li[data-message-id]');
                if (li) {
                    const updated = data.message;
                    const contentEl = li.querySelector('.message-content');
                    if (contentEl) {
                        contentEl.setAttribute('data-markdown', updated.content);
                        renderMarkdownElements(li, '.message-content[data-markdown]');
                        applySearchHighlight(li);
                        initializeCollapsibleContent(li);
                    }

                    // 更新标签展示与 data-tags
                    const tags = Array.isArray(updated.tags) ? updated.tags : [];
                    li.dataset.tags = tags.map((item) => item.name).join(', ');
                    const oldTags = li.querySelector('.message-tags');
                    const newTagsHtml = renderTagsHtml(tags);
                    if (newTagsHtml) {
                        const tmp = document.createElement('div');
                        tmp.innerHTML = newTagsHtml;
                        const newTagsEl = tmp.firstElementChild;
                        if (oldTags) {
                            oldTags.replaceWith(newTagsEl);
                        } else {
                            form.insertAdjacentElement('afterend', newTagsEl);
                        }
                        applyResponsiveTags(newTagsEl);
                    } else if (oldTags) {
                        oldTags.remove();
                    }

                    // 添加或更新已编辑标记
                    const headerRow = li.querySelector('.msg-header-row');
                    if (headerRow && updated.updated_at) {
                        let editedEl = headerRow.querySelector('.edited-badge');
                        if (!editedEl) {
                            editedEl = document.createElement('span');
                            editedEl.className = 'edited-badge text-[10px] text-muted-foreground/60';
                            editedEl.dataset.i18n = 'editedBadge';
                            editedEl.textContent = t('editedBadge');
                            const actionsEl = headerRow.querySelector('.msg-actions');
                            headerRow.insertBefore(editedEl, actionsEl || null);
                        }
                        editedEl.title = updated.updated_at;
                    }
                }
                form.classList.add('hidden');
                refreshTagCache().then(syncTagSidebars);
                showToast(t('editSuccess'), 'success');
            } catch (_) {
                showToast(t('editFailed'), 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
            return;
        }

        // 发布答复
        if (form.classList.contains('reply-form')) {
            event.preventDefault();
            const ta = form.querySelector('textarea[name="content"]');
            if (!ta?.value.trim()) {
                ta?.focus();
                return;
            }
            const submitBtn = form.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;
            try {
                const { ok, data } = await apiFetch('/reply', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: serializeForm(form)
                });
                if (!ok || !data?.ok || !data.reply) {
                    showToast(data?.error || t('replyFailed'), 'error');
                    return;
                }
                const li = form.closest('li[data-message-id]');
                if (li) {
                    const section = li.querySelector('.replies-section');
                    let list = section?.querySelector('.replies-list');
                    if (!list && section) {
                        list = document.createElement('div');
                        list.className = 'replies-list divide-y divide-border/50';
                        const formContainer = section.querySelector('.reply-form-container');
                        section.insertBefore(list, formContainer || null);
                    }
                    if (list) {
                        const tmp = document.createElement('div');
                        tmp.innerHTML = renderReplyItemHtml(data.reply);
                        const replyItem = tmp.firstElementChild;
                        list.appendChild(replyItem);
                        renderReplyMarkdown(replyItem);
                        enhanceReplyActions(replyItem);
                        updateRelativeTimes(replyItem);
                        refreshRepliesContainer(li);
                        initializeReplyCompression(li);
                        expandRepliesList(li);
                        list.scrollTop = list.scrollHeight;
                    }
                }
                ta.value = '';
                form.classList.add('hidden');
                showToast(t('replySuccess'), 'success');
            } catch (_) {
                showToast(t('replyFailed'), 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
            return;
        }

        // 删除答复
        if (form.classList.contains('delete-reply-form') || form.action?.includes('/delete-reply')) {
            event.preventDefault();
            showConfirmDialog(
                t('confirmDeleteTitle'),
                t('confirmDeleteReply'),
                t('confirmYes'),
                t('confirmNo'),
                async () => {
                    try {
                        const { ok, data } = await apiFetch('/delete-reply', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                            body: serializeForm(form)
                        });
                        if (!ok || !data?.ok) {
                            showToast(data?.error || t('deleteFailed'), 'error');
                            return;
                        }
                        const li = form.closest('li[data-message-id]');
                        form.closest('.reply-item')?.remove();
                        if (li) refreshRepliesContainer(li);
                        showToast(t('deleteSuccess'), 'success');
                    } catch (_) {
                        showToast(t('deleteFailed'), 'error');
                    }
                }
            );
            return;
        }

        // 删除留言
        if (form.classList.contains('delete-message-form') || form.action?.includes('/delete')) {
            event.preventDefault();
            showConfirmDialog(
                t('confirmDeleteTitle'),
                t('confirmDeleteMessage'),
                t('confirmYes'),
                t('confirmNo'),
                async () => {
                    try {
                        const { ok, data } = await apiFetch('/delete', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                            body: serializeForm(form)
                        });
                        if (!ok || !data?.ok) {
                            showToast(data?.error || t('deleteFailed'), 'error');
                            return;
                        }
                        form.closest('li[data-message-id]')?.remove();
                        const urlParams = new URLSearchParams(window.location.search);
                        const currentPage = parseInt(urlParams.get('page'), 10) || Number(document.body?.dataset?.currentPage) || 1;
                        const searchTerm = getSearchTerm();
                        const tagFilter = urlParams.get('tag') || document.body?.dataset?.tagFilter || '';
                        const isFiltered = searchTerm !== '' || tagFilter !== '';

                        if (isFiltered) {
                            updateStatsCounters({ delta: -1 });
                        } else {
                            updateStatsCounters({ total: data.total_messages });
                        }

                        const listEl = document.getElementById('message-list');
                        const remaining = listEl ? listEl.querySelectorAll(':scope > li[data-message-id]').length : 0;
                        if (remaining === 0) {
                            if (currentPage > 1) {
                                urlParams.set('page', String(currentPage - 1));
                                window.location.href = `${window.location.pathname}?${urlParams.toString()}`;
                                return;
                            }
                            if (listEl && !listEl.querySelector('.empty-state')) {
                                listEl.appendChild(buildEmptyStateElement(searchTerm));
                            }
                        }

                        refreshTagCache().then(syncTagSidebars);
                        showToast(t('deleteSuccess'), 'success');
                    } catch (_) {
                        showToast(t('deleteFailed'), 'error');
                    }
                }
            );
        }
    });
}

export function initializeAdminAuth() {
    const authBtn = document.getElementById('admin-auth-btn');
    const modal = document.getElementById('admin-modal');
    const form = document.getElementById('admin-token-form');
    const tokenInput = document.getElementById('admin-token-input');
    const logoutBtn = document.getElementById('admin-logout-btn');
    if (!modal) return;

    const syncAdminUI = (authorized) => {
        document.body.dataset.adminAuthorized = authorized ? 'true' : 'false';
        if (authBtn) {
            const icon = authBtn.querySelector('.admin-status-icon');
            const label = authBtn.querySelector('.admin-status-label');
            if (icon) icon.textContent = authorized ? '🔓' : '🔒';
            if (label) {
                label.dataset.i18n = authorized ? 'adminUnlocked' : 'adminLocked';
                label.textContent = t(authorized ? 'adminUnlocked' : 'adminLocked');
            }
        }
        if (logoutBtn) {
            logoutBtn.classList.toggle('hidden', !authorized);
        }
    };

    const openModal = (fromUnauthorized = false) => {
        const isAuthorized = fromUnauthorized ? false : document.body.dataset.adminAuthorized === 'true';
        syncAdminUI(isAuthorized);
        modal.classList.remove('hidden');
        setTimeout(() => tokenInput?.focus(), 50);
    };

    const closeModal = () => {
        modal.classList.add('hidden');
        if (tokenInput) tokenInput.value = '';
    };

    registerAdminModalOpener(openModal);

    authBtn?.addEventListener('click', openModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.closest('[data-close-admin-modal]')) {
            closeModal();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeModal();
        }
    });

    form?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const token = tokenInput?.value.trim() || '';
        if (!token) return;
        try {
            const res = await fetch('/api/admin/verify', {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ token })
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok) {
                showToast(data?.error || t('adminInvalidToken'), 'error');
                return;
            }
            syncAdminUI(true);
            closeModal();
            showToast(t('adminUnlockSuccess'), 'success');
        } catch (_) {
            showToast(t('adminInvalidToken'), 'error');
        }
    });

    logoutBtn?.addEventListener('click', async () => {
        try {
            await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
            syncAdminUI(false);
            closeModal();
            showToast(t('adminLockSuccess'), 'success');
        } catch (_) {
            // ignore
        }
    });
}

export function initializeDataMenu() {
    const btn = document.getElementById('data-menu-btn');
    const dropdown = document.getElementById('data-menu-dropdown');
    const importBtn = document.getElementById('import-json-btn');
    const fileInput = document.getElementById('import-file-input');
    if (!btn || !dropdown) return;

    const close = () => {
        dropdown.classList.add('hidden');
        btn.setAttribute('aria-expanded', 'false');
    };

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = dropdown.classList.contains('hidden');
        dropdown.classList.toggle('hidden', !willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
        if (!dropdown.classList.contains('hidden') && !e.target.closest('#data-menu-container')) {
            close();
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !dropdown.classList.contains('hidden')) {
            close();
        }
    });

    importBtn?.addEventListener('click', () => {
        close();
        fileInput?.click();
    });

    fileInput?.addEventListener('change', async () => {
        const file = fileInput.files?.[0];
        fileInput.value = '';
        if (!file) return;

        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (!parsed || !Array.isArray(parsed.messages)) {
                showToast(t('importFailed'), 'error');
                return;
            }
            const { ok, data } = await apiFetch('/api/import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(parsed)
            });
            if (!ok || !data?.ok) {
                showToast(data?.error || t('importFailed'), 'error');
                return;
            }
            showToast(t('importSuccess', { n: data.imported ?? 0 }), 'success');
            setTimeout(() => window.location.reload(), 800);
        } catch (_) {
            showToast(t('importFailed'), 'error');
        }
    });
}

export function initializeMessageAnchors() {
    document.querySelectorAll('li[data-message-id]').forEach((li) => {
        li.id = `msg-${li.dataset.messageId}`;
    });

    const hash = window.location.hash;
    if (!hash || !hash.startsWith('#msg-')) return;
    const target = document.getElementById(hash.slice(1));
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

export function checkSubmitSuccess() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('submitted') === '1') {
        showToast(t('submitSuccess'), 'success');
        params.delete('submitted');
        const newUrl = params.toString()
            ? `${window.location.pathname}?${params.toString()}`
            : window.location.pathname;
        window.history.replaceState({}, '', newUrl);
    }
}

registerLanguageChangeHook(() => {
    document.querySelectorAll('li[data-message-id]').forEach((li) => {
        const pinBtn = li.querySelector('.msg-action-btn[data-action="toggle-pin"]');
        if (pinBtn) {
            updatePinButtonVisual(pinBtn, li.dataset.pinned === 'true');
        }
    });
});
