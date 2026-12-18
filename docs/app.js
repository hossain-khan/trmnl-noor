(() => {
  'use strict';

  const API_BASE = 'https://api.trmnl.us/noor/v1';
  const ALLOWED_ORIGIN = 'https://api.trmnl.us';

  const FALLBACK_ENTRY = {
    has_data: true,
    type: 'quran',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    arabic_image_url:
      'https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg',
    translation: 'Allah does not charge a soul except with that within its capacity.',
    transliteration: "La yukallifullahu nafsan illa wus'aha",
    reference: 'Al-Baqarah • 2:286',
    arabic_reference: 'سورة البقرة • ٢٨٦',
    grade: null,
    length_tier: 'short',
    source_url: 'https://quran.com/2/286',
    qr_image_url: 'https://api.trmnl.us/noor/v1/qr?url=https%3A%2F%2Fquran.com%2F2%2F286',
    provider_used: 'fallback',
    date: new Date().toISOString().slice(0, 10)
  };

  const els = {
    content: document.getElementById('ctrl-content'),
    translation: document.getElementById('ctrl-translation'),
    script: document.getElementById('ctrl-script'),
    frame: document.getElementById('ctrl-frame'),
    view: document.getElementById('ctrl-view'),
    length: document.getElementById('ctrl-length'),
    translit: document.getElementById('ctrl-translit'),
    einkDark: document.getElementById('ctrl-eink-dark'),
    btnRandom: document.getElementById('btn-random'),
    btnDaily: document.getElementById('btn-daily'),
    status: document.getElementById('studio-status'),
    bezel: document.getElementById('trmnl-bezel'),
    screen: document.getElementById('trmnl-screen'),
    top: document.getElementById('eink-top'),
    body: document.getElementById('eink-body'),
    arabicWrap: document.getElementById('eink-arabic-wrap'),
    translitOut: document.getElementById('eink-translit'),
    translationOut: document.getElementById('eink-translation'),
    divider: document.getElementById('eink-divider'),
    footer: document.getElementById('eink-footer'),
    refEn: document.getElementById('eink-ref-en'),
    refAr: document.getElementById('eink-ref-ar'),
    qrCol: document.getElementById('eink-qr-col'),
    qrHint: document.getElementById('eink-qr-hint'),
    qrImg: document.getElementById('eink-qr-img'),
    tbTitle: document.getElementById('eink-tb-title'),
    tbInstance: document.getElementById('eink-tb-instance'),
    metaMode: document.getElementById('meta-mode'),
    metaTier: document.getElementById('meta-tier'),
    metaProvider: document.getElementById('meta-provider'),
    metaSource: document.getElementById('meta-source'),
    frameCards: Array.from(document.querySelectorAll('[data-select-frame]'))
  };

  let currentData = FALLBACK_ENTRY;
  let selectionMode = 'curated';
  let activeController = null;

  function isSafeApiUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    try {
      const parsed = new URL(raw);
      return parsed.origin === ALLOWED_ORIGIN && parsed.pathname.startsWith('/noor/v1/');
    } catch {
      return false;
    }
  }

  function isSafeSourceUrl(raw) {
    if (!raw || typeof raw !== 'string') return false;
    try {
      const parsed = new URL(raw);
      return (
        parsed.protocol === 'https:' &&
        (parsed.hostname === 'quran.com' || parsed.hostname === 'sunnah.com')
      );
    } catch {
      return false;
    }
  }

  function adaptCalligraphyUrl(rawUrl, view) {
    if (!isSafeApiUrl(rawUrl)) return '';
    try {
      const url = new URL(rawUrl);
      if (view === 'half_vertical') {
        url.searchParams.set('width', '440');
        url.searchParams.set('size', 'md');
      } else if (view === 'half_horizontal') {
        url.searchParams.set('width', '540');
        url.searchParams.set('size', 'sm');
      } else if (view === 'quadrant') {
        url.searchParams.set('width', '560');
        url.searchParams.set('size', 'sm');
      }
      return url.toString();
    } catch {
      return '';
    }
  }

  function createSvgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, String(value));
    }
    return node;
  }

  function createMedallionSvg() {
    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '18',
      height: '18',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'aria-hidden': 'true'
    });
    svg.append(
      createSvgEl('rect', { x: 5, y: 5, width: 14, height: 14 }),
      createSvgEl('rect', { x: 5, y: 5, width: 14, height: 14, transform: 'rotate(45 12 12)' }),
      createSvgEl('circle', { cx: 12, cy: 12, r: 2, fill: 'currentColor', stroke: 'none' })
    );
    return svg;
  }

  function createRuleEl() {
    const rule = document.createElement('span');
    rule.className = 'eink-rule';
    return rule;
  }

  function createBadgeEl(text, solid = false) {
    const badge = document.createElement('span');
    badge.className = solid ? 'eink-badge eink-badge--solid' : 'eink-badge';
    badge.textContent = text;
    return badge;
  }

  function renderTopOrnament(style, view, data) {
    els.top.replaceChildren();
    if (view === 'quadrant') {
      els.top.hidden = true;
      return;
    }
    els.top.hidden = false;

    const isHadith = data.type === 'hadith';
    const modeText = view === 'full' ? (isHadith ? 'DAILY HADITH' : 'DAILY AYAH') : (isHadith ? 'HADITH' : 'QURAN');

    if (view === 'half_horizontal') {
      els.top.append(createBadgeEl(modeText));
      if (data.grade) els.top.append(createBadgeEl(data.grade, true));
      els.top.append(createRuleEl());
      const ref = document.createElement('span');
      ref.className = 'eink-qr-hint';
      ref.textContent = data.reference || '';
      els.top.append(ref);
      return;
    }

    if (style === 'arch') {
      const wrap = document.createElement('div');
      wrap.style.width = '100%';
      const svg = createSvgEl('svg', {
        viewBox: '0 0 400 28',
        width: '100%',
        height: '22',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.5',
        'aria-hidden': 'true'
      });
      svg.append(
        createSvgEl('line', { x1: 0, y1: 24, x2: 128, y2: 24 }),
        createSvgEl('path', { d: 'M128 24 C150 24, 174 12, 200 3 C226 12, 250 24, 272 24' }),
        createSvgEl('line', { x1: 272, y1: 24, x2: 400, y2: 24 }),
        createSvgEl('circle', { cx: 200, cy: 17, r: 2.3, fill: 'currentColor', stroke: 'none' })
      );
      wrap.append(svg);
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'center';
      row.style.gap = '6px';
      row.append(createBadgeEl(modeText));
      if (data.grade) row.append(createBadgeEl(data.grade, true));
      wrap.append(row);
      els.top.append(wrap);
    } else if (style === 'geometric_band') {
      const wrap = document.createElement('div');
      wrap.style.width = '100%';
      const svg = createSvgEl('svg', {
        viewBox: '0 0 400 18',
        width: '100%',
        height: '14',
        preserveAspectRatio: 'none',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.2',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true'
      });
      svg.append(
        createSvgEl('line', { x1: 0, y1: 2, x2: 400, y2: 2 }),
        createSvgEl('line', { x1: 0, y1: 16, x2: 400, y2: 16 }),
        createSvgEl('polyline', {
          points:
            '0,9 20,4 40,9 60,4 80,9 100,4 120,9 140,4 160,9 180,4 200,9 220,4 240,9 260,4 280,9 300,4 320,9 340,4 360,9 380,4 400,9'
        }),
        createSvgEl('polyline', {
          points:
            '0,9 20,14 40,9 60,14 80,9 100,14 120,9 140,14 160,9 180,14 200,9 220,14 240,9 260,14 280,9 300,14 320,9 340,14 360,9 380,14 400,9'
        })
      );
      wrap.append(svg);
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'center';
      row.style.gap = '6px';
      row.style.marginTop = '4px';
      row.append(createBadgeEl(modeText));
      if (data.grade) row.append(createBadgeEl(data.grade, true));
      wrap.append(row);
      els.top.append(wrap);
    } else if (style === 'minimal') {
      els.top.append(createRuleEl(), createBadgeEl(modeText));
      if (data.grade) els.top.append(createBadgeEl(data.grade, true));
      els.top.append(createRuleEl());
    } else {
      els.top.append(createMedallionSvg(), createRuleEl(), createBadgeEl(modeText));
      if (data.grade) els.top.append(createBadgeEl(data.grade, true));
      els.top.append(createRuleEl(), createMedallionSvg());
    }
  }

  function renderDivider(style, view) {
    els.divider.replaceChildren();
    if (view !== 'full') {
      els.divider.hidden = true;
      return;
    }
    els.divider.hidden = false;
    if (style === 'minimal') {
      els.divider.append(createRuleEl());
      return;
    }
    const star = createSvgEl('svg', {
      viewBox: '0 0 16 16',
      width: '12',
      height: '12',
      fill: 'currentColor',
      'aria-hidden': 'true'
    });
    star.append(createSvgEl('polygon', { points: '8,0 10,6 16,8 10,10 8,16 6,10 0,8 6,6' }));
    els.divider.append(createRuleEl(), star, createRuleEl());
  }

  function renderPreview(data) {
    const view = els.view.value;
    const frameStyle = els.frame.value;
    const isArabicOnly = els.translation.value === 'none';
    const showTranslit = els.translit.checked && data.type === 'quran' && Boolean(data.transliteration);

    els.bezel.dataset.view = view;
    els.screen.dataset.einkTheme = els.einkDark.checked ? 'dark' : 'light';

    renderTopOrnament(frameStyle, view, data);
    renderDivider(frameStyle, view);

    // Arabic Calligraphy SVG (or safe text fallback)
    els.arabicWrap.replaceChildren();
    const translationText = isArabicOnly ? '' : (data.translation || '');
    const quadChars = (data.arabic || '').length + translationText.length;
    const showArabic = view !== 'quadrant' || isArabicOnly || quadChars <= 380;

    if (showArabic) {
      const svgUrl = adaptCalligraphyUrl(
        data.arabic_image_url,
        view === 'half_horizontal' && isArabicOnly ? 'full' : view
      );
      if (svgUrl) {
        const img = document.createElement('img');
        img.className = 'eink-arabic-img';
        img.src = svgUrl;
        img.alt = data.reference || 'Arabic calligraphy';
        els.arabicWrap.append(img);
      } else if (data.arabic) {
        const p = document.createElement('p');
        p.className = 'eink-arabic-fallback';
        p.dir = 'rtl';
        p.lang = 'ar';
        p.textContent = data.arabic;
        els.arabicWrap.append(p);
      }
      els.arabicWrap.hidden = false;
    } else {
      els.arabicWrap.hidden = true;
    }

    // Transliteration
    if (showTranslit && (view === 'full' || view === 'half_vertical')) {
      els.translitOut.textContent = data.transliteration;
      els.translitOut.hidden = false;
    } else {
      els.translitOut.hidden = true;
    }

    // Translation
    if (translationText) {
      els.translationOut.textContent = translationText;
      els.translationOut.hidden = false;
    } else {
      els.translationOut.hidden = true;
    }

    // Footer & QR (Full view)
    els.footer.hidden = view !== 'full';
    els.refEn.textContent = data.reference || '';
    els.refAr.textContent = data.arabic_reference || '';

    if (view === 'full' && isSafeApiUrl(data.qr_image_url)) {
      els.qrHint.textContent = data.type === 'hadith' ? 'Read on Sunnah.com' : 'Listen & Tafsir';
      els.qrImg.src = data.qr_image_url;
      els.qrImg.hidden = false;
      els.qrCol.hidden = false;
    } else {
      els.qrCol.hidden = true;
    }

    // Title Bar
    if (view === 'quadrant') {
      els.tbTitle.textContent = data.reference || 'Noor: Quran & Hadith';
      els.tbInstance.textContent = '';
    } else if (view === 'half_horizontal') {
      els.tbTitle.textContent = 'Noor: Quran & Hadith';
      els.tbInstance.textContent = data.arabic_reference || '';
    } else {
      els.tbTitle.textContent = 'Noor: Quran & Hadith';
      els.tbInstance.textContent = data.date || '';
    }

    // Live API Meta Chips
    els.metaMode.textContent = (data.type || 'quran').toUpperCase();
    els.metaTier.textContent = (data.length_tier || 'short').toUpperCase();
    els.metaProvider.textContent = data.provider_used || 'api.trmnl.us';

    if (isSafeSourceUrl(data.source_url)) {
      els.metaSource.href = data.source_url;
      els.metaSource.textContent = data.type === 'hadith' ? 'Open on Sunnah.com ↗' : 'Open on Quran.com ↗';
      els.metaSource.hidden = false;
    } else {
      els.metaSource.hidden = true;
    }

    // Highlight active frame showcase card
    els.frameCards.forEach((card) => {
      card.setAttribute('aria-pressed', String(card.dataset.selectFrame === frameStyle));
    });
  }

  async function fetchLivePassage(mode = selectionMode) {
    selectionMode = mode;
    if (activeController) activeController.abort();
    activeController = new AbortController();

    const params = new URLSearchParams({
      content_type: els.content.value,
      translation: els.translation.value,
      show_transliteration: String(els.translit.checked),
      script: els.script.value,
      selection_mode: selectionMode,
      verse_length: els.length.value,
      width: '800',
      tz: String(-new Date().getTimezoneOffset() * 60)
    });

    els.status.textContent = 'Fetching live passage from api.trmnl.us…';

    try {
      const response = await fetch(`${API_BASE}/daily?${params.toString()}`, {
        signal: activeController.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (!payload || !payload.has_data) throw new Error('Empty payload');
      currentData = payload;
      renderPreview(currentData);
      els.status.textContent = `Live: ${payload.reference || 'Loaded'} (${selectionMode === 'random' ? 'random' : 'daily'})`;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      renderPreview(currentData);
      els.status.textContent = 'Showing cached preview (live API temporarily unreachable).';
    }
  }

  // Bind API-affecting controls
  [els.content, els.translation, els.script, els.length, els.translit].forEach((control) => {
    control.addEventListener('change', () => fetchLivePassage(selectionMode));
  });

  // Bind client-only visual controls (instant re-render)
  [els.frame, els.view, els.einkDark].forEach((control) => {
    control.addEventListener('change', () => renderPreview(currentData));
  });

  els.btnRandom.addEventListener('click', () => fetchLivePassage('random'));
  els.btnDaily.addEventListener('click', () => fetchLivePassage('curated'));

  els.frameCards.forEach((card) => {
    card.addEventListener('click', () => {
      els.frame.value = card.dataset.selectFrame;
      renderPreview(currentData);
      document.getElementById('playground').scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      });
    });
  });

  // Initial render + live API fetch
  renderPreview(currentData);
  fetchLivePassage('curated');
})();
