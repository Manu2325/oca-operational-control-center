let currentTab = 'collection';
let autoRefreshTimer = null;
const REFRESH_INTERVAL_MS = 15 * 60 * 1000;

// Paletas de colores de acento (con variante oscura para máximo contraste en modo claro)
const AGENT_THEMES = {
    amber: {
        primary: '#f59e0b',
        lightPrimary: '#d97706',
        hover: '#fbbf24',
        secondary: '#38bdf8',
        soft: 'rgba(245, 158, 11, 0.14)',
        glow: 'rgba(245, 158, 11, 0.35)'
    },
    cyan: {
        primary: '#06b6d4',
        lightPrimary: '#0284c7',
        hover: '#22d3ee',
        secondary: '#38bdf8',
        soft: 'rgba(6, 182, 212, 0.14)',
        glow: 'rgba(6, 182, 212, 0.38)'
    },
    emerald: {
        primary: '#10b981',
        lightPrimary: '#059669',
        hover: '#34d399',
        secondary: '#38bdf8',
        soft: 'rgba(16, 185, 129, 0.14)',
        glow: 'rgba(16, 185, 129, 0.35)'
    },
    violet: {
        primary: '#8b5cf6',
        lightPrimary: '#7c3aed',
        hover: '#a78bfa',
        secondary: '#38bdf8',
        soft: 'rgba(139, 92, 246, 0.15)',
        glow: 'rgba(139, 92, 246, 0.38)'
    },
    rose: {
        primary: '#f43f5e',
        lightPrimary: '#e11d48',
        hover: '#fb7185',
        secondary: '#38bdf8',
        soft: 'rgba(244, 63, 94, 0.14)',
        glow: 'rgba(244, 63, 94, 0.35)'
    }
};

// Los 5 modos de fondo idénticos a EQ & FP Operational Control Center
const BG_MODES = {
    midnight: { icon: '🌙', label: 'Midnight Dark', isLight: false },
    carbon:   { icon: '🖤', label: 'Carbon Black',  isLight: false },
    navy:     { icon: '🌊', label: 'Deep Navy',     isLight: false },
    daylight: { icon: '☀️', label: 'Daylight Pure (Blanco)', isLight: true },
    sand:     { icon: '🍦', label: 'Warm Sand (Crema)',      isLight: true }
};

// Estado en memoria para los filtros de C-Tracker
let cTrackerState = {
    header: [],
    allRows: [],
    colIndexes: {
        date: 0,
        agent: 1,
        company: 7
    }
};

document.addEventListener('DOMContentLoaded', () => {
    applySavedAppearance();
    initOCADashboard();
    startAutoRefresh();
});

// =========================================================
// GESTIÓN DE TEMAS Y LOS 5 MODOS DE FONDO (localStorage)
// =========================================================
function applySavedAppearance() {
    const savedTheme = localStorage.getItem('oca_res_theme') || 'amber';
    const savedBg = localStorage.getItem('oca_res_bg') || 'midnight';
    applyBgMode(savedBg, false);
    setAgentTheme(savedTheme, false);
}

function setAgentTheme(themeKey, persist = true) {
    const palette = AGENT_THEMES[themeKey] || AGENT_THEMES.amber;
    const currentBg = localStorage.getItem('oca_res_bg') || 'midnight';
    const isLight = BG_MODES[currentBg]?.isLight || false;
    const root = document.documentElement;

    root.style.setProperty('--accent-primary', isLight ? palette.lightPrimary : palette.primary);
    root.style.setProperty('--accent-primary-hover', palette.hover);
    root.style.setProperty('--accent-secondary', isLight ? palette.lightPrimary : palette.secondary);
    root.style.setProperty('--accent-soft', palette.soft);
    root.style.setProperty('--accent-glow', palette.glow);

    if (persist) {
        localStorage.setItem('oca_res_theme', themeKey);
    }
}

function toggleBgMode() {
    const keys = Object.keys(BG_MODES);
    const current = localStorage.getItem('oca_res_bg') || 'midnight';
    const nextIdx = (keys.indexOf(current) + 1) % keys.length;
    const nextKey = keys[nextIdx];
    localStorage.setItem('oca_res_bg', nextKey);
    applyBgMode(nextKey, true);
}

function applyBgMode(modeKey, reApplyAccent = true) {
    const htmlEl = document.documentElement;
    const btn = document.getElementById('bg-mode-btn');
    const mode = BG_MODES[modeKey] || BG_MODES.midnight;

    // Limpiamos clases y propiedades previas
    htmlEl.classList.remove('theme-daylight', 'theme-sand', 'is-light-mode');
    htmlEl.style.removeProperty('--bg-deep');
    htmlEl.style.removeProperty('--bg-surface');
    htmlEl.style.removeProperty('--bg-card');
    htmlEl.style.removeProperty('--bg-sub');
    htmlEl.style.removeProperty('--text-main');
    htmlEl.style.removeProperty('--text-muted');
    htmlEl.style.removeProperty('--border-subtle');
    htmlEl.style.removeProperty('--table-head-bg');
    htmlEl.style.removeProperty('--table-border');
    htmlEl.style.removeProperty('--scroll-track');

    if (modeKey === 'daylight') {
        htmlEl.classList.add('theme-daylight', 'is-light-mode');
        if (btn) {
            btn.className = "text-xs font-bold px-2 py-0.5 rounded-lg bg-sky-100 text-sky-800 border border-sky-300 hover:scale-110 transition-all shadow-sm cursor-pointer";
        }
    } else if (modeKey === 'sand') {
        htmlEl.classList.add('theme-sand', 'is-light-mode');
        if (btn) {
            btn.className = "text-xs font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 hover:scale-110 transition-all shadow-sm cursor-pointer";
        }
    } else {
        if (modeKey === 'carbon') {
            htmlEl.style.setProperty('--bg-deep', '#09090b');
            htmlEl.style.setProperty('--bg-surface', '#18181b');
            htmlEl.style.setProperty('--bg-card', 'rgba(24, 24, 27, 0.92)');
            htmlEl.style.setProperty('--bg-sub', '#09090b');
        } else if (modeKey === 'navy') {
            htmlEl.style.setProperty('--bg-deep', '#071326');
            htmlEl.style.setProperty('--bg-surface', '#0b1c38');
            htmlEl.style.setProperty('--bg-card', 'rgba(11, 28, 56, 0.90)');
            htmlEl.style.setProperty('--bg-sub', '#071326');
        } else {
            htmlEl.style.setProperty('--bg-deep', '#060b19');
            htmlEl.style.setProperty('--bg-surface', '#0f172a');
            htmlEl.style.setProperty('--bg-card', 'rgba(15, 23, 42, 0.88)');
            htmlEl.style.setProperty('--bg-sub', 'rgba(6, 11, 25, 0.92)');
        }

        if (btn) {
            btn.className = "text-xs font-bold px-2 py-0.5 rounded-lg bg-slate-800 text-white hover:scale-110 transition-all shadow-sm cursor-pointer";
        }
    }

    if (btn) {
        btn.textContent = mode.icon;
        btn.title = `Fondo actual: ${mode.label} (Clic para cambiar)`;
    }

    if (reApplyAccent) {
        const currentAccent = localStorage.getItem('oca_res_theme') || 'amber';
        setAgentTheme(currentAccent, false);
        refreshCurrentView();
    }
}

