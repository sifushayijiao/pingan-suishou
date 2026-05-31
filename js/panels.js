/**
 * panels.js - 扩展面板功能
 * 每个面板是可插拔的模块
 */

window.Panels = {
  registry: {},

  register(name, handler) {
    this.registry[name] = handler;
  },

  async open(name) {
    const handler = this.registry[name];
    if (handler) {
      return handler();
    }
    console.warn(`[Panels] No handler for "${name}"`);
  },
};

window.QuickActions = {
  async screenshot() {
    const chat = window.chat;
    if (chat) chat.sendMessage('帮我截个屏');
  },

  async generateImg() {
    const chat = window.chat;
    if (chat) chat.sendMessage('帮我画一张图片，主题：');
  },

  async generateVid() {
    const chat = window.chat;
    if (chat) chat.sendMessage('帮我生成一个视频，描述：');
  },

  async searchWeb() {
    const chat = window.chat;
    if (chat) chat.sendMessage('帮我搜索：');
  },

  async translate() {
    const chat = window.chat;
    if (chat) chat.sendMessage('翻译成英文：');
  },

  async restart() {
    if (confirm('确定要重启 OpenClaw 服务吗？')) {
      const chat = window.chat;
      if (chat) chat.sendMessage('/restart');
    }
  },
};

/* ========== 模型数据 ========== */
window.MODELS = [
  {
    id: 'deepseek-chat',
    provider: 'DeepSeek',
    name: 'DeepSeek Chat',
    tag: 'Chat',
    desc: '通用对话模型，日常对话与任务处理的最佳选择',
    context: '128K',
    cost: '免费',
    inputPrice: '¥0.27/1M',
    outputPrice: '¥1.10/1M',
    color: 'var(--primary)',
  },
  {
    id: 'deepseek-reasoner',
    provider: 'DeepSeek',
    name: 'DeepSeek Reasoner',
    tag: 'R1',
    desc: '深度推理模型，擅长复杂逻辑、数学与编程问题',
    context: '128K',
    cost: '中等',
    inputPrice: '¥0.55/1M',
    outputPrice: '¥2.19/1M',
    color: '#8b5cf6',
  },
  {
    id: 'deepseek-v4-flash',
    provider: 'DeepSeek',
    name: 'V4 Flash',
    tag: 'V4F',
    desc: '高速轻量模型，响应极快，适合高频对话',
    context: '977K',
    cost: '免费',
    inputPrice: '¥0.10/1M',
    outputPrice: '¥0.40/1M',
    color: '#06b6d4',
  },
  {
    id: 'deepseek-v4-pro',
    provider: 'DeepSeek',
    name: 'V4 Pro',
    tag: 'V4P',
    desc: '旗舰模型，编码与创作能力最强的 DeepSeek 模型',
    context: '977K',
    cost: '中等',
    inputPrice: '¥0.60/1M',
    outputPrice: '¥2.40/1M',
    color: '#f59e0b',
  },
  {
    id: 'siliconflow-deepseek-r1',
    provider: '硅基流动',
    name: 'DeepSeek R1',
    tag: 'R1',
    desc: '通过硅基流动访问的 R1 推理模型',
    context: '128K',
    cost: '免费',
    inputPrice: '免费',
    outputPrice: '免费',
    color: '#6366f1',
    pending: true,
  },
  {
    id: 'siliconflow-qwen-72b',
    provider: '硅基流动',
    name: '通义千问 Qwen 72B',
    tag: 'Qwen',
    desc: '通义千问最强模型，硅基流动免费额度可用',
    context: '32K',
    cost: '免费',
    inputPrice: '免费',
    outputPrice: '免费',
    color: '#ec4899',
    pending: true,
  },
  {
    id: 'mimo-model',
    provider: 'Mimo',
    name: 'Mimo AI',
    tag: 'Mimo',
    desc: 'Mimo 大模型（即将接入）',
    context: '128K',
    cost: '待定',
    inputPrice: '待定',
    outputPrice: '待定',
    color: '#10b981',
    pending: true,
  },
  {
    id: 'openai-deepseek-chat',
    provider: 'OpenAI',
    name: 'DeepSeek Chat (OpenAI)',
    tag: 'DS',
    desc: '通过 OpenAI 兼容接口访问 DeepSeek',
    context: '125K',
    cost: '付费',
    inputPrice: '$0.27/1M',
    outputPrice: '$1.10/1M',
    color: '#eab308',
  },
];

