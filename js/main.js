// js/main.js - 陽昇電熱 網頁 3.0

// LINE 客服 API 串接設定（預設連線至 webhook_server.py）
window.SUNRISE_LINE_CONFIG = Object.assign({
  apiBase: 'https://chat.sunhitemp.com',
  apiEndpoint: '',          // 若有自訂完整 URL 可填入，否則自動使用 apiBase + /api/chat/inquiry
  fallbackEmail: 'sunrise7797@yahoo.com.tw'
}, window.SUNRISE_LINE_CONFIG || {});

// iPhone / iOS Safari 固定導覽列與頁尾高度同步（確保中間捲動區上下精準對齊，絕不遮擋）
(function syncMobileViewportHeight() {
  const apply = () => {
    const vv = window.visualViewport;
    const h = vv ? vv.height : window.innerHeight;
    if (h && h > 100) {
      document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
      const offsetBottom = vv ? Math.max(0, window.innerHeight - (vv.height + vv.offsetTop)) : 0;
      document.documentElement.style.setProperty('--kb-offset', `${Math.round(offsetBottom)}px`);
    }
    const nav = document.querySelector('.navbar');
    const foot = document.querySelector('.footer');
    if (nav) {
      const nh = Math.ceil(nav.getBoundingClientRect().height);
      if (nh > 0) document.documentElement.style.setProperty('--nav-h', `${nh}px`);
    }
    if (foot) {
      const fh = Math.ceil(foot.getBoundingClientRect().height);
      if (fh > 0) document.documentElement.style.setProperty('--foot-h', `${fh}px`);
    }
  };
  apply();
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(apply, 150), { passive: true });
  window.addEventListener('pageshow', apply, { passive: true });
  window.addEventListener('load', apply, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', apply, { passive: true });
    window.visualViewport.addEventListener('scroll', apply, { passive: true });
  }
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    setTimeout(apply, 120);
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  // 1. Scroll container shadow effect
  const navbar = document.querySelector('.navbar');
  const scroller = document.querySelector('.page-scroll');
  const handleScroll = () => {
    if (!navbar) return;
    const y = scroller ? scroller.scrollTop : window.scrollY;
    if (y > 10) navbar.classList.add('scrolled');
    else navbar.classList.remove('scrolled');
  };
  if (scroller) scroller.addEventListener('scroll', handleScroll);
  window.addEventListener('scroll', handleScroll);
  handleScroll();

  // 2. Mobile Menu Toggle (auto-close on link click or outside tap)
  const mobileBtn = document.querySelector('.mobile-menu-btn');
  const navLinks = document.querySelector('.nav-links');
  if (mobileBtn && navLinks) {
    const setMenuOpen = (open) => {
      navLinks.classList.toggle('active', open);
      mobileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobileBtn.innerHTML = open ? '✕' : '☰';
    };
    mobileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setMenuOpen(!navLinks.classList.contains('active'));
    });
    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });
    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('active') && !navLinks.contains(e.target) && !mobileBtn.contains(e.target)) {
        setMenuOpen(false);
      }
    });
  }

  // 3. Scroll Animations
  const animatedElements = document.querySelectorAll('.animate-fade-up');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          obs.unobserve(entry.target);
        }
      });
    }, { root: scroller || null, threshold: 0.05 });
    animatedElements.forEach(el => observer.observe(el));
  } else {
    animatedElements.forEach(el => el.classList.add('visible'));
  }

  // 4. LINE Floating Button & Persistent Live Chat Bridge (Web <-> LINE Admin)
  if (!document.getElementById('line-chat-widget')) {
    const STORAGE_KEY = 'sunrise_line_chat_v1';
    const cfg = window.SUNRISE_LINE_CONFIG || {};
    const apiBase = String(cfg.apiBase || 'https://chat.sunhitemp.com').replace(/\/+$/, '');
    const wsBase = apiBase.replace(/^http/i, 'ws');

    const loadState = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        return obj && typeof obj === 'object' ? obj : null;
      } catch (e) {
        return null;
      }
    };

    const saveState = (next) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {}
    };

    let state = loadState() || {
      visitorId: '',
      name: '',
      email: '',
      phone: '',
      assignedAdminName: '',
      lastMsgId: 0
    };

    const formatCurrentTime = () => {
      const now = new Date();
      let h = now.getHours();
      const m = String(now.getMinutes()).padStart(2, '0');
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h}:${m} ${ampm}`;
    };

    const avatarSrc = `${window.SUNRISE_ASSET_BASE || ''}images/hq/brand/line-avatar.jpg`;
    const widget = document.createElement('div');
    widget.id = 'line-chat-widget';
    widget.innerHTML = `
      <div class="line-popup" id="line-popup" role="dialog" aria-label="聯絡我們" aria-hidden="true">
        <div class="line-popup-header">
          <div class="line-header-left">
            <div class="line-avatar-wrap">
              <img src="${avatarSrc}" alt="SUNRISE" class="line-avatar" />
              <span class="line-online-dot is-offline" id="line-online-dot" aria-hidden="true"></span>
            </div>
            <div class="line-header-text">
              <div class="line-header-title" id="line-header-title">聯絡我們</div>
              <div class="line-header-status" id="line-header-status">我們會盡快由專人為您回覆</div>
            </div>
          </div>
          <div class="line-header-actions">
            <a class="line-open-app-btn" href="https://line.me/ti/p/7KKWaK8lrS" target="_blank" rel="noopener" aria-label="開啟 LINE APP">開啟APP</a>
            <button type="button" class="line-popup-close" id="line-popup-close" aria-label="最小化聊天">
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M3 3l10 10M13 3L3 13" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="line-popup-body" id="line-popup-body">
          <div id="line-form-view">
            <div class="line-time-wrap">
              <span class="line-time-pill" id="line-time-pill">${formatCurrentTime()}</span>
            </div>
            <p class="line-welcome-text" id="line-welcome-text">您好，請問有什麼問題嗎？麻煩您先留下您的資料，專人將立即在線上為您服務。</p>
            <form id="line-inquiry-form" class="line-form">
              <div class="line-field">
                <label for="lc-name">姓名</label>
                <input id="lc-name" name="name" type="text" required autocomplete="name" />
              </div>
              <div class="line-field">
                <label for="lc-email">電子郵件</label>
                <input id="lc-email" name="email" type="email" required autocomplete="email" />
              </div>
              <div class="line-field">
                <label for="lc-phone">電話</label>
                <input id="lc-phone" name="phone" type="tel" required autocomplete="tel" />
              </div>
              <div class="line-field">
                <label for="lc-msg">訊息</label>
                <textarea id="lc-msg" name="message" rows="2" placeholder="請輸入您想詢問的內容…"></textarea>
              </div>
              <button type="submit" class="line-submit-btn" id="line-submit-btn">開始聯絡客服</button>
              <button type="button" class="line-back-chat-btn" id="line-back-chat-btn" hidden>返回對話紀錄</button>
            </form>
            <div class="line-success-box" id="line-success-box" hidden>
              <div class="line-success-icon">!</div>
              <h4>暫時無法連線</h4>
              <p id="line-success-desc">目前無法連線至 LINE 客服伺服器，請改用 Email 寄出。</p>
              <div class="line-success-actions">
                <a id="line-mailto-fallback" class="line-secondary-btn" href="#">改用 Email 寄出</a>
                <button type="button" class="line-secondary-btn" id="line-new-msg-btn">返回重試</button>
              </div>
            </div>
          </div>

          <div class="line-chat-view" id="line-chat-view" hidden>
            <div class="line-chat-subbar">
              <span id="line-chat-profile-label">已自動帶入您的聯絡資料</span>
              <button type="button" class="line-edit-profile-btn" id="line-edit-profile-btn">修改資料</button>
            </div>
            <div class="line-chat-messages" id="line-chat-messages"></div>
            <div class="line-attach-sheet" id="line-attach-sheet" hidden role="menu" aria-label="選擇媒體來源">
              <div class="line-attach-sheet-backdrop" id="line-attach-backdrop"></div>
              <div class="line-attach-sheet-panel">
                <button type="button" class="line-attach-opt" id="line-opt-camera">
                  <span class="line-attach-opt-icon">📷</span>
                  <span>拍照上傳</span>
                </button>
                <button type="button" class="line-attach-opt" id="line-opt-video">
                  <span class="line-attach-opt-icon">🎥</span>
                  <span>錄影上傳</span>
                </button>
                <button type="button" class="line-attach-opt" id="line-opt-album">
                  <span class="line-attach-opt-icon">🖼️</span>
                  <span>從相簿選擇相片 / 影片</span>
                </button>
                <button type="button" class="line-attach-opt is-cancel" id="line-opt-cancel">取消</button>
              </div>
            </div>
            <form class="line-chat-composer" id="line-chat-composer">
              <input type="file" id="line-chat-file-album" accept="image/*,video/*" hidden />
              <input type="file" id="line-chat-file-camera" accept="image/*" capture="environment" hidden />
              <input type="file" id="line-chat-file-video" accept="video/*" capture="environment" hidden />
              <button type="button" class="line-chat-attach-btn" id="line-chat-attach-btn" aria-label="上傳相片、影片或拍照錄影" title="上傳相片或影片">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
                </svg>
              </button>
              <input type="text" class="line-chat-input" id="line-chat-input" placeholder="輸入訊息…" autocomplete="off" />
              <button type="submit" class="line-chat-send-btn" id="line-chat-send-btn">傳送</button>
            </form>
          </div>
        </div>
        <div class="line-popup-footer">
          <svg class="line-wix-mark" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="#116dff"/>
            <path d="M6.2 8.5l1.6 7h1.2l1.2-4.6 1.2 4.6h1.2l1.6-7h-1.3l-.9 4.5-1.1-4.5h-1.4l-1.1 4.5-.9-4.5H6.2zm9.4 0v7H17v-7h-1.4z" fill="#ffffff"/>
          </svg>
          <span class="line-chat-footer-note" id="line-conn-note"></span>
        </div>
      </div>
      <button type="button" class="line-fab" id="line-fab" aria-expanded="false" aria-controls="line-popup" aria-label="開啟聊天">
        <svg class="line-fab-icon" viewBox="0 0 30 30" width="28" height="28" aria-hidden="true">
          <path d="M6.5 6h17A3.5 3.5 0 0 1 27 9.5v10a3.5 3.5 0 0 1-3.5 3.5H12l-5.5 4v-4A3.5 3.5 0 0 1 3 19.5v-10A3.5 3.5 0 0 1 6.5 6z" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linejoin="round"/>
          <path d="M9.5 13h11M9.5 17h7" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span class="line-fab-text">LINE</span>
        <span class="line-fab-badge" id="line-fab-badge" hidden>0</span>
      </button>
    `;
    document.body.appendChild(widget);

    const fab = document.getElementById('line-fab');
    const fabBadge = document.getElementById('line-fab-badge');
    const popup = document.getElementById('line-popup');
    const closeBtn = document.getElementById('line-popup-close');
    const onlineDot = document.getElementById('line-online-dot');
    const headerStatus = document.getElementById('line-header-status');
    const connNote = document.getElementById('line-conn-note');
    const timePill = document.getElementById('line-time-pill');
    const formView = document.getElementById('line-form-view');
    const form = document.getElementById('line-inquiry-form');
    const nameInput = document.getElementById('lc-name');
    const emailInput = document.getElementById('lc-email');
    const phoneInput = document.getElementById('lc-phone');
    const msgInput = document.getElementById('lc-msg');
    const submitBtn = document.getElementById('line-submit-btn');
    const backChatBtn = document.getElementById('line-back-chat-btn');
    const successBox = document.getElementById('line-success-box');
    const successDesc = document.getElementById('line-success-desc');
    const mailtoFallback = document.getElementById('line-mailto-fallback');
    const newMsgBtn = document.getElementById('line-new-msg-btn');

    const chatView = document.getElementById('line-chat-view');
    const profileLabel = document.getElementById('line-chat-profile-label');
    const editProfileBtn = document.getElementById('line-edit-profile-btn');
    const chatMessages = document.getElementById('line-chat-messages');
    const chatComposer = document.getElementById('line-chat-composer');
    const chatInput = document.getElementById('line-chat-input');
    const chatSendBtn = document.getElementById('line-chat-send-btn');
    const attachBtn = document.getElementById('line-chat-attach-btn');
    const attachSheet = document.getElementById('line-attach-sheet');
    const attachBackdrop = document.getElementById('line-attach-backdrop');
    const optCamera = document.getElementById('line-opt-camera');
    const optVideo = document.getElementById('line-opt-video');
    const optAlbum = document.getElementById('line-opt-album');
    const optCancel = document.getElementById('line-opt-cancel');
    const fileAlbum = document.getElementById('line-chat-file-album');
    const fileCamera = document.getElementById('line-chat-file-camera');
    const fileVideo = document.getElementById('line-chat-file-video');

    const seenMsgIds = new Set();
    let ws = null;
    let wsConnected = false;
    let reconnectTimer = null;
    let reconnectAttempt = 0;
    let pingTimer = null;
    let unreadCount = 0;
    let autoOpenedOnce = false;

    const prefillForm = () => {
      if (state.name && nameInput) nameInput.value = state.name;
      if (state.email && emailInput) emailInput.value = state.email;
      if (state.phone && phoneInput) phoneInput.value = state.phone;
      if (profileLabel && state.name) {
        profileLabel.textContent = `${state.name}${state.phone ? ' · ' + state.phone : ''}`;
      }
      if (backChatBtn) backChatBtn.hidden = !state.visitorId;
    };

    const setConnUI = (mode) => {
      onlineDot.classList.remove('is-connecting', 'is-offline');
      if (mode === 'online') {
        connNote.textContent = '即時連線中';
      } else if (mode === 'connecting') {
        onlineDot.classList.add('is-connecting');
        connNote.textContent = '重新連線中…';
      } else {
        onlineDot.classList.add('is-offline');
        connNote.textContent = state.visitorId ? '離線（將自動重連）' : '';
      }
    };

    const updateHeaderStatus = (visitorObj) => {
      const adminName = (visitorObj && visitorObj.assignedAdminName) || state.assignedAdminName || '';
      const status = visitorObj && visitorObj.status;
      if (adminName && status !== 'closed') {
        state.assignedAdminName = adminName;
        saveState(state);
        headerStatus.textContent = `由 ${adminName} 為您服務`;
      } else if (status === 'closed') {
        headerStatus.textContent = '對話已結束，可隨時再留言';
      } else if (state.visitorId) {
        headerStatus.textContent = '等待客服專人接聽中…';
      } else {
        headerStatus.textContent = '我們會盡快由專人為您回覆';
      }
    };

    const updateBadge = (count) => {
      unreadCount = Math.max(0, Number(count) || 0);
      if (unreadCount > 0 && !popup.classList.contains('open')) {
        fabBadge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
        fabBadge.hidden = false;
      } else {
        fabBadge.hidden = true;
      }
    };

    const markRead = () => {
      if (!state.visitorId) return;
      updateBadge(0);
      if (ws && ws.readyState === WebSocket.OPEN) {
        try { ws.send(JSON.stringify({ type: 'read' })); } catch (e) {}
      } else {
        fetch(`${apiBase}/api/chat/read`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorId: state.visitorId })
        }).catch(() => {});
      }
    };

    const scrollToBottom = () => {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    };

    const appendMessage = (m) => {
      if (!m || !m.id) return false;
      if (seenMsgIds.has(m.id)) return false;
      seenMsgIds.add(m.id);
      if (m.id > (state.lastMsgId || 0)) {
        state.lastMsgId = m.id;
        saveState(state);
      }

      const row = document.createElement('div');
      const role = m.role === 'customer' ? 'customer' : (m.role === 'admin' ? 'admin' : 'system');
      row.className = `line-msg-row is-${role}`;

      if (role === 'admin' && m.senderName) {
        const senderEl = document.createElement('div');
        senderEl.className = 'line-msg-sender';
        senderEl.textContent = m.senderName;
        row.appendChild(senderEl);
      }

      const bubble = document.createElement('div');
      bubble.className = 'line-msg-bubble';
      if (m.videoUrl) {
        const fullVidUrl = /^https?:|^data:/i.test(m.videoUrl)
          ? m.videoUrl
          : `${apiBase}${m.videoUrl.startsWith('/') ? '' : '/'}${m.videoUrl}`;
        bubble.classList.add('has-image');
        const vid = document.createElement('video');
        vid.className = 'line-msg-video';
        vid.src = fullVidUrl;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = 'metadata';
        bubble.appendChild(vid);
        if (m.content && m.content !== '[影片]') {
          const cap = document.createElement('div');
          cap.className = 'line-msg-caption';
          cap.textContent = m.content;
          bubble.appendChild(cap);
        }
      } else if (m.imageUrl) {
        const fullImgUrl = /^https?:|^data:/i.test(m.imageUrl)
          ? m.imageUrl
          : `${apiBase}${m.imageUrl.startsWith('/') ? '' : '/'}${m.imageUrl}`;
        bubble.classList.add('has-image');
        const img = document.createElement('img');
        img.className = 'line-msg-img';
        img.src = fullImgUrl;
        img.alt = m.content || '相片';
        img.loading = 'lazy';
        img.addEventListener('click', () => window.open(fullImgUrl, '_blank', 'noopener'));
        bubble.appendChild(img);
        if (m.content && m.content !== '[圖片]') {
          const cap = document.createElement('div');
          cap.className = 'line-msg-caption';
          cap.textContent = m.content;
          bubble.appendChild(cap);
        }
      } else {
        bubble.textContent = m.content || '';
      }
      row.appendChild(bubble);

      if (role !== 'system' && m.timeText) {
        const meta = document.createElement('div');
        meta.className = 'line-msg-meta';
        meta.textContent = m.timeText + (m.deliveredOffline && role === 'admin' ? ' · 離線訊息' : '');
        row.appendChild(meta);
      }

      chatMessages.appendChild(row);
      scrollToBottom();
      return true;
    };

    const showChatView = () => {
      formView.hidden = true;
      successBox.hidden = true;
      chatView.hidden = false;
      prefillForm();
      scrollToBottom();
    };

    const showFormView = () => {
      chatView.hidden = true;
      successBox.hidden = true;
      formView.hidden = false;
      form.hidden = false;
      prefillForm();
    };

    const openPanel = (focusInput = true) => {
      timePill.textContent = formatCurrentTime();
      fab.classList.add('is-hidden');
      fab.setAttribute('aria-expanded', 'true');
      popup.classList.add('open');
      popup.setAttribute('aria-hidden', 'false');
      if (state.visitorId) {
        showChatView();
        markRead();
        if (focusInput && chatInput) setTimeout(() => chatInput.focus(), 60);
      } else {
        showFormView();
        if (focusInput && nameInput) setTimeout(() => nameInput.focus(), 60);
      }
    };

    const closePanel = () => {
      popup.classList.remove('open');
      popup.setAttribute('aria-hidden', 'true');
      fab.setAttribute('aria-expanded', 'false');
      fab.classList.remove('is-hidden');
    };

    const handleIncomingVisitor = (visitor) => {
      if (!visitor) return;
      if (visitor.name && !state.name) state.name = visitor.name;
      if (visitor.email && !state.email) state.email = visitor.email;
      if (visitor.phone && !state.phone) state.phone = visitor.phone;
      saveState(state);
      prefillForm();
      updateHeaderStatus(visitor);
      if (visitor.unreadForCustomer > 0) {
        if (popup.classList.contains('open')) {
          markRead();
        } else {
          updateBadge(visitor.unreadForCustomer);
          if (!autoOpenedOnce) {
            autoOpenedOnce = true;
            openPanel(false);
          }
        }
      }
    };

    const scheduleReconnect = () => {
      if (!state.visitorId || reconnectTimer) return;
      const delay = Math.min(15000, 1000 * Math.pow(2, reconnectAttempt));
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      setConnUI('connecting');
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectWS();
      }, delay);
    };

    const stopPing = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const connectWS = () => {
      if (!state.visitorId) return;
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
      setConnUI('connecting');
      const afterId = seenMsgIds.size > 0 ? (state.lastMsgId || 0) : 0;
      const url = `${wsBase}/api/chat/ws?visitorId=${encodeURIComponent(state.visitorId)}&afterId=${afterId}`;
      try {
        ws = new WebSocket(url);
      } catch (e) {
        setConnUI('offline');
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        wsConnected = true;
        reconnectAttempt = 0;
        setConnUI('online');
        stopPing();
        pingTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try { ws.send(JSON.stringify({ type: 'ping' })); } catch (e) {}
          }
        }, 20000);
      };

      ws.onmessage = (evt) => {
        let data;
        try { data = JSON.parse(evt.data); } catch (e) { return; }
        if (!data || typeof data !== 'object') return;
        if (data.type === 'hello') {
          if (Array.isArray(data.messages)) {
            data.messages.forEach(appendMessage);
          }
          handleIncomingVisitor(data.visitor);
        } else if (data.type === 'msg') {
          const added = appendMessage(data.message);
          if (data.visitor) handleIncomingVisitor(data.visitor);
          if (added && data.message && data.message.role === 'admin') {
            if (popup.classList.contains('open')) {
              markRead();
            } else {
              updateBadge(unreadCount + 1);
            }
          }
        } else if (data.type === 'assigned') {
          if (data.message) appendMessage(data.message);
          if (data.visitor) handleIncomingVisitor(data.visitor);
          else if (data.adminName) {
            state.assignedAdminName = data.adminName;
            saveState(state);
            headerStatus.textContent = `由 ${data.adminName} 為您服務`;
          }
        } else if (data.type === 'closed') {
          if (data.message) appendMessage(data.message);
          headerStatus.textContent = '對話已結束，可隨時再留言';
        }
      };

      ws.onclose = () => {
        wsConnected = false;
        stopPing();
        ws = null;
        setConnUI('offline');
        scheduleReconnect();
      };

      ws.onerror = () => {
        try { ws.close(); } catch (e) {}
      };
    };

    const fetchHistoryOnce = async () => {
      if (!state.visitorId) return;
      try {
        const res = await fetch(`${apiBase}/api/chat/history?visitorId=${encodeURIComponent(state.visitorId)}&afterId=0`);
        if (!res.ok) return;
        const data = await res.json();
        if (!data.ok) return;
        if (!data.visitor) {
          // Server DB cleared; keep saved profile fields so user only hits submit once
          state.visitorId = '';
          state.lastMsgId = 0;
          state.assignedAdminName = '';
          saveState(state);
          prefillForm();
          return;
        }
        if (Array.isArray(data.messages)) {
          data.messages.forEach(appendMessage);
        }
        handleIncomingVisitor(data.visitor);
      } catch (e) {}
    };

    const showWaitingNoticeIfNeeded = (visitorObj) => {
      const hasAdmin = Boolean((visitorObj && visitorObj.assignedAdminName) || state.assignedAdminName);
      const status = visitorObj && visitorObj.status;
      if (hasAdmin && status !== 'closed') return;
      if (status === 'active') return;
      const noticeText = '正在等待服務人員回覆\n如您無法等待\n客服人員會在24小時內聯絡您\n也歡迎致電本公司電話03-3624-888';
      setTimeout(() => {
        appendMessage({
          id: `wait-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'system',
          content: noticeText
        });
      }, 220);
    };

    const sendChatMessage = async (text) => {
      const clean = String(text || '').trim();
      if (!clean || !state.visitorId) return;
      if (wsConnected && ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'send', text: clean, page: window.location.href }));
          showWaitingNoticeIfNeeded();
          return;
        } catch (e) {}
      }
      // HTTP fallback if WebSocket is reconnecting
      chatSendBtn.disabled = true;
      try {
        const res = await fetch(`${apiBase}/api/chat/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visitorId: state.visitorId,
            message: clean,
            page: window.location.href
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          if (data.message) appendMessage(data.message);
          if (data.visitor) handleIncomingVisitor(data.visitor);
          showWaitingNoticeIfNeeded(data.visitor);
        }
      } catch (e) {
        appendMessage({
          id: Date.now(),
          role: 'system',
          content: '訊息傳送失敗，請確認網路連線後再試。'
        });
      } finally {
        chatSendBtn.disabled = false;
      }
    };

    fab.addEventListener('click', () => openPanel(true));
    closeBtn.addEventListener('click', closePanel);
    editProfileBtn.addEventListener('click', showFormView);
    backChatBtn.addEventListener('click', showChatView);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && popup.classList.contains('open')) closePanel();
    });

    newMsgBtn.addEventListener('click', () => {
      form.hidden = false;
      successBox.hidden = true;
      prefillForm();
      if (nameInput) nameInput.focus();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        visitorId: state.visitorId || '',
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        phone: phoneInput.value.trim(),
        message: msgInput.value.trim(),
        page: window.location.href,
        timestamp: new Date().toISOString()
      };

      const subj = encodeURIComponent(`LINE客服詢問 - ${payload.name}`);
      const body = encodeURIComponent(
        `姓名：${payload.name}\n電子郵件：${payload.email}\n電話：${payload.phone}\n\n訊息：\n${payload.message}`
      );
      mailtoFallback.href = `mailto:${cfg.fallbackEmail || 'sunrise7797@yahoo.com.tw'}?subject=${subj}&body=${body}`;

      submitBtn.disabled = true;
      submitBtn.textContent = '連線中…';

      const endpoint = cfg.apiEndpoint || `${apiBase}/api/chat/inquiry`;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || 'API error');

        state.visitorId = data.visitorId || state.visitorId;
        state.name = payload.name;
        state.email = payload.email;
        state.phone = payload.phone;
        saveState(state);
        msgInput.value = '';

        if (Array.isArray(data.messages)) {
          data.messages.forEach(appendMessage);
        }
        handleIncomingVisitor(data.visitor);
        showChatView();
        connectWS();
        if (chatInput) setTimeout(() => chatInput.focus(), 60);
      } catch (err) {
        successDesc.textContent = '暫時無法連線至 LINE 客服伺服器，請改用 Email 寄出。';
        mailtoFallback.hidden = false;
        form.hidden = true;
        successBox.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '開始聯絡客服';
      }
    });

    chatComposer.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = '';
      await sendChatMessage(text);
    });

    // Attach photo / camera menu (+ button on left of message input)
    const closeAttachSheet = () => {
      if (attachSheet) attachSheet.hidden = true;
    };
    const isMobileLike = () => {
      return window.innerWidth <= 768 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    };
    if (attachBtn) {
      attachBtn.addEventListener('click', () => {
        if (isMobileLike() && attachSheet) {
          attachSheet.hidden = !attachSheet.hidden;
        } else if (fileAlbum) {
          fileAlbum.value = '';
          fileAlbum.click();
        }
      });
    }
    if (attachBackdrop) attachBackdrop.addEventListener('click', closeAttachSheet);
    if (optCancel) optCancel.addEventListener('click', closeAttachSheet);
    if (optCamera && fileCamera) {
      optCamera.addEventListener('click', () => {
        closeAttachSheet();
        fileCamera.value = '';
        fileCamera.click();
      });
    }
    if (optVideo && fileVideo) {
      optVideo.addEventListener('click', () => {
        closeAttachSheet();
        fileVideo.value = '';
        fileVideo.click();
      });
    }
    if (optAlbum && fileAlbum) {
      optAlbum.addEventListener('click', () => {
        closeAttachSheet();
        fileAlbum.value = '';
        fileAlbum.click();
      });
    }

    const compressImageFile = (file, maxDim = 1280, quality = 0.82) => {
      return new Promise((resolve) => {
        if (!file || !file.type.startsWith('image/') || file.size <= 350 * 1024) {
          resolve(file);
          return;
        }
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve(file);
              const outName = (file.name || 'photo.jpg').replace(/\.[^.]+$/, '') + '.jpg';
              resolve(new File([blob], outName, { type: 'image/jpeg' }));
            },
            'image/jpeg',
            quality
          );
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(file);
        };
        img.src = url;
      });
    };

    const handleImageSelected = async (rawFile) => {
      if (!rawFile || !state.visitorId) return;
      const isImg = rawFile.type.startsWith('image/');
      const isVid = rawFile.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|3gp)$/i.test(rawFile.name || '');
      if (!isImg && !isVid) {
        appendMessage({ id: Date.now(), role: 'system', content: '請選擇圖片（JPG / PNG / WebP）或影片（MP4 / MOV / WebM）。' });
        return;
      }
      if (isVid && rawFile.size > 30 * 1024 * 1024) {
        appendMessage({ id: Date.now(), role: 'system', content: '影片檔案不可超過 30MB，請縮短錄影時間後再上傳。' });
        return;
      }
      if (attachBtn) attachBtn.disabled = true;
      try {
        const file = isImg ? await compressImageFile(rawFile) : rawFile;
        const fd = new FormData();
        fd.append('visitorId', state.visitorId);
        fd.append('file', file, file.name || (isVid ? 'video.mp4' : 'photo.jpg'));
        fd.append('page', window.location.href);
        const res = await fetch(`${apiBase}/api/chat/upload`, { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          if (data.message) appendMessage(data.message);
          else if (data.videoUrl) {
            appendMessage({ id: Date.now(), role: 'customer', videoUrl: data.videoUrl, content: '[影片]' });
          } else if (data.imageUrl || data.url) {
            appendMessage({ id: Date.now(), role: 'customer', imageUrl: data.imageUrl || data.url, content: '[圖片]' });
          }
          if (data.visitor) handleIncomingVisitor(data.visitor);
          showWaitingNoticeIfNeeded(data.visitor);
        } else if (res.status === 404 || res.status === 405 || res.status === 501) {
          appendMessage({
            id: Date.now(),
            role: 'system',
            content: '目前客服伺服器尚未開啟檔案上傳（/api/chat/upload），您可先傳送文字描述或改寄 Email。'
          });
        } else {
          appendMessage({
            id: Date.now(),
            role: 'system',
            content: data.error || '檔案上傳失敗，請稍後再試。'
          });
        }
      } catch (e) {
        appendMessage({
          id: Date.now(),
          role: 'system',
          content: '檔案上傳失敗，請確認網路連線或稍後再試。'
        });
      } finally {
        if (attachBtn) attachBtn.disabled = false;
      }
    };

    if (fileAlbum) {
      fileAlbum.addEventListener('change', () => {
        if (fileAlbum.files && fileAlbum.files[0]) handleImageSelected(fileAlbum.files[0]);
      });
    }
    if (fileCamera) {
      fileCamera.addEventListener('change', () => {
        if (fileCamera.files && fileCamera.files[0]) handleImageSelected(fileCamera.files[0]);
      });
    }
    if (fileVideo) {
      fileVideo.addEventListener('change', () => {
        if (fileVideo.files && fileVideo.files[0]) handleImageSelected(fileVideo.files[0]);
      });
    }

    // Auto-reconnect on network recovery or tab focus
    window.addEventListener('online', () => {
      if (state.visitorId) {
        reconnectAttempt = 0;
        connectWS();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.visitorId && !wsConnected) {
        reconnectAttempt = 0;
        connectWS();
      }
    });

    // Sync when contact.html inline form submits an inquiry
    window.addEventListener('sunrise:chat-sync', (evt) => {
      const detail = (evt && evt.detail) || {};
      if (detail.visitorId) state.visitorId = detail.visitorId;
      if (detail.name) state.name = detail.name;
      if (detail.email) state.email = detail.email;
      if (detail.phone) state.phone = detail.phone;
      saveState(state);
      prefillForm();
      if (Array.isArray(detail.messages)) {
        detail.messages.forEach(appendMessage);
      }
      if (detail.visitor) handleIncomingVisitor(detail.visitor);
      if (state.visitorId) {
        showChatView();
        connectWS();
        if (detail.openPanel) openPanel(false);
      }
    });

    // Initialize returning visitor: auto-fill profile, load offline history, open popup if unread!
    prefillForm();
    if (state.visitorId) {
      fetchHistoryOnce().then(() => {
        if (state.visitorId) connectWS();
      });
    } else {
      setConnUI('offline');
    }
  }
});