// =========================================================
// BUZÓN DE SUGERENCIAS -> GOOGLE CHAT WEBHOOK
// =========================================================
function openSuggestionModal() {
    const modal = document.getElementById('suggestion-modal');
    const status = document.getElementById('sug-status');
    if (status) {
        status.textContent = '';
        status.className = 'text-[11px] font-semibold';
    }
    if (modal) modal.classList.remove('hidden');
}

function closeSuggestionModal() {
    const modal = document.getElementById('suggestion-modal');
    if (modal) modal.classList.add('hidden');
}

async function sendSuggestionToChat() {
    const name = document.getElementById('sug-name')?.value.trim() || '';
    const email = document.getElementById('sug-email')?.value.trim() || '';
    const suggestion = document.getElementById('sug-text')?.value.trim() || '';
    const statusEl = document.getElementById('sug-status');
    const submitBtn = document.getElementById('sug-submit-btn');

    if (!name || !email || !suggestion) {
        if (statusEl) {
            statusEl.className = 'text-[11px] font-semibold text-rose-400';
            statusEl.textContent = 'Por favor completa tu nombre, correo de Roundcube y sugerencia.';
        }
        return;
    }

    if (!CONFIG.CHAT_WEBHOOK_URL || CONFIG.CHAT_WEBHOOK_URL.includes('PEGA_AQUI')) {
        if (statusEl) {
            statusEl.className = 'text-[11px] font-semibold text-rose-400';
            statusEl.textContent = 'Falta configurar CHAT_WEBHOOK_URL en config.js.';
        }
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando...';
    }
    if (statusEl) {
        statusEl.className = 'text-[11px] font-semibold text-amber-400 animate-pulse';
        statusEl.textContent = 'Enviando sugerencia al chat de operaciones...';
    }

    const messagePayload = {
        text:
            `💡 *NUEVA SUGERENCIA — OCA RESIDENTIAL CONTROL CENTER*\n` +
            `• *Agente:* ${name}\n` +
            `• *Correo Roundcube:* ${email}\n` +
            `• *Sugerencia:* ${suggestion}`
    };

    try {
        const res = await fetch(CONFIG.CHAT_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=UTF-8' },
            body: JSON.stringify(messagePayload)
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        if (statusEl) {
            statusEl.className = 'text-[11px] font-semibold text-emerald-400';
            statusEl.textContent = '¡Gracias! Tu sugerencia fue enviada con éxito.';
        }

        document.getElementById('sug-name').value = '';
        document.getElementById('sug-email').value = '';
        document.getElementById('sug-text').value = '';

        setTimeout(() => {
            closeSuggestionModal();
        }, 1400);
    } catch (err) {
        if (statusEl) {
            statusEl.className = 'text-[11px] font-semibold text-rose-400';
            statusEl.textContent = 'No se pudo enviar la sugerencia. Verifica la URL del Webhook.';
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Enviar a Google Chat';
        }
    }
}

// =========================================================
// INICIALIZACIÓN Y NAVEGACIÓN DEL DASHBOARD
// =========================================================
function initOCADashboard() {
    switchTab('collection');
}

function startAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
        refreshCurrentView();
    }, REFRESH_INTERVAL_MS);
}

