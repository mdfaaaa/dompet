/* ==========================================================================
   Dompet Haytasik (v1) — Local-First Dual-Currency Ledger Logic
   Storage: localStorage (key: dompet_haytasik_v1) + Export/Import JSON & CSV
   Zero external dependencies.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'dompet_haytasik_v1';
  const DEFAULT_FX_RATE = 325;

  // Number formatters (Indonesian locale: dot thousands, comma decimals)
  const fmtIdrNum = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

  const fmtEgpNum = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const fmtTime = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const fmtShortDate = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  });

  const fmtFullDateTime = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  // UI transient state
  const ui = {
    activeTab: 'dompet', // 'io' | 'dompet' | 'budget'
    ioSubTab: 'out',     // 'in' | 'out' | 'transfer'
    inCurrency: 'IDR',   // 'IDR' | 'EGP'
    inTarget: 'savings', // 'savings' | 'cash'
    transferDir: 'idr-to-egp', // 'idr-to-egp' | 'egp-to-idr'
    txTypeFilter: 'all', // 'all' | 'in' | 'out' | 'transfer'
    txWalletFilter: null, // null | 'savings' | 'cash'
    budgetScope: 'all',  // 'all' | 'month'
    selectedTxId: null,
    pendingImportData: null,
    pendingResetMode: null, // 'sample' | 'empty'
    toastTimer: null,
  };

  let state = loadState();

  // ========================================================================
  // Seed & Persistence
  // ========================================================================
  function createSampleState() {
    const now = Date.now();
    const min = 60 * 1000;
    const hour = 60 * min;
    const day = 24 * hour;
    const iso = (msAgo) => new Date(now - msAgo).toISOString();

    return {
      version: 1,
      wallets: {
        idrSavings: 4250000,
        egpCash: 3640,
        fxRateIdrPerEgp: 325,
        updatedAt: iso(15 * min),
      },
      budgets: [
        { id: 'b-makan', name: 'Makan harian', limitEgp: 1800, weight: 50 },
        { id: 'b-asrama', name: 'Patungan asrama', limitEgp: 900, weight: 25 },
        { id: 'b-kuota', name: 'Kuota & utilitas', limitEgp: 600, weight: 17 },
      ],
      transactions: [
        {
          id: 'tx-sample-1',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 95,
          budgetId: 'b-makan',
          note: 'Makan siang',
          createdAt: iso(35 * min),
        },
        {
          id: 'tx-sample-2',
          type: 'transfer',
          currency: 'IDR',
          wallet: 'savings',
          targetWallet: 'cash',
          targetCurrency: 'EGP',
          amount: 650000,
          targetAmount: 2000,
          fxRateUsed: 325,
          note: 'Tukar saldo loket',
          createdAt: iso(3 * hour),
        },
        {
          id: 'tx-sample-3',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 250,
          budgetId: 'b-asrama',
          note: 'Listrik & gas asrama',
          createdAt: iso(6 * hour),
        },
        {
          id: 'tx-sample-4',
          type: 'in',
          currency: 'IDR',
          wallet: 'savings',
          amount: 2000000,
          note: 'Kiriman bulanan ke Tabungan',
          createdAt: iso(1 * day + 2 * hour),
        },
        {
          id: 'tx-sample-5',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 180,
          budgetId: 'b-kuota',
          note: 'Kuota internet rumah',
          createdAt: iso(1 * day + 5 * hour),
        },
        {
          id: 'tx-sample-6',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 485,
          budgetId: 'b-makan',
          note: 'Belanja mingguan pasar Haytasik',
          createdAt: iso(2 * day + 4 * hour),
        },
        {
          id: 'tx-sample-7',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 500,
          budgetId: 'b-asrama',
          note: 'Iuran sewa & kebersihan',
          createdAt: iso(3 * day + 1 * hour),
        },
        {
          id: 'tx-sample-8',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 600,
          budgetId: 'b-makan',
          note: 'Kantin kampus & makan malam',
          createdAt: iso(4 * day + 3 * hour),
        },
        {
          id: 'tx-sample-9',
          type: 'out',
          currency: 'EGP',
          wallet: 'cash',
          amount: 80,
          budgetId: 'b-kuota',
          note: 'Pulsa & air galon',
          createdAt: iso(5 * day + 2 * hour),
        },
        {
          id: 'tx-sample-10',
          type: 'in',
          currency: 'EGP',
          wallet: 'cash',
          amount: 3830,
          note: 'Saldo awal Pegangan EGP',
          createdAt: iso(7 * day),
        },
        {
          id: 'tx-sample-11',
          type: 'in',
          currency: 'IDR',
          wallet: 'savings',
          amount: 2900000,
          note: 'Saldo awal Tabungan IDR',
          createdAt: iso(7 * day + hour),
        },
      ],
      settings: {
        theme: 'light',
        reserveEgp: 840,
        remainingDays: 20,
      },
    };
  }

  function createEmptyState() {
    return {
      version: 1,
      wallets: {
        idrSavings: 0,
        egpCash: 0,
        fxRateIdrPerEgp: DEFAULT_FX_RATE,
        updatedAt: new Date().toISOString(),
      },
      budgets: [],
      transactions: [],
      settings: {
        theme: state ? state.settings.theme : 'light',
        reserveEgp: 0,
        remainingDays: 30,
      },
    };
  }

  function validateAndNormalizeState(raw) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Format JSON harus berupa objek.');
    }
    const w = raw.wallets;
    if (!w || typeof w !== 'object') {
      throw new Error('Properti "wallets" tidak ditemukan.');
    }
    const idrSavings = Number(w.idrSavings);
    const egpCash = Number(w.egpCash);
    const fxRate = Number(w.fxRateIdrPerEgp);

    if (!Number.isFinite(idrSavings) || !Number.isFinite(egpCash)) {
      throw new Error('Saldo wallets harus berupa angka valid.');
    }
    if (!Number.isFinite(fxRate) || fxRate <= 0) {
      throw new Error('Kurs fxRateIdrPerEgp harus lebih dari 0.');
    }
    if (!Array.isArray(raw.budgets)) {
      throw new Error('Properti "budgets" harus berupa array.');
    }
    if (!Array.isArray(raw.transactions)) {
      throw new Error('Properti "transactions" harus berupa array.');
    }

    const budgets = raw.budgets.map((b, idx) => {
      if (!b || typeof b !== 'object' || typeof b.name !== 'string' || !b.name.trim()) {
        throw new Error(`Pos budgeting ke-${idx + 1} tidak memiliki nama valid.`);
      }
      const limitEgp = Number(b.limitEgp);
      if (!Number.isFinite(limitEgp) || limitEgp < 0) {
        throw new Error(`Target pos "${b.name}" tidak valid.`);
      }
      const weight =
        b.weight === undefined || b.weight === null || b.weight === ''
          ? undefined
          : Number(b.weight);
      return {
        id: typeof b.id === 'string' && b.id ? b.id : generateId('b'),
        name: b.name.trim(),
        limitEgp: round2(limitEgp),
        ...(Number.isFinite(weight) && weight > 0 ? { weight: round2(weight) } : {}),
      };
    });

    const validTypes = new Set(['in', 'out', 'transfer']);
    const validCurrs = new Set(['IDR', 'EGP']);
    const validWallets = new Set(['savings', 'cash']);

    const transactions = raw.transactions.map((t, idx) => {
      if (!t || typeof t !== 'object') {
        throw new Error(`Transaksi ke-${idx + 1} tidak valid.`);
      }
      if (!validTypes.has(t.type)) {
        throw new Error(`Jenis transaksi ke-${idx + 1} tidak dikenal.`);
      }
      if (!validCurrs.has(t.currency)) {
        throw new Error(`Mata uang transaksi ke-${idx + 1} tidak valid.`);
      }
      const amount = Number(t.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error(`Nominal transaksi ke-${idx + 1} harus lebih dari 0.`);
      }
      const createdAt =
        typeof t.createdAt === 'string' && !Number.isNaN(Date.parse(t.createdAt))
          ? new Date(t.createdAt).toISOString()
          : new Date().toISOString();

      const wallet = validWallets.has(t.wallet)
        ? t.wallet
        : t.currency === 'IDR'
          ? 'savings'
          : 'cash';

      const norm = {
        id: typeof t.id === 'string' && t.id ? t.id : generateId('tx'),
        type: t.type,
        currency: t.currency,
        wallet,
        amount: t.currency === 'IDR' ? Math.round(amount) : round2(amount),
        createdAt,
      };

      if (validWallets.has(t.targetWallet)) norm.targetWallet = t.targetWallet;
      if (validCurrs.has(t.targetCurrency)) norm.targetCurrency = t.targetCurrency;
      if (t.targetAmount !== undefined && Number.isFinite(Number(t.targetAmount))) {
        const tgtAmt = Number(t.targetAmount);
        norm.targetAmount =
          norm.targetCurrency === 'IDR' ? Math.round(tgtAmt) : round2(tgtAmt);
      }
      if (typeof t.budgetId === 'string' && t.budgetId) norm.budgetId = t.budgetId;
      if (t.fxRateUsed !== undefined && Number.isFinite(Number(t.fxRateUsed)) && Number(t.fxRateUsed) > 0) {
        norm.fxRateUsed = round2(Number(t.fxRateUsed));
      }
      if (typeof t.note === 'string' && t.note.trim()) norm.note = t.note.trim();

      return norm;
    });

    const rawSettings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const theme = rawSettings.theme === 'dark' ? 'dark' : 'light';
    const reserveEgp = Number.isFinite(Number(rawSettings.reserveEgp))
      ? Math.max(0, round2(Number(rawSettings.reserveEgp)))
      : 0;
    const remainingDays = Number.isFinite(Number(rawSettings.remainingDays))
      ? Math.trunc(Number(rawSettings.remainingDays))
      : 20;

    return {
      version: 1,
      wallets: {
        idrSavings: Math.round(idrSavings),
        egpCash: round2(egpCash),
        fxRateIdrPerEgp: round2(fxRate),
        updatedAt:
          typeof w.updatedAt === 'string' && !Number.isNaN(Date.parse(w.updatedAt))
            ? new Date(w.updatedAt).toISOString()
            : new Date().toISOString(),
      },
      budgets,
      transactions,
      settings: { theme, reserveEgp, remainingDays },
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return validateAndNormalizeState(parsed);
      }
    } catch (err) {
      console.warn('Gagal membaca localStorage, memakai data awal:', err);
    }
    const sample = createSampleState();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
    } catch {
      // Ignore quota or privacy errors
    }
    return sample;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Gagal menyimpan ke localStorage (kuota penuh/diblokir).');
      console.error(err);
    }
  }

  // ========================================================================
  // Helpers: Formatting, Parsing, Dates, IDs
  // ========================================================================
  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function generateId(prefix) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function formatIdr(amount, withSign = false) {
    const abs = Math.abs(Math.round(amount));
    const core = `Rp ${fmtIdrNum.format(abs)}`;
    if (amount < 0) return `\u2212${core}`;
    if (withSign && amount > 0) return `+${core}`;
    return core;
  }

  function formatEgp(amount, withSign = false) {
    const abs = Math.abs(round2(amount));
    const core = `EGP ${fmtEgpNum.format(abs)}`;
    if (amount < 0) return `\u2212${core}`;
    if (withSign && amount > 0) return `+${core}`;
    return core;
  }

  function formatMoney(currency, amount, withSign = false) {
    return currency === 'IDR' ? formatIdr(amount, withSign) : formatEgp(amount, withSign);
  }

  /**
   * Parses flexible localized numbers ("1.500.000", "325,5", "1,500.50", "95.5").
   * Returns NaN if invalid or empty.
   */
  function parseNumberInput(raw, allowZero = false) {
    if (typeof raw !== 'string') return NaN;
    let s = raw.trim().replace(/\s+/g, '').replace(/^(rp|egp)/i, '');
    if (!s) return NaN;

    const hasComma = s.includes(',');
    const hasDot = s.includes('.');

    if (hasComma && hasDot) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        // 1.500,50 -> 1500.50
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        // 1,500.50 -> 1500.50
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      const parts = s.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        s = `${parts[0]}.${parts[1]}`;
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (hasDot) {
      const parts = s.split('.');
      if (parts.length > 2) {
        // 1.500.000 -> 1500000
        s = s.replace(/\./g, '');
      } else if (parts.length === 2 && parts[1].length === 3 && parts[0] !== '0' && parts[0].length >= 1) {
        // Ambiguous like 1.500 -> treat as Indonesian thousands separator (keep 0.125 as decimal)
        s = s.replace(/\./g, '');
      }
    }

    const num = Number(s);
    if (!Number.isFinite(num)) return NaN;
    if (allowZero ? num < 0 : num <= 0) return NaN;
    return num;
  }

  function parseSignedNumberInput(raw) {
    if (typeof raw !== 'string') return NaN;
    const trimmed = raw.trim();
    if (!trimmed) return NaN;
    const isNeg = trimmed.startsWith('-') || trimmed.startsWith('\u2212');
    const clean = trimmed.replace(/^[-\u2212]+/, '');
    const mag = parseNumberInput(clean, true);
    if (!Number.isFinite(mag)) return NaN;
    return isNeg ? -mag : mag;
  }

  function toDatetimeLocalValue(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function fromDatetimeLocalValue(val) {
    if (!val) return new Date().toISOString();
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }

  function isSameDay(a, b) {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  function formatTxTime(iso) {
    const d = new Date(iso);
    const now = new Date();
    const time = fmtTime.format(d);
    if (isSameDay(d, now)) {
      return time;
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (isSameDay(d, yesterday)) {
      return `Kemarin · ${time}`;
    }
    return `${fmtShortDate.format(d)} · ${time}`;
  }

  function formatUpdatedStamp(iso) {
    const d = new Date(iso);
    const now = new Date();
    const diffMin = Math.floor((now - d) / 60000);
    if (diffMin < 1) return 'Diperbarui baru saja';
    if (diffMin < 60) return `Diperbarui ${diffMin} mnt lalu`;
    if (isSameDay(d, now)) return `Diperbarui hari ini, ${fmtTime.format(d)}`;
    return `Diperbarui ${fmtShortDate.format(d)}, ${fmtTime.format(d)}`;
  }

  function getBudgetById(id) {
    if (!id) return null;
    return state.budgets.find((b) => b.id === id) || null;
  }

  function isTxInCurrentMonth(tx) {
    const d = new Date(tx.createdAt);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }

  function computeBudgetStats(scope = ui.budgetScope) {
    const spentById = new Map();
    let uncategorizedSpent = 0;

    for (const tx of state.transactions) {
      if (tx.type !== 'out') continue;
      if (tx.currency !== 'EGP' || (tx.wallet && tx.wallet !== 'cash')) continue;
      if (scope === 'month' && !isTxInCurrentMonth(tx)) continue;

      if (tx.budgetId && getBudgetById(tx.budgetId)) {
        spentById.set(tx.budgetId, round2((spentById.get(tx.budgetId) || 0) + tx.amount));
      } else {
        uncategorizedSpent = round2(uncategorizedSpent + tx.amount);
      }
    }

    return { spentById, uncategorizedSpent };
  }

  function getTxConvertedTargetAmount(tx) {
    if (Number.isFinite(tx.targetAmount)) return tx.targetAmount;
    const rate = tx.fxRateUsed || state.wallets.fxRateIdrPerEgp || DEFAULT_FX_RATE;
    if (tx.currency === 'IDR') {
      return round2(tx.amount / rate);
    }
    return Math.round(tx.amount * rate);
  }

  function isTxMatchingWalletFilter(tx, filterWallet) {
    if (!filterWallet) return true;
    if (tx.type === 'transfer') {
      return tx.wallet === filterWallet || tx.targetWallet === filterWallet;
    }
    if (tx.type === 'in' && tx.currency === 'IDR' && tx.targetWallet === 'cash') {
      return filterWallet === 'cash';
    }
    return tx.wallet === filterWallet;
  }

  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2800);
  }

  function escapeText(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function setError(elId, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!message) {
      el.textContent = '';
      el.hidden = true;
    } else {
      el.textContent = message;
      el.hidden = false;
    }
  }

  // ========================================================================
  // Theme & Navigation
  // ========================================================================
  function applyTheme() {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const lbl = document.getElementById('theme-label');
    if (lbl) lbl.textContent = isDark ? 'Terang' : 'Gelap';
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#121210' : '#f6f3ec');
  }

  function switchTab(tab) {
    ui.activeTab = tab;
    const titles = {
      io: ['Input/Output', 'Catat masuk, keluar & transfer'],
      dompet: ['Dompet', 'Haytasik \u00b7 IDR / EGP'],
      budget: ['Budgeting', 'Kontrol pos & saran harian'],
    };
    document.getElementById('header-title').textContent = titles[tab][0];
    document.getElementById('header-subtitle').textContent = titles[tab][1];

    document.querySelectorAll('.screen').forEach((sec) => {
      const active = sec.dataset.screen === tab;
      sec.hidden = !active;
      sec.classList.toggle('is-active', active);
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });

    if (tab === 'io') renderIO();
    if (tab === 'dompet') renderDompet();
    if (tab === 'budget') renderBudgeting();
  }

  function switchIOSubTab(sub) {
    ui.ioSubTab = sub;
    document.querySelectorAll('.io-tab-btn').forEach((btn) => {
      const active = btn.dataset.io === sub;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.io-panel').forEach((panel) => {
      panel.hidden = panel.dataset.panel !== sub;
    });
    renderIO();
  }

  // ========================================================================
  // Render: DOMPET
  // ========================================================================
  function renderDompet() {
    const { idrSavings, egpCash, fxRateIdrPerEgp, updatedAt } = state.wallets;

    document.getElementById('kurs-display').textContent =
      `1 EGP = Rp ${fmtEgpNum.format(fxRateIdrPerEgp)}`;
    document.getElementById('kurs-updated').textContent = formatUpdatedStamp(updatedAt);

    const balSavEl = document.getElementById('bal-savings');
    balSavEl.textContent = formatIdr(idrSavings);
    balSavEl.classList.toggle('is-negative', idrSavings < 0);

    const balCashEl = document.getElementById('bal-cash');
    balCashEl.textContent = formatEgp(egpCash);
    balCashEl.classList.toggle('is-negative', egpCash < 0);

    document.getElementById('card-savings').classList.toggle('is-filtered', ui.txWalletFilter === 'savings');
    document.getElementById('card-cash').classList.toggle('is-filtered', ui.txWalletFilter === 'cash');

    const walletChip = document.getElementById('active-wallet-filter');
    if (ui.txWalletFilter) {
      walletChip.hidden = false;
      document.getElementById('active-wallet-filter-label').textContent =
        ui.txWalletFilter === 'savings' ? 'Tabungan (IDR)' : 'Pegangan (EGP)';
    } else {
      walletChip.hidden = true;
    }

    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === ui.txTypeFilter);
    });

    const filtered = state.transactions
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .filter((tx) => {
        if (ui.txTypeFilter !== 'all' && tx.type !== ui.txTypeFilter) return false;
        if (!isTxMatchingWalletFilter(tx, ui.txWalletFilter)) return false;
        return true;
      });

    document.getElementById('tx-count').textContent = String(filtered.length);

    const listEl = document.getElementById('tx-list');
    const emptyEl = document.getElementById('tx-empty');
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    const frag = document.createDocumentFragment();
    for (const tx of filtered) {
      const li = document.createElement('li');
      li.className = 'tx-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tx-item-btn';
      btn.addEventListener('click', () => openTxDetail(tx.id));

      const { title, tagLabel, tagClass, metaExtra, amtMain, amtSub, amtClass } =
        describeTransaction(tx);

      btn.innerHTML = `
        <div class="tx-left">
          <span class="tx-title">${escapeText(title)}</span>
          <span class="tx-meta">
            <span class="tx-tag ${tagClass}">${escapeText(tagLabel)}</span>
            <span>${escapeText(formatTxTime(tx.createdAt))}</span>
            ${metaExtra ? `<span>&middot; ${escapeText(metaExtra)}</span>` : ''}
          </span>
        </div>
        <div class="tx-right">
          <span class="tx-amt num ${amtClass}">${escapeText(amtMain)}</span>
          ${amtSub ? `<span class="tx-amt-sub num">${escapeText(amtSub)}</span>` : ''}
        </div>
      `;

      li.appendChild(btn);
      frag.appendChild(li);
    }
    listEl.appendChild(frag);
  }

  function describeTransaction(tx) {
    const budget = getBudgetById(tx.budgetId);

    if (tx.type === 'in') {
      const isCross = tx.currency === 'IDR' && tx.targetWallet === 'cash';
      if (isCross) {
        const tgt = getTxConvertedTargetAmount(tx);
        return {
          title: tx.note || 'Pemasukan IDR ke Pegangan',
          tagLabel: 'Masuk',
          tagClass: 'is-in',
          metaExtra: `kurs ${fmtEgpNum.format(tx.fxRateUsed || state.wallets.fxRateIdrPerEgp)}`,
          amtMain: formatEgp(tgt, true),
          amtSub: `dari ${formatIdr(tx.amount)}`,
          amtClass: 'is-in',
        };
      }
      const walletLabel = tx.wallet === 'savings' ? 'Tabungan' : 'Pegangan';
      return {
        title: tx.note || `Pemasukan ke ${walletLabel}`,
        tagLabel: 'Masuk',
        tagClass: 'is-in',
        metaExtra: walletLabel,
        amtMain: formatMoney(tx.currency, tx.amount, true),
        amtSub: '',
        amtClass: 'is-in',
      };
    }

    if (tx.type === 'out') {
      const walletLabel = tx.wallet === 'savings' ? 'Tabungan IDR' : 'Pegangan';
      const title = tx.note
        ? (budget ? `${tx.note} \u00b7 ${budget.name}` : tx.note)
        : (budget ? budget.name : `Pengeluaran ${walletLabel}`);
      return {
        title,
        tagLabel: 'Keluar',
        tagClass: '',
        metaExtra: tx.wallet === 'savings' ? 'Tabungan IDR' : (budget ? 'Pos EGP' : 'Pegangan'),
        amtMain: formatMoney(tx.currency, -tx.amount),
        amtSub: '',
        amtClass: '',
      };
    }

    // Transfer
    const tgtAmt = getTxConvertedTargetAmount(tx);
    const rate = tx.fxRateUsed || state.wallets.fxRateIdrPerEgp;
    const isForward = tx.currency === 'IDR';
    return {
      title: tx.note || (isForward ? 'Transfer IDR \u2192 EGP' : 'Transfer EGP \u2192 IDR'),
      tagLabel: 'Transfer',
      tagClass: 'is-transfer',
      metaExtra: `kurs ${fmtEgpNum.format(rate)}`,
      amtMain: isForward ? `\u21c4 ${formatEgp(tgtAmt)}` : `\u21c4 ${formatIdr(tgtAmt)}`,
      amtSub: isForward ? `dari ${formatIdr(tx.amount)}` : `dari ${formatEgp(tx.amount)}`,
      amtClass: '',
    };
  }

  // ========================================================================
  // Render: INPUT / OUTPUT
  // ========================================================================
  function renderIO() {
    renderFormIn();
    renderFormOut();
    renderFormTransfer();
  }

  function renderFormIn() {
    document.querySelectorAll('[data-in-curr]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.inCurr === ui.inCurrency);
    });
    document.querySelectorAll('[data-in-target]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.inTarget === ui.inTarget);
    });

    const isIdr = ui.inCurrency === 'IDR';
    const isCross = isIdr && ui.inTarget === 'cash';

    document.getElementById('in-target-group').hidden = !isIdr;
    document.getElementById('in-egp-locked-note').hidden = isIdr;
    document.getElementById('in-amount-prefix').textContent = isIdr ? 'Rp' : 'EGP';
    document.getElementById('in-fx-row').hidden = !isCross;

    const destBalEl = document.getElementById('in-dest-balance');
    if (isIdr && ui.inTarget === 'savings') {
      destBalEl.textContent = `Saldo: ${formatIdr(state.wallets.idrSavings)}`;
    } else {
      destBalEl.textContent = `Saldo: ${formatEgp(state.wallets.egpCash)}`;
    }

    const fxInput = document.getElementById('in-fx-rate');
    if (isCross && !fxInput.value) {
      fxInput.value = String(state.wallets.fxRateIdrPerEgp);
    }

    updateInPreview();
  }

  function updateInPreview() {
    if (ui.inCurrency !== 'IDR' || ui.inTarget !== 'cash') return;
    const amt = parseNumberInput(document.getElementById('in-amount').value);
    const rate = parseNumberInput(document.getElementById('in-fx-rate').value);
    const preview = document.getElementById('in-preview');
    if (Number.isFinite(amt) && Number.isFinite(rate) && rate > 0) {
      preview.textContent = formatEgp(round2(amt / rate), true);
    } else {
      preview.textContent = '+EGP 0';
    }
  }

  function renderFormOut() {
    const useIdr = document.getElementById('toggle-out-idr').checked;
    const banner = document.getElementById('out-source-banner');
    banner.classList.toggle('is-savings', useIdr);

    document.getElementById('out-source-name').textContent = useIdr
      ? 'Tabungan (IDR)'
      : 'Pegangan (EGP)';
    document.getElementById('out-source-balance').textContent = useIdr
      ? formatIdr(state.wallets.idrSavings)
      : formatEgp(state.wallets.egpCash);
    document.getElementById('out-currency-unit').textContent = useIdr ? 'IDR' : 'EGP';
    document.getElementById('out-amount-prefix').textContent = useIdr ? 'Rp' : 'EGP';
    document.getElementById('out-budget-row').hidden = useIdr;

    // Populate budget select while preserving selection
    const select = document.getElementById('out-budget');
    const prevVal = select.value;
    const { spentById } = computeBudgetStats(ui.budgetScope);

    select.innerHTML = '';
    const optNone = document.createElement('option');
    optNone.value = '';
    optNone.textContent = '\u2014 Tanpa pos \u2014';
    select.appendChild(optNone);

    for (const b of state.budgets) {
      const spent = spentById.get(b.id) || 0;
      const rem = round2(b.limitEgp - spent);
      const opt = document.createElement('option');
      opt.value = b.id;
      opt.textContent = `${b.name} (sisa ${formatEgp(rem)})`;
      select.appendChild(opt);
    }

    if (prevVal && getBudgetById(prevVal)) {
      select.value = prevVal;
    } else if (!prevVal && state.budgets.length > 0 && !select.dataset.touched) {
      select.value = state.budgets[0].id;
    }

    updateOutWarnings();
  }

  function updateOutWarnings() {
    const useIdr = document.getElementById('toggle-out-idr').checked;
    const amt = parseNumberInput(document.getElementById('out-amount').value);
    const balWarn = document.getElementById('out-balance-warn');
    const budgetWarn = document.getElementById('out-budget-warn');

    if (Number.isFinite(amt) && amt > 0) {
      const avail = useIdr ? state.wallets.idrSavings : state.wallets.egpCash;
      if (amt > avail) {
        const after = useIdr ? formatIdr(avail - amt) : formatEgp(avail - amt);
        balWarn.textContent = `Perhatian: saldo akan menjadi minus (${after}). Transaksi tetap bisa dicatat.`;
        balWarn.hidden = false;
      } else {
        balWarn.hidden = true;
      }
    } else {
      balWarn.hidden = true;
    }

    const selectedBudgetId = document.getElementById('out-budget').value;
    if (!useIdr && selectedBudgetId && Number.isFinite(amt) && amt > 0) {
      const b = getBudgetById(selectedBudgetId);
      if (b) {
        const { spentById } = computeBudgetStats(ui.budgetScope);
        const rem = round2(b.limitEgp - (spentById.get(b.id) || 0));
        if (amt > rem) {
          budgetWarn.textContent = `Melebihi sisa pos "${b.name}" sebesar ${formatEgp(amt - rem)}.`;
          budgetWarn.hidden = false;
        } else {
          budgetWarn.hidden = true;
        }
      } else {
        budgetWarn.hidden = true;
      }
    } else {
      budgetWarn.hidden = true;
    }
  }

  function renderFormTransfer() {
    const isForward = ui.transferDir === 'idr-to-egp';
    const fromSelect = document.getElementById('transfer-from-wallet');
    const toSelect = document.getElementById('transfer-to-wallet');
    if (fromSelect) fromSelect.value = isForward ? 'savings' : 'cash';
    if (toSelect) toSelect.value = isForward ? 'cash' : 'savings';

    document.getElementById('transfer-from-bal').textContent = isForward
      ? formatIdr(state.wallets.idrSavings)
      : formatEgp(state.wallets.egpCash);

    document.getElementById('transfer-to-bal').textContent = isForward
      ? formatEgp(state.wallets.egpCash)
      : formatIdr(state.wallets.idrSavings);

    document.getElementById('transfer-amount-unit').textContent = isForward ? 'IDR' : 'EGP';
    document.getElementById('transfer-amount-prefix').textContent = isForward ? 'Rp' : 'EGP';

    const fxInput = document.getElementById('transfer-fx-rate');
    if (!fxInput.value) {
      fxInput.value = String(state.wallets.fxRateIdrPerEgp);
    }

    updateTransferPreview();
  }

  function updateTransferPreview() {
    const isForward = ui.transferDir === 'idr-to-egp';
    const amt = parseNumberInput(document.getElementById('transfer-amount').value);
    const rate = parseNumberInput(document.getElementById('transfer-fx-rate').value);
    const outEl = document.getElementById('transfer-preview-out');
    const inEl = document.getElementById('transfer-preview-in');
    const warnEl = document.getElementById('transfer-balance-warn');

    if (Number.isFinite(amt) && amt > 0) {
      outEl.textContent = isForward ? formatIdr(-amt) : formatEgp(-amt);
      if (Number.isFinite(rate) && rate > 0) {
        if (isForward) {
          inEl.textContent = formatEgp(round2(amt / rate), true);
        } else {
          inEl.textContent = formatIdr(Math.round(amt * rate), true);
        }
      } else {
        inEl.textContent = isForward ? '+EGP 0' : '+Rp 0';
      }

      const avail = isForward ? state.wallets.idrSavings : state.wallets.egpCash;
      if (amt > avail) {
        const after = isForward ? formatIdr(avail - amt) : formatEgp(avail - amt);
        warnEl.textContent = `Perhatian: saldo sumber akan menjadi minus (${after}).`;
        warnEl.hidden = false;
      } else {
        warnEl.hidden = true;
      }
    } else {
      outEl.textContent = isForward ? '\u2212Rp 0' : '\u2212EGP 0';
      inEl.textContent = isForward ? '+EGP 0' : '+Rp 0';
      warnEl.hidden = true;
    }
  }

  // ========================================================================
  // Render: BUDGETING & Deterministic Saran Budgeting
  // ========================================================================
  function renderBudgeting() {
    document.querySelectorAll('.scope-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.scope === ui.budgetScope);
    });

    const { spentById, uncategorizedSpent } = computeBudgetStats(ui.budgetScope);
    let totalSpent = 0;
    let totalLimit = 0;

    const listEl = document.getElementById('budget-list');
    const emptyEl = document.getElementById('budget-empty');
    listEl.innerHTML = '';

    if (state.budgets.length === 0) {
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = true;

      // Compute normalized weight share for display
      const explicitWeightSum = state.budgets.reduce(
        (acc, b) => acc + (b.weight && b.weight > 0 ? b.weight : 0),
        0
      );
      const limitSum = state.budgets.reduce((acc, b) => acc + b.limitEgp, 0);

      const frag = document.createDocumentFragment();
      for (const b of state.budgets) {
        const spent = spentById.get(b.id) || 0;
        const rem = round2(b.limitEgp - spent);
        const pctRaw = b.limitEgp > 0 ? (spent / b.limitEgp) * 100 : (spent > 0 ? 100 : 0);
        const pctClamped = Math.min(100, Math.max(0, pctRaw));
        const isOver = rem < 0;
        const isTight = !isOver && pctRaw >= 80;

        totalSpent = round2(totalSpent + spent);
        totalLimit = round2(totalLimit + b.limitEgp);

        const shareNorm = explicitWeightSum > 0
          ? (b.weight && b.weight > 0 ? b.weight / explicitWeightSum : 0)
          : (limitSum > 0 ? b.limitEgp / limitSum : 1 / state.budgets.length);
        const pctShare = Math.round(shareNorm * 100);
        const shareText = b.weight && b.weight > 0
          ? (Math.abs(explicitWeightSum - 100) <= 0.01
              ? `Bobot ${fmtEgpNum.format(b.weight)}%`
              : `Bobot ${fmtEgpNum.format(b.weight)} (${pctShare}%)`)
          : (explicitWeightSum > 0
              ? 'Bobot 0 (0%)'
              : (limitSum > 0 ? `Proporsi ${pctShare}%` : 'Bobot otomatis'));

        const card = document.createElement('article');
        card.className = 'pos-card';
        card.innerHTML = `
          <div class="pos-card-top">
            <div class="pos-title-wrap">
              <span class="pos-name">${escapeText(b.name)}</span>
            </div>
            <span class="pos-numbers num">${escapeText(fmtEgpNum.format(spent))} / ${escapeText(fmtEgpNum.format(b.limitEgp))} EGP</span>
          </div>
          <div class="pos-meter" role="progressbar" aria-valuenow="${Math.round(pctClamped)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeText(b.name)}">
            <div class="pos-fill ${isOver ? 'is-over' : isTight ? 'is-tight' : ''}" style="width: ${pctClamped.toFixed(1)}%;"></div>
          </div>
          <div class="pos-card-bottom">
            <span>${escapeText(shareText)} &middot; <button type="button" class="pos-edit-btn">Edit</button></span>
            <span class="pos-sisa ${isOver ? 'is-over' : ''}">${isOver ? `Melebihi ${escapeText(formatEgp(Math.abs(rem)))}` : `Sisa ${escapeText(formatEgp(rem))}`}</span>
          </div>
        `;
        card.querySelector('.pos-edit-btn').addEventListener('click', () => openBudgetModal(b.id));
        frag.appendChild(card);
      }
      listEl.appendChild(frag);
    }

    const totalRem = round2(totalLimit - totalSpent);
    document.getElementById('budget-total-spent').textContent = formatEgp(totalSpent);
    document.getElementById('budget-total-limit').textContent = formatEgp(totalLimit);
    const remEl = document.getElementById('budget-total-rem');
    remEl.textContent = formatEgp(totalRem);
    remEl.classList.toggle('is-over', totalRem < 0);
    remEl.classList.toggle('accent-text', totalRem >= 0);

    const uncatEl = document.getElementById('budget-uncat-note');
    if (uncategorizedSpent > 0) {
      uncatEl.textContent = `Catatan: ada pengeluaran Pegangan tanpa pos sebesar ${formatEgp(uncategorizedSpent)} (${ui.budgetScope === 'month' ? 'bulan ini' : 'semua waktu'}).`;
      uncatEl.hidden = false;
    } else {
      uncatEl.hidden = true;
    }

    renderSaranBudgeting();
  }

  function renderSaranBudgeting() {
    const egp = state.wallets.egpCash;
    const reserve = state.settings.reserveEgp;
    const days = state.settings.remainingDays;

    const reserveInput = document.getElementById('input-reserve');
    const daysInput = document.getElementById('input-days');
    if (document.activeElement !== reserveInput) {
      reserveInput.value = String(reserve);
    }
    if (document.activeElement !== daysInput) {
      daysInput.value = String(days);
    }

    const spendable = egp - reserve;
    // Deterministic safe formula (no NaN, no Infinity, handles days <= 0 & negative balance)
    const dailyAllowance = days > 0 ? Math.max(0, spendable / days) : 0;

    document.getElementById('saran-daily').textContent = `${formatEgp(round2(dailyAllowance))} / hari`;
    document.getElementById('saran-formula-text').textContent =
      `max(0, (${fmtEgpNum.format(egp)} \u2212 ${fmtEgpNum.format(reserve)}) \u00f7 ${days} hari)`;

    const statusEl = document.getElementById('saran-status');
    if (days <= 0) {
      statusEl.textContent =
        'Sisa hari \u2264 0. Jatah harian aman ditetapkan EGP 0/hari hingga Anda memperbarui jumlah hari siklus.';
      statusEl.hidden = false;
    } else if (egp < 0) {
      statusEl.textContent =
        `Saldo Pegangan sedang minus (${formatEgp(egp)}). Jatah harian ditahan di EGP 0/hari hingga saldo diisi ulang.`;
      statusEl.hidden = false;
    } else if (spendable <= 0) {
      statusEl.textContent =
        `Saldo Pegangan belum melampaui cadangan aman (${formatEgp(reserve)}). Jatah harian aman EGP 0/hari.`;
      statusEl.hidden = false;
    } else {
      statusEl.hidden = true;
    }

    // Deterministic per-pos allocation
    const allocWrap = document.getElementById('saran-alloc-wrap');
    const allocList = document.getElementById('saran-alloc-list');
    allocList.innerHTML = '';

    if (state.budgets.length === 0) {
      allocWrap.hidden = true;
      return;
    }
    allocWrap.hidden = false;

    const totalWeight = state.budgets.reduce(
      (sum, b) => sum + (b.weight && b.weight > 0 ? b.weight : 0),
      0
    );
    const totalLimit = state.budgets.reduce((sum, b) => sum + (b.limitEgp > 0 ? b.limitEgp : 0), 0);
    const safeSpendable = Math.max(0, spendable);

    for (const b of state.budgets) {
      let share = 0;
      if (totalWeight > 0) {
        share = b.weight && b.weight > 0 ? b.weight / totalWeight : 0;
      } else if (totalLimit > 0) {
        share = Math.max(0, b.limitEgp) / totalLimit;
      } else {
        share = 1 / state.budgets.length;
      }

      const posCycle = round2(safeSpendable * share);
      const posDaily = round2(dailyAllowance * share);
      const pct = Math.round(share * 100);

      const li = document.createElement('li');
      li.className = 'saran-alloc-row';
      li.innerHTML = `
        <span class="saran-alloc-name">${escapeText(b.name)} <span class="opt num">(${pct}%)</span></span>
        <span class="saran-alloc-vals num">${escapeText(fmtEgpNum.format(posDaily))}/hr &middot; ${escapeText(fmtEgpNum.format(posCycle))} EGP</span>
      `;
      allocList.appendChild(li);
    }
  }

  // ========================================================================
  // Actions: Add / Delete Transactions (with exact balance updates/reversals)
  // ========================================================================
  function applyTxToWallets(tx, sign = 1) {
    // sign = +1 when adding tx, -1 when reversing/deleting tx
    if (tx.type === 'in') {
      if (tx.currency === 'IDR' && tx.targetWallet === 'cash') {
        const tgt = getTxConvertedTargetAmount(tx);
        state.wallets.egpCash = round2(state.wallets.egpCash + sign * tgt);
      } else if (tx.currency === 'IDR' || tx.wallet === 'savings') {
        state.wallets.idrSavings = Math.round(state.wallets.idrSavings + sign * tx.amount);
      } else {
        state.wallets.egpCash = round2(state.wallets.egpCash + sign * tx.amount);
      }
    } else if (tx.type === 'out') {
      if (tx.currency === 'IDR' || tx.wallet === 'savings') {
        state.wallets.idrSavings = Math.round(state.wallets.idrSavings - sign * tx.amount);
      } else {
        state.wallets.egpCash = round2(state.wallets.egpCash - sign * tx.amount);
      }
    } else if (tx.type === 'transfer') {
      const tgt = getTxConvertedTargetAmount(tx);
      if (tx.currency === 'IDR') {
        state.wallets.idrSavings = Math.round(state.wallets.idrSavings - sign * tx.amount);
        state.wallets.egpCash = round2(state.wallets.egpCash + sign * tgt);
      } else {
        state.wallets.egpCash = round2(state.wallets.egpCash - sign * tx.amount);
        state.wallets.idrSavings = Math.round(state.wallets.idrSavings + sign * tgt);
      }
    }
    state.wallets.updatedAt = new Date().toISOString();
  }

  function handleSubmitIn(e) {
    e.preventDefault();
    setError('in-error', '');

    const amt = parseNumberInput(document.getElementById('in-amount').value);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('in-error', 'Masukkan nominal pemasukan yang lebih dari 0.');
      return;
    }

    const note = document.getElementById('in-note').value.trim();
    const createdAt = fromDatetimeLocalValue(document.getElementById('in-date').value);
    const isIdr = ui.inCurrency === 'IDR';
    const isCross = isIdr && ui.inTarget === 'cash';

    const tx = {
      id: generateId('tx'),
      type: 'in',
      currency: ui.inCurrency,
      wallet: isIdr ? ui.inTarget : 'cash',
      amount: isIdr ? Math.round(amt) : round2(amt),
      createdAt,
      ...(note ? { note } : {}),
    };

    if (isCross) {
      const rate = parseNumberInput(document.getElementById('in-fx-rate').value);
      if (!Number.isFinite(rate) || rate <= 0) {
        setError('in-error', 'Masukkan kurs manual yang valid (lebih dari 0).');
        return;
      }
      tx.targetWallet = 'cash';
      tx.targetCurrency = 'EGP';
      tx.fxRateUsed = round2(rate);
      tx.targetAmount = round2(tx.amount / tx.fxRateUsed);
    }

    state.transactions.push(tx);
    applyTxToWallets(tx, 1);
    saveState();

    document.getElementById('in-amount').value = '';
    document.getElementById('in-note').value = '';
    document.getElementById('in-date').value = toDatetimeLocalValue();
    renderAll();

    showToast(
      isCross
        ? `Pemasukan tersimpan: ${formatEgp(tx.targetAmount, true)} ke Pegangan.`
        : `Pemasukan tersimpan: ${formatMoney(tx.currency, tx.amount, true)}.`
    );
  }

  function handleSubmitOut(e) {
    e.preventDefault();
    setError('out-error', '');

    const amt = parseNumberInput(document.getElementById('out-amount').value);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('out-error', 'Masukkan nominal pengeluaran yang lebih dari 0.');
      return;
    }

    const useIdr = document.getElementById('toggle-out-idr').checked;
    const budgetId = !useIdr ? document.getElementById('out-budget').value : '';
    const note = document.getElementById('out-note').value.trim();
    const createdAt = fromDatetimeLocalValue(document.getElementById('out-date').value);

    const tx = {
      id: generateId('tx'),
      type: 'out',
      currency: useIdr ? 'IDR' : 'EGP',
      wallet: useIdr ? 'savings' : 'cash',
      amount: useIdr ? Math.round(amt) : round2(amt),
      createdAt,
      ...(budgetId ? { budgetId } : {}),
      ...(note ? { note } : {}),
    };

    state.transactions.push(tx);
    applyTxToWallets(tx, 1);
    saveState();

    document.getElementById('out-amount').value = '';
    document.getElementById('out-note').value = '';
    document.getElementById('out-date').value = toDatetimeLocalValue();
    renderAll();

    showToast(`Pengeluaran dicatat: ${formatMoney(tx.currency, -tx.amount)}.`);
  }

  function handleSubmitTransfer(e) {
    e.preventDefault();
    setError('transfer-error', '');

    const amt = parseNumberInput(document.getElementById('transfer-amount').value);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('transfer-error', 'Masukkan nominal transfer yang lebih dari 0.');
      return;
    }

    const rate = parseNumberInput(document.getElementById('transfer-fx-rate').value);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError('transfer-error', 'Masukkan kurs manual yang valid (lebih dari 0).');
      return;
    }

    const isForward = ui.transferDir === 'idr-to-egp';
    const note = document.getElementById('transfer-note').value.trim();
    const createdAt = fromDatetimeLocalValue(document.getElementById('transfer-date').value);
    const saveFx = document.getElementById('transfer-save-fx').checked;

    const cleanAmt = isForward ? Math.round(amt) : round2(amt);
    const cleanRate = round2(rate);
    const targetAmt = isForward ? round2(cleanAmt / cleanRate) : Math.round(cleanAmt * cleanRate);

    const tx = {
      id: generateId('tx'),
      type: 'transfer',
      currency: isForward ? 'IDR' : 'EGP',
      wallet: isForward ? 'savings' : 'cash',
      targetWallet: isForward ? 'cash' : 'savings',
      targetCurrency: isForward ? 'EGP' : 'IDR',
      amount: cleanAmt,
      targetAmount: targetAmt,
      fxRateUsed: cleanRate,
      createdAt,
      ...(note ? { note } : {}),
    };

    if (saveFx) {
      state.wallets.fxRateIdrPerEgp = cleanRate;
      document.getElementById('in-fx-rate').value = String(cleanRate);
    }

    state.transactions.push(tx);
    applyTxToWallets(tx, 1);
    saveState();

    document.getElementById('transfer-amount').value = '';
    document.getElementById('transfer-note').value = '';
    document.getElementById('transfer-date').value = toDatetimeLocalValue();
    renderAll();

    showToast(
      `Transfer berhasil: ${formatMoney(tx.currency, tx.amount)} \u2192 ${formatMoney(tx.targetCurrency, tx.targetAmount)}.`
    );
  }

  function handleSaveInlineKurs(e) {
    e.preventDefault();
    setError('kurs-error', '');
    const rate = parseNumberInput(document.getElementById('input-kurs-inline').value);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError('kurs-error', 'Kurs harus berupa angka lebih dari 0.');
      return;
    }
    state.wallets.fxRateIdrPerEgp = round2(rate);
    state.wallets.updatedAt = new Date().toISOString();
    saveState();

    document.getElementById('transfer-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    document.getElementById('in-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    document.getElementById('form-kurs').hidden = true;
    renderAll();
    showToast(`Kurs aktif diubah menjadi 1 EGP = Rp ${fmtEgpNum.format(state.wallets.fxRateIdrPerEgp)}.`);
  }

  // ========================================================================
  // Modals: Transaction Detail, Budget Form, Data/Backup
  // ========================================================================
  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.hidden = true;
  }

  function openTxDetail(txId) {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    ui.selectedTxId = txId;

    const info = describeTransaction(tx);
    const budget = getBudgetById(tx.budgetId);
    const rows = [
      ['Jenis', info.tagLabel],
      ['Waktu', fmtFullDateTime.format(new Date(tx.createdAt))],
    ];

    if (tx.type === 'transfer') {
      const tgt = getTxConvertedTargetAmount(tx);
      rows.push(['Dari', tx.currency === 'IDR' ? 'Tabungan (IDR)' : 'Pegangan (EGP)']);
      rows.push(['Ke', tx.currency === 'IDR' ? 'Pegangan (EGP)' : 'Tabungan (IDR)']);
      rows.push(['Keluar', formatMoney(tx.currency, -tx.amount)]);
      rows.push(['Masuk', formatMoney(tx.currency === 'IDR' ? 'EGP' : 'IDR', tgt, true)]);
      rows.push(['Kurs terpakai', `1 EGP = Rp ${fmtEgpNum.format(tx.fxRateUsed || state.wallets.fxRateIdrPerEgp)}`]);
    } else if (tx.type === 'in' && tx.currency === 'IDR' && tx.targetWallet === 'cash') {
      rows.push(['Nominal asal', formatIdr(tx.amount)]);
      rows.push(['Masuk ke', 'Pegangan (EGP)']);
      rows.push(['Kurs terpakai', `1 EGP = Rp ${fmtEgpNum.format(tx.fxRateUsed || state.wallets.fxRateIdrPerEgp)}`]);
    } else {
      rows.push(['Dompet', tx.wallet === 'savings' ? 'Tabungan (IDR)' : 'Pegangan (EGP)']);
    }

    if (budget) rows.push(['Pos budgeting', budget.name]);
    if (tx.note) rows.push(['Catatan', tx.note]);
    rows.push(['ID', tx.id]);

    const body = document.getElementById('modal-tx-body');
    body.innerHTML = `
      <div class="detail-hero">
        <span class="detail-amount num ${info.amtClass}">${escapeText(info.amtMain)}</span>
        <span class="detail-sub">${escapeText(info.title)}</span>
      </div>
      <div class="detail-rows">
        ${rows
          .map(
            ([k, v]) =>
              `<div class="detail-row"><span>${escapeText(k)}</span><strong class="num">${escapeText(v)}</strong></div>`
          )
          .join('')}
      </div>
    `;

    document.getElementById('btn-tx-delete').hidden = false;
    document.getElementById('tx-delete-confirm').hidden = true;
    openModal('modal-tx');
  }

  function confirmDeleteTx() {
    const idx = state.transactions.findIndex((t) => t.id === ui.selectedTxId);
    if (idx === -1) return;
    const [removed] = state.transactions.splice(idx, 1);
    applyTxToWallets(removed, -1);
    saveState();
    ui.selectedTxId = null;
    closeModal('modal-tx');
    renderAll();
    showToast('Transaksi dihapus & saldo dikembalikan.');
  }

  function openBudgetModal(budgetId = null) {
    setError('budget-error', '');
    document.getElementById('budget-delete-confirm').hidden = true;

    const editIdEl = document.getElementById('budget-edit-id');
    const nameEl = document.getElementById('budget-name');
    const limitEl = document.getElementById('budget-limit');
    const weightEl = document.getElementById('budget-weight');
    const titleEl = document.getElementById('modal-budget-title');
    const delBtn = document.getElementById('btn-budget-delete');

    if (budgetId) {
      const b = getBudgetById(budgetId);
      if (!b) return;
      titleEl.textContent = 'Edit Pos Budgeting';
      editIdEl.value = b.id;
      nameEl.value = b.name;
      limitEl.value = String(b.limitEgp);
      weightEl.value = b.weight ? String(b.weight) : '';
      delBtn.hidden = false;
    } else {
      titleEl.textContent = 'Tambah Pos Budgeting';
      editIdEl.value = '';
      nameEl.value = '';
      limitEl.value = '';
      weightEl.value = '';
      delBtn.hidden = true;
    }

    openModal('modal-budget');
    setTimeout(() => nameEl.focus(), 40);
  }

  function handleSubmitBudget(e) {
    e.preventDefault();
    setError('budget-error', '');

    const editId = document.getElementById('budget-edit-id').value;
    const name = document.getElementById('budget-name').value.trim();
    const limit = parseNumberInput(document.getElementById('budget-limit').value, true);
    const weightRaw = document.getElementById('budget-weight').value.trim();
    const weight = weightRaw ? parseNumberInput(weightRaw, true) : undefined;

    if (!name) {
      setError('budget-error', 'Nama pos tidak boleh kosong.');
      return;
    }
    if (!Number.isFinite(limit) || limit < 0) {
      setError('budget-error', 'Target batas EGP tidak valid.');
      return;
    }
    if (weightRaw && (!Number.isFinite(weight) || weight < 0)) {
      setError('budget-error', 'Bobot harus berupa angka positif atau dikosongkan.');
      return;
    }

    if (editId) {
      const b = getBudgetById(editId);
      if (b) {
        b.name = name;
        b.limitEgp = round2(limit);
        if (weight && weight > 0) b.weight = round2(weight);
        else delete b.weight;
      }
      showToast(`Pos "${name}" diperbarui.`);
    } else {
      const newBudget = {
        id: generateId('b'),
        name,
        limitEgp: round2(limit),
        ...(weight && weight > 0 ? { weight: round2(weight) } : {}),
      };
      state.budgets.push(newBudget);
      showToast(`Pos "${name}" ditambahkan.`);
    }

    saveState();
    closeModal('modal-budget');
    renderAll();
  }

  function handleDeleteBudget() {
    const editId = document.getElementById('budget-edit-id').value;
    if (!editId) return;
    const b = getBudgetById(editId);
    state.budgets = state.budgets.filter((x) => x.id !== editId);
    // Keep existing transactions intact, simply unlink budgetId
    for (const tx of state.transactions) {
      if (tx.budgetId === editId) delete tx.budgetId;
    }
    saveState();
    closeModal('modal-budget');
    renderAll();
    showToast(b ? `Pos "${b.name}" dihapus.` : 'Pos dihapus.');
  }

  function openDataModal() {
    setError('import-feedback', '');
    setError('manual-bal-error', '');
    document.getElementById('import-confirm-box').hidden = true;
    document.getElementById('reset-confirm-box').hidden = true;
    document.getElementById('input-import-json').value = '';
    ui.pendingImportData = null;
    ui.pendingResetMode = null;

    document.getElementById('manual-idr').value = String(state.wallets.idrSavings);
    document.getElementById('manual-egp').value = String(state.wallets.egpCash);
    openModal('modal-data');
  }

  function handleSaveManualBalance(e) {
    e.preventDefault();
    setError('manual-bal-error', '');

    const idr = parseSignedNumberInput(document.getElementById('manual-idr').value);
    const egp = parseSignedNumberInput(document.getElementById('manual-egp').value);
    if (!Number.isFinite(idr) || !Number.isFinite(egp)) {
      setError('manual-bal-error', 'Masukkan angka saldo IDR dan EGP yang valid.');
      return;
    }

    state.wallets.idrSavings = Math.round(idr);
    state.wallets.egpCash = round2(egp);
    state.wallets.updatedAt = new Date().toISOString();
    saveState();
    closeModal('modal-data');
    renderAll();
    showToast('Saldo dompet berhasil disesuaikan.');
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function todayFileStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function handleExportJson() {
    const json = JSON.stringify(state, null, 2);
    downloadFile(`dompet-haytasik-${todayFileStamp()}.json`, json, 'application/json;charset=utf-8');
    showToast('Cadangan JSON berhasil diunduh.');
  }

  function csvCell(val) {
    const s = val === undefined || val === null ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function handleExportCsv() {
    const header = [
      'id',
      'createdAt',
      'type',
      'wallet',
      'currency',
      'amount',
      'targetWallet',
      'targetCurrency',
      'targetAmount',
      'fxRateUsed',
      'budgetName',
      'note',
    ];
    const sorted = state.transactions
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const lines = [header.join(',')];
    for (const tx of sorted) {
      const budget = getBudgetById(tx.budgetId);
      lines.push(
        [
          tx.id,
          tx.createdAt,
          tx.type,
          tx.wallet || '',
          tx.currency,
          tx.amount,
          tx.targetWallet || '',
          tx.targetCurrency || '',
          tx.targetAmount !== undefined ? tx.targetAmount : '',
          tx.fxRateUsed !== undefined ? tx.fxRateUsed : '',
          budget ? budget.name : '',
          tx.note || '',
        ]
          .map(csvCell)
          .join(',')
      );
    }

    // Add UTF-8 BOM for clean spreadsheet import
    downloadFile(
      `dompet-haytasik-transaksi-${todayFileStamp()}.csv`,
      `\uFEFF${lines.join('\r\n')}`,
      'text/csv;charset=utf-8'
    );
    showToast('Riwayat CSV berhasil diunduh.');
  }

  function handleImportFile(e) {
    setError('import-feedback', '');
    document.getElementById('import-confirm-box').hidden = true;
    ui.pendingImportData = null;

    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = validateAndNormalizeState(parsed);
        ui.pendingImportData = normalized;
        document.getElementById('import-confirm-summary').textContent =
          `Siap mengimpor ${normalized.transactions.length} transaksi, ${normalized.budgets.length} pos budgeting, Tabungan ${formatIdr(normalized.wallets.idrSavings)}, Pegangan ${formatEgp(normalized.wallets.egpCash)}. Data saat ini akan diganti.`;
        document.getElementById('import-confirm-box').hidden = false;
      } catch (err) {
        setError('import-feedback', `Import gagal (data lama aman): ${err.message}`);
      }
    };
    reader.onerror = () => {
      setError('import-feedback', 'Gagal membaca file JSON.');
    };
    reader.readAsText(file);
  }

  function confirmApplyImport() {
    if (!ui.pendingImportData) return;
    state = ui.pendingImportData;
    ui.pendingImportData = null;
    ui.txWalletFilter = null;
    ui.txTypeFilter = 'all';
    document.getElementById('transfer-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    document.getElementById('in-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    applyTheme();
    saveState();
    closeModal('modal-data');
    renderAll();
    showToast('Data JSON berhasil diimpor.');
  }

  function requestReset(mode) {
    ui.pendingResetMode = mode;
    document.getElementById('reset-confirm-text').textContent =
      mode === 'sample'
        ? 'Ganti seluruh data saat ini dengan data contoh Haytasik?'
        : 'Kosongkan semua transaksi, pos budgeting, dan atur saldo ke 0?';
    document.getElementById('reset-confirm-box').hidden = false;
  }

  function confirmReset() {
    if (ui.pendingResetMode === 'sample') {
      const currentTheme = state.settings.theme;
      state = createSampleState();
      state.settings.theme = currentTheme;
      showToast('Data contoh berhasil dimuat.');
    } else if (ui.pendingResetMode === 'empty') {
      state = createEmptyState();
      showToast('Semua data telah dikosongkan.');
    } else {
      return;
    }

    ui.pendingResetMode = null;
    ui.txWalletFilter = null;
    ui.txTypeFilter = 'all';
    document.getElementById('transfer-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    document.getElementById('in-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    saveState();
    closeModal('modal-data');
    renderAll();
  }

  function renderAll() {
    applyTheme();
    renderDompet();
    renderIO();
    renderBudgeting();
  }

  // ========================================================================
  // Event Binding
  // ========================================================================
  function bindEvents() {
    // Theme toggle
    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      saveState();
    });

    // Bottom 3-tab navigation
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Header data button
    document.getElementById('btn-open-data').addEventListener('click', openDataModal);

    // Inline Kurs editor
    document.getElementById('btn-kurs-edit').addEventListener('click', () => {
      const editor = document.getElementById('form-kurs');
      const isOpening = editor.hidden;
      editor.hidden = !isOpening;
      setError('kurs-error', '');
      if (isOpening) {
        const input = document.getElementById('input-kurs-inline');
        input.value = String(state.wallets.fxRateIdrPerEgp);
        input.focus();
        input.select();
      }
    });
    document.getElementById('btn-kurs-cancel').addEventListener('click', () => {
      document.getElementById('form-kurs').hidden = true;
      setError('kurs-error', '');
    });
    document.getElementById('form-kurs').addEventListener('submit', handleSaveInlineKurs);

    // Wallet cards -> filter related history
    document.getElementById('btn-filter-savings').addEventListener('click', () => {
      ui.txWalletFilter = ui.txWalletFilter === 'savings' ? null : 'savings';
      renderDompet();
    });
    document.getElementById('btn-filter-cash').addEventListener('click', () => {
      ui.txWalletFilter = ui.txWalletFilter === 'cash' ? null : 'cash';
      renderDompet();
    });
    document.getElementById('btn-clear-wallet-filter').addEventListener('click', () => {
      ui.txWalletFilter = null;
      renderDompet();
    });

    // Transaction type filter buttons
    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.txTypeFilter = btn.dataset.filter;
        renderDompet();
      });
    });

    // Empty state shortcut
    document.getElementById('btn-empty-add-tx').addEventListener('click', () => {
      switchTab('io');
    });

    // Input/Output sub-tabs
    document.querySelectorAll('.io-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchIOSubTab(btn.dataset.io));
    });

    // Form Masuk controls
    document.querySelectorAll('[data-in-curr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.inCurrency = btn.dataset.inCurr;
        if (ui.inCurrency === 'EGP') ui.inTarget = 'cash';
        setError('in-error', '');
        renderFormIn();
      });
    });
    document.querySelectorAll('[data-in-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.inTarget = btn.dataset.inTarget;
        setError('in-error', '');
        renderFormIn();
      });
    });
    document.getElementById('in-amount').addEventListener('input', updateInPreview);
    document.getElementById('in-fx-rate').addEventListener('input', updateInPreview);
    document.getElementById('form-in').addEventListener('submit', handleSubmitIn);

    // Form Keluar controls
    document.getElementById('toggle-out-idr').addEventListener('change', () => {
      setError('out-error', '');
      renderFormOut();
    });
    document.getElementById('out-amount').addEventListener('input', updateOutWarnings);
    document.getElementById('out-budget').addEventListener('change', (e) => {
      e.target.dataset.touched = '1';
      updateOutWarnings();
    });
    document.getElementById('form-out').addEventListener('submit', handleSubmitOut);

    // Form Transfer controls
    document.getElementById('transfer-from-wallet').addEventListener('change', (e) => {
      ui.transferDir = e.target.value === 'savings' ? 'idr-to-egp' : 'egp-to-idr';
      setError('transfer-error', '');
      renderFormTransfer();
    });
    document.getElementById('transfer-to-wallet').addEventListener('change', (e) => {
      ui.transferDir = e.target.value === 'cash' ? 'idr-to-egp' : 'egp-to-idr';
      setError('transfer-error', '');
      renderFormTransfer();
    });
    document.getElementById('btn-swap-dir').addEventListener('click', () => {
      ui.transferDir = ui.transferDir === 'idr-to-egp' ? 'egp-to-idr' : 'idr-to-egp';
      setError('transfer-error', '');
      renderFormTransfer();
    });
    document.getElementById('transfer-amount').addEventListener('input', updateTransferPreview);
    document.getElementById('transfer-fx-rate').addEventListener('input', updateTransferPreview);
    document.getElementById('form-transfer').addEventListener('submit', handleSubmitTransfer);

    // Budgeting controls
    document.querySelectorAll('.scope-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.budgetScope = btn.dataset.scope;
        renderBudgeting();
      });
    });
    document.getElementById('btn-add-budget').addEventListener('click', () => openBudgetModal());

    // Deterministic Saran Budgeting parameter inputs
    document.getElementById('input-reserve').addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      if (raw === '') {
        state.settings.reserveEgp = 0;
      } else {
        const parsed = parseNumberInput(raw, true);
        if (!Number.isFinite(parsed)) return;
        state.settings.reserveEgp = round2(parsed);
      }
      saveState();
      renderSaranBudgeting();
    });

    document.getElementById('input-days').addEventListener('input', (e) => {
      const val = e.target.value;
      const parsed = val === '' ? 0 : Math.trunc(Number(val));
      if (!Number.isFinite(parsed)) return;
      state.settings.remainingDays = parsed;
      saveState();
      renderSaranBudgeting();
    });

    // Modal close buttons & backdrop clicks
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop:not([hidden])').forEach((m) => {
          m.hidden = true;
        });
      }
    });

    // Transaction Detail modal delete flow
    document.getElementById('btn-tx-delete').addEventListener('click', () => {
      document.getElementById('btn-tx-delete').hidden = true;
      document.getElementById('tx-delete-confirm').hidden = false;
    });
    document.getElementById('btn-tx-delete-no').addEventListener('click', () => {
      document.getElementById('tx-delete-confirm').hidden = true;
      document.getElementById('btn-tx-delete').hidden = false;
    });
    document.getElementById('btn-tx-delete-yes').addEventListener('click', confirmDeleteTx);

    // Budget modal form & delete flow
    document.getElementById('form-budget').addEventListener('submit', handleSubmitBudget);
    document.getElementById('btn-budget-delete').addEventListener('click', () => {
      document.getElementById('budget-delete-confirm').hidden = false;
    });
    document.getElementById('btn-budget-delete-no').addEventListener('click', () => {
      document.getElementById('budget-delete-confirm').hidden = true;
    });
    document.getElementById('btn-budget-delete-yes').addEventListener('click', handleDeleteBudget);

    // Data modal actions
    document.getElementById('btn-export-json').addEventListener('click', handleExportJson);
    document.getElementById('btn-export-csv').addEventListener('click', handleExportCsv);
    document.getElementById('input-import-json').addEventListener('change', handleImportFile);
    document.getElementById('btn-import-confirm').addEventListener('click', confirmApplyImport);
    document.getElementById('btn-import-cancel').addEventListener('click', () => {
      ui.pendingImportData = null;
      document.getElementById('import-confirm-box').hidden = true;
      document.getElementById('input-import-json').value = '';
    });
    document.getElementById('form-manual-balance').addEventListener('submit', handleSaveManualBalance);
    document.getElementById('btn-reset-sample').addEventListener('click', () => requestReset('sample'));
    document.getElementById('btn-reset-empty').addEventListener('click', () => requestReset('empty'));
    document.getElementById('btn-reset-confirm-no').addEventListener('click', () => {
      ui.pendingResetMode = null;
      document.getElementById('reset-confirm-box').hidden = true;
    });
    document.getElementById('btn-reset-confirm-yes').addEventListener('click', confirmReset);
  }

  // ========================================================================
  // Boot
  // ========================================================================
  function init() {
    const nowLocal = toDatetimeLocalValue();
    document.getElementById('in-date').value = nowLocal;
    document.getElementById('out-date').value = nowLocal;
    document.getElementById('transfer-date').value = nowLocal;
    document.getElementById('in-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);
    document.getElementById('transfer-fx-rate').value = String(state.wallets.fxRateIdrPerEgp);

    bindEvents();
    renderAll();
    switchTab('dompet');
  updateKursFromApi(false);}
// Auto-kurs EGP -> IDR (nyambung ke tombol Refresh kurs)
const RATE_CACHE_KEY = 'dompet_haytasik_rate_cache_v1';
const RATE_TTL_MS = 6 * 60 * 60 * 1000;

async function updateKursFromApi(force = false) {
  const btn = document.getElementById('btn-kurs-refresh');
  const status = document.getElementById('kurs-status');
  const cached = JSON.parse(localStorage.getItem(RATE_CACHE_KEY) || 'null');

  if (!force && cached && Date.now() - cached.ts < RATE_TTL_MS && cached.rate) {
    applyRateToApp(cached.rate, 'cache');
    return;
  }

  if (status) status.textContent = 'cek...';
  if (btn) btn.disabled = true;

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/EGP');
    const data = await res.json();
    const rate = Number(data?.rates?.IDR);
    if (!rate) throw new Error('rate kosong');

    localStorage.setItem(RATE_CACHE_KEY, JSON.stringify({ rate, ts: Date.now() }));
    applyRateToApp(rate, 'auto');
  } catch {
    if (cached?.rate) applyRateToApp(cached.rate, 'offline');
    
  } finally {
    if (btn) btn.disabled = false;
  }
}

function applyRateToApp(rate, label) {
  const intRate = Math.round(rate);
  if (typeof state !== 'undefined' && state?.wallets) {
    state.wallets.fxRateIdrPerEgp = intRate;
  }
  if (typeof saveState === 'function') saveState();
  if (typeof renderAll === 'function') renderAll();

  const display = document.getElementById('kurs-display');
  if (display) display.textContent = `1 EGP = Rp ${intRate}`;

}

const refreshBtn = document.getElementById('btn-kurs-refresh');
if (refreshBtn) {
  refreshBtn.addEventListener('click', () => updateKursFromApi(true));
}
  init();
})();
