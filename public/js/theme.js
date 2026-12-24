// 主题管理（亮色 / 暗色 / 霓虹 + 代码高亮样式表同步）

import { t, registerLanguageChangeHook } from './i18n.js';

const VALID_THEMES = ['light', 'dark', 'cyberpunk'];

export function getCurrentTheme() {
    const root = document.documentElement;
    if (root.classList.contains('cyberpunk')) return 'cyberpunk';
    if (root.classList.contains('dark')) return 'dark';
    return 'light';
}

export function loadThemeCSS(theme) {
    const normalized = VALID_THEMES.includes(theme) ? theme : 'light';

    let link = document.getElementById('theme-stylesheet');
    if (!link) {
        link = document.createElement('link');
        link.id = 'theme-stylesheet';
        link.rel = 'stylesheet';
        document.head.appendChild(link);
    }
    const desiredThemeHref = `/static/themes/theme-${normalized}.css`;
    if (!link.getAttribute('href')?.endsWith(desiredThemeHref)) {
        link.href = desiredThemeHref;
    }

    // 同步切换 Highlight.js 亮色/暗色主题，解决暗色与霓虹模式下代码块高对比度问题
    let hljsLink = document.getElementById('hljs-stylesheet');
    if (!hljsLink) {
        hljsLink = document.createElement('link');
        hljsLink.id = 'hljs-stylesheet';
        hljsLink.rel = 'stylesheet';
        document.head.appendChild(hljsLink);
    }
    const desiredHljsHref = normalized === 'light'
        ? '/static/vendor/hljs-github.min.css'
        : '/static/vendor/hljs-github-dark.min.css';
    if (!hljsLink.getAttribute('href')?.endsWith(desiredHljsHref)) {
        hljsLink.href = desiredHljsHref;
    }
}

export function updateThemeToggle(mode) {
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

    if (icon) icon.textContent = iconText;
    if (label) label.textContent = t(labelKey);
}

function persistTheme(value) {
    try {
        localStorage.setItem('theme', value);
    } catch (_) {
        // ignore storage errors
    }
}

export function applyTheme(mode) {
    const normalized = VALID_THEMES.includes(mode) ? mode : 'light';
    const root = document.documentElement;
    root.classList.remove('light', 'dark', 'cyberpunk');
    if (normalized === 'cyberpunk') {
        root.classList.add('dark', 'cyberpunk');
    } else {
        root.classList.add(normalized);
    }
    root.dataset.theme = normalized;

    loadThemeCSS(normalized);
    updateThemeToggle(normalized);
}

export function initializeTheme() {
    const themeToggle = document.getElementById('theme-toggle');
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    let stored = null;
    try {
        stored = localStorage.getItem('theme');
    } catch (_) {
        stored = null;
    }

    const initial = VALID_THEMES.includes(stored)
        ? stored
        : (media && media.matches ? 'dark' : 'light');

    applyTheme(initial);

    themeToggle?.addEventListener('click', () => {
        const current = getCurrentTheme();
        const next = VALID_THEMES[(VALID_THEMES.indexOf(current) + 1) % VALID_THEMES.length];
        persistTheme(next);
        applyTheme(next);
    });

    media?.addEventListener('change', (event) => {
        let saved = null;
        try {
            saved = localStorage.getItem('theme');
        } catch (_) {
            saved = null;
        }
        if (saved && VALID_THEMES.includes(saved)) return;
        applyTheme(event.matches ? 'dark' : 'light');
    });

    registerLanguageChangeHook(() => {
        updateThemeToggle(getCurrentTheme());
    });
}
