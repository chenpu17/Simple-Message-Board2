// 新留言自动轮询（首页未过滤状态下定时同步其他客户端提交的留言）

import {
    buildMessageCardElement,
    insertMessageCardInOrder,
    trimMessageList,
    updateStatsCounters
} from './render.js';
import { initializeMessageCardInteractions } from './actions.js';

export function initializeAutoRefresh() {
    const urlParams = new URLSearchParams(window.location.search);
    const currentPage = parseInt(urlParams.get('page'), 10) || 1;
    const searchQuery = urlParams.get('q') || '';
    const tagFilter = urlParams.get('tag') || '';

    if (currentPage !== 1 || searchQuery.trim() !== '' || tagFilter.trim() !== '') {
        return;
    }

    const messageList = document.getElementById('message-list');
    if (!messageList) return;

    const getLatestId = () => {
        let maxId = 0;
        messageList.querySelectorAll('li[data-message-id]').forEach((li) => {
            const id = parseInt(li.dataset.messageId, 10);
            if (!Number.isNaN(id) && id > maxId) maxId = id;
        });
        return maxId;
    };

    const POLL_INTERVAL = 5000;
    const pageSize = Number(document.body?.dataset?.pageSize) || 20;
    let lastSeenId = getLatestId();

    const pollNewMessages = async () => {
        if (document.hidden) return;
        lastSeenId = Math.max(lastSeenId, getLatestId());
        try {
            const response = await fetch(`/api/messages?since_id=${lastSeenId}&limit=${pageSize}`);
            if (!response.ok) return;

            const payload = await response.json();
            const messages = Array.isArray(payload) ? payload : payload?.messages;
            if (!Array.isArray(messages) || messages.length === 0) return;

            let insertedCount = 0;
            messages.forEach((msg) => {
                if (typeof msg.id === 'number' && msg.id > lastSeenId) {
                    lastSeenId = msg.id;
                }
                if (messageList.querySelector(`li[data-message-id="${msg.id}"]`)) {
                    return;
                }
                const li = buildMessageCardElement(msg);
                insertMessageCardInOrder(li, messageList);
                initializeMessageCardInteractions(li);
                insertedCount += 1;
            });

            if (insertedCount > 0) {
                trimMessageList(messageList, pageSize);
                updateStatsCounters({ delta: insertedCount });
            }
        } catch (error) {
            console.error('Failed to poll new messages:', error);
        }
    };

    setInterval(pollNewMessages, POLL_INTERVAL);
}
