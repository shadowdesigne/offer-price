(() => {
  'use strict';

  const STORAGE_KEY = 'shadow_design_quotes_v1';
  const DRAFT_KEY = 'shadow_design_draft_v1';

  const REQUIRED_ASSETS = [
    { file: 'logo.webp', label: 'الشعار الرئيسي في أعلى الصفحات' },
    { file: 'wix.png', label: 'ختم وكالة شدو الإبداع' },
    { file: 'pay.jpg', label: 'صورة التحويل والحساب (ثابتة دائماً)' },
    { file: 'profile.jpg', label: 'سياسة خدمة تصميم بروفايل' },
    { file: 'ident.jpg', label: 'سياسة خدمة تصميم هوية' },
    { file: 'web.jpg', label: 'سياسة خدمة تصميم موقع إلكتروني' }
  ];

  const POLICY_MAP = [
    { key: 'profile', label: 'تصميم بروفايل', file: 'profile.jpg' },
    { key: 'ident', label: 'تصميم هوية', file: 'ident.jpg' },
    { key: 'web', label: 'تصميم موقع إلكتروني', file: 'web.jpg' }
  ];

  // State
  let editingId = null;
  let deferredPrompt = null;
  let quotes = loadQuotes();

  const defaultState = () => ({
    clientName: 'شركة مهارة التشييد للمقاولات العامة',
    subject: 'تصميم بروفايل',
    date: getTodayISO(),
    items: [
      { id: genId(), description: 'تصميم بروفايل ( احترافي ) عربي انجليزي عدد 60 صفحة', price: 3099, mergePrev: false },
      { id: genId(), description: 'كتابة وتطوير واختصار المحتوى', price: 300, mergePrev: false },
      { id: genId(), description: 'الترجمة', price: 0, mergePrev: true }
    ],
    discountValue: 0,
    discountType: 'amount',
    vatEnabled: true,
    roundTotals: true,
    durationText: 'مدة الإنجاز في غضون 2 : 4 أيام عمل بإذن الله',
    extraNote: 'في حال استدعت الحاجة زيادة عدد الصفحات، يتم إشعار العميل بالعدد الإضافي والتكلفة المترتبة عليه لاعتمادها قبل التنفيذ.',
    validityDays: 5,
    showStamp: true,
    policies: {
      profile: true,
      ident: false,
      web: false,
      print: false
    }
  });

  let state = loadDraft() || defaultState();

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function genId() {
    return 'q_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[0]} / ${parts[1]} / ${parts[2]}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNum(num, roundInt) {
    const val = Number(num) || 0;
    if (roundInt || Math.abs(val - Math.round(val)) < 0.001) {
      return Math.round(val).toString();
    }
    return val.toFixed(2).replace(/\.00$/, '');
  }

  // Storage helpers (sandbox-safe)
  function safeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function loadQuotes() {
    try {
      const raw = safeGet(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveQuotesToStorage() {
    safeSet(STORAGE_KEY, JSON.stringify(quotes));
    updateSavedBadge();
  }

  function loadDraft() {
    try {
      const raw = safeGet(DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return null;
      return Object.assign(defaultState(), parsed, {
        policies: Object.assign(defaultState().policies, parsed.policies || {})
      });
    } catch (e) {
      return null;
    }
  }

  function persistDraft() {
    safeSet(DRAFT_KEY, JSON.stringify(state));
  }

  function showToast(msg) {
    const t = $('app-toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function openModal(title, htmlBody, buttons) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = htmlBody;
    const footer = $('modal-footer');
    footer.innerHTML = '';
    if (buttons && buttons.length) {
      buttons.forEach(b => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = b.className || 'btn btn-primary btn-sm';
        btn.textContent = b.text;
        btn.addEventListener('click', () => {
          closeModal();
          if (b.onClick) b.onClick();
        });
        footer.appendChild(btn);
      });
    } else {
      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'btn btn-primary btn-sm';
      ok.textContent = 'حسناً';
      ok.addEventListener('click', closeModal);
      footer.appendChild(ok);
    }
    $('app-modal').classList.add('show');
  }

  function closeModal() {
    $('app-modal').classList.remove('show');
  }

  // Calculation Engine
  function computeTotals() {
    const subtotal = state.items.reduce((sum, item, idx) => {
      if (idx > 0 && item.mergePrev) return sum;
      const p = parseFloat(item.price);
      return sum + (isNaN(p) || p < 0 ? 0 : p);
    }, 0);

    const discInput = parseFloat(state.discountValue);
    let discountAmount = 0;
    if (!isNaN(discInput) && discInput > 0) {
      if (state.discountType === 'percent') {
        discountAmount = subtotal * Math.min(discInput, 100) / 100;
      } else {
        discountAmount = Math.min(discInput, subtotal);
      }
    }

    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const rawVat = state.vatEnabled ? afterDiscount * 0.15 : 0;

    const vatAmount = state.roundTotals ? Math.round(rawVat) : Math.round(rawVat * 100) / 100;
    const dispDiscount = state.roundTotals ? Math.round(discountAmount) : Math.round(discountAmount * 100) / 100;
    const dispSubtotal = state.roundTotals ? Math.round(subtotal) : Math.round(subtotal * 100) / 100;
    const total = state.roundTotals
      ? Math.round(subtotal - dispDiscount + vatAmount)
      : Math.round((afterDiscount + vatAmount) * 100) / 100;

    return {
      subtotal: dispSubtotal,
      discountAmount: dispDiscount,
      vatAmount,
      total: Math.max(0, total)
    };
  }

  // Sync form controls from state
  function syncFormFromState() {
    $('client-name').value = state.clientName || '';
    $('quote-subject').value = state.subject || '';
    $('quote-date').value = state.date || getTodayISO();
    $('discount-value').value = state.discountValue > 0 ? state.discountValue : '';
    $('discount-type').value = state.discountType || 'amount';
    $('vat-toggle').checked = !!state.vatEnabled;
    $('round-toggle').checked = !!state.roundTotals;
    $('duration-text').value = state.durationText ?? '';
    $('extra-note').value = state.extraNote ?? '';
    $('validity-days').value = state.validityDays || 5;
    $('chk-show-stamp').checked = state.showStamp !== false;

    ['profile', 'ident', 'web', 'print'].forEach(key => {
      const chk = $('chk-' + key);
      if (chk) {
        chk.checked = !!state.policies[key];
        const card = chk.closest('.policy-option');
        if (card) card.classList.toggle('selected', chk.checked);
      }
    });

    const banner = $('editing-banner');
    if (editingId) {
      banner.classList.add('show');
      $('editing-banner-text').textContent = `أنت تعدّل عرض سعر: ${state.clientName || 'بدون اسم'}`;
    } else {
      banner.classList.remove('show');
    }

    renderItemsList();
    renderSummaryAndPreview();
  }

  // Render editable service items
  function renderItemsList() {
    const list = $('items-list');
    list.innerHTML = '';

    if (!state.items.length) {
      list.innerHTML = '<p class="form-hint" style="text-align:center; padding:12px;">لا توجد خدمات مضافة بعد — اضغط "إضافة طلب جديد".</p>';
      return;
    }

    state.items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'item-card';
      const isMerged = idx > 0 && !!item.mergePrev;

      card.innerHTML = `
        <div class="item-card-header">
          <span class="item-number">الطلب رقم ${idx + 1}</span>
          <div class="item-actions">
            <button type="button" class="btn btn-outline btn-icon" data-action="up" data-idx="${idx}" title="لأعلى" ${idx === 0 ? 'disabled' : ''}>▲</button>
            <button type="button" class="btn btn-outline btn-icon" data-action="down" data-idx="${idx}" title="لأسفل" ${idx === state.items.length - 1 ? 'disabled' : ''}>▼</button>
            <button type="button" class="btn btn-danger-outline btn-icon" data-action="delete" data-idx="${idx}" title="حذف">🗑️</button>
          </div>
        </div>
        <div class="item-fields">
          <div>
            <input type="text" class="form-input item-desc-input" data-idx="${idx}" value="${escapeHtml(item.description)}" placeholder="وصف الخدمة أو الطلب...">
            ${idx > 0 ? `
              <label class="item-merge-label">
                <input type="checkbox" class="item-merge-input" data-idx="${idx}" ${isMerged ? 'checked' : ''}>
                دمج السعر مع الطلب السابق (نفس التكلفة)
              </label>
            ` : ''}
          </div>
          <div>
            <input type="number" class="form-input item-price-input" data-idx="${idx}" min="0" step="any"
              value="${isMerged ? '' : (item.price === '' || item.price === null || item.price === undefined ? '' : item.price)}"
              placeholder="${isMerged ? 'مدمج' : 'التكلفة (ريال)'}" ${isMerged ? 'disabled' : ''}>
          </div>
        </div>
      `;
      list.appendChild(card);
    });
  }

  // Build reusable letterhead & footer HTML
  function buildLetterheadHtml() {
    return `
      <header class="pdf-letterhead">
        <div class="lh-block">
          <div class="lh-ar">
            وكالة شدو الإبداع للدعاية والإعلان<br>
            الرياض - حي الروضة - شارع أبي الدرداء<br>
            س . ت : 1010905767
          </div>
          <div class="lh-bar"></div>
        </div>
        <div class="lh-logo">
          <img src="logo.webp" alt="Shadow Design"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
          <div class="lh-logo-placeholder" style="display:none;">شدو ديزاين</div>
        </div>
        <div class="lh-block">
          <div class="lh-en">
            SHADOW CREATIVITY AGENCY FOR ADVERTISING<br>
            RIYADH - AL RAWDAH DISTRICT - ABU AL-DARDA STREET<br>
            C.R : 1010905767
          </div>
          <div class="lh-bar"></div>
        </div>
      </header>
    `;
  }

  function buildFooterHtml() {
    return `
      <footer class="pdf-footer">
        <span class="footer-item"><span class="footer-icon">🌐</span> shadowdesigner.net</span>
        <span class="footer-item"><span class="footer-icon">𝕏</span><span class="footer-icon">◎</span> Shadowofdesign</span>
        <span class="footer-item"><span class="footer-icon">✉</span> Info@shadowdesigner.net</span>
        <span class="footer-item"><span class="footer-icon">✆</span> 0569784323</span>
      </footer>
    `;
  }

  function buildStampHtml() {
    if (!state.showStamp) return '';
    return `
      <div class="pdf-stamp-area">
        <img src="wix.png" alt="ختم وكالة شدو الإبداع" class="pdf-stamp-img"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        <div class="pdf-stamp-placeholder" style="display:none;">الختم</div>
      </div>
    `;
  }

  // Render Live Summary & Exact A4 Preview
  function renderSummaryAndPreview() {
    const t = computeTotals();
    const fmt = (v) => `${formatNum(v, state.roundTotals)} ريال`;

    $('sum-subtotal').textContent = fmt(t.subtotal);
    $('sum-discount-row').style.display = t.discountAmount > 0 ? 'flex' : 'none';
    $('sum-discount').textContent = `- ${fmt(t.discountAmount)}`;
    $('sum-vat-row').style.display = state.vatEnabled ? 'flex' : 'none';
    $('sum-vat').textContent = fmt(t.vatAmount);
    $('sum-total').textContent = fmt(t.total);

    // Build table rows with rowspan support
    const items = state.items;
    let tableRowsHtml = '';
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isMerged = i > 0 && item.mergePrev;
      let priceCellHtml = '';

      if (!isMerged) {
        let span = 1;
        for (let j = i + 1; j < items.length; j++) {
          if (items[j].mergePrev) span++;
          else break;
        }
        const priceVal = formatNum(item.price, state.roundTotals);
        priceCellHtml = `<td class="cell-price" ${span > 1 ? `rowspan="${span}"` : ''}>${escapeHtml(priceVal)} ريال</td>`;
      }

      tableRowsHtml += `
        <tr>
          <td class="cell-num">${i + 1}</td>
          <td class="cell-desc">${escapeHtml(item.description || '—')}</td>
          ${priceCellHtml}
        </tr>
      `;
    }

    if (t.discountAmount > 0) {
      const discLabel = state.discountType === 'percent'
        ? `خصم خاص (${escapeHtml(state.discountValue)}%)`
        : 'خصم / تخفيض خاص';
      tableRowsHtml += `
        <tr class="row-discount">
          <td></td>
          <td class="cell-desc">${discLabel}</td>
          <td class="cell-price">- ${escapeHtml(formatNum(t.discountAmount, state.roundTotals))} ريال</td>
        </tr>
      `;
    }

    if (state.vatEnabled) {
      tableRowsHtml += `
        <tr class="row-vat">
          <td></td>
          <td class="cell-desc">15% ضريبة القيمة المضافة</td>
          <td class="cell-price">${escapeHtml(formatNum(t.vatAmount, state.roundTotals))} ريال</td>
        </tr>
      `;
    }

    tableRowsHtml += `
      <tr class="row-total">
        <td></td>
        <td class="cell-desc">إجمالي التكلفة</td>
        <td class="cell-price"><span class="total-highlight">${escapeHtml(formatNum(t.total, state.roundTotals))} ريال</span></td>
      </tr>
    `;

    if (state.durationText && state.durationText.trim()) {
      tableRowsHtml += `
        <tr class="row-duration">
          <td></td>
          <td colspan="2">${escapeHtml(state.durationText.trim())}</td>
        </tr>
      `;
    }

    if (state.extraNote && state.extraNote.trim()) {
      tableRowsHtml += `
        <tr class="row-note">
          <td colspan="3">${escapeHtml(state.extraNote.trim())}</td>
        </tr>
      `;
    }

    const vDays = Math.max(1, parseInt(state.validityDays, 10) || 5);
    tableRowsHtml += `
      <tr class="row-validity">
        <td colspan="3">هذا العرض ساري لمدة ( ${vDays} ) أيام من تاريخ تقديمه ، و بعد انتهاء المدة تخضع الأسعار و المواعيد المتاحة للتنفيذ لإعادة المراجعة و التأكيد</td>
      </tr>
    `;

    const clientDisplay = state.clientName && state.clientName.trim()
      ? state.clientName.trim()
      : '........................';
    const subjectDisplay = state.subject && state.subject.trim()
      ? state.subject.trim()
      : 'الخدمات المطلوبة';

    // Page 1: Quote
    let pagesHtml = `
      <article class="a4-page" id="pdf-page-1">
        ${buildLetterheadHtml()}
        <div class="pdf-body">
          <div class="pdf-title-row">
            <span class="pdf-doc-title">عرض سعر</span>
            <span class="pdf-date">التاريخ : ${escapeHtml(formatDisplayDate(state.date))}</span>
          </div>

          <div class="pdf-greeting">
            الساده الكرام في / ${escapeHtml(clientDisplay)} - سلمهم الله
            <span class="salam-line">السلام عليكم ورحمة الله وبركاته</span>
          </div>

          <p class="pdf-intro">
            شكراً لاختياركم وكالة شدو الإبداع للدعاية والإعلان ، وإشارة إلى رغبتكم في طلب عرض سعر
            بشأن تكلفة <span class="subject-highlight">${escapeHtml(subjectDisplay)}</span> ، نتشرف بأن نرسل لكم عرض السعر المطلوب كما يلي:
          </p>

          <table class="pdf-table">
            <colgroup>
              <col class="col-num">
              <col class="col-desc">
              <col class="col-price">
            </colgroup>
            <thead>
              <tr>
                <th>م</th>
                <th>الخدمة</th>
                <th>التكلفة</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
          </table>

          ${buildStampHtml()}
        </div>
        ${buildFooterHtml()}
      </article>
    `;

    // Page 2: Full-page fixed payment image (pay.jpg)
    pagesHtml += `
      <article class="a4-page full-image-page" id="pdf-page-pay">
        <img src="pay.jpg" alt="وسيلة الدفع - مصرف الراجحي" class="policy-full-img"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
        <div class="missing-asset-box" style="display:none;">
          <div style="font-size:32px;">💳</div>
          <strong>صفحة بيانات التحويل والدفع</strong>
          <span style="font-size:13px;">ستظهر صورة الدفع كاملة تلقائياً عند وضع الملفات على السيرفر</span>
        </div>
      </article>
    `;

    // Page 3+: Selected policy images (print has no policy image)
    let pageCount = 2;
    POLICY_MAP.forEach(p => {
      if (state.policies[p.key]) {
        pageCount++;
        pagesHtml += `
          <article class="a4-page full-image-page" id="pdf-page-policy-${p.key}">
            <img src="${p.file}" alt="سياسة تقديم الخدمة - ${p.label}" class="policy-full-img"
              onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="missing-asset-box" style="display:none;">
              <div style="font-size:32px;">📜</div>
              <strong>سياسة تقديم الخدمة: ${escapeHtml(p.label)}</strong>
              <span style="font-size:13px;">ستظهر صورة السياسة تلقائياً عند وضعها في نفس مجلد الملفات</span>
            </div>
          </article>
        `;
      }
    });

    $('preview-pages-container').innerHTML = pagesHtml;
    $('preview-pages-label').textContent = `المعاينة الحية — ${pageCount} ${pageCount === 2 ? 'صفحتان' : 'صفحات'} A4`;
  }

  // Save Quote
  function saveCurrentQuote(asNew = false) {
    if (!state.clientName || !state.clientName.trim()) {
      showToast('يرجى كتابة اسم العميل أولاً');
      $('client-name').focus();
      return;
    }

    const totals = computeTotals();
    const now = new Date().toISOString();
    const snapshot = JSON.parse(JSON.stringify(state));

    if (editingId && !asNew) {
      const idx = quotes.findIndex(q => q.id === editingId);
      if (idx !== -1) {
        quotes[idx] = {
          ...quotes[idx],
          updatedAt: now,
          clientName: state.clientName.trim(),
          subject: state.subject.trim(),
          date: state.date,
          total: totals.total,
          data: snapshot
        };
        saveQuotesToStorage();
        renderHistory();
        showToast('تم تحديث عرض السعر بنجاح ✓');
        return;
      }
    }

    const newRecord = {
      id: genId(),
      createdAt: now,
      updatedAt: now,
      clientName: state.clientName.trim(),
      subject: state.subject.trim(),
      date: state.date,
      total: totals.total,
      data: snapshot
    };
    quotes.unshift(newRecord);
    editingId = newRecord.id;
    saveQuotesToStorage();
    syncFormFromState();
    renderHistory();
    showToast('تم حفظ عرض السعر في السجل ✓');
  }

  function updateSavedBadge() {
    $('saved-count-badge').textContent = quotes.length;
  }

  // Render History Tab
  function renderHistory() {
    const container = $('history-container');
    const query = ($('history-search').value || '').trim().toLowerCase();

    const filtered = quotes.filter(q => {
      if (!query) return true;
      return (q.clientName || '').toLowerCase().includes(query) ||
             (q.subject || '').toLowerCase().includes(query) ||
             (q.date || '').includes(query);
    });

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📂</div>
          <p style="font-weight:700; margin-bottom:6px;">
            ${quotes.length ? 'لا توجد عروض مطابقة للبحث' : 'لا توجد عروض أسعار محفوظة بعد'}
          </p>
          <p style="font-size:13px;">اضغط "حفظ عرض السعر" داخل المحرر لتخزين أي عرض والرجوع إليه لاحقاً للتعديل.</p>
        </div>
      `;
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'history-grid';

    filtered.forEach(q => {
      const card = document.createElement('div');
      card.className = 'quote-card';
      const pTags = [];
      if (q.data?.policies?.profile) pTags.push('بروفايل');
      if (q.data?.policies?.ident) pTags.push('هوية');
      if (q.data?.policies?.web) pTags.push('موقع إلكتروني');
      if (q.data?.policies?.print) pTags.push('طباعة');
      const count = q.data?.items?.length || 0;

      card.innerHTML = `
        <div class="quote-card-head">
          <div class="quote-client">${escapeHtml(q.clientName)}</div>
          <span class="quote-date-pill">${escapeHtml(formatDisplayDate(q.date))}</span>
        </div>
        <div class="quote-subject">بشأن: ${escapeHtml(q.subject || '—')} • (${count} بنود)</div>
        <div class="quote-tags">
          ${pTags.map(tag => `<span class="mini-tag">${tag}</span>`).join('')}
        </div>
        <div class="quote-meta-row">
          <span style="font-size:12px; color:var(--text-muted); font-weight:700;">الإجمالي</span>
          <span class="quote-total-val">${escapeHtml(formatNum(q.total, true))} ريال</span>
        </div>
        <div class="quote-card-actions">
          <button type="button" class="btn btn-sm btn-primary" data-hist="edit" data-id="${q.id}">✏️ تعديل</button>
          <button type="button" class="btn btn-sm btn-outline" data-hist="dup" data-id="${q.id}">📋 نسخ</button>
          <button type="button" class="btn btn-sm btn-danger-outline" data-hist="del" data-id="${q.id}">🗑️</button>
        </div>
      `;
      grid.appendChild(card);
    });

    container.innerHTML = '';
    container.appendChild(grid);
  }

  // Export PDF via crisp native A4 Print
  function exportToPdf() {
    const prevTitle = document.title;
    const cleanName = (state.clientName || 'عميل').trim().replace(/[\\/:*?"<>|]/g, '-');
    document.title = `عرض سعر - ${cleanName}`;

    switchTab('editor');
    setTimeout(() => {
      window.print();
      setTimeout(() => { document.title = prevTitle; }, 1000);
    }, 120);
  }

  // Switch tabs
  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === 'tab-' + tabName);
    });
    if (tabName === 'history') renderHistory();
    if (tabName === 'assets') checkAssetsStatus();
  }

  // Asset Checker
  function checkAssetsStatus() {
    const grid = $('assets-check-grid');
    grid.innerHTML = '';
    REQUIRED_ASSETS.forEach(asset => {
      const card = document.createElement('div');
      card.className = 'asset-card';
      card.innerHTML = `
        <code>${asset.file}</code>
        <div style="font-size:12.5px; font-weight:600; text-align:center;">${asset.label}</div>
        <div class="asset-status missing" id="asset-st-${asset.file.replace(/\./g, '-')}">جاري الفحص...</div>
      `;
      grid.appendChild(card);

      const img = new Image();
      img.onload = () => {
        const el = $('asset-st-' + asset.file.replace(/\./g, '-'));
        if (el) {
          el.textContent = '✓ متوفر وجاهز';
          el.className = 'asset-status ok';
        }
      };
      img.onerror = () => {
        const el = $('asset-st-' + asset.file.replace(/\./g, '-'));
        if (el) {
          el.textContent = '⚠ غير موجود بالمجلد بعد';
          el.className = 'asset-status missing';
        }
      };
      img.src = asset.file;
    });
  }

  // Export / Import JSON backup
  function exportBackup() {
    if (!quotes.length) {
      showToast('لا توجد عروض محفوظة لتصديرها');
      return;
    }
    const blob = new Blob([JSON.stringify(quotes, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shadow-design-quotes-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('تم تحميل النسخة الاحتياطية');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('Invalid format');
        let added = 0;
        const existingIds = new Set(quotes.map(q => q.id));
        parsed.forEach(item => {
          if (item && item.clientName && item.data && !existingIds.has(item.id)) {
            quotes.push(item);
            added++;
          }
        });
        saveQuotesToStorage();
        renderHistory();
        showToast(`تم استيراد ${added} عرض سعر بنجاح`);
      } catch (e) {
        openModal('خطأ في الملف', '<p>تأكد من اختيار ملف نسخة احتياطية JSON صحيح تم تصديره من الأداة.</p>');
      }
    };
    reader.readAsText(file);
  }

  // Bind all events
  function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Basic fields
    const bindField = (id, key, transform = v => v) => {
      $(id).addEventListener('input', (e) => {
        state[key] = transform(e.target.value);
        persistDraft();
        renderSummaryAndPreview();
      });
    };

    bindField('client-name', 'clientName');
    bindField('quote-subject', 'subject');
    bindField('quote-date', 'date');
    bindField('discount-value', 'discountValue', v => v === '' ? 0 : parseFloat(v) || 0);
    bindField('duration-text', 'durationText');
    bindField('extra-note', 'extraNote');
    bindField('validity-days', 'validityDays', v => parseInt(v, 10) || 5);

    $('discount-type').addEventListener('change', (e) => {
      state.discountType = e.target.value;
      persistDraft();
      renderSummaryAndPreview();
    });

    $('vat-toggle').addEventListener('change', (e) => {
      state.vatEnabled = e.target.checked;
      persistDraft();
      renderSummaryAndPreview();
    });

    $('round-toggle').addEventListener('change', (e) => {
      state.roundTotals = e.target.checked;
      persistDraft();
      renderSummaryAndPreview();
    });

    $('chk-show-stamp').addEventListener('change', (e) => {
      state.showStamp = e.target.checked;
      persistDraft();
      renderSummaryAndPreview();
    });

    // Policies
    ['profile', 'ident', 'web', 'print'].forEach(key => {
      const chk = $('chk-' + key);
      chk.addEventListener('change', () => {
        state.policies[key] = chk.checked;
        chk.closest('.policy-option').classList.toggle('selected', chk.checked);
        persistDraft();
        renderSummaryAndPreview();
      });
    });

    // Add item
    $('btn-add-item').addEventListener('click', () => {
      state.items.push({ id: genId(), description: '', price: 0, mergePrev: false });
      persistDraft();
      renderItemsList();
      renderSummaryAndPreview();
    });

    // Item delegation
    $('items-list').addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.idx, 10);
      if (isNaN(idx) || !state.items[idx]) return;
      if (e.target.classList.contains('item-desc-input')) {
        state.items[idx].description = e.target.value;
      } else if (e.target.classList.contains('item-price-input')) {
        state.items[idx].price = e.target.value === '' ? 0 : parseFloat(e.target.value) || 0;
      }
      persistDraft();
      renderSummaryAndPreview();
    });

    $('items-list').addEventListener('change', (e) => {
      if (e.target.classList.contains('item-merge-input')) {
        const idx = parseInt(e.target.dataset.idx, 10);
        if (!isNaN(idx) && state.items[idx]) {
          state.items[idx].mergePrev = e.target.checked;
          if (e.target.checked) state.items[idx].price = 0;
          persistDraft();
          renderItemsList();
          renderSummaryAndPreview();
        }
      }
    });

    $('items-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const idx = parseInt(btn.dataset.idx, 10);
      const action = btn.dataset.action;

      if (action === 'delete') {
        if (state.items.length === 1) {
          showToast('يجب أن يحتوي العرض على طلب واحد على الأقل');
          return;
        }
        state.items.splice(idx, 1);
        if (state.items[0]) state.items[0].mergePrev = false;
      } else if (action === 'up' && idx > 0) {
        const tmp = state.items[idx - 1];
        state.items[idx - 1] = state.items[idx];
        state.items[idx] = tmp;
        state.items[0].mergePrev = false;
      } else if (action === 'down' && idx < state.items.length - 1) {
        const tmp = state.items[idx + 1];
        state.items[idx + 1] = state.items[idx];
        state.items[idx] = tmp;
        state.items[0].mergePrev = false;
      }

      persistDraft();
      renderItemsList();
      renderSummaryAndPreview();
    });

    // Buttons
    $('btn-save-quote').addEventListener('click', () => saveCurrentQuote(false));
    $('btn-save-as-new').addEventListener('click', () => saveCurrentQuote(true));
    $('btn-cancel-edit').addEventListener('click', () => {
      editingId = null;
      syncFormFromState();
      showToast('تم الخروج من وضع التعديل');
    });

    $('btn-new-quote').addEventListener('click', () => {
      openModal('إنشاء عرض سعر جديد', '<p>هل تريد تفريغ الحقول والبدء بعرض سعر جديد؟ (تأكد من حفظ العرض الحالي أولاً إذا كنت تحتاجه)</p>', [
        { text: 'إلغاء', className: 'btn btn-outline btn-sm' },
        {
          text: 'نعم، عرض جديد',
          className: 'btn btn-primary btn-sm',
          onClick: () => {
            editingId = null;
            state = {
              ...defaultState(),
              clientName: '',
              date: getTodayISO(),
              items: [{ id: genId(), description: '', price: 0, mergePrev: false }]
            };
            persistDraft();
            syncFormFromState();
            switchTab('editor');
            showToast('تم تجهيز عرض سعر جديد');
          }
        }
      ]);
    });

    $('btn-export-pdf').addEventListener('click', exportToPdf);
    $('btn-export-pdf-top').addEventListener('click', exportToPdf);
    $('btn-print-preview').addEventListener('click', exportToPdf);

    // History search & actions
    $('history-search').addEventListener('input', renderHistory);

    $('history-container').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hist]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.hist;
      const record = quotes.find(q => q.id === id);
      if (!record) return;

      if (action === 'edit') {
        editingId = record.id;
        state = JSON.parse(JSON.stringify(record.data));
        persistDraft();
        syncFormFromState();
        switchTab('editor');
        showToast('تم تحميل العرض للتعديل');
      } else if (action === 'dup') {
        const copy = {
          ...JSON.parse(JSON.stringify(record)),
          id: genId(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          clientName: record.clientName + ' (نسخة)',
          date: getTodayISO()
        };
        copy.data.clientName = copy.clientName;
        copy.data.date = copy.date;
        quotes.unshift(copy);
        saveQuotesToStorage();
        renderHistory();
        showToast('تم نسخ عرض السعر بنجاح');
      } else if (action === 'del') {
        openModal('حذف عرض السعر', `<p>هل أنت متأكد من حذف عرض السعر الخاص بـ <strong>${escapeHtml(record.clientName)}</strong>؟</p>`, [
          { text: 'إلغاء', className: 'btn btn-outline btn-sm' },
          {
            text: 'حذف نهائي',
            className: 'btn btn-danger-outline btn-sm',
            onClick: () => {
              quotes = quotes.filter(q => q.id !== id);
              if (editingId === id) editingId = null;
              saveQuotesToStorage();
              renderHistory();
              syncFormFromState();
              showToast('تم حذف عرض السعر');
            }
          }
        ]);
      }
    });

    // Backup export / import
    $('btn-export-json').addEventListener('click', exportBackup);
    $('btn-import-json').addEventListener('click', () => $('import-json-input').click());
    $('import-json-input').addEventListener('change', (e) => {
      importBackup(e.target.files?.[0]);
      e.target.value = '';
    });

    // Modal backdrop close
    $('app-modal').addEventListener('click', (e) => {
      if (e.target === $('app-modal')) closeModal();
    });
    $('modal-close-btn').addEventListener('click', closeModal);

    // PWA Install Bottom Bar
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      $('pwa-bottom-bar').classList.remove('hidden');
    });

    $('btn-install-pwa').addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          $('pwa-bottom-bar').classList.add('hidden');
          showToast('تم تثبيت التطبيق بنجاح 🎉');
        }
        deferredPrompt = null;
      } else {
        openModal('تثبيت الأداة على جهازك', `
          <p>لتثبيت <strong>أداة شدو ديزاين</strong> كتطبيق مستقل على هاتفك أو جهازك:</p>
          <ol>
            <li><strong>أندرويد (Chrome):</strong> اضغط قائمة المتصفح (⋮) ثم اختر <em>"تثبيت التطبيق"</em> أو <em>"إضافة إلى الشاشة الرئيسية"</em>.</li>
            <li><strong>آيفون (Safari):</strong> اضغط زر المشاركة (⬆️) أسفل الشاشة ثم اختر <em>"إضافة إلى الشاشة الرئيسية"</em>.</li>
            <li><strong>الكمبيوتر:</strong> اضغط أيقونة التثبيت في شريط العنوان داخل Chrome أو Edge.</li>
          </ol>
        `);
      }
    });

    $('btn-dismiss-pwa').addEventListener('click', () => {
      $('pwa-bottom-bar').classList.add('hidden');
    });

    if (window.matchMedia('(display-mode: standalone)').matches) {
      $('pwa-bottom-bar').classList.add('hidden');
    }
  }

  // Register Service Worker for GitHub Pages PWA
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initialize
  updateSavedBadge();
  bindEvents();
  syncFormFromState();
})();