/* ========== 模型面板渲染 ========== */
Panels.register('model', async () => {
  const panel = document.getElementById('panel-model');
  if (!panel) return;

  // 只渲染一次
  if (panel.dataset.rendered) return;
  panel.dataset.rendered = 'true';

  const currentModel = localStorage.getItem('oc_model') || 'deepseek-chat';

  // 按 provider 分组
  const groups = {};
  window.MODELS.forEach(m => {
    if (!groups[m.provider]) groups[m.provider] = [];
    groups[m.provider].push(m);
  });

  panel.innerHTML = `
    <div class="panel-header">
      <h2>🤖 模型选择</h2>
      <div class="model-search-bar">
        <i class="fas fa-search"></i>
        <input type="text" id="modelSearch" placeholder="搜索模型..." />
      </div>
    </div>
    <div class="model-grid" id="modelGrid">
      ${Object.entries(groups).map(([provider, models]) => `
        <div class="model-group">
          <div class="model-group-title">${provider}</div>
          <div class="model-group-list">
            ${models.map(m => renderModelCard(m, m.id === currentModel)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  // 搜索
  document.getElementById('modelSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('.m-card').forEach(card => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(q) ? '' : 'none';
    });
    document.querySelectorAll('.model-group').forEach(group => {
      const visible = [...group.querySelectorAll('.m-card')].some(c => c.style.display !== 'none');
      group.style.display = visible ? '' : 'none';
    });
  });

  // 卡片点击切换
  document.querySelectorAll('.m-card').forEach(card => {
    card.addEventListener('click', () => {
      const model = card.dataset.model;
      if (!model) return;
      activateModel(model);
    });

    card.querySelector('.m-use-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const model = card.dataset.model;
      if (!model) return;
      activateModel(model);
    });
  });
});

function renderModelCard(m, active) {
  const tagClass = m.pending ? 'm-tag-pending' : '';
  const btnText = m.pending ? '待接入' : '使用';
  const btnClass = m.pending ? 'm-use-btn disabled' : 'm-use-btn';
  return `
    <div class="m-card ${active ? 'active' : ''}" data-model="${m.id}" style="${m.pending ? 'opacity: 0.6' : ''}">
      <div class="m-card-top">
        <div class="m-tag" style="background:${m.color}20;color:${m.color}">${m.provider}</div>
        <span class="m-tag ${tagClass}">${m.tag}</span>
      </div>
      <div class="m-card-name">${m.name}</div>
      <div class="m-card-desc">${m.desc}</div>
      <div class="m-card-meta">
        <span>📐 ${m.context}</span>
        <span>💰 ${m.cost}</span>
      </div>
      <div class="m-card-prices">
        <span>入 ${m.inputPrice}</span>
        <span>·</span>
        <span>出 ${m.outputPrice}</span>
      </div>
      <button class="${btnClass}" data-model="${m.id}">${btnText}</button>
    </div>
  `;
}

function activateModel(modelId) {
  // 调用 app.js 的全局同步函数
  if (window.syncModelUI) window.syncModelUI(modelId);
  if (window.notifyGateway) window.notifyGateway(modelId);

  const model = window.MODELS.find(m => m.id === modelId);
  const name = model ? model.name : modelId;
  showToast(`🔄 已切换到 ${name}`);

  // 自动切回聊天
  document.querySelector('.nav-item[data-panel="chat"]')?.click();
}