// Detecta automáticamente la pestaña visible más reciente que empiece por "DISH ACC" o "DISH ACCT"
async function resolveLatestDishAcctSheet() {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?fields=sheets.properties(title,hidden,index)&key=${CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("No se pudieron leer las pestañas del Spreadsheet.");

    const data = await res.json();
    const sheets = data.sheets || [];

    const dishAcctSheets = sheets
        .map(s => s.properties)
        .filter(p => !p.hidden && /^dish\s*acct?/i.test((p.title || '').trim()));

    if (dishAcctSheets.length === 0) {
        throw new Error('No se encontró ninguna pestaña visible que empiece por "DISH ACC" o "DISH ACCT".');
    }

    const monthNamesShort = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const currentMonthAbbr = monthNamesShort[new Date().getMonth()];

    const currentMonthMatch = dishAcctSheets.find(p =>
        new RegExp(`\\b${currentMonthAbbr}`, 'i').test(p.title)
    );

    if (currentMonthMatch) {
        return currentMonthMatch.title;
    }

    return dishAcctSheets[dishAcctSheets.length - 1].title;
}

async function switchTab(tabKey) {
    if (!tabKey) return;
    currentTab = tabKey;

    const trackerDropdown = document.getElementById('trackers-dropdown');
    if (trackerDropdown) {
        if (tabKey === 'c-tracker' || tabKey === 'dish-acc') {
            trackerDropdown.value = tabKey;
            trackerDropdown.classList.add('active-dropdown');
        } else {
            trackerDropdown.value = '';
            trackerDropdown.classList.remove('active-dropdown');
        }
    }

    const allTabBtns = document.querySelectorAll('.tab-btn-modern');
    allTabBtns.forEach(btn => btn.classList.remove('active-tab'));

    const activeBtn = document.getElementById(`tab-${tabKey}`);
    if (activeBtn) {
        activeBtn.classList.add('active-tab');
    }

    const tabMapping = {
        'c-tracker': 'C-Tracker',
        'cost-fee': 'Cost/Fee Relation',
        'collection': 'Collection Results',
        'productivity': 'Productivity',
        'dish-pbk': 'DISH Fbk',
        'qa-summary': 'QA Summary',
        'directory': 'Directory OCA',
        'links-oca': 'Links OCA'
    };

    const sheetName = tabMapping[tabKey] || tabKey;

    if (tabKey === 'collection') {
        renderCollectionResultsView();
    } else if (tabKey === 'commissions') {
        await loadCommissionsView();
    } else if (tabKey === 'cost-fee') {
        const container = document.getElementById('sheet-view-container');
        if (container) {
            container.innerHTML = `<div class="max-w-5xl mx-auto" id="cost-fee-centered-wrapper"></div>`;
        }
        await loadStyledSheetView(sheetName, 'A1:I20', 'cost-fee-centered-wrapper');
    } else if (tabKey === 'qa-summary') {
        const container = document.getElementById('sheet-view-container');
        if (container) {
            container.innerHTML = `<div class="max-w-5xl mx-auto" id="qa-summary-centered-wrapper"></div>`;
        }
        await loadStyledSheetView(sheetName, 'A1:H25', 'qa-summary-centered-wrapper');
    } else if (tabKey === 'directory') {
        renderDirectoryOCAView();
    } else if (tabKey === 'links-oca') {
        await loadLinksOCAView(sheetName);
    } else if (tabKey === 'productivity') {
        await loadStyledSheetView(sheetName, 'A1:Z100');
    } else if (tabKey === 'dish-acc') {
        const container = document.getElementById('sheet-view-container');
        if (container) {
            container.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Detectando pestaña activa de DISH ACCT...</div>`;
        }
        try {
            const dynamicDishSheet = await resolveLatestDishAcctSheet();
            await loadStyledSheetView(dynamicDishSheet, 'A1:Z300');
        } catch (err) {
            if (container) {
                container.innerHTML = `<div class="p-6 glass-card border-rose-800/50 text-rose-400 text-xs">${err.message}</div>`;
            }
        }
    } else {
        await loadGenericSheetView(sheetName);
    }
}

// Vista dedicada, futurista y responsiva para Links OCA (Col A-C)
async function loadLinksOCAView(sheetName) {
    const container = document.getElementById('sheet-view-container');
    if (!container) return;

    container.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Cargando Links Operativos OCA...</div>`;

    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(sheetName)}!A1:C100&includeGridData=true&key=${CONFIG.API_KEY}`;

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`No se pudo acceder a la pestaña "${sheetName}".`);

        const json = await res.json();
        const gridData = json.sheets?.[0]?.data?.[0];
        const visibleGridRows = extractVisibleGridRows(gridData);

        const rows = visibleGridRows.map(r =>
            (r.values || []).map(c => (c.formattedValue !== undefined ? c.formattedValue.trim() : ''))
        );

        if (rows.length === 0) {
            container.innerHTML = `<div class="p-6 glass-card text-slate-400 text-xs text-center">Sin enlaces disponibles en "${sheetName}".</div>`;
            return;
        }

        const header = rows[0];
        const dataRows = rows.slice(1);

        let html = `
            <div class="max-w-5xl mx-auto">
                <div class="glass-card overflow-hidden">
                    <div class="card-header-bar px-6 py-4 flex flex-wrap justify-between items-center gap-3">
                        <div class="flex items-center gap-2.5">
                            <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                            <span class="text-xs font-orbitron font-extrabold text-sky-300 uppercase tracking-widest">
                                🔗 Links OCA — Operational Systems & Portals
                            </span>
                        </div>
                        <span class="text-[11px] font-rajdhani font-bold theme-text bg-slate-950/90 px-3 py-1 rounded-full border border-slate-700">
                            ${dataRows.length} Accesos Activos
                        </span>
                    </div>

                    <div class="custom-scroll table-responsive-smart">
                        <table class="oca-table compact-fit">
                            <thead>
                                <tr>
                                    <th class="text-left w-[26%]">${header[0] || 'System Name'}</th>
                                    <th class="text-center w-[22%]">${header[1] || 'Link'}</th>
                                    <th class="text-left w-[52%]">${header[2] || 'Purpose'}</th>
                                </tr>
                            </thead>
                            <tbody>
        `;

        dataRows.forEach(row => {
            const sysName = row[0] || '';
            const rawLink = row[1] || '';
            const purpose = row[2] || '';

            if (!sysName && !rawLink && !purpose) return;

            const isValidUrl = /^https?:\/\//i.test(rawLink);
            const actionCell = isValidUrl
                ? `<a href="${rawLink}" target="_blank" rel="noopener noreferrer"
                      class="btn-sync-vibrant inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg font-orbitron font-bold text-[10px] tracking-wider uppercase">
                      <span>🚀 Abrir</span>
                   </a>`
                : `<span class="text-slate-400 font-mono text-xs">${rawLink}</span>`;

            html += `
                <tr>
                    <td class="text-left font-bold text-slate-100 align-middle">${sysName}</td>
                    <td class="text-center align-middle">${actionCell}</td>
                    <td class="text-left text-slate-300 leading-relaxed align-middle">${purpose}</td>
                </tr>
            `;
        });

        html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;

        container.innerHTML = html;
    } catch (err) {
        container.innerHTML = `<div class="p-6 glass-card border-rose-800/50 text-rose-400 text-xs">Error cargando "${sheetName}": ${err.message}</div>`;
    }
}

// Vista con Dropdown para Directory OCA (PK AGENTS vs PHONE NUMBERS)
function renderDirectoryOCAView() {
    const container = document.getElementById('sheet-view-container');
    if (!container) return;

    container.innerHTML = `
        <div class="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                <span class="text-xs font-bold font-orbitron theme-text uppercase tracking-widest">Directorio OCA — Seleccionar Sección:</span>
            </div>
            <select id="directory-view-select" onchange="loadDirectorySubView(this.value)" class="select-modern text-xs px-4 py-2 rounded-xl cursor-pointer">
                <option value="pk-agents">👥 PK AGENTS (Col A - F)</option>
                <option value="phone-numbers">📞 PHONE NUMBERS & CONTACTS (Col H - K)</option>
            </select>
        </div>
        <div id="directory-content-area" class="mt-4"></div>
    `;

    loadDirectorySubView('pk-agents');
}

async function loadDirectorySubView(subType) {
    const subContainer = document.getElementById('directory-content-area');
    if (!subContainer) return;

    if (subType === 'pk-agents') {
        subContainer.innerHTML = `<div class="max-w-6xl mx-auto" id="directory-pk-wrapper"></div>`;
        await loadStyledSheetView('Directory OCA', 'A1:F', 'directory-pk-wrapper');
    } else {
        subContainer.innerHTML = `<div class="max-w-5xl mx-auto" id="directory-phones-wrapper"></div>`;
        await loadStyledSheetView('Directory OCA', 'H1:K75', 'directory-phones-wrapper');
    }
}

// Detecta automáticamente la pestaña visible de "Commissions" más reciente y carga A4:K8 arriba + A15:E26 centrado abajo
async function loadCommissionsView() {
    const container = document.getElementById('sheet-view-container');
    if (!container) return;

    container.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Cargando Commissions del mes activo...</div>`;

    try {
        const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?fields=sheets.properties(title,hidden,index)&key=${CONFIG.API_KEY}`;
        const metaRes = await fetch(metaUrl);
        if (!metaRes.ok) throw new Error("No se pudo obtener la lista de pestañas del Spreadsheet.");

        const metaJson = await metaRes.json();
        const sheets = metaJson.sheets || [];

        const commissionSheets = sheets
            .map(s => s.properties)
            .filter(p => !p.hidden && /commissions/i.test((p.title || '').trim()));

        if (commissionSheets.length === 0) {
            throw new Error('No se encontró ninguna pestaña visible que contenga "Commissions" en el Spreadsheet.');
        }

        const monthNamesFull = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
        const monthNamesShort = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const currentMonthIdx = new Date().getMonth();

        const currentMonthMatch = commissionSheets.find(p =>
            new RegExp(`\\b(${monthNamesFull[currentMonthIdx]}|${monthNamesShort[currentMonthIdx]})`, 'i').test(p.title)
        );

        const targetSheetTitle = currentMonthMatch
            ? currentMonthMatch.title
            : commissionSheets[commissionSheets.length - 1].title;

        const rangeTop = `${targetSheetTitle}!A4:K8`;
        const rangeBottom = `${targetSheetTitle}!A15:E26`;

        const dataUrl = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(rangeTop)}&ranges=${encodeURIComponent(rangeBottom)}&includeGridData=true&key=${CONFIG.API_KEY}`;
        const dataRes = await fetch(dataUrl);
        if (!dataRes.ok) throw new Error(`Error al leer los datos de "${targetSheetTitle}".`);

        const dataJson = await dataRes.json();
        const dataBlocks = dataJson.sheets?.[0]?.data || [];

        const topGridRows = extractVisibleGridRows(dataBlocks[0]);
        const bottomGridRows = extractVisibleGridRows(dataBlocks[1]);

        container.innerHTML = `
            <div id="commissions-top-section"></div>
            <div class="max-w-4xl mx-auto mt-6">
                <div id="commissions-bottom-section"></div>
            </div>
        `;

        renderStyledGridTable(
            document.getElementById('commissions-top-section'),
            topGridRows,
            `${targetSheetTitle} — Performance & Scores`
        );

        renderCommissionsTiersTable(
            document.getElementById('commissions-bottom-section'),
            bottomGridRows,
            `${targetSheetTitle} — Tiers & Prizes`
        );

    } catch (err) {
        container.innerHTML = `<div class="p-6 glass-card border-rose-800/50 text-rose-400 text-xs">${err.message}</div>`;
    }
}

// Renderizado especializado y responsivo para el bloque de Tiers (Filas 15 a 26, Col A-E)
function renderCommissionsTiersTable(container, rowData, title) {
    if (!container) return;
    if (!rowData || rowData.length === 0) {
        container.innerHTML = `<div class="p-6 glass-card text-slate-400 text-xs text-center">Sin información de Tiers disponible.</div>`;
        return;
    }

    const isLight = document.documentElement.classList.contains('is-light-mode');

    let html = `
        <div class="glass-card overflow-hidden">
            <div class="card-header-bar px-6 py-3.5 flex justify-between items-center">
                <div class="flex items-center gap-2.5">
                    <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                    <span class="text-xs font-orbitron font-extrabold text-sky-300 uppercase tracking-widest">${title}</span>
                </div>
                <span class="md:hidden text-[10px] font-rajdhani font-bold text-slate-300 uppercase tracking-wider bg-slate-950/80 px-3 py-1 rounded-full border border-slate-700">
                    ← Desliza horizontalmente →
                </span>
            </div>
            
            <div class="custom-scroll table-responsive-smart">
                <table class="oca-table compact-fit">
                    <tbody>
    `;

    rowData.forEach((row) => {
        const cells = row.values || [];
        if (cells.length === 0 || cells.every(c => c.formattedValue === undefined || c.formattedValue === '')) return;

        const firstVal = (cells[0]?.formattedValue || '').toString().trim();
        const isTierBanner = /^tier\s*\d+/i.test(firstVal) || /^universal\s*employee/i.test(firstVal);
        const isSubHeader = firstVal.toLowerCase() === 'agent';

        if (isTierBanner) {
            html += `
                <tr>
                    <th colspan="5" class="text-center font-orbitron theme-text py-2.5 tracking-widest border-b border-slate-700">
                        ${firstVal}
                    </th>
                </tr>
            `;
            return;
        }

        const tag = isSubHeader ? 'th' : 'td';
        html += `<tr>`;

        for (let colIdx = 0; colIdx < 5; colIdx++) {
            const cell = cells[colIdx] || {};
            const val = cell.formattedValue !== undefined ? cell.formattedValue : '';
            const fmt = cell.effectiveFormat || {};

            const bgRgb = fmt.backgroundColor || {};
            const r = Math.round((bgRgb.red || 0) * 255);
            const g = Math.round((bgRgb.green || 0) * 255);
            const b = Math.round((bgRgb.blue || 0) * 255);

            const hasCustomBg = bgRgb.red !== undefined || bgRgb.green !== undefined || bgRgb.blue !== undefined;
            const isPureWhite = r > 240 && g > 240 && b > 240;

            let styleAttr = '';
            if (hasCustomBg && !isPureWhite) {
                styleAttr += `background-color: rgb(${r}, ${g}, ${b}); `;
                const brightness = (r * 299 + g * 587 + b * 114) / 1000;
                styleAttr += brightness > 128 ? 'color: #020617; font-weight: 700; ' : 'color: #ffffff; font-weight: 700; ';
            } else if (!isSubHeader) {
                styleAttr += isLight ? 'color: #0f172a; ' : 'color: #f1f5f9; ';
            }

            if (fmt.textFormat?.bold) {
                styleAttr += 'font-weight: 700; ';
            }

            const alignClass = colIdx === 0 ? 'text-left font-bold' : 'text-center font-mono';
            html += `<${tag} class="${alignClass}" style="${styleAttr}">${val}</${tag}>`;
        }

        html += `</tr>`;
    });

    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

// Filtra estrictamente filas y columnas ocultas manteniendo alineación exacta de columnas
function extractVisibleGridRows(gridData) {
    const rowData = gridData?.rowData || [];
    const rowMetadata = gridData?.rowMetadata || [];
    const columnMetadata = gridData?.columnMetadata || [];

    const maxCols = Math.max(
        columnMetadata.length,
        ...rowData.slice(0, 10).map(r => (r.values ? r.values.length : 0))
    );

    const visibleColIndices = [];
    for (let c = 0; c < maxCols; c++) {
        const cMeta = columnMetadata[c] || {};
        if (cMeta.hiddenByFilter !== true && cMeta.hiddenByUser !== true) {
            visibleColIndices.push(c);
        }
    }

    const visibleRows = [];

    rowData.forEach((row, rIdx) => {
        const rMeta = rowMetadata[rIdx] || {};
        if (rMeta.hiddenByFilter === true || rMeta.hiddenByUser === true) return;
        if (!row.values) return;

        const alignedCells = visibleColIndices.map(cIdx => row.values[cIdx] || { formattedValue: '' });

        const hasValue = alignedCells.some(c => c.formattedValue !== undefined && c.formattedValue !== '');
        if (hasValue) {
            visibleRows.push({
                ...row,
                values: alignedCells
            });
        }
    });

    return visibleRows;
}

// Vista con Dropdown para Collection Results
async function renderCollectionResultsView() {
    const container = document.getElementById('sheet-view-container');
    container.innerHTML = `
        <div class="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
            <div class="flex items-center gap-2.5">
                <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                <span class="text-xs font-bold font-orbitron theme-text uppercase tracking-widest">Seleccionar Reporte:</span>
            </div>
            <select id="collection-view-select" onchange="loadCollectionSubView(this.value)" class="select-modern text-xs px-4 py-2 rounded-xl cursor-pointer">
                <option value="daily">Daily Collected (Filas 16-26, Col A-I)</option>
                <option value="mtd">MTD Results (Filas 1-9, Col A-R)</option>
                <option value="summary">Collection Summary (Filas 1-10, Col AT-BN)</option>
            </select>
        </div>
        <div id="collection-content-area" class="mt-4"></div>
    `;
    loadCollectionSubView('daily');
}

async function loadCollectionSubView(subType) {
    const subContainer = document.getElementById('collection-content-area');
    subContainer.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Cargando reporte con formatos...</div>`;

    let range = 'Collection Results!A16:I26';
    let title = 'Daily Collected';

    if (subType === 'mtd') {
        range = 'Collection Results!A1:R9';
        title = 'MTD Results';
    } else if (subType === 'summary') {
        range = 'Collection Results!AT1:BN10';
        title = 'Collection Summary';
    }

    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(range)}&includeGridData=true&key=${CONFIG.API_KEY}`;

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("Error al consultar Google Sheets");

        const json = await res.json();
        const gridData = json.sheets?.[0]?.data?.[0];
        const visibleRowData = extractVisibleGridRows(gridData);

        renderStyledGridTable(subContainer, visibleRowData, title);
    } catch (e) {
        subContainer.innerHTML = `<div class="text-rose-400 text-xs p-4 glass-card border-rose-800">Error al cargar datos: ${e.message}</div>`;
    }
}

// Carga de pestañas estilizadas respetando colores y ocultando filas/columnas ocultas
async function loadStyledSheetView(sheetName, rangeParam = 'A1:Z1000', targetElementId = 'sheet-view-container') {
    const target = document.getElementById(targetElementId);
    if (!target) return;

    target.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Cargando "${sheetName}" con datos actualizados...</div>`;

    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(sheetName)}!${rangeParam}&includeGridData=true&key=${CONFIG.API_KEY}`;

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`No se pudo acceder a la pestaña "${sheetName}".`);

        const json = await res.json();
        const gridData = json.sheets?.[0]?.data?.[0];
        const visibleRowData = extractVisibleGridRows(gridData);

        let displayTitle = sheetName;
        if (targetElementId === 'directory-pk-wrapper') {
            displayTitle = 'Directory OCA — PK Agents';
        } else if (targetElementId === 'directory-phones-wrapper') {
            displayTitle = 'Directory OCA — Phone Numbers & Contacts';
        }

        renderStyledGridTable(target, visibleRowData, displayTitle);
    } catch (err) {
        target.innerHTML = `<div class="p-6 glass-card border-rose-800/50 text-rose-400 text-xs">Error cargando "${sheetName}": ${err.message}</div>`;
    }
}

