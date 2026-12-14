/* hy4-flash: simple storefront features powered by Hy4 flash.
 *
 * Model: hy4-flash (Tencent Hunyuan, released 2026-11-16).
 * OpenAI-compatible Chat Completions via TokenHub:
 *   base_url https://api.hunyuan.cloud.tencent.com/v1
 *   POST /chat/completions  { model: "hy4-flash", messages, temperature }
 *
 * Hy4 flash is the right tier for this layer: high-frequency, short, everyday
 * tasks (size hints, build naming, spec copy, ride-match Q&A). Long-horizon
 * software engineering stays on the flagship model.
 *
 * Security: never put an API key in this file. `npm run dev` already serves
 * /api/hy4-flash (server/api.mjs); set window.HY4_FLASH_ENDPOINT to override.
 * If the proxy is unreachable or no key is configured, every helper falls back
 * to deterministic local logic so the storefront still works offline.
 */

const HY4Flash = (() => {
  const config = {
    model: 'hy4-flash',
    baseUrl: 'https://api.hunyuan.cloud.tencent.com/v1',
    endpoint: (typeof window !== 'undefined' && window.HY4_FLASH_ENDPOINT) || '/api/hy4-flash',
    temperature: 0.2,
    maxTokens: 160
  };

  const SYSTEM_PROMPT = [
    'You are the Giant custom-bike configurator assistant.',
    'Answer in Traditional Chinese when the shopper writes in Chinese, otherwise in English.',
    'Be concise (2 sentences max), factual, and never invent prices or availability.',
    'Use only the build context supplied by the caller.'
  ].join(' ');

  function configure(overrides) {
    Object.assign(config, overrides || {});
    return config;
  }

  /* Single OpenAI-compatible call. Returns null when no proxy is configured. */
  async function chat(prompt, context = {}) {
    if (!config.endpoint) return null;
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `${prompt}\n\nBuild context: ${JSON.stringify(context)}` }
    ];
    const res = await fetch(config.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: config.model,
        baseUrl: config.baseUrl,
        messages,
        temperature: config.temperature,
        max_tokens: config.maxTokens
      })
    });
    if (!res.ok) throw new Error(`hy4-flash HTTP ${res.status}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || data.text || null;
  }

  /* ---- Simple feature 1: frame-size suggestion -------------------------- */
  const SIZE_BANDS = [
    { code: 'xs', max: 162 }, { code: 's', max: 170 }, { code: 'm', max: 178 },
    { code: 'ml', max: 185 }, { code: 'l', max: 192 }, { code: 'xl', max: Infinity }
  ];
  const STYLE_HINT = {
    race: '競賽設定偏好較長 Reach；介於兩尺寸間可選小一號並加長龍頭。',
    endurance: '長途設定偏好稍短 Reach；可選大一號換取穩定性。',
    gravel: '礫石騎乘建議大一號，換取較長軸距與越野穩定感。',
    commute: '城市騎乘優先考量直立姿勢與跨上車架的空間。'
  };

  function suggestSize({ heightCm, inseamCm, style = 'endurance' } = {}) {
    if (!heightCm) return null;
    let code = (SIZE_BANDS.find(b => heightCm <= b.max) || SIZE_BANDS.at(-1)).code;
    if (inseamCm && inseamCm / heightCm > 0.475 && code !== 'xs') {
      const i = SIZE_BANDS.findIndex(b => b.code === code);
      code = SIZE_BANDS[Math.min(i + 1, SIZE_BANDS.length - 1)].code;
    }
    return { code, label: code.toUpperCase(), reason: STYLE_HINT[style] || STYLE_HINT.endurance, source: 'hy4-flash/local' };
  }

  /* ---- Simple feature 2: build naming ------------------------------------ */
  function nameBuild({ frame, color, groupset, size }) {
    const frameName = frame ? frame.label.replace(' Advanced', '') : 'Custom';
    const accent = color ? color.label.split(' ')[0] : 'Carbon';
    const spec = groupset ? groupset.code.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Base';
    return `${frameName} ${spec} · ${accent} ${size ? size.label : ''}`.trim();
  }

  function buildCode(selections) {
    const pick = g => {
      const v = selections[g];
      if (Array.isArray(v)) return v[0] || 'XX';
      return v?.code || 'XX';
    };
    return ['GB', pick('frame'), pick('size'), pick('color'), pick('groupset'), pick('wheelset')].join('-').toUpperCase();
  }

  /* ---- Simple feature 3: option spec copy -------------------------------- */
  function describe(option) {
    if (!option) return '';
    if (option.priceCents === 0 && option.weightG === 0) return '標準配備，含於基礎售價。';
    const parts = [];
    if (option.priceCents) parts.push(`${option.priceCents > 0 ? '+' : ''}${formatMoney(Math.abs(option.priceCents))} ${option.priceCents > 0 ? '升級' : '折價'}`);
    if (option.weightG) parts.push(`${option.weightG > 0 ? '+' : ''}${option.weightG} g`);
    return parts.join(' · ') || option.zh || option.label;
  }

  /* ---- Simple feature 4: quick product finder --------------------------- */
  function localFindBike(query, bikes = []) {
    const q = String(query || '').toLowerCase().trim();
    if (!q) return null;
    const words = q.split(/\s+/);
    const scored = bikes.map(b => {
      const hay = [b.name, b.category, b.color, b.badge, b.sku].join(' ').toLowerCase();
      return { bike: b, score: words.reduce((n, w) => n + (hay.includes(w) ? 2 : 0) + (b.name.toLowerCase().includes(w) ? 1 : 0), 0) };
    }).sort((a, b) => b.score - a.score);
    return scored[0]?.score > 0 ? scored[0].bike : null;
  }

  async function findBike(query, bikes = []) {
    try {
      const text = await chat(
        `Recommend at most one bike from the catalog. Reply with only its id. Query: ${query}`,
        { catalog: bikes.map(b => ({ id: b.id, name: b.name, category: b.category, price: formatMoney(b.priceCents) })) }
      );
      const found = bikes.find(b => text && text.includes(b.id));
      if (found) return { bike: found, source: config.model };
    } catch {
      /* fall through to the local path */
    }
    return { bike: localFindBike(query, bikes), source: 'hy4-flash/local' };
  }

  /* ---- Simple feature 5: ride-match Q&A -------------------------------- */
  function localAnswer(prompt, context) {
    const p = String(prompt || '').toLowerCase();
    if (/size|fit|尺寸|身高/.test(p)) {
      const s = suggestSize(context);
      return s ? `建議車架尺寸 ${s.label}。${s.reason}` : '輸入身高即可得到尺寸建議。';
    }
    if (/weight|重量/.test(p)) return context.weightG ? `目前預估成車重量 ${(context.weightG / 1000).toFixed(2)} kg。` : '選完零件後會顯示預估重量。';
    if (/price|total|價格|多少錢/.test(p)) return context.totalCents ? `目前組車總價 ${formatMoney(context.totalCents)}。` : '選完零件後會顯示總價。';
    if (/save|儲存|cart|購物車/.test(p)) return '組車已存於本機；正式站台會寫入 PostgreSQL 的 custom_build。';
    return '選好車架、尺寸、塗裝、變速與輪組後，我可以協助尺寸、重量與價格問題。';
  }

  async function ask(prompt, context = {}) {
    try {
      const text = await chat(prompt, context);
      if (text) return { text, source: config.model };
    } catch {
      /* fall through to the local path */
    }
    return { text: localAnswer(prompt, context), source: 'hy4-flash/local' };
  }

  return { config, configure, chat, suggestSize, nameBuild, buildCode, describe, findBike, ask };
})();

window.HY4Flash = HY4Flash;