/* ========== 视频发现面板（单分类满页 + 分类切换） ========== */
Panels.register('discovery', async () => {
  const topBar = document.getElementById('discCatBar');
  const content = document.getElementById('discContent');
  if (!topBar || !content) return;
  if (content.dataset.rendered) return;
  content.dataset.rendered = 'true';

  let currentCat = 'movie';
  let categoryLabel = '电影';
  const CAT_ICONS = {
    movie:'🎬', tv:'📺', anime:'🌸', variety:'🎭', doc:'🌍',
    donghua:'🐉', music:'🎵', horror:'👻', scifi:'🚀', manga:'📖',
  };

  // 获取分类列表
  let categories = [];
  try {
    const catResp = await fetch('/api/discovery/categories');
    const catData = await catResp.json();
    categories = catData.categories || [];
  } catch {}

  if (!categories.length) {
    categories = [
      { key:'movie', label:'电影' }, { key:'tv', label:'电视剧' },
      { key:'anime', label:'动漫' }, { key:'variety', label:'综艺' },
      { key:'doc', label:'纪录片' }, { key:'donghua', label:'国创' },
      { key:'music', label:'音乐' }, { key:'horror', label:'惊悚' },
      { key:'scifi', label:'科幻' }, { key:'manga', label:'漫画改' },
    ];
  }

  // 渲染分类标签（带图标）
  topBar.innerHTML = categories.map(c =>
    `<button class="atv-cat-btn${c.key === currentCat ? ' active' : ''}" data-key="${c.key}">
      <span class="cat-btn-icon">${CAT_ICONS[c.key] || '🎬'}</span>
      ${c.label}
    </button>`
  ).join('');

  // 分类切换
  topBar.addEventListener('click', (e) => {
    const btn = e.target.closest('.atv-cat-btn');
    if (!btn) return;
    const key = btn.dataset.key;
    if (key === currentCat) return;
    currentCat = key;
    categoryLabel = btn.textContent.trim();
    topBar.querySelectorAll('.atv-cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadFeed(currentCat);
  });

  // 搜索功能
  setupSearch();

  // 加载默认
  await loadFeed(currentCat);

  async function loadFeed(catKey) {
    content.innerHTML = `<div class="atv-loading"><span class="atv-loader"></span></div>`;

    try {
      const resp = await fetch('/api/discovery/feed?cat=' + catKey + '&_=' + Date.now());
      if (!resp.ok) throw new Error('获取失败');
      const data = await resp.json();
      const items = data.items || [];

      if (!items.length) {
        content.innerHTML = `
          <div class="atv-empty">
            <div class="atv-empty-icon">🎬</div>
            <div class="atv-empty-text">暂无数据</div>
          </div>`;
        return;
      }

      // 取前18个（6列x3行）
      const displayItems = items.slice(0, 18);

      const icon = CAT_ICONS[currentCat] || '🎬';

      content.innerHTML = `
        <div class="atv-section-header">
          <span class="atv-section-title"><span class="title-icon">${icon}</span>${categoryLabel}</span>
          <span class="atv-section-count">${displayItems.length} 部</span>
        </div>
        <div class="atv-grid">
          ${displayItems.map(item => renderAtvCard(item)).join('')}
        </div>
      `;

      // 卡片点击 → 直接跳转 NO 视频搜索页面，点击即播
      content.querySelectorAll('.atv-card').forEach(card => {
        card.addEventListener('click', () => {
          const title = card.dataset.title;
          if (title) {
            window.open(`https://novipnoad.net/?s=${encodeURIComponent(title)}`, '_blank');
          }
        });
      });

    } catch (err) {
      content.innerHTML = `
        <div class="atv-error">
          <div class="atv-error-icon">⚠️</div>
          <div class="atv-error-text">${err.message}</div>
        </div>`;
    }
  }
});

function renderAtvCard(item) {
  const posterHtml = item.poster
    ? `<img src="${item.poster}" alt="${item.title}" class="atv-card-img" loading="lazy" onerror="this.closest('.atv-card-poster').querySelector('.atv-card-placeholder').style.display='flex'; this.style.display='none'" />
       <div class="atv-card-placeholder" style="display:none">🎬</div>`
    : `<div class="atv-card-placeholder">🎬</div>`;

  const sourceDot = item.tag === '豆瓣' ? 'douban' : item.tag === 'TMDB' ? 'tmdb' : item.tag === 'B站' ? 'bili' : '';

  return `
    <div class="atv-card" data-title="${item.title}">
      <div class="atv-card-poster">
        ${posterHtml}
        ${sourceDot ? `<span class="atv-source-dot ${sourceDot}"></span>` : ''}
        <span class="atv-rating"><span class="star">★</span> ${item.rating}</span>
      </div>
      <div class="atv-card-title">${item.title}</div>
    </div>
  `;
}

// ---- 搜索功能 ----
function setupSearch() {
  const toggle = document.getElementById('discSearchToggle');
  const overlay = document.getElementById('discSearchOverlay');
  const input = document.getElementById('discSearchInput');
  const clear = document.getElementById('discSearchClear');
  const results = document.getElementById('discSearchResults');
  if (!toggle || !overlay) return;

  let searchTimer;

  // 打开搜索
  toggle.addEventListener('click', () => {
    overlay.classList.remove('hidden');
    setTimeout(() => input.focus(), 100);
  });

  // 关闭：点遮罩外区域用 Escape，加个监听
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeSearch();
  });

  // 关闭按钮
  clear.addEventListener('click', () => {
    input.value = '';
    input.focus();
    results.innerHTML = `<div class="atv-search-hint">输入关键词开始搜索</div>`;
    clear.classList.add('hidden');
  });

  // 输入搜索
  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const q = input.value.trim();
    clear.classList.toggle('hidden', !q);

    if (q.length < 2) {
      results.innerHTML = `<div class="atv-search-hint">输入关键词开始搜索</div>`;
      return;
    }

    searchTimer = setTimeout(() => doSearch(q), 400);
  });

  // Escape 关闭
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSearch();
  });

  function closeSearch() {
    overlay.classList.add('hidden');
    input.value = '';
    clear.classList.add('hidden');
    results.innerHTML = `<div class="atv-search-hint">输入关键词开始搜索</div>`;
  }

  async function doSearch(q) {
    results.innerHTML = `<div class="atv-loading" style="padding:60px"><span class="atv-loader"></span></div>`;

    try {
      const resp = await fetch('/api/discovery/feed?cat=search&q=' + encodeURIComponent(q) + '&_=' + Date.now());
      if (!resp.ok) throw new Error('搜索失败');
      const data = await resp.json();
      const items = data.items || [];

      if (!items.length) {
        results.innerHTML = `<div class="atv-search-result-none">没有找到相关结果</div>`;
        return;
      }

      results.innerHTML = `<div class="atv-search-result-grid">${items.slice(0, 24).map(item => renderAtvCard(item)).join('')}</div>`;
      results.querySelectorAll('.atv-card').forEach(card => {
        card.addEventListener('click', () => {
          const link = card.dataset.link;
          if (link) window.open(link, '_blank');
        });
      });

    } catch (err) {
      results.innerHTML = `<div class="atv-error"><div class="atv-error-text">${err.message}</div></div>`;
    }
  }
}