// Renderizado de tabla estilizada preservando colores y adaptando scroll según tamaño de pantalla
function renderStyledGridTable(container, rowData, title) {
    if (!rowData || rowData.length === 0) {
        container.innerHTML = `<div class="p-6 glass-card text-slate-400 text-xs">Sin información disponible.</div>`;
        return;
    }

    const isLight = document.documentElement.classList.contains('is-light-mode');
    const upperTitle = title.toUpperCase();
    const isCompactCentered =
        upperTitle.includes('COST/FEE') ||
        upperTitle.includes('QA SUMMARY') ||
        upperTitle.includes('DIRECTORY OCA') ||
        upperTitle.includes('PERFORMANCE & SCORES');

    let html = `
        <div class="glass-card overflow-hidden">
            <div class="card-header-bar px-6 py-3.5 flex justify-between items-center">
                <div class="flex items-center gap-2.5">
                    <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                    <span class="text-xs font-orbitron font-extrabold text-sky-300 uppercase tracking-widest">${title}</span>
                </div>
                <span class="${isCompactCentered ? 'md:hidden' : ''} text-[10px] font-rajdhani font-bold text-slate-300 uppercase tracking-wider bg-slate-950/80 px-3 py-1 rounded-full border border-slate-700">
                    ← Desliza horizontalmente →
                </span>
            </div>
            
            <div class="custom-scroll table-responsive-smart max-h-[750px] relative">
                <table class="oca-table ${isCompactCentered ? 'compact-fit' : ''}">
                    <tbody>
    `;

    rowData.forEach((row, rowIndex) => {
        let cells = row.values || [];
        if (cells.length === 0 || cells.every(c => c.formattedValue === undefined || c.formattedValue === '')) return;

        if (upperTitle.includes('PK AGENTS') && rowIndex === 0 && (cells[0]?.formattedValue || '').trim().toUpperCase() === 'AGENT') {
            return;
        }

        const firstCellClean = (cells[0]?.formattedValue || '').toLowerCase().trim();
        const isHeader =
            rowIndex === 0 ||
            firstCellClean === 'pkuser' ||
            firstCellClean === 'employee' ||
            firstCellClean === 'phone numbers' ||
            firstCellClean === 'correspondence type' ||
            cells.some(c =>
                (c.formattedValue || '').toLowerCase().includes('agent') ||
                (c.formattedValue || '').toLowerCase().includes('customer name')
            );

        const tag = isHeader ? 'th' : 'td';

        html += `<tr>`;

        cells.forEach((cell, colIdx) => {
            let val = cell.formattedValue !== undefined ? cell.formattedValue : '';
            const fmt = cell.effectiveFormat || {};
            
            const bgRgb = fmt.backgroundColor || {};
            const r = Math.round((bgRgb.red || 0) * 255);
            const g = Math.round((bgRgb.green || 0) * 255);
            const b = Math.round((bgRgb.blue || 0) * 255);
            
            const hasCustomBg = bgRgb.red !== undefined || bgRgb.green !== undefined || bgRgb.blue !== undefined;
            const isPureWhite = r > 240 && g > 240 && b > 240;

            let styleAttr = '';
            const isFirstCol = colIdx === 0;
            let stickyClass = '';

            if (isFirstCol) {
                stickyClass = 'sticky-first-col ';
                if (!hasCustomBg || isPureWhite) {
                    styleAttr += isLight ? 'background-color: #f8fafc; ' : 'background-color: #0b1224; ';
                }
            }

            if (hasCustomBg && !isPureWhite) {
                styleAttr += `background-color: rgb(${r}, ${g}, ${b}); `;
                const brightness = (r * 299 + g * 587 + b * 114) / 1000;
                styleAttr += brightness > 128 ? 'color: #020617; font-weight: 700; ' : 'color: #ffffff; font-weight: 700; ';
            } else if (!isHeader) {
                styleAttr += isLight ? 'color: #0f172a; ' : 'color: #f1f5f9; ';
            }

            if (fmt.textFormat?.bold) {
                styleAttr += 'font-weight: 700; ';
            }

            if (!isHeader && typeof val === 'string' && val.startsWith('http')) {
                val = `<a href="${val}" target="_blank" class="text-sky-500 underline hover:text-amber-500 font-semibold">${val}</a>`;
            }

            let wrapClass = '';
            if (isCompactCentered) {
                wrapClass = '';
            } else if (val.length > 40) {
                wrapClass = 'min-w-[280px] max-w-[420px] whitespace-normal break-words leading-relaxed text-[11px] ';
            } else {
                wrapClass = 'min-w-[110px] whitespace-nowrap ';
            }

            const alignClass = isFirstCol ? 'text-left font-bold' : 'text-center font-mono';

            html += `<${tag} class="${wrapClass} ${stickyClass} ${alignClass}" style="${styleAttr}">${val}</${tag}>`;
        });

        html += `</tr>`;
    });

    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;

    container.innerHTML = html;
}

