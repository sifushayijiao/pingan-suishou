/**
 * chat.js - WebSocket 聊天模块
 * 直接与 OpenClaw Gateway 通信
 */

class ChatClient {
  constructor() {
    this.ws = null;
    this.sessionKey = null;
    this.isConnected = false;
    this.isStreaming = false;
    this.messageQueue = [];
    this.currentMsgEl = null;
    this.reconnectTimer = null;
    this.authToken = null;

    // Try to load saved token
    this.authToken = localStorage.getItem('oc_gateway_token') || null;
    this.gatewayUrl = localStorage.getItem('oc_gateway_url') || 'ws://127.0.0.1:18789';
  }

  async connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.gatewayUrl);
      } catch (e) {
        console.error('[Chat] WS creation failed:', e);
        reject(e);
        return;
      }

      const params = new URLSearchParams({
        'role': 'admin',
        'auth.token': this.authToken || '',
      });

      this.ws.onopen = () => {
        console.log('[Chat] WS connected');
        this.isConnected = true;
        this.send({ type: 'chat.history' });
        resolve();
      };

      this.ws.onclose = (e) => {
        console.log('[Chat] WS closed:', e.code, e.reason);
        this.isConnected = false;
        this.isStreaming = false;
        this.scheduleReconnect();
      };

      this.ws.onerror = (e) => {
        console.error('[Chat] WS error:', e);
        if (!this.isConnected) reject(e);
      };

      this.ws.onmessage = (e) => this.handleMessage(e);
    });
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      console.log('[Chat] Reconnecting...');
      this.connect().catch(() => {});
    }, 3000);
  }

  send(data) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      console.warn('[Chat] WS not open, queueing');
      this.messageQueue.push(data);
      return;
    }
    this.ws.send(JSON.stringify(data));
  }

  handleMessage(event) {
    try {
      const msg = JSON.parse(event.data);
      // console.log('[Chat] ←', msg.type || 'event');

      switch (msg.type) {
        case 'chat.history':
          this.onHistory(msg);
          break;
        case 'chat':
          this.onChatEvent(msg);
          break;
        case 'chat.send':
          this.onSendAck(msg);
          break;
        case 'chat.abort':
          this.onAbort(msg);
          break;
        case 'error':
          console.error('[Chat] Error:', msg.error);
          break;
        default:
          // console.log('[Chat] Unhandled:', msg.type);
      }
    } catch (err) {
      console.error('[Chat] Parse error:', err);
    }
  }

  onHistory(msg) {
    if (msg.ok) {
      this.sessionKey = msg.sessionId;
      localStorage.setItem('oc_session_key', this.sessionKey);

      // Render history messages
      if (msg.messages && msg.messages.length > 0) {
        hideWelcome();
        msg.messages.forEach(m => {
          this.renderMessage(m.role, m.text);
        });
        scrollToBottom();
      }
    }
  }

  onChatEvent(msg) {
    switch (msg.state) {
      case 'start':
        this.isStreaming = true;
        hideWelcome();
        this.currentMsgEl = createBubble('assistant', '');
        this.addTypingIndicator();
        break;

      case 'text':
        this.removeTypingIndicator();
        if (this.currentMsgEl) {
          appendToBubble(this.currentMsgEl, msg.text || '');
          scrollToBottom();
        }
        break;

      case 'tool':
        // Tool call notification — subtle
        this.removeTypingIndicator();
        showToolCallToast(msg.tool);
        break;

      case 'final':
        this.isStreaming = false;
        this.removeTypingIndicator();
        if (this.currentMsgEl) {
          finalizeBubble(this.currentMsgEl);
        }
        this.currentMsgEl = null;
        scrollToBottom();
        break;

      case 'error':
        this.isStreaming = false;
        this.removeTypingIndicator();
        if (this.currentMsgEl) {
          appendToBubble(this.currentMsgEl, `\n\n⚠️ ${msg.error || '出错了'}`);
          finalizeBubble(this.currentMsgEl);
        }
        this.currentMsgEl = null;
        break;

      case 'aborted':
        this.isStreaming = false;
        this.removeTypingIndicator();
        this.currentMsgEl = null;
        break;
    }
  }

  onSendAck(msg) {
    // Send acknowledged
  }

  onAbort(msg) {
    this.isStreaming = false;
    this.removeTypingIndicator();
    this.currentMsgEl = null;
  }

  sendMessage(text) {
    if (!this.isConnected || !text.trim()) return;

    const idempotencyKey = `msg_${Date.now()}_${Math.random().toString(36).slice(2,8)}`;
    createBubble('user', text);
    scrollToBottom();

    this.send({
      type: 'chat.send',
      sessionKey: this.sessionKey,
      message: text.trim(),
      idempotencyKey,
    });
  }

  abort() {
    if (this.isStreaming) {
      this.send({
        type: 'chat.abort',
        sessionKey: this.sessionKey,
      });
    }
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
  }
}

/** UI Helpers */
function hideWelcome() {
  const el = document.getElementById('welcomePlaceholder');
  if (el) el.style.display = 'none';
}

function showWelcome() {
  const el = document.getElementById('welcomePlaceholder');
  if (el) el.style.display = 'flex';
}

function scrollToBottom() {
  const container = document.getElementById('messages-container');
  if (container) {
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight;
    });
  }
}

function createBubble(role, text) {
  const container = document.getElementById('messages-container');
  if (!container) return null;

  const div = document.createElement('div');
  div.className = `message ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? '琛' : '🗡️';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.textContent = text;

  div.appendChild(avatar);
  div.appendChild(bubble);
  container.appendChild(div);

  return bubble;
}

function appendToBubble(bubbleEl, text) {
  if (!bubbleEl) return;
  // If the bubble only had placeholder text, replace
  if (bubbleEl.textContent === '…') {
    bubbleEl.textContent = text;
  } else {
    bubbleEl.textContent += text;
  }
}

function finalizeBubble(bubbleEl) {
  // Mark as done
  if (bubbleEl) {
    // Could add a small checkmark or time
  }
}

function addTypingIndicator() {
  removeTypingIndicator();
  const container = document.getElementById('messages-container');
  if (!container) return;
  const div = document.createElement('div');
  div.className = 'message assistant';
  div.id = 'typingIndicator';
  div.innerHTML = `
    <div class="avatar">🗡️</div>
    <div class="bubble">
      <div class="typing-indicator">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  container.appendChild(div);
  scrollToBottom();
}

function removeTypingIndicator() {
  const el = document.getElementById('typingIndicator');
  if (el) el.remove();
}

function showToolCallToast(toolName) {
  // Subtle inline hint
  const container = document.getElementById('messages-container');
  if (!container) return;
  const existing = document.getElementById('toolToast');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.id = 'toolToast';
  div.style.cssText = 'text-align:center;font-size:11px;color:var(--text-secondary);padding:2px;';
  div.textContent = `🔧 正在调用工具…`;
  container.appendChild(div);
  setTimeout(() => div.remove(), 2000);
}

// Export for app.js
window.ChatClient = ChatClient;
window.chatHelpers = { hideWelcome, showWelcome, scrollToBottom, createBubble };