/* ========== 购物面板（分大类 + 搜索） ========== */
Panels.register('shopping', async () => {
  const contentEl = document.getElementById('shoppingBodyContent');
  if (!contentEl || contentEl.dataset.rendered) return;
  contentEl.dataset.rendered = 'true';

  document.querySelectorAll('.shop-tab-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.shop-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.tab;
      if (tab === 'search') renderShopSearch(contentEl);
      else await renderShopCategory(contentEl, tab);
    });
  });

  await renderShopCategory(contentEl, 'digital');
});

async function renderShopCategory(el, type) {
  el.innerHTML = '<div class="discovery-loading"><i class="fas fa-spinner fa-spin"></i> 加载中…</div>';
  try {
    const resp = await fetch('/api/shopping?_=' + Date.now());
    if (!resp.ok) throw new Error('API error');
    const result = await resp.json();
    const items = result.data?.[type] || [];
    el.innerHTML = `<div class="shop-grid">${items.map(renderShopCard).join('')}</div>
      <div class="shop-footer-note">
        <span>🛒 搜全网比价</span>
        <span class="ml-auto">${items.length} 件商品</span>
      </div>`;
    bindShopClicks(el);
  } catch (err) {
    el.innerHTML = '<div class="discovery-error"><i class="fas fa-exclamation-triangle"></i><p>加载失败: ' + err.message + '</p></div>';
  }
}

