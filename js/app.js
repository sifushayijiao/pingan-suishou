/**
 * app.js - 主控制器
 */
(function() {
  'use strict';

  let chat = null;
  let currentModel = localStorage.getItem('oc_model') || 'deepseek-chat';
  const VERSION = '1.0.1';

  /* 模型名称映射（用于侧栏标签） */
  function getModelName(id) {
    const map = {
      'deepseek-chat': 'DeepSeek Chat',
      'deepseek-reasoner': 'DeepSeek Reasoner',
      'deepseek-v4-flash': 'V4 Flash',
      'deepseek-v4-pro': 'V4 Pro',
    };
    // 如果在 MODELS 数据里有，就用那里的名字
    if (window.MODELS) {
      const found = window.MODELS.find(m => m.id === id);
      if (found) return found.name;
    }
    return map[id] || id;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    console.log(`[App] 陈平安随行 v${VERSION}`);

    chat = new ChatClient();
    window.chat = chat;

    try {
      await chat.connect();
      updateConnectionStatus(true);
    } catch (err) {
      console.error('[App] 连接失败:', err);
      updateConnectionStatus(false);
    }

    initNavigation();
    initComposer();
    initQuickCmd();
    initSidebar();
    initPanels();
    initSettings();
    initChips();
    initModelToggle();
    initAutoUpdate();

    // 初始同步
    syncModelUI(currentModel);

    // 延迟应用缓存的更新
    setTimeout(() => applyPendingUpdates(), 2000);
  });

  /* ========== 导航 ========== */
  function initNavigation() {
    const navItems = document.querySelectorAll('.sidebar-nav > .nav-item');
    const panels = document.querySelectorAll('.panel');

    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const panelName = item.dataset.panel;

        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');

        panels.forEach(p => p.classList.remove('active'));
        const target = document.getElementById(`panel-${panelName}`);
        if (target) {
          target.classList.add('active');
          Panels.open(panelName);
        }

        if (window.innerWidth <= 768) {
          document.getElementById('sidebar').classList.add('collapsed');
        }
        if (panelName === 'chat') {
          setTimeout(() => document.getElementById('messageInput')?.focus(), 100);
        }
      });
    });
  }

  /* ========== 聊天输入 ========== */
  function initComposer() {
    const input = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    if (!input || !sendBtn) return;

    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 100) + 'px';
      sendBtn.disabled = !input.value.trim();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    sendBtn.addEventListener('click', sendMessage);

    function sendMessage() {
      const text = input.value.trim();
      if (!text || !chat || !chat.isConnected) return;
      chat.currentModel = currentModel;
      chat.sendMessage(text);
      input.value = '';
      input.style.height = 'auto';
      sendBtn.disabled = true;
      input.focus();
    }

    setTimeout(() => input.focus(), 500);

    document.getElementById('newChatBtn')?.addEventListener('click', () => {
      if (chat) chat.sendMessage('/new');
    });
  }

  /* ========== 快捷指令 ========== */
  function initQuickCmd() {
    const btn = document.getElementById('quickCmdBtn');
    const modal = document.getElementById('quickCmdModal');
    if (!btn || !modal) return;

    btn.addEventListener('click', () => modal.classList.remove('hidden'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    document.querySelectorAll('.cmd-item').forEach(item => {
      item.addEventListener('click', () => {
        const cmd = item.dataset.cmd;
        modal.classList.add('hidden');
        const input = document.getElementById('messageInput');
        if (cmd.startsWith('/') && chat) {
          chat.sendMessage(cmd);
        } else if (input) {
          input.value = cmd;
          input.dispatchEvent(new Event('input'));
          input.focus();
        }
      });
    });
  }

  /* ========== 侧栏 ========== */
  function initSidebar() {
    const toggleBtn = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');

    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
    }
    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
    }
    if (window.innerWidth <= 768) {
      sidebar?.classList.add('collapsed');
    }
  }

  /* ========== 面板初始化 ========== */
  function initPanels() {
    document.querySelectorAll('.action-chip').forEach(btn => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.action;
        if (QuickActions[action]) {
          await QuickActions[action]();
          document.querySelector('.sidebar-nav > .nav-item[data-panel="chat"]')?.click();
        }
      });
    });
  }

  /* ========== 统一模型切换按钮 ========== */
  function initModelToggle() {
    // 侧栏底部按钮 → 跳转到模型面板
    const sidebarBtn = document.getElementById('sidebarModelBtn');
    if (sidebarBtn) {
      sidebarBtn.addEventListener('click', () => {
        const modelNav = document.querySelector('.nav-item[data-panel="model"]');
        if (modelNav) { modelNav.click(); }
      });
    }

    // 设置面板下拉
    const modelSelect = document.getElementById('modelSelect');
    if (modelSelect) {
      modelSelect.addEventListener('change', () => {
        const model = modelSelect.value;
        syncModelUI(model);
        notifyGateway(model);
        showToast(`🔄 ${getModelName(model)}`);
      });
    }
  }

  /* 同步所有 UI 上的模型状态 */
  function syncModelUI(modelId) {
    currentModel = modelId;
    localStorage.setItem('oc_model', modelId);

    // 侧栏统一按钮上的名称
    const sidebarName = document.getElementById('sidebarModelName');
    if (sidebarName) sidebarName.textContent = getModelName(modelId);

    // 聊天头 badge
    const badge = document.getElementById('modelBadge');
    if (badge) badge.textContent = getModelName(modelId);

    // 模型面板卡片
    document.querySelectorAll('.m-card').forEach(el => {
      el.classList.toggle('active', el.dataset.model === modelId);
    });

    // 设置面板下拉
    const select = document.getElementById('modelSelect');
    if (select) select.value = modelId;
  }

  /* 通知 Gateway 切换模型 */
  function notifyGateway(modelId) {
    if (chat && chat.isConnected && chat.sessionKey) {
      chat.send({
        type: 'sessions.patch',
        sessionKey: chat.sessionKey,
        model: modelId,
      });
    }
  }

  /* 暴露给 panels.js 用 */
  window.syncModelUI = syncModelUI;
  window.getModelName = getModelName;
  window.notifyGateway = notifyGateway;
  window.currentModel = function() { return currentModel; };

  /* ========== 自动更新模块 ========== */
  function initAutoUpdate() {
    const updateBtn = document.getElementById('updateBtn');
    if (!updateBtn) return;

    checkForUpdates();
    updateBtn.addEventListener('click', () => checkForUpdates(true));
    setInterval(() => checkForUpdates(false), 6 * 60 * 60 * 1000);
  }

  async function checkForUpdates(manual = false) {
    const updateBtn = document.getElementById('updateBtn');

    try {
      let localVersion = VERSION;
      try {
        const localResp = await fetch('version.json?_=' + Date.now());
        if (localResp.ok) {
          const localData = await localResp.json();
          localVersion = localData.version || VERSION;
        }
      } catch {}

      // 跳过频繁自动检查
      if (!manual) {
        const lastCheck = parseInt(localStorage.getItem('oc_update_last_check') || '0');
        if (Date.now() - lastCheck < 3600000) return;
      }
      localStorage.setItem('oc_update_last_check', Date.now().toString());

      // 从远程检查——可配置
      const remoteUrl = localStorage.getItem('oc_update_url') ||
        'https://raw.githubusercontent.com/你的名字/oc-portable/main/ui/version.json';

      const resp = await fetch(remoteUrl, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
      if (!resp.ok) {
        if (manual) showToast('⚠️ 无法检查更新');
        return;
      }

      const remoteData = await resp.json();
      const remoteVersion = remoteData.version;
      if (!remoteVersion) {
        if (manual) showToast('⚠️ 远程版本信息不完整');
        return;
      }

      if (compareVersions(remoteVersion, localVersion) > 0) {
        updateBtn.classList.add('has-update');
        updateBtn.title = `发现 v${remoteVersion}，点击更新`;
        updateBtn.innerHTML = '<i class="fas fa-circle-up"></i>';
        if (manual) {
          if (confirm(`发现新版本 v${remoteVersion}！\n当前: v${localVersion}\n\n立即更新？`)) {
            await performUpdate(remoteData);
          }
        } else {
          showToast(`📦 新版本 v${remoteVersion} 可用，点击右下角更新`);
        }
      } else {
        if (manual) showToast('✅ 已是最新版');
        updateBtn.title = '已是最新';
      }
    } catch (err) {
      if (manual) showToast('⚠️ 检查更新失败');
      console.warn('[Update]', err.message);
    }
  }

  async function performUpdate(remoteData) {
    const updateBtn = document.getElementById('updateBtn');
    updateBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    updateBtn.title = '更新中…';

    try {
      const manifestUrl = remoteData.manifest ||
        (remoteData.url ? remoteData.url + '/manifest.json' : null);
      if (!manifestUrl) {
        showToast('⚠️ 更新清单不可用');
        updateBtn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i>';
        return;
      }

      const manifestResp = await fetch(manifestUrl + '?_=' + Date.now());
      if (!manifestResp.ok) throw new Error('无法获取更新清单');

      const manifest = await manifestResp.json();
      const files = manifest.files || [];

      let updated = 0;
      for (const file of files) {
        const fileUrl = (remoteData.url || '') + '/' + file.path;
        const fileResp = await fetch(fileUrl);
        if (!fileResp.ok) continue;
        const content = await fileResp.text();
        localStorage.setItem('oc_file_' + file.path, content);
        localStorage.setItem('oc_file_' + file.path + '_ver', remoteData.version);
        updated++;
      }

      localStorage.setItem('oc_updated_version', remoteData.version);
      localStorage.setItem('oc_update_pending', 'true');

      updateBtn.innerHTML = '<i class="fas fa-check"></i>';
      updateBtn.title = '刷新后生效';
      showToast(`✅ 已下载 ${updated} 个文件，刷新后生效`);

      setTimeout(() => {
        if (confirm('更新已就绪，立即刷新？')) applyCachedUpdates();
      }, 1000);
    } catch (err) {
      console.error('[Update]', err);
      showToast('⚠️ 更新失败: ' + err.message);
      updateBtn.innerHTML = '<i class="fas fa-cloud-arrow-down"></i>';
    }
  }

  function applyCachedUpdates() {
    const pending = localStorage.getItem('oc_update_pending');
    if (!pending) return;

    const keys = Object.keys(localStorage).filter(k => k.startsWith('oc_file_'));
    let applied = 0;

    for (const key of keys) {
      const content = localStorage.getItem(key);
      if (!content) continue;
      const path = key.replace('oc_file_', '').replace(/_.+$/, '');

      try {
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        if (path.endsWith('.css')) {
          const links = document.querySelectorAll('link[rel="stylesheet"]');
          for (const link of links) {
            if (link.href.includes(path)) {
              const newLink = document.createElement('link');
              newLink.rel = 'stylesheet'; newLink.href = url;
              link.parentNode.replaceChild(newLink, link);
              applied++; break;
            }
          }
        } else if (path.endsWith('.js')) {
          const scripts = document.querySelectorAll('script[src]');
          for (const script of scripts) {
            if (script.src.includes(path)) {
              const newScript = document.createElement('script');
              newScript.src = url;
              script.parentNode.replaceChild(newScript, script);
              applied++; break;
            }
          }
        }
      } catch (e) {
        console.warn('[Update] apply failed:', path, e.message);
      }
    }

    localStorage.removeItem('oc_update_pending');
    if (applied > 0) showToast(`✅ 已热更新 ${applied} 个文件`);
    else setTimeout(() => location.reload(), 500);
  }

  function applyPendingUpdates() {
    if (localStorage.getItem('oc_update_pending') === 'true') {
      applyCachedUpdates();
    }
  }

  function compareVersions(a, b) {
    const pa = a.split('.').map(Number);
    const pb = b.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const na = pa[i] || 0; const nb = pb[i] || 0;
      if (na > nb) return 1; if (na < nb) return -1;
    }
    return 0;
  }

  /* ========== 设置 ========== */
  function initSettings() {
    const savedTheme = localStorage.getItem('oc_theme') || 'wechat';
    document.documentElement.setAttribute('data-theme', savedTheme);
    document.querySelector(`.theme-option[data-theme="${savedTheme}"]`)?.classList.add('active');

    document.querySelectorAll('.theme-option').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.theme-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const theme = btn.dataset.theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('oc_theme', theme);
      });
    });

    const fontSizeRange = document.getElementById('fontSizeRange');
    const fontSizeLabel = document.getElementById('fontSizeLabel');
    if (fontSizeRange && fontSizeLabel) {
      const savedSize = localStorage.getItem('oc_font_size') || '15';
      fontSizeRange.value = savedSize;
      fontSizeLabel.textContent = savedSize + 'px';
      document.documentElement.style.setProperty('--font-size', savedSize + 'px');
      fontSizeRange.addEventListener('input', () => {
        const val = fontSizeRange.value;
        fontSizeLabel.textContent = val + 'px';
        document.documentElement.style.setProperty('--font-size', val + 'px');
        localStorage.setItem('oc_font_size', val);
      });
    }

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'wechat' ? 'dark' : current === 'dark' ? 'light' : 'wechat';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('oc_theme', next);
      document.querySelectorAll('.theme-option').forEach(b =>
        b.classList.toggle('active', b.dataset.theme === next)
      );
    });

    const verEl = document.getElementById('settingsVersion');
    if (verEl) verEl.textContent = `v${VERSION}`;
  }

  /* ========== 快捷回复 ========== */
  function initChips() {
    document.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const msg = chip.dataset.msg;
        if (chat && chat.isConnected) { chat.sendMessage(msg); }
        else {
          const input = document.getElementById('messageInput');
          if (input) { input.value = msg; input.dispatchEvent(new Event('input')); }
        }
      });
    });
  }

  /* ========== 连接状态 ========== */
  function updateConnectionStatus(online) {
    const badge = document.getElementById('modelBadge');
    if (badge) {
      badge.textContent = online ? '已连接' : '未连接';
      badge.style.background = online ? 'var(--primary-light)' : '#ffeeee';
      badge.style.color = online ? 'var(--primary)' : 'var(--danger)';
    }
    const connStatus = document.getElementById('connStatus');
    if (connStatus) connStatus.textContent = online ? '✅ 已连接' : '❌ 未连接';
    const sidebarStatus = document.getElementById('sidebarConnStatus');
    if (sidebarStatus) {
      sidebarStatus.textContent = online ? '在线' : '离线';
      sidebarStatus.style.color = online ? 'var(--success)' : 'var(--danger)';
    }
  }

  window.closeQuickCmd = function() {
    document.getElementById('quickCmdModal')?.classList.add('hidden');
  };
})();