// Carga universal para pestañas genéricas (con filtrado estricto de filas/columnas ocultas y mes actual + anterior en DISH Fbk)
async function loadGenericSheetView(sheetName, targetElementId = 'sheet-view-container') {
    const target = document.getElementById(targetElementId);
    if (!target) return;

    target.innerHTML = `<div class="text-center py-10 text-xs font-orbitron theme-text animate-pulse">Cargando "${sheetName}"...</div>`;

    try {
        const isDishFbk = sheetName.toUpperCase().includes('DISH FBK');
        const isCTracker = sheetName.toUpperCase().includes('C-TRACKER') || sheetName.toUpperCase().includes('TRACKER');

        const rangeParam = isCTracker ? 'A1:I' : (isDishFbk ? 'A1:K500' : 'A1:AK100');

        const fieldsParam = [
            'sheets.data.rowMetadata.hiddenByFilter',
            'sheets.data.rowMetadata.hiddenByUser',
            'sheets.data.columnMetadata.hiddenByFilter',
            'sheets.data.columnMetadata.hiddenByUser',
            'sheets.data.rowData.values.formattedValue'
        ].join(',');

        const url = isCTracker
            ? `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(sheetName)}!${rangeParam}&fields=${encodeURIComponent(fieldsParam)}&key=${CONFIG.API_KEY}`
            : `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SPREADSHEET_ID}?ranges=${encodeURIComponent(sheetName)}!${rangeParam}&includeGridData=true&key=${CONFIG.API_KEY}`;

        const res = await fetch(url);
        if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            const apiMsg = errJson?.error?.message || `HTTP ${res.status}`;
            throw new Error(`Error al cargar datos de "${sheetName}": ${apiMsg}`);
        }

        const json = await res.json();
        const gridData = json.sheets?.[0]?.data?.[0];
        const visibleGridRows = extractVisibleGridRows(gridData);

        const visibleRows = visibleGridRows.map(row =>
            (row.values || []).map(cell => cell.formattedValue !== undefined ? cell.formattedValue : '')
        );

        if (isCTracker) {
            if (visibleRows.length === 0) {
                target.innerHTML = `<div class="p-6 glass-card text-slate-400 text-xs">Sin información visible disponible en "${sheetName}".</div>`;
                return;
            }

            const header = visibleRows[0];
            let dataRows = visibleRows.slice(1);

            const agentIdx = header.findIndex(h => (h || '').toLowerCase().includes('agent'));
            const companyIdx = header.findIndex(h => (h || '').toLowerCase().includes('company'));

            cTrackerState = {
                header: header,
                allRows: dataRows,
                colIndexes: {
                    date: 0,
                    agent: agentIdx !== -1 ? agentIdx : 1,
                    company: companyIdx !== -1 ? companyIdx : 7
                }
            };

            renderCTrackerWorkspace(target);
            return;
        }

        if (isDishFbk) {
            const now = new Date();
            const currMonth = now.getMonth() + 1;
            const currYear = now.getFullYear();

            const prevDate = new Date(currYear, now.getMonth() - 1, 1);
            const prevMonth = prevDate.getMonth() + 1;
            const prevYear = prevDate.getFullYear();

            const twoMonthsTableRows = [];
            visibleRows.forEach((row, idx) => {
                if (idx === 0) {
                    twoMonthsTableRows.push(row);
                    return;
                }

                const firstCell = (row[0] || '').toString().trim();
                if (/^pick\s*#/i.test(firstCell)) return;

                const dateStr = (row[3] || '').toString().trim();
                const parsedDate = parseDishDateMonthYear(dateStr);

                if (parsedDate) {
                    const isCurrent = parsedDate.month === currMonth && parsedDate.year === currYear;
                    const isPrevious = parsedDate.month === prevMonth && parsedDate.year === prevYear;
                    if (isCurrent || isPrevious) {
                        twoMonthsTableRows.push(row);
                    }
                }
            });

            renderBasicTable(target, twoMonthsTableRows, sheetName, visibleRows);
            return;
        }

        renderBasicTable(target, visibleRows, sheetName);
    } catch (err) {
        target.innerHTML = `<div class="p-6 glass-card border-rose-800/50 text-rose-400 text-xs">${err.message}</div>`;
    }
}