function renderShopSearch(el) {
  el.innerHTML = `
    <div class="discovery-search-wrap">
      <div class="discovery-search-box">
        <i class="fas fa-search"></i>
        <input type="text" id="shopSearchInput" placeholder="搜索商品…" autofocus />
      </div>
      <div id="shopSearchResults" class="discovery-grid" style="margin-top:20px"></div>
      <div class="discovery-empty-hint" id="shopSearchHint">
        <i class="fas fa-tag"></i>
        <p>输入商品名称搜索全网比价</p>
      </div>
    </div>
  `;
  const input = document.getElementById('shopSearchInput');
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) {
      document.getElementById('shopSearchResults').innerHTML = '';
      document.getElementById('shopSearchHint').style.display = '';
      return;
    }
    timer = setTimeout(() => doShopSearch(q), 300);
  });
  setTimeout(() => input.focus(), 100);
}

async function doShopSearch(q) {
  const resultsEl = document.getElementById('shopSearchResults');
  const hintEl = document.getElementById('shopSearchHint');
  resultsEl.innerHTML = '<div class="discovery-loading"><i class="fas fa-spinner fa-spin"></i></div>';
  hintEl.style.display = 'none';
  try {
    const resp = await fetch('/api/shopping/search?q=' + encodeURIComponent(q) + '&_=' + Date.now());
    if (!resp.ok) throw new Error('Search failed');
    const result = await resp.json();
    const items = result.results || [];
    if (items.length === 0) {
      resultsEl.innerHTML = '<div class="discovery-no-result"><i class="fas fa-search-minus"></i><p>没有相关商品</p></div>';
      return;
    }
    resultsEl.innerHTML = '<div class="discovery-result-count">找到 ' + items.length + ' 件商品</div><div class="shop-grid">'
      + items.map(renderShopCard).join('') + '</div>';
    bindShopClicks(resultsEl);
  } catch {
    resultsEl.innerHTML = '<div class="discovery-error"><i class="fas fa-exclamation-triangle"></i><p>搜索失败</p></div>';
  }
}

function renderShopCard(item) {
  const catEmojis = { digital:'📱', daily:'🧴', clothes:'👕', food:'🍜', default:'🏷️' };
  const emoji = catEmojis[item.type] || catEmojis.default;
  return `
    <div class="disc-card shop-card" data-link="${item.link || ''}">
      <div class="disc-card-poster" style="background:linear-gradient(135deg, #e8f0ff, #dce8fa);height:100px">
        <div class="disc-card-poster-placeholder" style="font-size:32px;opacity:0.3">${emoji}</div>
        <span class="disc-card-type">${item.source}</span>
        <span class="disc-card-rating-badge">👍 ${item.rating}</span>
      </div>
      <div class="disc-card-info">
        <div class="disc-card-title">${item.title}</div>
        <div class="shop-card-price">${item.price}</div>
      </div>
    </div>
  `;
}

function bindShopClicks(parentEl) {
  parentEl.querySelectorAll('.shop-card').forEach(card => {
    card.addEventListener('click', () => {
      const link = card.dataset.link;
      if (link) window.open(link, '_blank');
      else showToast('🔗 暂无购买链接');
    });
  });
}

/* ========== 操控台 ========== */
Panels.register('control', async () => {
  // 检测 ComfyUI 状态
  try {
    const resp = await fetch('http://127.0.0.1:8189/queue');
    const el = document.getElementById('comfyStatus');
    const txt = document.getElementById('comfyStatusText');
    if (resp.ok) {
      if (el) el.className = 'status-dot online';
      if (txt) txt.textContent = '运行中';
    }
  } catch {
    const el = document.getElementById('comfyStatus');
    const txt = document.getElementById('comfyStatusText');
    if (el) el.className = 'status-dot offline';
    if (txt) txt.textContent = '未连接';
  }
});

/* ========== Toast 辅助（去重） ========== */
window.showToast = function(text, duration = 2500) {
  const existing = document.getElementById('toast');
  if (existing) existing.remove();
  const toast = document.createElement('div');
  toast.id = 'toast';
  toast.textContent = text;
  Object.assign(toast.style, {
    position: 'fixed', bottom: '80px', left: '50%', transform: 'translateX(-50%)',
    background: 'rgba(0,0,0,.75)', color: '#fff', padding: '10px 20px',
    borderRadius: '20px', fontSize: '13px', zIndex: '9999',
    backdropFilter: 'blur(8px)', transition: 'opacity 0.3s', pointerEvents: 'none',
    whiteSpace: 'nowrap',
  });
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, duration);
};
