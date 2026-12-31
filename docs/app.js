(() => {
  'use strict';

  const API_BASE = 'https://noor.trmnl.us/api';
  const ALLOWED_ORIGIN = 'https://noor.trmnl.us';

  const FALLBACK_ENTRY = {
    has_data: true,
    type: 'quran',
    arabic: 'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ',
    arabic_image_url:
      'https://noor.trmnl.us/api/calligraphy?type=quran&ref=2%3A153&script=uthmani&width=720&size=lg&format=svg',
    translation: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
    transliteration: "Yaaa ayyuhal laazeena aamanus ta'eenoo bissabri was Salaah; innal laaha ma'as-saabireen",
    reference: 'Al-Baqarah • 2:153',
    arabic_reference: 'سورة البقرة • ١٥٣',
    grade: null,
    length_tier: 'medium',
    source_url: 'https://quran.com/2/153',
    provider_used: 'fallback',
    date: new Date().toISOString().slice(0, 10)
  };

  const QR_PLACEHOLDER_DATA_URI =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 29 29' fill='%23000'%3E%3Cpath d='M0 0h9v9H0zm2 2v5h5V2zm2 2h1v1H4zM20 0h9v9h-9zm2 2v5h5V2zm2 2h1v1h-1zM0 20h9v9H0zm2 2v5h5v-5zm2 2h1v1H4z'/%3E%3Crect x='11' y='1' width='2' height='2'/%3E%3Crect x='15' y='1' width='2' height='4'/%3E%3Crect x='11' y='5' width='3' height='2'/%3E%3Crect x='11' y='9' width='2' height='3'/%3E%3Crect x='1' y='11' width='4' height='2'/%3E%3Crect x='7' y='11' width='2' height='4'/%3E%3Crect x='13' y='11' width='4' height='2'/%3E%3Crect x='19' y='11' width='2' height='3'/%3E%3Crect x='23' y='11' width='5' height='2'/%3E%3Crect x='3' y='15' width='3' height='3'/%3E%3Crect x='11' y='15' width='3' height='2'/%3E%3Crect x='16' y='15' width='3' height='4'/%3E%3Crect x='21' y='16' width='3' height='2'/%3E%3Crect x='26' y='15' width='2' height='4'/%3E%3Crect x='11' y='19' width='2' height='4'/%3E%3Crect x='14' y='21' width='3' height='2'/%3E%3Crect x='19' y='20' width='4' height='2'/%3E%3Crect x='25' y='21' width='3' height='3'/%3E%3Crect x='11' y='25' width='3' height='3'/%3E%3Crect x='16' y='25' width='2' height='3'/%3E%3Crect x='20' y='24' width='3' height='4'/%3E%3Crect x='26' y='26' width='2' height='2'/%3E%3C/svg%3E";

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
      return parsed.origin === ALLOWED_ORIGIN && parsed.pathname.startsWith('/api/');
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
        viewBox: '0 0 760 60',
        width: '100%',
        height: '32',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'aria-hidden': 'true'
      });
      svg.append(
        createSvgEl('line', { x1: 4, y1: 48, x2: 286, y2: 48 }),
        createSvgEl('line', { x1: 474, y1: 48, x2: 756, y2: 48 }),
        createSvgEl('path', { d: 'M286,48 C312,48 342,20 380,4 C418,20 448,48 474,48', 'stroke-width': '2.4' }),
        createSvgEl('path', { d: 'M306,48 C328,48 352,26 380,13 C408,26 432,48 454,48', 'stroke-width': '1.3' }),
        createSvgEl('line', { x1: 380, y1: 13, x2: 380, y2: 23, 'stroke-width': '1.8' }),
        createSvgEl('path', {
          d: 'M380,22 L391,33 L386,47 L374,47 L369,33 Z M380,28 L375,34 L377,42 L383,42 L385,34 Z',
          fill: 'currentColor',
          'fill-rule': 'evenodd',
          stroke: 'none'
        }),
        createSvgEl('polygon', { points: '376,49 384,49 380,56', fill: 'currentColor', stroke: 'none' })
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
        viewBox: '0 0 760 34',
        width: '100%',
        height: '20',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2.6',
        'stroke-linecap': 'square',
        'aria-hidden': 'true'
      });
      let d = '';
      for (let i = 0; i < 19; i++) {
        const x = 4 + i * 40;
        d += `M${x},24 L${x + 8},24 L${x + 8},10 L${x + 32},10 L${x + 32},24 L${x + 16},24 L${x + 16},16 L${x + 24},16 `;
      }
      svg.append(
        createSvgEl('line', { x1: 4, y1: 4, x2: 756, y2: 4 }),
        createSvgEl('line', { x1: 4, y1: 30, x2: 756, y2: 30 }),
        createSvgEl('path', { d: d.trim() })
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
      const svg = createSvgEl('svg', {
        viewBox: '0 0 760 40',
        width: '100%',
        height: '26',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'aria-hidden': 'true'
      });
      const txt = createSvgEl('text', {
        x: 380,
        y: 25,
        'text-anchor': 'middle',
        fill: 'currentColor',
        stroke: 'none',
        'font-family': 'sans-serif',
        'font-size': '14',
        'font-weight': '700',
        'letter-spacing': '2'
      });
      txt.textContent = modeText;
      svg.append(
        createSvgEl('polygon', { points: '4,20 18,13 26,20 18,27', fill: 'currentColor', stroke: 'none' }),
        createSvgEl('line', { x1: 26, y1: 20, x2: 262, y2: 20 }),
        createSvgEl('path', {
          d: 'M262,20 C278,20 286,5 304,5 L456,5 C474,5 482,20 498,20 C482,20 474,35 456,35 L304,35 C286,35 278,20 262,20 Z',
          'stroke-width': '2'
        }),
        txt,
        createSvgEl('line', { x1: 498, y1: 20, x2: 734, y2: 20 }),
        createSvgEl('polygon', { points: '756,20 742,13 734,20 742,27', fill: 'currentColor', stroke: 'none' })
      );
      els.top.append(svg);
      if (data.grade) els.top.append(createBadgeEl(data.grade, true));
    } else {
      const svg = createSvgEl('svg', {
        viewBox: '0 0 760 46',
        width: '100%',
        height: '30',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'aria-hidden': 'true'
      });
      const makeStar = (cx) => {
        const g = createSvgEl('g', { transform: `translate(${cx},23)` });
        g.append(
          createSvgEl('rect', { x: -13, y: -13, width: 26, height: 26 }),
          createSvgEl('rect', { x: -13, y: -13, width: 26, height: 26, transform: 'rotate(45)' }),
          createSvgEl('rect', { x: -7, y: -7, width: 14, height: 14, transform: 'rotate(22.5)', 'stroke-width': '1.3' }),
          createSvgEl('circle', { r: 3.5, fill: 'currentColor', stroke: 'none' })
        );
        return g;
      };
      const txt = createSvgEl('text', {
        x: 380,
        y: 28,
        'text-anchor': 'middle',
        fill: 'currentColor',
        stroke: 'none',
        'font-family': 'sans-serif',
        'font-size': '14',
        'font-weight': '700',
        'letter-spacing': '2'
      });
      txt.textContent = modeText;
      svg.append(
        makeStar(24),
        createSvgEl('line', { x1: 50, y1: 19, x2: 268, y2: 19, 'stroke-width': '1.6' }),
        createSvgEl('line', { x1: 50, y1: 27, x2: 268, y2: 27, 'stroke-width': '1.2', 'stroke-dasharray': '4 3' }),
        createSvgEl('path', { d: 'M268,23 Q278,8 296,8 L464,8 Q482,8 492,23 Q482,38 464,38 L296,38 Q278,38 268,23 Z', 'stroke-width': '2' }),
        createSvgEl('path', { d: 'M276,23 Q284,12 298,12 L462,12 Q476,12 484,23 Q476,34 462,34 L298,34 Q284,34 276,23 Z', 'stroke-width': '1' }),
        txt,
        createSvgEl('line', { x1: 492, y1: 19, x2: 710, y2: 19, 'stroke-width': '1.6' }),
        createSvgEl('line', { x1: 492, y1: 27, x2: 710, y2: 27, 'stroke-width': '1.2', 'stroke-dasharray': '4 3' }),
        makeStar(736)
      );
      els.top.append(svg);
      if (data.grade) els.top.append(createBadgeEl(data.grade, true));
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

    if (view === 'full' && isSafeSourceUrl(data.source_url)) {
      els.qrHint.textContent = data.type === 'hadith' ? 'Read on Sunnah.com' : 'Listen & Tafsir';
      els.qrImg.src = QR_PLACEHOLDER_DATA_URI;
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
    els.metaProvider.textContent = data.provider_used || 'noor.trmnl.us';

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

    els.status.textContent = 'Fetching live passage from noor.trmnl.us…';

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