// Extrae mes y año de las fechas en DISH Fbk
function parseDishDateMonthYear(rawDate) {
    if (!rawDate) return null;
    const clean = rawDate.toString().trim().split(/\s+/)[0];

    const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) {
        return {
            year: parseInt(isoMatch[1], 10),
            month: parseInt(isoMatch[2], 10)
        };
    }

    const usMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (usMatch) {
        let yr = parseInt(usMatch[3], 10);
        if (yr < 100) yr += 2000;
        return {
            month: parseInt(usMatch[1], 10),
            year: yr
        };
    }

    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
        return {
            month: d.getMonth() + 1,
            year: d.getFullYear()
        };
    }

    return null;
}

// Normaliza cualquier fecha con hora a formato YYYY-MM-DD
function extractNormalizedDateOnly(rawDateTime) {
    if (!rawDateTime) return '';
    const str = rawDateTime.toString().trim();
    const datePart = str.split(/\s+/)[0];

    const isoMatch = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (isoMatch) {
        const y = isoMatch[1];
        const m = isoMatch[2].padStart(2, '0');
        const d = isoMatch[3].padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    const usMatch = datePart.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (usMatch) {
        const m = usMatch[1].padStart(2, '0');
        const d = usMatch[2].padStart(2, '0');
        const y = usMatch[3];
        return `${y}-${m}-${d}`;
    }

    const parsed = new Date(datePart);
    if (!isNaN(parsed.getTime())) {
        const y = parsed.getFullYear();
        const m = String(parsed.getMonth() + 1).padStart(2, '0');
        const d = String(parsed.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    return '';
}

// Construye la interfaz de C-Tracker con los 3 filtros: Agent (+ Blanks), Date (Column 1) y Company
function renderCTrackerWorkspace(container) {
    const { allRows, colIndexes } = cTrackerState;

    const agentsSet = new Set();
    let hasBlankAgent = false;

    const companiesSet = new Set();
    let hasBlankCompany = false;

    allRows.forEach(row => {
        const agentVal = (row[colIndexes.agent] || '').toString().trim();
        if (agentVal === '') {
            hasBlankAgent = true;
        } else {
            agentsSet.add(agentVal);
        }

        const companyVal = (row[colIndexes.company] || '').toString().trim();
        if (companyVal === '') {
            hasBlankCompany = true;
        } else {
            companiesSet.add(companyVal);
        }
    });

    const sortedAgents = Array.from(agentsSet).sort((a, b) => a.localeCompare(b));
    const sortedCompanies = Array.from(companiesSet).sort((a, b) => a.localeCompare(b));

    const agentOptionsHtml = `
        <option value="__ALL__">Todos los Agentes</option>
        ${hasBlankAgent ? '<option value="__BLANK__">⚠️ (Blanks / Sin Agente)</option>' : ''}
        ${sortedAgents.map(ag => `<option value="${ag.replace(/"/g, '&quot;')}">${ag}</option>`).join('')}
    `;

    const companyOptionsHtml = `
        <option value="__ALL__">Todas las Compañías</option>
        ${hasBlankCompany ? '<option value="__BLANK__">⚠️ (Blanks / Sin Compañía)</option>' : ''}
        ${sortedCompanies.map(comp => `<option value="${comp.replace(/"/g, '&quot;')}">${comp}</option>`).join('')}
    `;

    container.innerHTML = `
        <div class="filter-bar-card p-5 mb-5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2.5 border-b border-slate-800">
                <div class="flex items-center gap-2">
                    <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                    <span class="text-xs font-orbitron font-bold theme-text uppercase tracking-widest">Filtros de Búsqueda — C-Tracker</span>
                </div>
                <span id="ctracker-count-badge" class="text-[11px] font-rajdhani font-bold text-sky-300 bg-slate-950/90 px-3 py-1 rounded-full border border-sky-500/30">
                    Mostrando ${allRows.length} registros
                </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                    <label for="filter-ctracker-agent" class="filter-label">👤 Agent</label>
                    <select id="filter-ctracker-agent" onchange="applyCTrackerFilters()" class="filter-input-modern cursor-pointer">
                        ${agentOptionsHtml}
                    </select>
                </div>

                <div>
                    <label for="filter-ctracker-date" class="filter-label">📅 Fecha (Column 1)</label>
                    <input type="date" id="filter-ctracker-date" onchange="applyCTrackerFilters()" class="filter-input-modern cursor-pointer">
                </div>

                <div>
                    <label for="filter-ctracker-company" class="filter-label">🏢 Company</label>
                    <select id="filter-ctracker-company" onchange="applyCTrackerFilters()" class="filter-input-modern cursor-pointer">
                        ${companyOptionsHtml}
                    </select>
                </div>

                <div class="flex justify-end">
                    <button onclick="resetCTrackerFilters()" class="btn-reset-filters w-full md:w-auto cursor-pointer">
                        ✖ Limpiar Filtros
                    </button>
                </div>
            </div>
        </div>

        <div id="ctracker-table-wrapper"></div>
    `;

    applyCTrackerFilters();
}

function applyCTrackerFilters() {
    const { header, allRows, colIndexes } = cTrackerState;

    const selectedAgent = document.getElementById('filter-ctracker-agent')?.value || '__ALL__';
    const selectedDate = document.getElementById('filter-ctracker-date')?.value || '';
    const selectedCompany = document.getElementById('filter-ctracker-company')?.value || '__ALL__';

    const filteredRows = allRows.filter(row => {
        const rowAgent = (row[colIndexes.agent] || '').toString().trim();
        if (selectedAgent === '__BLANK__') {
            if (rowAgent !== '') return false;
        } else if (selectedAgent !== '__ALL__') {
            if (rowAgent !== selectedAgent) return false;
        }

        if (selectedDate) {
            const rowDateOnly = extractNormalizedDateOnly(row[colIndexes.date]);
            if (rowDateOnly !== selectedDate) return false;
        }

        const rowCompany = (row[colIndexes.company] || '').toString().trim();
        if (selectedCompany === '__BLANK__') {
            if (rowCompany !== '') return false;
        } else if (selectedCompany !== '__ALL__') {
            if (rowCompany !== selectedCompany) return false;
        }

        return true;
    });

    const badge = document.getElementById('ctracker-count-badge');
    if (badge) {
        badge.textContent = `Mostrando ${filteredRows.length} de ${allRows.length} registros`;
    }

    const wrapper = document.getElementById('ctracker-table-wrapper');
    if (wrapper) {
        renderBasicTable(wrapper, [header, ...filteredRows], 'C-Tracker');
    }
}

function resetCTrackerFilters() {
    const agentEl = document.getElementById('filter-ctracker-agent');
    const dateEl = document.getElementById('filter-ctracker-date');
    const companyEl = document.getElementById('filter-ctracker-company');

    if (agentEl) agentEl.value = '__ALL__';
    if (dateEl) dateEl.value = '';
    if (companyEl) companyEl.value = '__ALL__';

    applyCTrackerFilters();
}

function renderBasicTable(container, rows, title, fullRowsForChart = null) {
    if (!rows || rows.length === 0) {
        container.innerHTML = `<div class="p-6 glass-card text-slate-400 text-xs">Sin información disponible.</div>`;
        return;
    }

    const isDishFbk = title.toUpperCase().includes('DISH FBK');
    const isCTracker = title.toUpperCase().includes('C-TRACKER') || title.toUpperCase().includes('TRACKER');

    let monthBanner = '';
    if (isDishFbk) {
        const now = new Date();
        const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevLabel = prevDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
        const currLabel = now.toLocaleString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();
        monthBanner = `${prevLabel} – ${currLabel}`;
    }

    let html = `
        ${isDishFbk ? '<div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">' : ''}
        
        <div class="${isDishFbk ? 'lg:col-span-2' : ''} glass-card overflow-hidden">
            <div class="card-header-bar px-6 py-3 flex justify-between items-center">
                <div class="flex items-center gap-2.5">
                    <span class="w-2.5 h-2.5 rounded-full theme-bg"></span>
                    <span class="text-xs font-orbitron font-bold text-sky-300 uppercase tracking-widest">
                        ${title}${isDishFbk ? ` — ${monthBanner}` : ''}
                    </span>
                </div>
            </div>
            <div class="custom-scroll overflow-x-auto max-h-[700px]">
                <table class="oca-table">
                    <tbody>
    `;

    if (rows.length === 1 && (isCTracker || isDishFbk)) {
        html += `
            <tr>
                <td colspan="${rows[0].length}" class="text-center py-8 text-slate-400 font-semibold">
                    ${isDishFbk
                        ? `No hay evaluaciones registradas todavía para ${monthBanner}.`
                        : 'No se encontraron llamadas que coincidan con los filtros seleccionados.'}
                </td>
            </tr>
        `;
    } else {
        rows.forEach((row, rowIndex) => {
            const isHeader = rowIndex === 0 || (row[0] && row[0].toString().includes('Pick #'));
            const tag = isHeader ? 'th' : 'td';

            html += `<tr>`;
            
            const displayCols = isDishFbk ? row.slice(0, 8) : row;
            
            displayCols.forEach((cell, colIdx) => {
                let cellContent = cell !== undefined ? cell : '';
                let statusClass = '';
                let cellClass = '';

                if (isCTracker) {
                    if (colIdx === 0) cellClass = 'min-w-[140px] whitespace-nowrap font-mono text-slate-400';
                    else if (colIdx === 1) {
                        cellClass = 'min-w-[125px] whitespace-nowrap font-semibold text-slate-200';
                        if (!isHeader && cellContent.trim() === '') {
                            cellContent = '<span class="theme-text italic text-[11px]">(Blank)</span>';
                        }
                    }
                    else if (colIdx === 2) cellClass = 'min-w-[130px] max-w-[150px] whitespace-nowrap font-mono font-bold theme-text';
                    else if (colIdx === 3) cellClass = 'min-w-[130px] whitespace-nowrap font-mono text-slate-300';
                    else if (colIdx === 4) cellClass = 'min-w-[180px] whitespace-normal break-words';
                    else if (colIdx === 5) cellClass = 'min-w-[120px] whitespace-nowrap text-slate-300';
                    else cellClass = 'min-w-[120px] whitespace-normal break-words';
                } else if (isHeader) {
                    cellClass = 'whitespace-normal break-words min-w-[110px] text-[11px] leading-tight';
                } else {
                    if (colIdx === 0) cellClass = 'min-w-[130px] whitespace-nowrap font-medium';
                    else if (colIdx === 1) cellClass = 'min-w-[120px] whitespace-nowrap font-mono text-slate-300';
                    else if (colIdx === 2) cellClass = 'min-w-[130px] whitespace-nowrap font-semibold text-sky-300';
                    else if (colIdx === 3) cellClass = 'min-w-[90px] whitespace-nowrap text-slate-400';
                    else if (colIdx === 4) {
                        cellClass = 'min-w-[130px] max-w-[160px] whitespace-normal break-all text-[11px]';
                        if (cellContent.startsWith('http')) {
                            cellContent = `<a href="${cellContent}" target="_blank" class="theme-text underline font-semibold">Link Grabación</a>`;
                        }
                    } 
                    else if (colIdx === 5) cellClass = 'min-w-[260px] max-w-[350px] whitespace-normal break-words text-[11px] leading-relaxed';
                    else cellClass = 'min-w-[90px] text-center whitespace-nowrap';
                }

                if (!isHeader && cellContent.toString().toUpperCase() === 'PASS') {
                    statusClass = 'badge-pass';
                } else if (!isHeader && cellContent.toString().toUpperCase() === 'FAIL') {
                    statusClass = 'badge-fail';
                }

                html += `<${tag} class="${cellClass} ${statusClass}">${cellContent}</${tag}>`;
            });

            html += `</tr>`;
        });
    }

    html += `
                    </tbody>
                </table>
            </div>
        </div>
    `;

    if (isDishFbk) {
        html += `
            <div class="glass-card p-4 flex flex-col justify-between h-[480px]">
                <div class="flex items-center justify-between mb-2">
                    <span class="text-xs font-orbitron font-bold theme-text uppercase tracking-widest">Results vs Week (Last 8W)</span>
                    <span class="text-[10px] font-rajdhani font-bold text-slate-400 uppercase">DISH Fbk Performance</span>
                </div>
                <div class="relative flex-1 w-full h-full">
                    <canvas id="dishFbkChart"></canvas>
                </div>
            </div>
        </div>`;
    }

    container.innerHTML = html;

    if (isDishFbk) {
        renderDishFbkChart(fullRowsForChart || rows);
    }
}

function renderDishFbkChart(rows) {
    const allLabels = [];
    const allDataValues = [];

    rows.forEach(row => {
        row.forEach((cell, colIdx) => {
            const valStr = (cell || '').toString().trim();
            if (/^week\s*\d+/i.test(valStr) || /^wk\s*\d+/i.test(valStr)) {
                const nextCell = (row[colIdx + 1] || '').toString().trim();
                let num = parseFloat(nextCell.replace(/[%\$,]/g, ''));

                if (!isNaN(num)) {
                    if (num <= 1 && num > 0) {
                        num = Math.round(num * 100);
                    }
                    allLabels.push(valStr);
                    allDataValues.push(num);
                }
            }
        });
    });

    const labels = allLabels.slice(-8);
    const dataValues = allDataValues.slice(-8);

    const ctx = document.getElementById('dishFbkChart');
    if (!ctx) return;

    const existingChart = Chart.getChart(ctx);
    if (existingChart) {
        existingChart.destroy();
    }

    const isLight = document.documentElement.classList.contains('is-light-mode');
    const activePrimary = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#f59e0b';

    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Results %',
                data: dataValues,
                borderColor: activePrimary,
                backgroundColor: isLight ? 'rgba(2, 132, 199, 0.12)' : 'rgba(245, 158, 11, 0.15)',
                borderWidth: 3,
                pointBackgroundColor: '#38bdf8',
                pointBorderColor: activePrimary,
                pointRadius: 5,
                pointHoverRadius: 8,
                tension: 0.25,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    min: 0,
                    max: 100,
                    ticks: { 
                        color: activePrimary,
                        font: { family: 'Orbitron', size: 10 },
                        callback: value => value + '%' 
                    },
                    grid: { color: isLight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(51, 65, 85, 0.35)' }
                },
                x: {
                    ticks: { 
                        color: isLight ? '#475569' : '#94a3b8',
                        font: { size: 10 },
                        maxRotation: 45,
                        minRotation: 45
                    },
                    grid: { color: isLight ? 'rgba(148, 163, 184, 0.2)' : 'rgba(51, 65, 85, 0.15)' }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return ` Result: ${context.parsed.y}%`;
                        }
                    }
                }
            }
        }
    });
}

function refreshCurrentView() {
    switchSectionOrTab();
}

function switchSectionOrTab() {
    switchTab(currentTab);
}