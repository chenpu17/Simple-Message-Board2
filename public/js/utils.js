// 通用客户端工具函数与网络请求封装

let adminModalOpener = null;

export function registerAdminModalOpener(fn) {
    adminModalOpener = fn;
}

export function triggerAdminModal(fromUnauthorized = false) {
    if (typeof adminModalOpener === 'function') {
        adminModalOpener(fromUnauthorized);
    }
}

export function decodeEntities(value = '') {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = String(value ?? '');
    return textarea.value;
}

export function escapeAttributeClient(value = '') {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '&#10;');
}

export function escapeHtmlClient(value = '') {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, '<br>');
}

export function escapeTextareaHtml(value = '') {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export function getSearchTerm() {
    const body = document.body;
    const term = body?.dataset?.searchTerm || '';
    return String(term).trim();
}

const AVATAR_GRADIENTS = [
    'from-pink-500 to-rose-500',
    'from-orange-400 to-red-500',
    'from-amber-400 to-orange-500',
    'from-lime-400 to-emerald-500',
    'from-green-400 to-emerald-600',
    'from-teal-400 to-cyan-500',
    'from-sky-400 to-blue-500',
    'from-indigo-400 to-purple-500',
    'from-violet-400 to-fuchsia-500',
    'from-purple-400 to-pink-500',
    'from-slate-400 to-zinc-500'
];

export function getAvatarGradient(id) {
    const num = Math.abs(Number(id) || 0);
    return AVATAR_GRADIENTS[num % AVATAR_GRADIENTS.length];
}

export function getIdSuffix(id) {
    const s = String(id ?? '');
    return s.length > 2 ? s.slice(-2) : s;
}

export function formatDisplayTimeClient(isoString) {
    const date = isoString ? new Date(isoString) : new Date();
    if (Number.isNaN(date.getTime())) {
        return new Date().toLocaleString('zh-CN', { hour12: false });
    }
    return date.toLocaleString('zh-CN', { hour12: false });
}

export function showToast(message, type = 'default') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-foreground px-4 py-2.5 text-sm font-medium text-background shadow-lg shadow-black/10 transition-all duration-300 translate-y-8 opacity-0';

    if (type === 'success') {
        const iconSpan = document.createElement('span');
        iconSpan.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
        toast.appendChild(iconSpan);
    } else if (type === 'error') {
        const iconSpan = document.createElement('span');
        iconSpan.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>';
        toast.appendChild(iconSpan);
    }

    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    toast.appendChild(textSpan);

    container.appendChild(toast);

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

function ensureConfirmDialog() {
    let dialog = document.getElementById('confirm-dialog');
    if (dialog) return dialog;

    dialog = document.createElement('div');
    dialog.id = 'confirm-dialog';
    dialog.className = 'fixed inset-0 z-50 hidden';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.innerHTML = `
        <div class="confirm-backdrop fixed inset-0 bg-black/50 backdrop-blur-sm"></div>
        <div class="confirm-content fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 class="confirm-title text-lg font-semibold text-foreground mb-2"></h3>
            <p class="confirm-message text-sm text-muted-foreground mb-6"></p>
            <div class="flex justify-end gap-3">
                <button type="button" class="confirm-no inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium transition hover:bg-accent hover:text-accent-foreground"></button>
                <button type="button" class="confirm-yes inline-flex h-10 items-center justify-center rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground transition hover:bg-destructive/90"></button>
            </div>
        </div>
    `;
    document.body.appendChild(dialog);
    return dialog;
}

export function showConfirmDialog(title, message, yesLabel, noLabel, onConfirm) {
    const dialog = ensureConfirmDialog();
    const titleEl = dialog.querySelector('.confirm-title');
    const messageEl = dialog.querySelector('.confirm-message');
    const yesBtn = dialog.querySelector('.confirm-yes');
    const noBtn = dialog.querySelector('.confirm-no');
    const backdrop = dialog.querySelector('.confirm-backdrop');

    titleEl.textContent = title;
    messageEl.textContent = message;
    yesBtn.textContent = yesLabel;
    noBtn.textContent = noLabel;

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
        if (e.key === 'Enter' && document.activeElement === yesBtn) {
            e.preventDefault();
            onConfirm();
            close();
        }
    };

    document.addEventListener('keydown', handleKeydown);
    backdrop.onclick = close;
    noBtn.onclick = close;
    yesBtn.onclick = () => {
        onConfirm();
        close();
    };
    noBtn.focus();
}

export async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('X-Requested-With', 'fetch');
    headers.set('Accept', 'application/json');

    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers
    });

    let data = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
        try {
            data = await response.json();
        } catch (_) {
            data = null;
        }
    }

    if (response.status === 401) {
        triggerAdminModal(true);
    }

    return { ok: response.ok, status: response.status, data };
}
