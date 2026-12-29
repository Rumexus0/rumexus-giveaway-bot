(() => {
  const app = document.getElementById('app');
  const gwDialog = document.getElementById('gw-dialog');
  const entriesDialog = document.getElementById('entries-dialog');
  const gwForm = document.getElementById('gw-form');

  const state = {
    status: null,
    auth: { authenticated: false, oauthConfigured: true, user: null },
    guilds: [],
    currentGuild: null,
    giveaways: [],
    templates: [],
    settings: null,
    tab: 'active',
    search: '',
    gwSearch: '',
    sortBy: 'end_time',
    sortDir: 'asc',
    lang: localStorage.getItem('gb_lang') || 'tr',
    heroAnimated: false,
    navAnimated: false,
  };

  const I18N = {
    tr: {
      nav_servers: 'Sunucular',
      nav_giveaways: 'Çekilişler',
      nav_status: 'Durum',
      nav_invite: 'Davet Et',
      nav_templates: 'Çekiliş Şablonları',
      nav_schedules: 'Zamanlanmış',
      nav_settings: 'Ayarlar',
      nav_logs: 'Loglar',
      logs_title: 'İşlem Logları',
      logs_empty: 'Henüz kayıtlı log bulunmuyor.',
      logs_clear: 'Logları Temizle',
      logs_cleared: 'Loglar temizlendi.',
      logs_filter_all: 'Tüm Olaylar',
      th_time: 'Zaman',
      th_event: 'Olay',
      th_detail: 'Detay',
      th_actor: 'Yapan',
      grp_giveaways: 'Çekilişler',
      grp_server: 'Sunucu',
      login_btn: 'Giriş Yap',
      logout_btn: 'Çıkış Yap',
      select_server: 'Sunucu Seç',
      select_server_sub: 'Çekiliş panelini yönetmek istediğiniz sunucuyu seçin:',
      search_server: 'Sunucu ara...',
      refresh: 'Yenile',
      add_bot: 'Botu Ekle',
      members: 'üye',
      active_gws: 'aktif çekiliş',
      create_gw: 'Çekiliş Oluştur',
      create_schedule: 'Zamanlanmış Çekiliş Oluştur',
      search_gw: 'Çekiliş ara...',
      quick_search: 'Ara...',
      tab_active: 'Aktif',
      tab_ended: 'Biten / İptal',
      tab_all: 'Tümü',
      th_prize: 'Ödül',
      th_end: 'Bitiş',
      th_start: 'Başlangıç',
      th_duration: 'Süre',
      th_entries: 'Katılım',
      th_status: 'Durum',
      th_actions: 'İşlemler',
      th_server: 'Sunucu',
      badge_active: 'Aktif',
      badge_ended: 'Bitti',
      badge_cancelled: 'İptal',
      badge_pending: 'Bekliyor',
      badge_launched: 'Başlatıldı',
      empty_gw: 'Şu anda bu görünümde çekiliş bulunmuyor!',
      empty_sched: 'Henüz zamanlanmış çekiliş yok.',
      empty_tpl: 'Henüz çekiliş şablonu oluşturulmadı.',
      empty_all_gw: 'Henüz hiç çekiliş oluşturulmadı.',
      empty_entries: 'Henüz katılımcı yok.',
      new_tpl: 'Yeni Çekiliş Şablonu',
      tpl_name: 'Şablon Adı *',
      tpl_prize: 'Varsayılan Ödül',
      tpl_duration: 'Süre',
      tpl_winners: 'Kazanan Sayısı',
      tpl_desc: 'Açıklama',
      tpl_start_gw: 'Çekiliş Başlat',
      save: 'Kaydet',
      cancel: 'İptal',
      close: 'Kapat',
      settings_title: 'Sunucu Ayarları',
      save_settings: 'Ayarları Kaydet',
      settings_saved: 'Ayarlar kaydedildi!',
      s_creator_t: 'Çekiliş Oluşturucu Rolleri',
      s_creator_d: 'Çekiliş oluşturma, planlama ve reroll yapabilecek rolleri belirleyin (en fazla 5 rol).',
      s_manager_t: 'Çekiliş Yönetici Rolleri',
      s_manager_d: 'Düzenleme, silme ve şablon yönetimi dahil tüm bot yetkilerine sahip roller (en fazla 5 rol).',
      lang_title: 'Dil',
      lang_desc: 'Botun ve panelin bu sunucuda kullanacağı dil.',
      s_public_t: 'Herkese Açık Çekilişler',
      s_public_d: 'Çekilişlerin genel Çekilişler sayfasında listelenmesini sağlar.',
      s_captcha_t: 'Captcha Doğrulaması',
      s_captcha_d: 'Bot ve script katılımını engellemek için tüm çekilişlerde 4 butonlu matematik sorusu sorar.',
      s_tpl_t: 'Varsayılan Çekiliş Şablonu',
      s_tpl_d: 'Yeni oluşturulan çekilişlere otomatik uygulanacak şablonu seçin.',
      s_dm_host_t: 'Çekiliş Sahibine DM',
      s_dm_host_d: 'Çekiliş sona erdiğinde çekiliş sahibine sonuçları özel mesajla bildirir.',
      s_dm_win_t: 'Kazananlara DM',
      s_dm_win_d: 'Çekiliş sona erdiğinde kazananlara özel mesaj gönderir.',
      s_logger_t: 'Log Sistemi (Logger)',
      s_logger_d: 'Çekiliş olaylarını seçili kanala otomatik embed olarak kaydeder.',
      kpi_total: 'Toplam',
      kpi_active: 'Aktif',
      kpi_ended: 'Biten',
      kpi_entries: 'Katılım',
      kpi_status: 'Durum',
      kpi_ping: 'Gecikme (Ping)',
      kpi_uptime: 'Çalışma Süresi',
      kpi_servers: 'Sunucular',
      online: 'Çevrimiçi',
      offline: 'Kapalı',
      all_gw_title: 'Tüm Çekilişler',
      all_gw_sub: 'Botun bulunduğu tüm sunuculardaki son çekilişler',
      status_title: 'Bot Durumu',
      manage: 'Yönet',
      btn_entries: 'Katılımcı',
      btn_edit: 'Düzenle',
      btn_end: 'Bitir',
      btn_reroll: 'Reroll',
      btn_cancel: 'İptal',
      btn_delete: 'Sil',
      btn_remove: 'Çıkar',
      add_role: '+ Rol Ekle',
      no_role: 'Henüz rol seçilmedi',
      roles_selected: 'rol seçili',
      select_opt: 'Seçiniz...',
      select_ch: 'Kanal seçin...',
      live_preview: 'Canlı Discord Önizleme',
      hero_title_1: 'Yeni Nesil Çekilişler',
      hero_title_2: 'Oluşturmaya Hazır Ol',
      hero_desc: 'Rumexus Giveaway ile sunucunda <strong>tamamen özelleştirilebilir çekilişler</strong> başlat, görsel yükle, rolleri ve kazananları tek panelden yönet.',
      hero_trust: 'SQLite altyapılı · Anlık senkronizasyon',
      hero_login: 'Discord ile Giriş Yap',
      hero_invite: 'Botu Davet Et',
      modal_create_title: 'Yeni Çekiliş Oluştur',
      modal_edit_title: 'Çekilişi Düzenle',
      modal_sched_title: 'Zamanlanmış Çekiliş Oluştur',
      modal_submit_create: 'Çekilişi Başlat',
      modal_submit_edit: 'Kaydet',
      modal_submit_sched: 'Zamanla',
    },
    en: {
      nav_servers: 'Servers',
      nav_giveaways: 'Giveaways',
      nav_status: 'Status',
      nav_invite: 'Invite',
      nav_templates: 'Templates',
      nav_schedules: 'Schedules',
      nav_settings: 'Settings',
      nav_logs: 'Logs',
      logs_title: 'Audit Logs',
      logs_empty: 'No log entries recorded yet.',
      logs_clear: 'Clear Logs',
      logs_cleared: 'Logs cleared.',
      logs_filter_all: 'All Events',
      th_time: 'Time',
      th_event: 'Event',
      th_detail: 'Details',
      th_actor: 'Actor',
      grp_giveaways: 'Giveaways',
      grp_server: 'Server',
      login_btn: 'Login',
      logout_btn: 'Logout',
      select_server: 'Select Server',
      select_server_sub: 'Please select the server you want to use the dashboard of:',
      search_server: 'Search a server...',
      refresh: 'Refresh',
      add_bot: 'Add Bot',
      members: 'members',
      active_gws: 'active giveaways',
      create_gw: 'Create Giveaway',
      create_schedule: 'Create Scheduled Giveaway',
      search_gw: 'Search giveaways...',
      quick_search: 'Search...',
      tab_active: 'Active',
      tab_ended: 'Ended / Cancelled',
      tab_all: 'All',
      th_prize: 'Prize',
      th_end: 'Ends in',
      th_start: 'Starts at',
      th_duration: 'Duration',
      th_entries: 'Entries',
      th_status: 'Status',
      th_actions: 'Actions',
      th_server: 'Server',
      badge_active: 'Active',
      badge_ended: 'Ended',
      badge_cancelled: 'Cancelled',
      badge_pending: 'Pending',
      badge_launched: 'Launched',
      empty_gw: 'No giveaways are running currently!',
      empty_sched: 'No scheduled giveaways yet.',
      empty_tpl: 'No giveaway templates yet.',
      empty_all_gw: 'No giveaways created yet.',
      empty_entries: 'No participants yet.',
      new_tpl: 'New Giveaway Template',
      tpl_name: 'Template Name *',
      tpl_prize: 'Default Prize',
      tpl_duration: 'Duration',
      tpl_winners: 'Winners',
      tpl_desc: 'Description',
      tpl_start_gw: 'Start Giveaway',
      save: 'Save',
      cancel: 'Cancel',
      close: 'Close',
      settings_title: 'Server Settings',
      save_settings: 'Save Settings',
      settings_saved: 'Settings saved!',
      s_creator_t: 'Giveaway Creator Roles',
      s_creator_d: 'Set roles that can create, schedule and reroll giveaways. Up to 5 roles may be set.',
      s_manager_t: 'Giveaway Manager Roles',
      s_manager_d: 'Set roles that have all permissions in the bot, including editing and deleting giveaways, schedules, and templates. Up to 5 roles may be set.',
      lang_title: 'Language',
      lang_desc: 'The language the bot and dashboard use in this server.',
      s_public_t: 'Public Giveaways',
      s_public_d: 'Enable to publicly list your giveaways on the Giveaways page.',
      s_captcha_t: 'Require Captcha Completion',
      s_captcha_d: 'Require participants to solve a 4-button math captcha before entering giveaways.',
      s_tpl_t: 'Default Giveaway Template',
      s_tpl_d: 'Select a template to automatically apply to all new giveaways.',
      s_dm_host_t: 'DM Giveaway Host',
      s_dm_host_d: 'Enable to DM the giveaway host when a giveaway they hosted ends.',
      s_dm_win_t: 'DM Giveaway Winners',
      s_dm_win_d: 'Enable to DM the giveaway winners after a giveaway ends.',
      s_logger_t: 'Logger',
      s_logger_d: 'Automatically log giveaway events to the selected channel as embeds.',
      kpi_total: 'Total',
      kpi_active: 'Active',
      kpi_ended: 'Ended',
      kpi_entries: 'Entries',
      kpi_status: 'Status',
      kpi_ping: 'Latency (Ping)',
      kpi_uptime: 'Uptime',
      kpi_servers: 'Servers',
      online: 'Online',
      offline: 'Offline',
      all_gw_title: 'All Giveaways',
      all_gw_sub: 'Recent giveaways across all your servers',
      status_title: 'Bot Status',
      manage: 'Manage',
      btn_entries: 'Entries',
      btn_edit: 'Edit',
      btn_end: 'End',
      btn_reroll: 'Reroll',
      btn_cancel: 'Cancel',
      btn_delete: 'Delete',
      btn_remove: 'Remove',
      add_role: '+ Add Role',
      no_role: 'No roles selected yet',
      roles_selected: 'roles selected',
      select_opt: 'Select...',
      select_ch: 'Select channel...',
      live_preview: 'Live Discord Preview',
      hero_title_1: 'Ready to Create Next',
      hero_title_2: 'Level Giveaways',
      hero_desc: 'With Rumexus Giveaway, you can create <strong>highly customizable giveaways</strong>, upload images, and manage roles and winners from one dashboard.',
      hero_trust: 'Powered by SQLite · Real-time Discord sync',
      hero_login: 'Login with Discord',
      hero_invite: 'Invite Bot',
      modal_create_title: 'Create Giveaway',
      modal_edit_title: 'Edit Giveaway',
      modal_sched_title: 'Schedule Giveaway',
      modal_submit_create: 'Start Giveaway',
      modal_submit_edit: 'Save Changes',
      modal_submit_sched: 'Schedule',
    },
  };

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.tr[key] || key;
  }

  function applyNavLanguage() {
    const map = { servers: 'nav_servers', giveaways: 'nav_giveaways', status: 'nav_status' };
    for (const [navKey, i18nKey] of Object.entries(map)) {
      const el = document.querySelector(`.nav-links a[data-nav="${navKey}"]`);
      if (el) el.textContent = t(i18nKey);
    }
    const inv = document.getElementById('nav-invite');
    if (inv) inv.textContent = t('nav_invite');
  }

  // Fallback light-dismiss for browsers lacking <dialog closedby> (Modern Web Guidance)
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
      dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
    }
  }

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.close)?.close();
    });
  });

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && url !== '/api/me' && url !== '/api/status') {
      state.auth.authenticated = false;
      state.auth.user = null;
      renderProfile();
      renderLogin();
      throw new Error(data.error || 'Oturum gerekli.');
    }
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function formatRelative(ts) {
    const diff = ts - Date.now();
    const abs = Math.abs(diff);
    const mins = Math.round(abs / 60000);
    const hours = Math.round(abs / 3600000);
    const days = Math.round(abs / 86400000);
    let label = '';
    if (abs < 60000) label = 'az sonra';
    else if (mins < 60) label = `${mins} dk`;
    else if (hours < 24) label = `${hours} saat`;
    else label = `${days} gün`;
    if (label === 'az sonra') return diff >= 0 ? 'az sonra' : 'az önce';
    return diff >= 0 ? `${label} kaldı` : `${label} önce`;
  }

  function formatUptime(ms) {
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${d > 0 ? d + 'g ' : ''}${h}s ${m}dk`;
  }

  function initials(name) {
    return (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  }

  function serverIconHtml(guild) {
    if (guild.icon) {
      return `<img class="server-icon" src="${esc(guild.icon)}" alt="" loading="lazy" />`;
    }
    return `<div class="server-icon server-icon-fallback" aria-hidden="true">${esc(initials(guild.name))}</div>`;
  }

  const DISCORD_SVG = `<svg viewBox="0 0 127.14 96.36" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z"/></svg>`;

  function renderProfile() {
    const profile = document.getElementById('nav-profile');
    const user = state.auth.user;
    if (state.auth.authenticated && user) {
      const displayName = user.globalName || user.username;
      const avatarHtml = user.avatar
        ? `<img class="avatar" src="${esc(user.avatar)}" alt="${esc(displayName)}" />`
        : `<span class="avatar avatar-fallback" aria-hidden="true">${esc(initials(displayName))}</span>`;
      profile.innerHTML = `
        <button type="button" class="profile-trigger" id="profile-trigger" aria-expanded="false" aria-haspopup="menu">
          ${avatarHtml}
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <div class="profile-dropdown" id="profile-dropdown" hidden>
          <div class="profile-head">
            <div class="profile-display">${esc(displayName)}</div>
            <div class="profile-handle">@${esc(user.username)}</div>
          </div>
          <div class="profile-sep"></div>
          <a href="#/" class="profile-item" data-menu-close>${t('nav_servers')}</a>
          <a href="#/giveaways" class="profile-item" data-menu-close>${t('nav_giveaways')}</a>
          <a href="#/status" class="profile-item" data-menu-close>${t('nav_status')}</a>
          <div class="profile-sep"></div>
          <button type="button" id="btn-logout" class="profile-item profile-logout">${t('logout_btn')}</button>
        </div>
      `;
      const trigger = document.getElementById('profile-trigger');
      const dropdown = document.getElementById('profile-dropdown');
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = dropdown.hidden;
        dropdown.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
      });
      dropdown.querySelectorAll('[data-menu-close]').forEach((el) => {
        el.addEventListener('click', () => {
          dropdown.hidden = true;
          trigger.setAttribute('aria-expanded', 'false');
        });
      });
      if (!window.__gbProfileOutsideBound) {
        window.__gbProfileOutsideBound = true;
        document.addEventListener('click', (e) => {
          const p = document.getElementById('nav-profile');
          const dd = document.getElementById('profile-dropdown');
          const tr = document.getElementById('profile-trigger');
          if (dd && tr && p && !p.contains(e.target)) {
            dd.hidden = true;
            tr.setAttribute('aria-expanded', 'false');
          }
        });
      }
      document.getElementById('btn-logout').addEventListener('click', async () => {
        await fetch('/auth/logout', { method: 'POST' });
        state.auth.authenticated = false;
        state.auth.user = null;
        renderProfile();
        renderLogin();
        toast('Çıkış yapıldı.', 'info');
      });
    } else {
      profile.innerHTML = `
        <a href="/auth/login" class="btn btn-discord btn-sm">
          ${DISCORD_SVG}
          ${t('login_btn')}
        </a>
      `;
    }
  }

  function renderLogin() {
    app.classList.remove('shell-mode');
    setActiveNav('');
    const params = new URLSearchParams((location.hash.split('?')[1]) || '');
    const errCode = params.get('auth_error');
    const errMap = {
      not_configured: 'Discord OAuth2 yapılandırılmamış: .env dosyasına DISCORD_CLIENT_SECRET ekleyin.',
      invalid_state: 'Oturum doğrulaması başarısız oldu. Lütfen tekrar deneyin.',
      token_failed: 'Discord token alınamadı. Client Secret ve Redirect URI ayarlarını kontrol edin.',
      profile_failed: 'Discord kullanıcı bilgileri alınamadı.',
    };
    const errorMsg = errCode ? (errMap[errCode] || 'Giriş hatası oluştu.') : '';
    const inviteUrl = state.status?.inviteUrl || '#';
    const guildCount = state.status?.guildCount ?? 0;
    const botAvatar = state.status?.botAvatar;
    const botAvatarHtml = botAvatar
      ? `<img class="mock-avatar" src="${esc(botAvatar)}" alt="Giveaway Bot" />`
      : `<span class="mock-avatar mock-avatar-fallback" aria-hidden="true">GB</span>`;

    const shouldAnimate = !state.heroAnimated;
    state.heroAnimated = true;

    app.innerHTML = `
      <section class="hero ${shouldAnimate ? 'hero-animate' : ''}">
        <div class="hero-left">
          <h1 class="hero-title entrance" style="--delay:120ms">
            ${t('hero_title_1')}<br />
            <span class="hero-accent">${t('hero_title_2')}</span>
          </h1>
          <p class="hero-desc entrance" style="--delay:250ms">
            ${t('hero_desc')}
          </p>
          <p class="hero-trust entrance" style="--delay:370ms">
            ${guildCount > 0 ? `${guildCount} ${t('kpi_servers')} · ` : ''}${t('hero_trust')}
          </p>
          ${errorMsg ? `<div class="form-error hero-error entrance" style="--delay:430ms">${esc(errorMsg)}</div>` : ''}
          ${!state.auth.oauthConfigured ? `<div class="form-error hero-error entrance" style="--delay:430ms">OAuth2: <code>DISCORD_CLIENT_SECRET</code> required in <code>.env</code>.</div>` : ''}
          <div class="hero-actions entrance" style="--delay:490ms">
            <a href="/auth/login" class="btn btn-discord btn-lg">
              ${DISCORD_SVG}
              ${t('hero_login')}
            </a>
            <a href="${esc(inviteUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-lg">
              ${t('hero_invite')}
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
            </a>
          </div>
        </div>

        <div class="hero-right" aria-label="Örnek Discord çekiliş mesajı">
          <div class="mock-card entrance-card" style="--delay:320ms">
            <div class="mock-msg">
              ${botAvatarHtml}
              <div class="mock-body">
                <div class="mock-header">
                  <span class="mock-name">Giveaway Bot</span>
                  <span class="mock-app-badge">
                    <svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>
                    APP
                  </span>
                  <span class="mock-time">00:00</span>
                </div>
                <div class="mock-embed">
                  <div class="mock-embed-title">Discord Nitro</div>
                  <div class="mock-embed-text">Katılmak için aşağıdaki butona tıkla!</div>
                  <div class="mock-embed-text">Kazananlar: <strong>1</strong></div>
                  <div class="mock-embed-text">Çekiliş Sahibi: <span class="mock-mention">@Giveaway Bot</span></div>
                  <div class="mock-embed-text">Bitiş: <span class="mock-pill">yarın</span> (Süre)</div>
                  <div class="mock-embed-footer">Bitiş • Yarın saat 00:00</div>
                </div>
                <div class="mock-buttons">
                  <span class="discord-btn discord-btn-primary mock-btn">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/></svg>
                    99
                  </span>
                  <span class="discord-btn discord-btn-secondary mock-btn">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    Katılımcılar
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  async function loadHeaderStatus() {
    try {
      const [status, me] = await Promise.all([
        api('/api/status'),
        api('/api/me'),
      ]);
      state.status = status;
      state.auth = me;
      document.getElementById('nav-invite').href = status.inviteUrl || '#';
      const brandLogo = document.querySelector('.brand-logo');
      if (brandLogo) {
        const avatarSrc = status.botAvatar || '/api/bot-avatar';
        brandLogo.innerHTML = `<img src="${esc(avatarSrc)}" alt="Giveaway Bot" />`;
      }
      applyNavLanguage();
      renderProfile();
    } catch {
      renderProfile();
    }
  }

  function setActiveNav(key) {
    document.querySelectorAll('.nav-links a[data-nav]').forEach((a) => {
      a.classList.toggle('active', a.dataset.nav === key);
    });
  }

  // ─────────── VIEW: SELECT SERVER (Giveaway Boat style) ───────────
  async function renderServers() {
    app.classList.remove('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state">Sunucular yükleniyor...</div>`;
    try {
      const data = await api('/api/guilds');
      state.guilds = data.guilds || [];
      drawServersList();
    } catch (err) {
      app.innerHTML = `<div class="empty-state">Sunucular alınamadı: ${esc(err.message)}</div>`;
    }
  }

  function drawServersList() {
    const q = state.search.trim().toLowerCase();
    const filtered = state.guilds.filter((g) => !q || g.name.toLowerCase().includes(q));

    app.innerHTML = `
      <h1 class="page-title">${t('select_server')}</h1>
      <p class="page-subtitle">${t('select_server_sub')}</p>
      <div class="toolbar">
        <div class="search-wrap">
          <input id="server-search" type="search" placeholder="${t('search_server')}" value="${esc(state.search)}" aria-label="${t('search_server')}" />
          <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        </div>
        <button id="refresh-servers" type="button" class="btn btn-primary">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>
          ${t('refresh')}
        </button>
      </div>
      <div class="server-list">
        ${filtered.length === 0
          ? `<div class="empty-state">${state.lang === 'en' ? 'No servers found.' : 'Sunucu bulunamadı.'}</div>`
          : filtered.map((g) => `
            <div class="server-card">
              <div class="server-left">
                ${serverIconHtml(g)}
                <div class="server-info">
                  <div class="server-name">${esc(g.name)}</div>
                  ${g.hasBot ? `<div class="server-meta">${g.memberCount} ${t('members')} · ${g.activeGiveaways} ${t('active_gws')}</div>` : ''}
                </div>
              </div>
              ${g.hasBot
                ? `<a class="btn btn-primary" href="#/dashboard/${esc(g.id)}">Dashboard</a>`
                : `<a class="btn btn-add-bot" href="${esc(g.inviteUrl)}" target="_blank" rel="noopener noreferrer">${t('add_bot')}</a>`
              }
            </div>
          `).join('')}
      </div>
    `;

    const input = document.getElementById('server-search');
    input.addEventListener('input', (e) => {
      state.search = e.target.value;
      const pos = e.target.selectionStart;
      drawServersList();
      const next = document.getElementById('server-search');
      next.focus();
      next.setSelectionRange(pos, pos);
    });
    document.getElementById('refresh-servers').addEventListener('click', () => {
      renderServers();
      toast('Sunucu listesi yenilendi.', 'success');
    });
  }

  // ─────────── VIEW: GUILD APP SHELL (Giveaways / Templates / Settings) ───────────
  async function loadGuildContext(guildId) {
    const [guild, gwData, tplData, setData] = await Promise.all([
      api(`/api/guilds/${guildId}`),
      api(`/api/guilds/${guildId}/giveaways`),
      api(`/api/guilds/${guildId}/templates`),
      api(`/api/guilds/${guildId}/settings`),
    ]);
    state.currentGuild = guild;
    state.giveaways = gwData.giveaways || [];
    state.templates = tplData.templates || [];
    state.settings = setData.settings;
    if (setData.settings?.language) {
      state.lang = setData.settings.language === 'en' ? 'en' : 'tr';
      localStorage.setItem('gb_lang', state.lang);
      applyNavLanguage();
    }
    return gwData.stats || guild.stats;
  }

  function shellWrapper(section, bodyHtml) {
    const g = state.currentGuild;
    const gid = esc(g.id);
    return `
      <div class="app-shell">
        <aside class="sidebar" aria-label="Sunucu Menüsü">
          <a href="#/" class="guild-switcher" title="Sunucu değiştir">
            ${serverIconHtml(g)}
            <span class="guild-switcher-name">${esc(g.name)}</span>
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m7 15 5 5 5-5M7 9l5-5 5 5"/></svg>
          </a>
          <div class="sidebar-search">
            <input id="sidebar-quick-search" type="search" placeholder="Ara..." aria-label="Hızlı arama" />
            <kbd>Ctrl K</kbd>
          </div>
          <nav class="sidebar-nav">
            <div class="nav-group-label">${t('grp_giveaways')}</div>
            <a href="#/dashboard/${gid}" class="sidebar-link ${section === 'giveaways' ? 'active' : ''}">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/></svg>
              ${t('nav_giveaways')}
            </a>
            <a href="#/dashboard/${gid}/schedules" class="sidebar-link ${section === 'schedules' ? 'active' : ''}">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
              ${t('nav_schedules')}
            </a>
            <a href="#/dashboard/${gid}/templates" class="sidebar-link ${section === 'templates' ? 'active' : ''}">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>
              ${t('nav_templates')}
            </a>
            <div class="nav-group-label">${t('grp_server')}</div>
            <a href="#/dashboard/${gid}/settings" class="sidebar-link ${section === 'settings' ? 'active' : ''}">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
              ${t('nav_settings')}
            </a>
            <a href="#/dashboard/${gid}/logs" class="sidebar-link ${section === 'logs' ? 'active' : ''}">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>
              ${t('nav_logs')}
            </a>
            <a href="#/status" class="sidebar-link">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
              ${t('nav_status')}
            </a>
          </nav>
        </aside>
        <section class="shell-main">${bodyHtml}</section>
      </div>
    `;
  }

  function bindSidebarSearch() {
    const qs = document.getElementById('sidebar-quick-search');
    if (!qs) return;
    qs.addEventListener('input', (e) => {
      state.gwSearch = e.target.value;
      const tbl = document.getElementById('gw-table-search');
      if (tbl) { tbl.value = state.gwSearch; drawGuildGiveawaysTable(); }
    });
  }

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      const qs = document.getElementById('sidebar-quick-search');
      if (qs) { e.preventDefault(); qs.focus(); }
    }
  });

  async function renderGuildDashboard(guildId) {
    app.classList.add('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state" style="margin:32px">Sunucu paneli yükleniyor...</div>`;
    try {
      const stats = await loadGuildContext(guildId);
      drawGuildDashboard(stats);
    } catch (err) {
      app.classList.remove('shell-mode');
      app.innerHTML = `<div class="empty-state">Hata: ${esc(err.message)} <br><br><a class="btn btn-secondary" href="#/">Geri Dön</a></div>`;
    }
  }

  function drawGuildGiveawaysTable() {
    const tbody = document.getElementById('gw-table-body');
    if (!tbody) return;
    const q = state.gwSearch.trim().toLowerCase();
    const list = state.giveaways
      .filter((gw) => {
        if (state.tab === 'active' && (gw.ended || gw.cancelled)) return false;
        if (state.tab === 'ended' && !gw.ended && !gw.cancelled) return false;
        if (q && !gw.prize.toLowerCase().includes(q) && !String(gw.channelName || '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const dir = state.sortDir === 'asc' ? 1 : -1;
        if (state.sortBy === 'prize') return a.prize.localeCompare(b.prize, 'tr') * dir;
        return (a.end_time - b.end_time) * dir;
      });

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-empty">${t('empty_gw')}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map((g, i) => {
      const badge = g.cancelled
        ? `<span class="badge badge-cancelled">${t('badge_cancelled')}</span>`
        : g.ended
          ? `<span class="badge badge-ended">${t('badge_ended')}</span>`
          : `<span class="badge badge-active">${t('badge_active')}</span>`;
      return `
        <tr>
          <td class="mono">${i + 1}</td>
          <td>
            <div><strong>${esc(g.prize)}</strong></div>
            <div class="server-meta">#${esc(g.channelName)} · ${g.winner_count} ${state.lang === 'en' ? 'winners' : 'kazanan'}</div>
          </td>
          <td>${esc(formatRelative(g.end_time))}</td>
          <td class="mono">${g.entryCount}</td>
          <td>${badge}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="entries" data-id="${g.id}">${t('btn_entries')}</button>
              ${!g.ended ? `<button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${g.id}">${t('btn_edit')}</button>` : ''}
              ${!g.ended ? `<button type="button" class="btn btn-success btn-sm" data-action="end" data-id="${g.id}">${t('btn_end')}</button>` : ''}
              ${g.ended && !g.cancelled ? `<button type="button" class="btn btn-primary btn-sm" data-action="reroll" data-id="${g.id}">${t('btn_reroll')}</button>` : ''}
              ${!g.ended ? `<button type="button" class="btn btn-danger btn-sm" data-action="cancel" data-id="${g.id}">${t('btn_cancel')}</button>` : ''}
              <button type="button" class="btn btn-ghost btn-sm" data-action="delete" data-id="${g.id}">${t('btn_delete')}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => handleGiveawayAction(btn.dataset.action, Number(btn.dataset.id)));
    });
  }

  function drawGuildDashboard(stats) {
    const body = `
      <div class="shell-toolbar">
        <h1>${t('nav_giveaways')}</h1>
        <div class="shell-toolbar-right">
          <input id="gw-table-search" type="search" placeholder="${t('search_gw')}" value="${esc(state.gwSearch)}" aria-label="${t('search_gw')}" />
          <button id="btn-create-gw" type="button" class="btn btn-primary">${t('create_gw')}</button>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">${t('kpi_total')}</div><div class="stat-value">${stats.total}</div></div>
        <div class="stat-card"><div class="stat-label">${t('kpi_active')}</div><div class="stat-value green">${stats.active}</div></div>
        <div class="stat-card"><div class="stat-label">${t('kpi_ended')}</div><div class="stat-value blue">${stats.ended}</div></div>
        <div class="stat-card"><div class="stat-label">${t('kpi_entries')}</div><div class="stat-value amber">${stats.totalEntries}</div></div>
      </div>

      <div class="tabs" role="tablist">
        <button type="button" class="tab ${state.tab === 'active' ? 'active' : ''}" data-tab="active">${t('tab_active')} (${state.giveaways.filter((x) => !x.ended && !x.cancelled).length})</button>
        <button type="button" class="tab ${state.tab === 'ended' ? 'active' : ''}" data-tab="ended">${t('tab_ended')} (${state.giveaways.filter((x) => x.ended || x.cancelled).length})</button>
        <button type="button" class="tab ${state.tab === 'all' ? 'active' : ''}" data-tab="all">${t('tab_all')} (${state.giveaways.length})</button>
      </div>

      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>No.</th>
              <th><button type="button" class="sort-btn" data-sort="prize">${t('th_prize')} ↕</button></th>
              <th><button type="button" class="sort-btn" data-sort="end_time">${t('th_end')} ↕</button></th>
              <th>${t('th_entries')}</th>
              <th>${t('th_status')}</th>
              <th>${t('th_actions')}</th>
            </tr>
          </thead>
          <tbody id="gw-table-body"></tbody>
        </table>
      </div>
    `;

    app.innerHTML = shellWrapper('giveaways', body);
    bindSidebarSearch();
    drawGuildGiveawaysTable();

    document.getElementById('btn-create-gw').addEventListener('click', () => {
      const defId = state.settings?.default_template_enabled ? state.settings.default_template_id : null;
      const tpl = defId ? state.templates.find((t) => t.id === defId) : null;
      openGiveawayModal(null, tpl || null);
    });
    document.getElementById('gw-table-search').addEventListener('input', (e) => {
      state.gwSearch = e.target.value;
      drawGuildGiveawaysTable();
    });
    app.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        drawGuildDashboard(stats);
      });
    });
    app.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.sort;
        if (state.sortBy === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortBy = key; state.sortDir = 'asc'; }
        drawGuildGiveawaysTable();
      });
    });
  }

  // ─────────── VIEW: SCHEDULED GIVEAWAYS ───────────
  async function renderGuildSchedules(guildId) {
    app.classList.add('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state" style="margin:32px">Zamanlanmış çekilişler yükleniyor...</div>`;
    try {
      await loadGuildContext(guildId);
      const schData = await api(`/api/guilds/${guildId}/schedules`);
      const schedules = schData.schedules || [];

      const body = `
        <div class="shell-toolbar">
          <h1>${t('nav_schedules')}</h1>
          <button id="btn-create-schedule" type="button" class="btn btn-primary">${t('create_schedule')}</button>
        </div>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>No.</th><th>${t('th_prize')}</th><th>${t('th_start')}</th><th>${t('th_duration')}</th><th>${t('th_status')}</th><th>${t('th_actions')}</th></tr>
            </thead>
            <tbody>
              ${schedules.length === 0
                ? `<tr><td colspan="6" class="table-empty">${t('empty_sched')}</td></tr>`
                : schedules.map((sc, i) => {
                    const st = sc.status === 'launched'
                      ? `<span class="badge badge-active">${t('badge_launched')}</span>`
                      : `<span class="badge badge-ended">${t('badge_pending')}</span>`;
                    const durHours = Math.round((sc.duration_ms / 3600000) * 10) / 10;
                    const durText = sc.duration_ms < 3600000
                      ? `${Math.round(sc.duration_ms / 60000)} ${state.lang === 'en' ? 'min' : 'dk'}`
                      : `${durHours} ${state.lang === 'en' ? 'h' : 'saat'}`;
                    return `
                      <tr>
                        <td class="mono">${i + 1}</td>
                        <td><strong>${esc(sc.prize)}</strong></td>
                        <td>${esc(new Date(sc.start_at).toLocaleString(state.lang === 'en' ? 'en-US' : 'tr-TR'))}</td>
                        <td class="mono">${esc(durText)}</td>
                        <td>${st}</td>
                        <td><button type="button" class="btn btn-danger btn-sm" data-del-sc="${sc.id}">${t('btn_delete')}</button></td>
                      </tr>
                    `;
                  }).join('')}
            </tbody>
          </table>
        </div>
      `;

      app.innerHTML = shellWrapper('schedules', body);
      bindSidebarSearch();

      document.getElementById('btn-create-schedule').addEventListener('click', () => {
        const defId = state.settings?.default_template_enabled ? state.settings.default_template_id : null;
        const tpl = defId ? state.templates.find((x) => x.id === defId) : null;
        openGiveawayModal(null, tpl || null, true);
      });

      app.querySelectorAll('[data-del-sc]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/guilds/${guildId}/schedules/${btn.dataset.delSc}`, { method: 'DELETE' });
          toast('Zamanlama silindi.', 'success');
          renderGuildSchedules(guildId);
        });
      });
    } catch (err) {
      app.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  // ─────────── VIEW: TEMPLATES ───────────
  async function renderGuildTemplates(guildId) {
    app.classList.add('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state" style="margin:32px">Şablonlar yükleniyor...</div>`;
    try {
      await loadGuildContext(guildId);
      const body = `
        <div class="shell-toolbar">
          <h1>${t('nav_templates')}</h1>
          <button id="btn-new-tpl" type="button" class="btn btn-primary">${t('new_tpl')}</button>
        </div>
        <div id="tpl-form-wrap" class="gw-card" hidden style="margin-bottom:18px">
          <div class="field-row">
            <label class="field"><span>${t('tpl_name')}</span><input id="tpl-name" placeholder="Nitro" /></label>
            <label class="field"><span>${t('tpl_prize')}</span><input id="tpl-prize" placeholder="Discord Nitro" /></label>
          </div>
          <div class="field-row">
            <label class="field"><span>${t('tpl_duration')}</span><input id="tpl-duration" value="1d" /></label>
            <label class="field"><span>${t('tpl_winners')}</span><input id="tpl-winners" type="number" min="1" max="50" value="1" /></label>
          </div>
          <label class="field"><span>${t('tpl_desc')}</span><input id="tpl-desc" placeholder="..." /></label>
          <div class="row-actions">
            <button id="tpl-save-btn" type="button" class="btn btn-primary btn-sm">${t('save')}</button>
            <button id="tpl-cancel-btn" type="button" class="btn btn-secondary btn-sm">${t('cancel')}</button>
          </div>
        </div>
        <div class="templates-grid">
          ${state.templates.length === 0
            ? `<div class="empty-state" style="grid-column:1/-1">${t('empty_tpl')}</div>`
            : state.templates.map((tItem) => `
              <div class="template-card">
                <h3>${esc(tItem.name)}</h3>
                <div class="server-meta">${esc(tItem.prize || '-')} · ${esc(tItem.duration || '1h')} · ${tItem.winner_count} ${state.lang === 'en' ? 'winners' : 'kazanan'}</div>
                <div class="row-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-use-tpl="${tItem.id}">${t('tpl_start_gw')}</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-tpl="${tItem.id}">${t('btn_delete')}</button>
                </div>
              </div>
            `).join('')}
        </div>
      `;
      app.innerHTML = shellWrapper('templates', body);
      bindSidebarSearch();

      document.getElementById('btn-new-tpl').addEventListener('click', () => {
        document.getElementById('tpl-form-wrap').hidden = false;
      });
      document.getElementById('tpl-cancel-btn').addEventListener('click', () => {
        document.getElementById('tpl-form-wrap').hidden = true;
      });
      document.getElementById('tpl-save-btn').addEventListener('click', async () => {
        try {
          await api(`/api/guilds/${guildId}/templates`, {
            method: 'POST',
            body: JSON.stringify({
              name: document.getElementById('tpl-name').value.trim(),
              prize: document.getElementById('tpl-prize').value.trim(),
              duration: document.getElementById('tpl-duration').value.trim() || '1h',
              winner_count: Number(document.getElementById('tpl-winners').value) || 1,
              description: document.getElementById('tpl-desc').value.trim(),
            }),
          });
          toast('Şablon kaydedildi!', 'success');
          renderGuildTemplates(guildId);
        } catch (err) { toast(err.message, 'error'); }
      });
      app.querySelectorAll('[data-use-tpl]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const tpl = state.templates.find((x) => x.id === Number(btn.dataset.useTpl));
          if (tpl) openGiveawayModal(null, tpl);
        });
      });
      app.querySelectorAll('[data-del-tpl]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await api(`/api/guilds/${guildId}/templates/${btn.dataset.delTpl}`, { method: 'DELETE' });
          toast('Şablon silindi.', 'success');
          renderGuildTemplates(guildId);
        });
      });
    } catch (err) {
      app.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  // ─────────── VIEW: SERVER SETTINGS (Screenshot 2) ───────────
  async function renderGuildSettings(guildId) {
    app.classList.add('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state" style="margin:32px">Ayarlar yükleniyor...</div>`;
    try {
      await loadGuildContext(guildId);
      const s = state.settings;
      const roles = state.currentGuild.roles || [];
      const channels = state.currentGuild.channels || [];

      const chOpts = channels.map((c) =>
        `<option value="${esc(c.id)}" ${s.logger_channel_id === c.id ? 'selected' : ''}>#${esc(c.name)}</option>`
      ).join('');
      const tplOpts = state.templates.map((t) =>
        `<option value="${t.id}" ${s.default_template_id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`
      ).join('');

      const pickedCreator = new Set(s.creator_role_ids || []);
      const pickedManager = new Set(s.manager_role_ids || []);

      function rolePickerHtml(prefix) {
        return `
          <div class="role-picker" id="picker-${prefix}">
            <div class="role-picker-top">
              <span id="picker-count-${prefix}">0 / 5 rol seçili</span>
              <button type="button" class="btn btn-secondary btn-sm" id="picker-toggle-${prefix}">+ Rol Ekle</button>
            </div>
            <div class="role-chips" id="picker-chips-${prefix}"></div>
            <div class="role-picker-dropdown" id="picker-drop-${prefix}" hidden>
              <input type="search" class="role-picker-search" id="picker-search-${prefix}" placeholder="Rol ara..." aria-label="Rol ara" />
              <div class="role-picker-list" id="picker-list-${prefix}"></div>
            </div>
          </div>
        `;
      }

      const body = `
        <div class="shell-toolbar">
          <h1>${t('settings_title')}</h1>
          <button id="btn-save-settings" type="button" class="btn btn-primary">${t('save_settings')}</button>
        </div>
        <div class="settings-grid">
          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_creator_t')}</h2>
                <p class="setting-desc">${t('s_creator_d')}</p>
              </div>
              <label class="switch"><input id="set-creator-en" type="checkbox" ${s.creator_roles_enabled ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
            <div class="setting-control" id="wrap-creator" ${s.creator_roles_enabled ? '' : 'hidden'}>
              ${rolePickerHtml('creator')}
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_manager_t')}</h2>
                <p class="setting-desc">${t('s_manager_d')}</p>
              </div>
              <label class="switch"><input id="set-manager-en" type="checkbox" ${s.manager_roles_enabled ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
            <div class="setting-control" id="wrap-manager" ${s.manager_roles_enabled ? '' : 'hidden'}>
              ${rolePickerHtml('manager')}
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('lang_title')}</h2>
                <p class="setting-desc">${t('lang_desc')}</p>
              </div>
            </div>
            <div class="setting-control">
              <select id="set-language">
                <option value="tr" ${s.language === 'tr' ? 'selected' : ''}>Türkçe</option>
                <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
              </select>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_public_t')}</h2>
                <p class="setting-desc">${t('s_public_d')}</p>
              </div>
              <label class="switch"><input id="set-public" type="checkbox" ${s.public_giveaways ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_captcha_t')}</h2>
                <p class="setting-desc">${t('s_captcha_d')}</p>
              </div>
              <label class="switch"><input id="set-captcha" type="checkbox" ${s.require_captcha ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_tpl_t')}</h2>
                <p class="setting-desc">${t('s_tpl_d')}</p>
              </div>
              <label class="switch"><input id="set-tpl-en" type="checkbox" ${s.default_template_enabled ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
            <div class="setting-control" id="wrap-tpl" ${s.default_template_enabled ? '' : 'hidden'}>
              <select id="set-tpl-id"><option value="">${t('select_opt')}</option>${tplOpts}</select>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_dm_host_t')}</h2>
                <p class="setting-desc">${t('s_dm_host_d')}</p>
              </div>
              <label class="switch"><input id="set-dm-host" type="checkbox" ${s.dm_host ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_dm_win_t')}</h2>
                <p class="setting-desc">${t('s_dm_win_d')}</p>
              </div>
              <label class="switch"><input id="set-dm-winners" type="checkbox" ${s.dm_winners ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          </div>

          <div class="setting-item">
            <div class="setting-head">
              <div>
                <h2 class="setting-title">${t('s_logger_t')}</h2>
                <p class="setting-desc">${t('s_logger_d')}</p>
              </div>
              <label class="switch"><input id="set-logger-en" type="checkbox" ${s.logger_enabled ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
            <div class="setting-control" id="wrap-logger" ${s.logger_enabled ? '' : 'hidden'}>
              <select id="set-logger-ch"><option value="">${t('select_ch')}</option>${chOpts}</select>
            </div>
          </div>
        </div>
      `;

      app.innerHTML = shellWrapper('settings', body);
      bindSidebarSearch();

      function mountRolePicker(prefix, selectedSet) {
        const countEl = document.getElementById(`picker-count-${prefix}`);
        const chipsEl = document.getElementById(`picker-chips-${prefix}`);
        const dropEl = document.getElementById(`picker-drop-${prefix}`);
        const searchEl = document.getElementById(`picker-search-${prefix}`);
        const listEl = document.getElementById(`picker-list-${prefix}`);
        const toggleBtn = document.getElementById(`picker-toggle-${prefix}`);

        function dotColor(hex) {
          return hex && hex !== '#000000' ? hex : '#99aab5';
        }

        function renderChips() {
          countEl.textContent = `${selectedSet.size} / 5 ${t('roles_selected')}`;
          if (selectedSet.size === 0) {
            chipsEl.innerHTML = `<span class="role-empty">${t('no_role')}</span>`;
            return;
          }
          chipsEl.innerHTML = [...selectedSet].map((id) => {
            const role = roles.find((r) => r.id === id);
            const name = role ? role.name : id;
            const col = dotColor(role?.color);
            return `
              <span class="role-chip">
                <span class="role-dot" style="background:${esc(col)}"></span>
                <span>${esc(name)}</span>
                <button type="button" class="role-chip-remove" data-rm="${esc(id)}" aria-label="${esc(name)} rolünü kaldır">×</button>
              </span>
            `;
          }).join('');
          chipsEl.querySelectorAll('[data-rm]').forEach((b) => {
            b.addEventListener('click', () => {
              selectedSet.delete(b.dataset.rm);
              renderChips();
              renderList();
            });
          });
        }

        function renderList() {
          const q = (searchEl.value || '').trim().toLowerCase();
          const filtered = roles.filter((r) => !q || r.name.toLowerCase().includes(q));
          listEl.innerHTML = filtered.length === 0
            ? `<div class="role-empty" style="padding:8px">Rol bulunamadı</div>`
            : filtered.map((r) => {
                const isSel = selectedSet.has(r.id);
                const disabled = !isSel && selectedSet.size >= 5;
                return `
                  <button type="button" class="role-option ${isSel ? 'selected' : ''}" data-pick="${esc(r.id)}" ${disabled ? 'disabled' : ''}>
                    <span class="role-dot" style="background:${esc(dotColor(r.color))}"></span>
                    <span style="flex:1">${esc(r.name)}</span>
                    ${isSel ? '<span>✓</span>' : ''}
                  </button>
                `;
              }).join('');
          listEl.querySelectorAll('[data-pick]').forEach((b) => {
            b.addEventListener('click', () => {
              const id = b.dataset.pick;
              if (selectedSet.has(id)) selectedSet.delete(id);
              else if (selectedSet.size < 5) selectedSet.add(id);
              renderChips();
              renderList();
            });
          });
        }

        toggleBtn.addEventListener('click', () => {
          dropEl.hidden = !dropEl.hidden;
          if (!dropEl.hidden) searchEl.focus();
        });
        searchEl.addEventListener('input', renderList);
        renderChips();
        renderList();
      }

      mountRolePicker('creator', pickedCreator);
      mountRolePicker('manager', pickedManager);

      const toggleWrap = (chkId, wrapId) => {
        document.getElementById(chkId).addEventListener('change', (e) => {
          document.getElementById(wrapId).hidden = !e.target.checked;
        });
      };
      toggleWrap('set-creator-en', 'wrap-creator');
      toggleWrap('set-manager-en', 'wrap-manager');
      toggleWrap('set-tpl-en', 'wrap-tpl');
      toggleWrap('set-logger-en', 'wrap-logger');

      document.getElementById('btn-save-settings').addEventListener('click', async () => {
        try {
          const saved = await api(`/api/guilds/${guildId}/settings`, {
            method: 'PUT',
            body: JSON.stringify({
              creator_roles_enabled: document.getElementById('set-creator-en').checked,
              creator_role_ids: [...pickedCreator].slice(0, 5),
              manager_roles_enabled: document.getElementById('set-manager-en').checked,
              manager_role_ids: [...pickedManager].slice(0, 5),
              language: document.getElementById('set-language').value,
              public_giveaways: document.getElementById('set-public').checked,
              require_captcha: document.getElementById('set-captcha').checked,
              default_template_enabled: document.getElementById('set-tpl-en').checked,
              default_template_id: document.getElementById('set-tpl-id').value || null,
              dm_host: document.getElementById('set-dm-host').checked,
              dm_winners: document.getElementById('set-dm-winners').checked,
              logger_enabled: document.getElementById('set-logger-en').checked,
              logger_channel_id: document.getElementById('set-logger-ch').value || null,
            }),
          });
          state.settings = saved.settings;
          state.lang = saved.settings.language === 'en' ? 'en' : 'tr';
          localStorage.setItem('gb_lang', state.lang);
          applyNavLanguage();
          toast(t('settings_saved'), 'success');
          renderGuildSettings(guildId);
        } catch (err) { toast(err.message, 'error'); }
      });
    } catch (err) {
      app.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  // ─────────── VIEW: AUDIT LOGS ───────────
  async function renderGuildLogs(guildId, filterType = 'all') {
    app.classList.add('shell-mode');
    setActiveNav('servers');
    app.innerHTML = `<div class="loading-state" style="margin:32px">${state.lang === 'en' ? 'Loading logs...' : 'Loglar yükleniyor...'}</div>`;
    try {
      await loadGuildContext(guildId);
      const data = await api(`/api/guilds/${guildId}/logs?type=${encodeURIComponent(filterType)}&limit=100`);
      const logs = data.logs || [];

      const badgeClass = (tp) => {
        if (tp === 'end' || tp === 'create') return 'badge-active';
        if (tp === 'delete' || tp === 'cancel') return 'badge-cancelled';
        return 'badge-ended';
      };

      const rawLogId = state.settings?.logger_channel_id ? String(state.settings.logger_channel_id) : '';
      const hasLogInList = (state.currentGuild.channels || []).some((c) => String(c.id) === rawLogId);
      const chOpts = (rawLogId && !hasLogInList
        ? `<option value="${esc(rawLogId)}" selected>#${esc(rawLogId)}</option>`
        : '') + (state.currentGuild.channels || []).map((c) =>
        `<option value="${esc(c.id)}" ${rawLogId === String(c.id) ? 'selected' : ''}>#${esc(c.name)}</option>`
      ).join('');

      const body = `
        <div class="shell-toolbar">
          <h1>${t('logs_title')}</h1>
          <div class="shell-toolbar-right">
            <select id="logs-filter" style="height:40px;background:#1c1e24;border:1px solid #2e313a;border-radius:8px;padding:0 12px;color:var(--text);">
              <option value="all" ${filterType === 'all' ? 'selected' : ''}>${t('logs_filter_all')}</option>
              <option value="create" ${filterType === 'create' ? 'selected' : ''}>create</option>
              <option value="edit" ${filterType === 'edit' ? 'selected' : ''}>edit</option>
              <option value="end" ${filterType === 'end' ? 'selected' : ''}>end</option>
              <option value="reroll" ${filterType === 'reroll' ? 'selected' : ''}>reroll</option>
              <option value="cancel" ${filterType === 'cancel' ? 'selected' : ''}>cancel</option>
              <option value="delete" ${filterType === 'delete' ? 'selected' : ''}>delete</option>
              <option value="entry_remove" ${filterType === 'entry_remove' ? 'selected' : ''}>entry_remove</option>
              <option value="schedule" ${filterType === 'schedule' ? 'selected' : ''}>schedule</option>
              <option value="template" ${filterType === 'template' ? 'selected' : ''}>template</option>
              <option value="settings" ${filterType === 'settings' ? 'selected' : ''}>settings</option>
            </select>
            <button id="btn-refresh-logs" type="button" class="btn btn-secondary">${t('refresh')}</button>
            <button id="btn-clear-logs" type="button" class="btn btn-danger">${t('logs_clear')}</button>
          </div>
        </div>
        <div class="gw-card" style="margin-bottom:18px;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <label class="switch"><input id="logs-ch-enabled" type="checkbox" ${state.settings?.logger_enabled ? 'checked' : ''} /><span class="slider"></span></label>
            <strong>${state.lang === 'en' ? 'Discord Log Channel:' : 'Discord Log Kanalı:'}</strong>
            <select id="logs-ch-select" style="height:38px;min-width:210px;background:#1a1c22;border:1px solid #32353f;border-radius:8px;padding:0 12px;color:var(--text);">
              <option value="">${t('select_ch')}</option>
              ${chOpts}
            </select>
          </div>
          <button id="btn-save-log-ch" type="button" class="btn btn-primary btn-sm">${t('save')}</button>
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>${t('th_time')}</th><th>${t('th_event')}</th><th>${t('th_detail')}</th><th>${t('th_actor')}</th></tr>
            </thead>
            <tbody>
              ${logs.length === 0
                ? `<tr><td colspan="4" class="table-empty">${t('logs_empty')}</td></tr>`
                : logs.map((l) => `
                  <tr>
                    <td class="mono" style="white-space:nowrap">${esc(new Date(l.created_at).toLocaleString(state.lang === 'en' ? 'en-US' : 'tr-TR'))}</td>
                    <td><span class="badge ${badgeClass(l.event_type)}">${esc(l.event_type)}</span></td>
                    <td>
                      <div><strong>${esc(l.title)}</strong></div>
                      <div class="server-meta">${esc(String(l.description || '').replace(/\*\*/g, '').replace(/\n/g, ' · '))}</div>
                    </td>
                    <td class="mono">${esc(l.actor_name || l.actor_id || '-')}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      `;

      app.innerHTML = shellWrapper('logs', body);
      bindSidebarSearch();

      document.getElementById('logs-filter').addEventListener('change', (e) => {
        renderGuildLogs(guildId, e.target.value);
      });
      document.getElementById('btn-refresh-logs').addEventListener('click', () => {
        renderGuildLogs(guildId, filterType);
      });
      document.getElementById('btn-save-log-ch').addEventListener('click', async () => {
        try {
          const nextSettings = {
            ...state.settings,
            logger_enabled: document.getElementById('logs-ch-enabled').checked,
            logger_channel_id: document.getElementById('logs-ch-select').value || null,
          };
          const saved = await api(`/api/guilds/${guildId}/settings`, {
            method: 'PUT',
            body: JSON.stringify(nextSettings),
          });
          state.settings = saved.settings;
          toast(state.lang === 'en' ? 'Log channel saved!' : 'Log kanalı kaydedildi!', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });
      document.getElementById('btn-clear-logs').addEventListener('click', async () => {
        if (!confirm(state.lang === 'en' ? 'Clear all logs for this server?' : 'Bu sunucunun tüm logları silinsin mi?')) return;
        await api(`/api/guilds/${guildId}/logs`, { method: 'DELETE' });
        toast(t('logs_cleared'), 'success');
        renderGuildLogs(guildId, 'all');
      });
    } catch (err) {
      app.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  // ─────────── VIEW: ALL GIVEAWAYS ───────────
  async function renderAllGiveaways() {
    app.classList.remove('shell-mode');
    setActiveNav('giveaways');
    app.innerHTML = `<div class="loading-state">Tüm çekilişler yükleniyor...</div>`;
    try {
      const data = await api('/api/giveaways');
      const list = data.giveaways || [];
      app.innerHTML = `
        <h1 class="page-title">${t('all_gw_title')}</h1>
        <p class="page-subtitle">${t('all_gw_sub')} (${list.length})</p>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>No.</th><th>${t('th_server')}</th><th>${t('th_prize')}</th><th>${t('th_end')}</th><th>${t('th_entries')}</th><th>${t('th_actions')}</th></tr></thead>
            <tbody>
              ${list.length === 0
                ? `<tr><td colspan="6" class="table-empty">${t('empty_all_gw')}</td></tr>`
                : list.map((g, i) => `
                  <tr>
                    <td class="mono">${i + 1}</td>
                    <td>${esc(g.guildName)}</td>
                    <td><strong>${esc(g.prize)}</strong></td>
                    <td>${esc(formatRelative(g.end_time))}</td>
                    <td class="mono">${g.entryCount}</td>
                    <td><a class="btn btn-primary btn-sm" href="#/dashboard/${esc(g.guild_id)}">${t('manage')}</a></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      app.innerHTML = `<div class="empty-state">Hata: ${esc(err.message)}</div>`;
    }
  }

  // ─────────── VIEW: STATUS ───────────
  async function renderStatus() {
    app.classList.remove('shell-mode');
    setActiveNav('status');
    app.innerHTML = `<div class="loading-state">Durum yükleniyor...</div>`;
    try {
      const s = await api('/api/status');
      app.innerHTML = `
        <h1 class="page-title">${t('status_title')}</h1>
        <p class="page-subtitle">${esc(s.botTag)} · Prefix: <span class="mono">${esc(s.prefix)}</span> · Node ${esc(s.nodeVersion)}</p>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-label">${t('kpi_status')}</div><div class="stat-value ${s.online ? 'green' : ''}">${s.online ? t('online') : t('offline')}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_ping')}</div><div class="stat-value blue">${s.ping} ms</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_uptime')}</div><div class="stat-value">${esc(formatUptime(s.uptime))}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_servers')}</div><div class="stat-value">${s.guildCount}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_active')}</div><div class="stat-value green">${s.activeGiveaways}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_ended')}</div><div class="stat-value">${s.endedGiveaways}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_total')}</div><div class="stat-value">${s.totalGiveaways}</div></div>
          <div class="stat-card"><div class="stat-label">${t('kpi_entries')}</div><div class="stat-value amber">${s.totalEntries}</div></div>
        </div>
      `;
    } catch (err) {
      app.innerHTML = `<div class="empty-state">Durum alınamadı: ${esc(err.message)}</div>`;
    }
  }

  // ─────────── GIVEAWAY MODAL & LIVE PREVIEW ───────────
  function fillSelectOptions(el, items, includeEmpty, prefix = '') {
    el.innerHTML = (includeEmpty ? `<option value="">Yok</option>` : '') +
      items.map((item) => `<option value="${esc(item.id)}">${esc(prefix + item.name)}</option>`).join('');
  }

  function updatePreview() {
    const prize = document.getElementById('gw-prize').value.trim() || 'Discord Nitro';
    const winners = document.getElementById('gw-winners').value || '1';
    const desc = document.getElementById('gw-description').value.trim();
    const dur = document.getElementById('gw-duration').value.trim() || '1h';
    const color = document.getElementById('gw-color').value || '#5865F2';
    const reqRoleSelect = document.getElementById('gw-req-role');
    const reqRoleName = reqRoleSelect.value ? reqRoleSelect.selectedOptions[0]?.textContent : '';
    const serverAge = Number(document.getElementById('gw-server-age').value) || 0;
    const accountAge = Number(document.getElementById('gw-account-age').value) || 0;
    const image = document.getElementById('gw-image').value.trim();
    const thumb = document.getElementById('gw-thumbnail').value.trim();

    document.getElementById('preview-embed').style.borderLeftColor = /^#[0-9a-f]{6}$/i.test(color) ? color : '#5865F2';
    document.getElementById('prev-title').textContent = prize;
    const reqLines = [
      reqRoleName ? `Şu role sahip olmalı: ${reqRoleName}` : '',
      serverAge > 0 ? `Sunucuda en az ${serverAge} gün` : '',
      accountAge > 0 ? `Hesap yaşı en az ${accountAge} gün` : '',
    ].filter(Boolean);
    const lines = [
      desc ? `${desc}\n` : '',
      'Katılmak için 🎉 butonuna tıkla!',
      `Kazananlar: ${winners}`,
      `Çekiliş Sahibi: @${state.auth.user?.username || state.status?.botTag || 'Bot'}`,
      `Süre: ${dur}`,
      reqLines.length ? `\n${reqLines.join('\n')}` : '',
    ].filter(Boolean);
    document.getElementById('prev-desc').textContent = lines.join('\n');

    const imgSlot = document.getElementById('prev-image-slot');
    const thumbSlot = document.getElementById('prev-thumb-slot');
    if (/^(https?:\/\/|\/api\/uploads\/)/i.test(image)) {
      imgSlot.innerHTML = `<img class="discord-embed-image" src="${esc(image)}" alt="" />`;
    } else {
      imgSlot.innerHTML = '';
    }
    if (/^(https?:\/\/|\/api\/uploads\/)/i.test(thumb)) {
      thumbSlot.innerHTML = `<img class="discord-embed-thumb" src="${esc(thumb)}" alt="" />`;
    } else {
      thumbSlot.innerHTML = '';
    }
  }

  function openGiveawayModal(gw, tpl = null, isSchedule = false) {
    const guild = state.currentGuild;
    if (!guild) return;

    fillSelectOptions(document.getElementById('gw-channel'), guild.channels, false, '#');
    fillSelectOptions(document.getElementById('gw-req-role'), guild.roles, true, '@');
    fillSelectOptions(document.getElementById('gw-bypass-role'), guild.roles, true, '@');
    fillSelectOptions(document.getElementById('gw-bonus-role'), guild.roles, true, '@');
    fillSelectOptions(document.getElementById('gw-winners-role'), guild.roles, true, '@');
    fillSelectOptions(document.getElementById('gw-blacklist-role'), guild.roles, true, '@');

    const prefillEl = document.getElementById('gw-prefill-template');
    prefillEl.innerHTML = `<option value="">Şablon seçilmedi</option>` +
      (state.templates || []).map((t) => `<option value="${t.id}" ${tpl?.id === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
    document.getElementById('prefill-field').hidden = Boolean(gw);

    const errBox = document.getElementById('gw-form-error');
    errBox.hidden = true;

    const isEdit = Boolean(gw);
    const src = gw || tpl;
    document.getElementById('gw-edit-id').value = isEdit ? String(gw.id) : '';
    document.getElementById('gw-schedule-mode').value = isSchedule ? '1' : '';
    document.getElementById('schedule-start-field').hidden = !isSchedule;
    document.getElementById('end-mode-toggle').hidden = !isSchedule;
    document.getElementById('gw-start-time').value = '';
    document.getElementById('gw-start-duration').value = '';
    // Always reset end mode to duration when opening normal giveaway modal
    endMode = 'duration';
    document.getElementById('mode-duration')?.classList.add('active');
    document.getElementById('mode-datetime')?.classList.remove('active');
    document.getElementById('wrap-duration-mode').hidden = false;
    document.getElementById('wrap-datetime-mode').hidden = true;
    document.getElementById('gw-dialog-title').textContent = isSchedule
      ? t('modal_sched_title')
      : isEdit ? t('modal_edit_title') : t('modal_create_title');
    document.getElementById('gw-submit-btn').textContent = isSchedule
      ? t('modal_submit_sched')
      : isEdit ? t('modal_submit_edit') : t('modal_submit_create');
    document.getElementById('channel-field').hidden = isEdit;
    document.getElementById('create-msg-field').hidden = isEdit;
    document.getElementById('duration-label').textContent = isEdit ? 'Yeni Süre (boşsa değişmez)' : 'Süre *';
    document.getElementById('gw-duration').required = !isEdit;

    document.getElementById('gw-prize').value = src?.prize || '';
    document.getElementById('gw-winners').value = src?.winner_count || 1;
    document.getElementById('gw-duration').value = isEdit ? '' : (tpl?.duration || '1h');
    document.getElementById('gw-description').value = src?.description || '';
    document.getElementById('gw-image').value = src?.image_url || '';
    document.getElementById('gw-thumbnail').value = src?.thumbnail_url || '';
    document.getElementById('gw-color').value = src?.color || '#5865F2';
    document.getElementById('gw-color-picker').value = /^#[0-9a-f]{6}$/i.test(src?.color || '') ? src.color : '#5865f2';
    document.getElementById('gw-end-color').value = src?.end_color || '#2B2D31';
    document.getElementById('gw-end-color-picker').value = /^#[0-9a-f]{6}$/i.test(src?.end_color || '') ? src.end_color : '#2b2d31';
    document.getElementById('gw-req-role').value = src?.required_role_id || '';
    document.getElementById('gw-bypass-role').value = src?.bypass_role_id || '';
    document.getElementById('gw-bonus-role').value = src?.bonus_role_id || '';
    document.getElementById('gw-bonus-entries').value = src?.bonus_entries || 2;
    document.getElementById('gw-server-age').value = src?.required_server_age_days || 0;
    document.getElementById('gw-account-age').value = src?.required_account_age_days || 0;
    document.getElementById('gw-host-id').value = gw?.host_id || state.auth.user?.id || '';
    document.getElementById('gw-winners-role').value = src?.winners_role_id || '';
    document.getElementById('gw-blacklist-role').value = src?.blacklist_role_id || '';
    document.getElementById('gw-role-remove-dur').value = '';
    document.getElementById('gw-min-participants').value = gw?.min_participants || 0;
    document.getElementById('gw-max-participants').value = gw?.max_participants || 0;
    document.getElementById('gw-secret-code').value = gw?.secret_code || '';
    document.getElementById('gw-custom-emoji').value = gw?.custom_emoji || '';
    document.getElementById('gw-drop-mode').checked = Boolean(gw?.drop_mode);
    document.getElementById('gw-captcha').checked = Boolean(gw?.require_captcha);
    document.getElementById('gw-persist-entries').checked = Boolean(gw?.persist_entries);
    document.getElementById('gw-create-thread').checked = Boolean(gw?.create_winner_thread);
    document.getElementById('wrap-thread-opts').hidden = !gw?.create_winner_thread;
    document.getElementById('gw-thread-type').value = gw?.winner_thread_type || 'private';
    document.getElementById('gw-thread-msg').value = gw?.winner_thread_message || '';
    document.getElementById('gw-entry-confirm').value = gw?.entry_confirm_message || '';
    document.getElementById('gw-entry-deny').value = gw?.entry_deny_message || '';
    document.getElementById('gw-entry-remove').value = gw?.entry_remove_message || '';
    document.getElementById('gw-create-msg').value = tpl?.create_message || '';
    document.getElementById('gw-dm-msg').value = src?.winners_dm_message || '';

    updatePreview();
    gwDialog.showModal();
  }

  gwForm.addEventListener('input', updatePreview);
  document.getElementById('gw-color-picker').addEventListener('input', (e) => {
    document.getElementById('gw-color').value = e.target.value.toUpperCase();
    updatePreview();
  });
  document.getElementById('gw-end-color-picker').addEventListener('input', (e) => {
    document.getElementById('gw-end-color').value = e.target.value.toUpperCase();
  });

  document.getElementById('gw-create-thread').addEventListener('change', (e) => {
    document.getElementById('wrap-thread-opts').hidden = !e.target.checked;
  });

  document.getElementById('gw-prefill-template').addEventListener('change', (e) => {
    const id = Number(e.target.value);
    if (!id) return;
    const tpl = state.templates.find((t) => t.id === id);
    if (!tpl) return;
    document.getElementById('gw-prize').value = tpl.prize || '';
    document.getElementById('gw-winners').value = tpl.winner_count || 1;
    document.getElementById('gw-duration').value = tpl.duration || '1h';
    document.getElementById('gw-description').value = tpl.description || '';
    updatePreview();
  });

  let startMode = 'dt';
  const btnStartDt = document.getElementById('start-mode-dt');
  const btnStartDur = document.getElementById('start-mode-dur');
  btnStartDt.addEventListener('click', () => {
    startMode = 'dt';
    btnStartDt.classList.add('active');
    btnStartDur.classList.remove('active');
    document.getElementById('gw-start-time').hidden = false;
    document.getElementById('gw-start-duration').hidden = true;
  });
  btnStartDur.addEventListener('click', () => {
    startMode = 'dur';
    btnStartDur.classList.add('active');
    btnStartDt.classList.remove('active');
    document.getElementById('gw-start-time').hidden = true;
    document.getElementById('gw-start-duration').hidden = false;
  });

  let endMode = 'duration';
  const btnModeDur = document.getElementById('mode-duration');
  const btnModeDt = document.getElementById('mode-datetime');
  btnModeDur.addEventListener('click', () => {
    endMode = 'duration';
    btnModeDur.classList.add('active');
    btnModeDt.classList.remove('active');
    document.getElementById('wrap-duration-mode').hidden = false;
    document.getElementById('wrap-datetime-mode').hidden = true;
  });
  btnModeDt.addEventListener('click', () => {
    endMode = 'datetime';
    btnModeDt.classList.add('active');
    btnModeDur.classList.remove('active');
    document.getElementById('wrap-duration-mode').hidden = true;
    document.getElementById('wrap-datetime-mode').hidden = false;
  });

  document.querySelectorAll('[data-duration]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.getElementById('gw-duration').value = chip.dataset.duration;
      updatePreview();
    });
  });

  // File Explorer upload buttons for Image & Thumbnail
  document.querySelectorAll('[data-upload-target]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = btn.dataset.uploadTarget;
      document.querySelector(`[data-file-for="${targetId}"]`)?.click();
    });
  });

  document.querySelectorAll('[data-file-for]').forEach((fileInput) => {
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        toast('Görsel en fazla 8 MB olabilir.', 'error');
        fileInput.value = '';
        return;
      }
      const targetInput = document.getElementById(fileInput.dataset.fileFor);
      const btn = document.querySelector(`[data-upload-target="${fileInput.dataset.fileFor}"]`);
      const prevText = btn ? btn.textContent : '';
      if (btn) btn.disabled = true;

      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Dosya okunamadı.'));
          reader.readAsDataURL(file);
        });
        const uploaded = await api('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, dataUrl }),
        });
        targetInput.value = uploaded.url;
        updatePreview();
        toast('Görsel yüklendi!', 'success');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btn) { btn.disabled = false; if (prevText.trim()) btn.lastChild.textContent = ` ${prevText.trim()}`; }
        fileInput.value = '';
      }
    });
  });

  gwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('gw-form-error');
    const submitBtn = document.getElementById('gw-submit-btn');
    errBox.hidden = true;
    submitBtn.disabled = true;

    const editId = document.getElementById('gw-edit-id').value;
    const endTimeVal = endMode === 'datetime' && document.getElementById('gw-endtime').value
      ? new Date(document.getElementById('gw-endtime').value).getTime()
      : undefined;
    const payload = {
      channelId: document.getElementById('gw-channel').value,
      prize: document.getElementById('gw-prize').value.trim(),
      winnerCount: Number(document.getElementById('gw-winners').value),
      duration: endMode === 'duration' ? document.getElementById('gw-duration').value.trim() : undefined,
      endTime: endTimeVal,
      description: document.getElementById('gw-description').value.trim(),
      imageUrl: document.getElementById('gw-image').value.trim(),
      thumbnailUrl: document.getElementById('gw-thumbnail').value.trim(),
      color: document.getElementById('gw-color').value.trim(),
      endColor: document.getElementById('gw-end-color').value.trim(),
      requiredRoleId: document.getElementById('gw-req-role').value || null,
      bypassRoleId: document.getElementById('gw-bypass-role').value || null,
      bonusRoleId: document.getElementById('gw-bonus-role').value || null,
      bonusEntries: Number(document.getElementById('gw-bonus-entries').value) || 2,
      requiredServerAgeDays: Number(document.getElementById('gw-server-age').value) || 0,
      requiredAccountAgeDays: Number(document.getElementById('gw-account-age').value) || 0,
      hostId: document.getElementById('gw-host-id').value.trim() || undefined,
      winnersRoleId: document.getElementById('gw-winners-role').value || null,
      blacklistRoleId: document.getElementById('gw-blacklist-role').value || null,
      winnerRoleRemoveDuration: document.getElementById('gw-role-remove-dur').value.trim() || null,
      minParticipants: Number(document.getElementById('gw-min-participants').value) || 0,
      maxParticipants: Number(document.getElementById('gw-max-participants').value) || 0,
      secretCode: document.getElementById('gw-secret-code').value.trim() || null,
      customEmoji: document.getElementById('gw-custom-emoji').value.trim() || null,
      dropMode: document.getElementById('gw-drop-mode').checked,
      requireCaptcha: document.getElementById('gw-captcha').checked,
      persistEntries: document.getElementById('gw-persist-entries').checked,
      createWinnerThread: document.getElementById('gw-create-thread').checked,
      winnerThreadType: document.getElementById('gw-thread-type').value,
      winnerThreadMessage: document.getElementById('gw-thread-msg').value.trim() || null,
      entryConfirmMessage: document.getElementById('gw-entry-confirm').value.trim() || null,
      entryDenyMessage: document.getElementById('gw-entry-deny').value.trim() || null,
      entryRemoveMessage: document.getElementById('gw-entry-remove').value.trim() || null,
      createMessage: document.getElementById('gw-create-msg').value.trim(),
      winnersDmMessage: document.getElementById('gw-dm-msg').value.trim(),
    };

    try {
      const guildId = state.currentGuild.id;
      const isSchedule = document.getElementById('gw-schedule-mode').value === '1';
      if (isSchedule) {
        const schedPayload = {
          ...payload,
          startTime: startMode === 'dt' && document.getElementById('gw-start-time').value
            ? new Date(document.getElementById('gw-start-time').value).getTime()
            : undefined,
          startDuration: startMode === 'dur' ? document.getElementById('gw-start-duration').value.trim() : undefined,
          endDuration: payload.duration,
        };
        await api(`/api/guilds/${guildId}/schedules`, { method: 'POST', body: JSON.stringify(schedPayload) });
        toast('Çekiliş zamanlandı!', 'success');
        gwDialog.close();
        await renderGuildSchedules(guildId);
      } else if (editId) {
        if (!payload.duration) delete payload.duration;
        await api(`/api/guilds/${guildId}/giveaways/${editId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        toast('Çekiliş güncellendi.', 'success');
        gwDialog.close();
        await renderGuildDashboard(guildId);
      } else {
        await api(`/api/guilds/${guildId}/giveaways`, { method: 'POST', body: JSON.stringify(payload) });
        toast('Çekiliş başlatıldı!', 'success');
        gwDialog.close();
        await renderGuildDashboard(guildId);
      }
    } catch (err) {
      errBox.textContent = err.message;
      errBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  // ─────────── GIVEAWAY ACTIONS ───────────
  async function handleGiveawayAction(action, id) {
    const guildId = state.currentGuild.id;
    const gw = state.giveaways.find((x) => x.id === id);
    if (!gw) return;

    if (action === 'edit') return openGiveawayModal(gw);
    if (action === 'entries') return openEntriesModal(guildId, gw);

    if (action === 'end' && !confirm(`"${gw.prize}" çekilişini şimdi bitirmek istiyor musunuz?`)) return;
    if (action === 'cancel' && !confirm(`"${gw.prize}" çekilişini iptal etmek istiyor musunuz?`)) return;
    if (action === 'delete' && !confirm(`"${gw.prize}" çekilişini kalıcı olarak silmek istiyor musunuz?`)) return;

    try {
      if (action === 'end') {
        await api(`/api/guilds/${guildId}/giveaways/${id}/end`, { method: 'POST' });
        toast('Çekiliş bitirildi.', 'success');
      } else if (action === 'reroll') {
        await api(`/api/guilds/${guildId}/giveaways/${id}/reroll`, { method: 'POST', body: '{}' });
        toast('Yeni kazanan seçildi!', 'success');
      } else if (action === 'cancel') {
        await api(`/api/guilds/${guildId}/giveaways/${id}/cancel`, { method: 'POST' });
        toast('Çekiliş iptal edildi.', 'success');
      } else if (action === 'delete') {
        await api(`/api/guilds/${guildId}/giveaways/${id}`, { method: 'DELETE' });
        toast('Çekiliş silindi.', 'success');
      }
      await renderGuildDashboard(guildId);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function openEntriesModal(guildId, gw) {
    document.getElementById('entries-dialog-title').textContent = `Katılımcılar — ${gw.prize}`;
    const body = document.getElementById('entries-body');
    body.innerHTML = `<div class="loading-state">Yükleniyor...</div>`;
    entriesDialog.showModal();
    try {
      const data = await api(`/api/guilds/${guildId}/giveaways/${gw.id}/entries`);
      const entries = data.entries || [];
      if (entries.length === 0) {
        body.innerHTML = `<div class="empty-state">Henüz katılımcı yok.</div>`;
        return;
      }
      body.innerHTML = entries.map((e) => `
        <div class="entry-row">
          <div class="entry-user">
            ${e.avatar ? `<img class="entry-avatar" src="${esc(e.avatar)}" alt="" />` : `<div class="entry-avatar"></div>`}
            <div>
              <div><strong>${esc(e.username)}</strong></div>
              <div class="server-meta mono">${esc(e.userId)} · ${e.entries} hak</div>
            </div>
          </div>
          <button type="button" class="btn btn-danger btn-sm" data-remove-user="${esc(e.userId)}">Çıkar</button>
        </div>
      `).join('');
      body.querySelectorAll('[data-remove-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/api/guilds/${guildId}/giveaways/${gw.id}/entries/${btn.dataset.removeUser}`, { method: 'DELETE' });
            toast('Katılımcı çıkarıldı.', 'success');
            await openEntriesModal(guildId, gw);
            await renderGuildDashboard(guildId);
          } catch (err) {
            toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      body.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  // ─────────── ROUTER ───────────
  function route() {
    const hash = (location.hash || '#/').split('?')[0];
    if (hash === '#/status') return renderStatus();
    if (!state.auth.authenticated) return renderLogin();
    const schMatch = hash.match(/^#\/dashboard\/(\d+)\/schedules$/);
    if (schMatch) return renderGuildSchedules(schMatch[1]);
    const tplMatch = hash.match(/^#\/dashboard\/(\d+)\/templates$/);
    if (tplMatch) return renderGuildTemplates(tplMatch[1]);
    const logsMatch = hash.match(/^#\/dashboard\/(\d+)\/logs$/);
    if (logsMatch) return renderGuildLogs(logsMatch[1]);
    const setMatch = hash.match(/^#\/dashboard\/(\d+)\/settings$/);
    if (setMatch) return renderGuildSettings(setMatch[1]);
    const dashMatch = hash.match(/^#\/dashboard\/(\d+)$/);
    if (dashMatch) return renderGuildDashboard(dashMatch[1]);
    if (hash === '#/giveaways') return renderAllGiveaways();
    return renderServers();
  }

  window.addEventListener('hashchange', route);
  if (!state.navAnimated) {
    state.navAnimated = true;
    const navbar = document.querySelector('.navbar');
    navbar?.classList.add('entrance-nav');
    setTimeout(() => navbar?.classList.remove('entrance-nav'), 1100);
  }
  loadHeaderStatus().then(route);
})();
