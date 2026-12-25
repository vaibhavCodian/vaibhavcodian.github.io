/* Vaibhav Shukla — Minimalist Monochrome Portfolio & Journal Runtime
 * Includes:
 *  - Persistent Dark/Light Monochrome Theme
 *  - Randomized Ambient Soundscape Engine (auto-rotates track on refresh)
 *  - Ctrl+K / Cmd+K Command Palette
 *  - Active Navigation Scroll-Spy
 *  - Interactive Architecture Blueprint Switcher
 *  - Blog Reading Telemetry & Copy Actions
 */
(function () {
  'use strict';

  var THEME_KEY = 'vs-theme';
  var LAST_TRACK_KEY = 'vs-last-track-idx';
  var MUTE_KEY = 'vs-audio-muted';
  var TARGET_VOLUME = 0.18;
  var root = document.documentElement;

  // Determine relative asset prefix for both / and /blog/*
  var isBlog = /\/blog(\/|$)/.test(window.location.pathname);
  var prefix = isBlog ? '../' : './';

  var TRACKS = [
    { id: 'alpha', title: 'Alpha', src: prefix + 'assets/Alpha.mp3' },
    { id: 'obsidian', title: 'Obsidian', src: prefix + 'assets/audio/02-obsidian-pad.wav' },
    { id: 'telemetry', title: 'Pulse', src: prefix + 'assets/audio/03-monochrome-pulse.wav' },
    { id: 'deployment', title: 'Night Rain', src: prefix + 'assets/audio/04-pune-rain-synth.wav' }
  ];

  // 1. Theme Management
  function getPreferredTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}
    return 'dark';
  }

  function applyTheme(theme) {
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
      btn.setAttribute('title', theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
      var sun = btn.querySelector('.icon-sun');
      var moon = btn.querySelector('.icon-moon');
      if (sun && moon) {
        sun.style.display = theme === 'light' ? 'none' : 'block';
        moon.style.display = theme === 'light' ? 'block' : 'none';
      }
    });
  }

  applyTheme(getPreferredTheme());

  // 2. Randomized Ambient Soundscape Engine
  function pickRandomTrackIndex(excludeIdx) {
    if (TRACKS.length <= 1) return 0;
    var candidates = [];
    for (var i = 0; i < TRACKS.length; i++) {
      if (i !== excludeIdx) candidates.push(i);
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function initAudioEngine() {
    var lastIdx = -1;
    var explicitlyMuted = false;
    try {
      var raw = sessionStorage.getItem(LAST_TRACK_KEY);
      if (raw !== null && !isNaN(parseInt(raw, 10))) lastIdx = parseInt(raw, 10);
      // Always attempt default playback on homepage load/refresh; carry mute only on subpages
      explicitlyMuted = isBlog && sessionStorage.getItem(MUTE_KEY) === 'true';
    } catch (e) {}

    var currentIdx = pickRandomTrackIndex(lastIdx);
    try {
      sessionStorage.setItem(LAST_TRACK_KEY, String(currentIdx));
      if (!isBlog) sessionStorage.setItem(MUTE_KEY, 'false');
    } catch (e) {}

    var audio = new Audio(TRACKS[currentIdx].src);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;

    var fadeTimer = null;
    var gestureListenersAttached = false;
    var GESTURE_EVENTS = ['click', 'pointerdown', 'keydown', 'touchstart'];

    function fadeVolume(target, durationMs, onDone) {
      if (fadeTimer) clearInterval(fadeTimer);
      var steps = 16;
      var start = audio.volume;
      var step = 0;
      fadeTimer = setInterval(function () {
        step++;
        var next = start + (target - start) * (step / steps);
        audio.volume = Math.max(0, Math.min(1, next));
        if (step >= steps) {
          clearInterval(fadeTimer);
          fadeTimer = null;
          if (onDone) onDone();
        }
      }, Math.max(15, Math.floor(durationMs / steps)));
    }

    // Build compact single-line 32px micro-popup (controls always visible on touch & desktop)
    var hud = document.createElement('div');
    hud.className = 'audio-hud';
    hud.setAttribute('role', 'region');
    hud.setAttribute('aria-label', 'Ambient audio control');
    hud.innerHTML =
      '<button type="button" class="audio-hud__toggle" data-audio-toggle aria-label="Play or pause ambient music" title="Play / Pause (M)">' +
        '<span class="audio-hud__glyph" data-audio-glyph aria-hidden="true">&#9654;</span>' +
        '<span class="eq-bars" aria-hidden="true"><span class="eq-bar"></span><span class="eq-bar"></span><span class="eq-bar"></span></span>' +
        '<span class="audio-hud__track" data-audio-track></span>' +
      '</button>' +
      '<span class="audio-hud__extras">' +
        '<button type="button" class="audio-hud__icon" data-audio-next aria-label="Next random track" title="Next track (N)">&#8635;</button>' +
        '<button type="button" class="audio-hud__icon audio-hud__close" data-audio-close aria-label="Stop and hide audio" title="Stop &amp; hide">&times;</button>' +
      '</span>';
    document.body.appendChild(hud);

    function detachGestureUnlock() {
      if (!gestureListenersAttached) return;
      gestureListenersAttached = false;
      GESTURE_EVENTS.forEach(function (evt) {
        window.removeEventListener(evt, unlockOnGesture);
      });
    }

    function unlockOnGesture() {
      if (!explicitlyMuted && audio.paused) {
        playWithFade();
      } else {
        detachGestureUnlock();
      }
    }

    function attachGestureUnlock() {
      if (gestureListenersAttached) return;
      gestureListenersAttached = true;
      GESTURE_EVENTS.forEach(function (evt) {
        window.addEventListener(evt, unlockOnGesture, { passive: true });
      });
    }

    function syncAudioUI(hintText) {
      var playing = !audio.paused;
      var label = hintText || TRACKS[currentIdx].title;
      hud.classList.toggle('is-playing', playing);
      var trackEl = hud.querySelector('[data-audio-track]');
      var glyphEl = hud.querySelector('[data-audio-glyph]');
      if (trackEl) trackEl.textContent = label;
      if (glyphEl) glyphEl.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
      document.querySelectorAll('[data-audio-toggle]').forEach(function (btn) {
        btn.classList.toggle('is-playing', playing);
        btn.setAttribute('aria-pressed', String(playing));
        btn.setAttribute('title', playing ? 'Pause ' + TRACKS[currentIdx].title + ' (M)' : 'Play ' + TRACKS[currentIdx].title + ' (M)');
      });
    }

    function showHud() {
      hud.classList.remove('is-hidden');
    }

    function playWithFade() {
      showHud();
      var p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          detachGestureUnlock();
          explicitlyMuted = false;
          try { sessionStorage.setItem(MUTE_KEY, 'false'); } catch (e) {}
          fadeVolume(TARGET_VOLUME, 900);
          syncAudioUI();
        }).catch(function () {
          // Cold autoplay blocked by browser policy: unlock instantly on first user interaction
          attachGestureUnlock();
          syncAudioUI('Tap · Play');
        });
      }
    }

    function pauseWithFade() {
      explicitlyMuted = true;
      detachGestureUnlock();
      try { sessionStorage.setItem(MUTE_KEY, 'true'); } catch (e) {}
      fadeVolume(0, 260, function () {
        audio.pause();
        syncAudioUI();
      });
    }

    function stopAndHide() {
      explicitlyMuted = true;
      detachGestureUnlock();
      if (fadeTimer) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }
      audio.pause();
      audio.volume = 0;
      try { sessionStorage.setItem(MUTE_KEY, 'true'); } catch (e) {}
      syncAudioUI();
      hud.classList.add('is-hidden');
    }

    function toggleAudio() {
      showHud();
      if (audio.paused) {
        playWithFade();
      } else {
        pauseWithFade();
      }
    }

    function nextTrack() {
      var wasPaused = audio.paused && explicitlyMuted;
      currentIdx = pickRandomTrackIndex(currentIdx);
      try { sessionStorage.setItem(LAST_TRACK_KEY, String(currentIdx)); } catch (e) {}
      audio.src = TRACKS[currentIdx].src;
      audio.load();
      audio.volume = 0;
      showHud();
      if (!wasPaused) {
        playWithFade();
      } else {
        syncAudioUI();
      }
    }

    hud.querySelector('[data-audio-toggle]').addEventListener('click', function (e) {
      e.stopPropagation();
      toggleAudio();
    });
    hud.querySelector('[data-audio-next]').addEventListener('click', function (e) {
      e.stopPropagation();
      nextTrack();
    });
    hud.querySelector('[data-audio-close]').addEventListener('click', function (e) {
      e.stopPropagation();
      stopAndHide();
    });

    // Initial state
    syncAudioUI();
    if (!explicitlyMuted) {
      playWithFade();
    }

    return { toggle: toggleAudio, next: nextTrack, show: showHud };
  }

  // Native <dialog> tap-to-expand lightbox for article SVG diagrams
  function initDiagramModal() {
    var figures = document.querySelectorAll('.diagram-figure');
    if (!figures.length) return;

    var dialog = document.createElement('dialog');
    dialog.className = 'diagram-modal';
    dialog.setAttribute('aria-label', 'Expanded architecture diagram');
    dialog.innerHTML =
      '<div class="diagram-modal__bar">' +
        '<span>Diagram View &middot; Scroll to pan</span>' +
        '<button type="button" class="diagram-modal__close" data-diagram-close>&times; Close</button>' +
      '</div>' +
      '<div class="diagram-modal__body" data-diagram-body></div>';
    document.body.appendChild(dialog);

    var bodyEl = dialog.querySelector('[data-diagram-body]');
    dialog.querySelector('[data-diagram-close]').addEventListener('click', function () {
      dialog.close();
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });

    function openFigure(fig) {
      var svg = fig.querySelector('svg');
      if (!svg || typeof dialog.showModal !== 'function') return;
      bodyEl.innerHTML = '';
      bodyEl.appendChild(svg.cloneNode(true));
      var cap = fig.querySelector('figcaption');
      if (cap) {
        var p = document.createElement('p');
        p.className = 'diagram-modal__caption';
        p.textContent = cap.textContent;
        bodyEl.appendChild(p);
      }
      dialog.showModal();
    }

    figures.forEach(function (fig) {
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', 'Expand diagram');
      if (!fig.querySelector('.diagram-zoom-hint')) {
        var hint = document.createElement('span');
        hint.className = 'diagram-zoom-hint';
        hint.innerHTML = 'Tap to expand &#10530;';
        var cap = fig.querySelector('figcaption');
        fig.insertBefore(hint, cap || null);
      }
      fig.addEventListener('click', function () { openFigure(fig); });
      fig.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openFigure(fig);
        }
      });
    });
  }

  // 3. Keyboard-First Command Palette (Ctrl+K / Cmd+K)
  function initCommandPalette(audioApi) {
    var commands = [
      { label: 'Go to Overview / Home', hint: 'Nav', action: function () { window.location.href = prefix; } },
      { label: 'Jump to Capabilities', hint: 'Section', action: function () { window.location.href = prefix + '#capabilities'; } },
      { label: 'Jump to Experience', hint: 'Section', action: function () { window.location.href = prefix + '#experience'; } },
      { label: 'Jump to Featured Systems & Blueprints', hint: 'Section', action: function () { window.location.href = prefix + '#systems'; } },
      { label: 'Open Engineering Journal (Blog)', hint: 'Blog', action: function () { window.location.href = prefix + 'blog/'; } },
      { label: 'Read Essay 01: Quiet Pitch of Production', hint: 'Article', action: function () { window.location.href = prefix + 'blog/anatomy-of-a-forward-deployed-cloud-engineer.html'; } },
      { label: 'Read Essay 02: Zero-Split-Brain Cloud DR', hint: 'Article', action: function () { window.location.href = prefix + 'blog/architecting-zero-split-brain-cloud-disaster-recovery.html'; } },
      { label: 'Read Essay 03: The Enterprise AI Trap & Singularity', hint: 'Article', action: function () { window.location.href = prefix + 'blog/the-enterprise-ai-trap-building-in-the-software-singularity.html'; } },
      { label: 'Read Essay 00: From Punch Cards to Pods (History of Virtualization)', hint: 'Article', action: function () { window.location.href = prefix + 'blog/from-punch-cards-to-pods-history-of-virtualization.html'; } },
      { label: 'Open Printable Web Resume', hint: 'Resume', action: function () { window.location.href = prefix + 'resume.html'; } },
      { label: 'Download Resume PDF', hint: 'File', action: function () {
        var a = document.createElement('a');
        a.href = prefix + 'assets/Vaibhav_Shukla_Resume.pdf';
        a.download = 'Vaibhav_Shukla_Resume.pdf';
        a.click();
      }},
      { label: 'Ambient Music: Play / Pause', hint: 'M', action: function () { audioApi.toggle(); } },
      { label: 'Ambient Music: Show Audio Player', hint: 'UI', action: function () { audioApi.show(); } },
      { label: 'Ambient Music: Shuffle Next Track', hint: 'N', action: function () { audioApi.next(); } },
      { label: 'Toggle Light / Dark Monochrome Mode', hint: 'Theme', action: function () {
        var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        applyTheme(next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      }},
      { label: 'Copy Email (vaibhavshukla.try@gmail.com)', hint: 'Copy', action: function () {
        if (navigator.clipboard) navigator.clipboard.writeText('vaibhavshukla.try@gmail.com');
      }}
    ];

    var backdrop = document.createElement('div');
    backdrop.className = 'cmd-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Command palette');
    backdrop.innerHTML =
      '<div class="cmd-modal">' +
        '<input type="text" class="cmd-input" placeholder="Type a command or search sections, essays, audio..." aria-label="Filter commands">' +
        '<div class="cmd-list" role="listbox"></div>' +
        '<div class="cmd-footer"><span>↑↓ Navigate · ↵ Select</span><span>ESC Close · M Mute · N Next Track</span></div>' +
      '</div>';
    document.body.appendChild(backdrop);

    var input = backdrop.querySelector('.cmd-input');
    var list = backdrop.querySelector('.cmd-list');
    var activeIdx = 0;
    var filtered = commands.slice();

    function renderList() {
      list.innerHTML = '';
      if (!filtered.length) {
        list.innerHTML = '<div style="padding:18px;font-family:var(--font-mono);font-size:0.78rem;color:var(--text-muted)">No matching commands.</div>';
        return;
      }
      filtered.forEach(function (cmd, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmd-item' + (idx === activeIdx ? ' is-active' : '');
        btn.setAttribute('role', 'option');
        btn.innerHTML = '<span>' + cmd.label + '</span><span class="cmd-item__hint">' + cmd.hint + '</span>';
        btn.addEventListener('click', function () {
          close();
          cmd.action();
        });
        list.appendChild(btn);
      });
    }

    function open() {
      backdrop.classList.add('is-open');
      input.value = '';
      filtered = commands.slice();
      activeIdx = 0;
      renderList();
      setTimeout(function () { input.focus(); }, 20);
    }

    function close() {
      backdrop.classList.remove('is-open');
    }

    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      filtered = commands.filter(function (c) {
        return c.label.toLowerCase().indexOf(q) !== -1 || c.hint.toLowerCase().indexOf(q) !== -1;
      });
      activeIdx = 0;
      renderList();
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = filtered.length ? (activeIdx + 1) % filtered.length : 0;
        renderList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = filtered.length ? (activeIdx - 1 + filtered.length) % filtered.length : 0;
        renderList();
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        var cmd = filtered[activeIdx];
        close();
        cmd.action();
      } else if (e.key === 'Escape') {
        close();
      }
    });

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) close();
    });

    document.querySelectorAll('[data-cmd-open]').forEach(function (btn) {
      btn.addEventListener('click', open);
    });

    document.addEventListener('keydown', function (e) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.classList.contains('is-open')) close();
        else open();
        return;
      }
      if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
        close();
        return;
      }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === 'm') audioApi.toggle();
        if (e.key.toLowerCase() === 'n') audioApi.next();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

    // Finish hairline loader quickly
    var loader = document.querySelector('.page-loader');
    if (loader) {
      requestAnimationFrame(function () {
        setTimeout(function () { loader.classList.add('is-done'); }, 260);
      });
    }

    // Initialize audio engine, command palette & diagram modal
    var audioApi = initAudioEngine();
    initCommandPalette(audioApi);
    initDiagramModal();

    // Theme toggle buttons
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        applyTheme(next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      });
    });

    // Mobile drawer
    var menuToggle = document.querySelector('[data-menu-toggle]');
    var drawer = document.querySelector('[data-mobile-drawer]');
    if (menuToggle && drawer) {
      menuToggle.addEventListener('click', function () {
        var isOpen = drawer.classList.toggle('is-open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
      });
      drawer.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', function () {
          drawer.classList.remove('is-open');
          menuToggle.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Scroll progress bar & TOC telemetry
    var progressBar = document.querySelector('.scroll-progress');
    var toc = document.querySelector('.toc');
    var tocFill = null;
    var tocPct = null;

    if (toc) {
      var telemetry = document.createElement('div');
      telemetry.className = 'toc__progress';
      telemetry.innerHTML =
        '<div class="toc__bar"><div class="toc__bar-fill" data-read-fill></div></div>' +
        '<div class="toc__meta-row">' +
          '<span data-read-pct>0%</span>' +
          '<span aria-hidden="true">&middot;</span>' +
          '<button type="button" class="toc__text-btn" data-copy-url>Copy link</button>' +
          '<span aria-hidden="true">&middot;</span>' +
          '<button type="button" class="toc__text-btn" data-scroll-top>&uarr; Top</button>' +
        '</div>';
      toc.appendChild(telemetry);
      tocFill = telemetry.querySelector('[data-read-fill]');
      tocPct = telemetry.querySelector('[data-read-pct]');

      telemetry.querySelector('[data-copy-url]').addEventListener('click', function () {
        var btn = this;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(window.location.href).then(function () {
            btn.textContent = 'Copied';
            setTimeout(function () { btn.textContent = 'Copy link'; }, 1600);
          });
        }
      });
      telemetry.querySelector('[data-scroll-top]').addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    var updateProgress = function () {
      var scrollTop = window.scrollY || document.documentElement.scrollTop;
      var docHeight = document.documentElement.scrollHeight - window.innerHeight;
      var pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      if (progressBar) progressBar.style.width = pct.toFixed(2) + '%';
      if (tocFill) tocFill.style.width = pct.toFixed(1) + '%';
      if (tocPct) tocPct.textContent = Math.round(pct) + '%';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();

    // Scroll reveals (progressive enhancement)
    var reveals = document.querySelectorAll('.reveal');
    if (reveals.length && 'IntersectionObserver' in window) {
      document.body.classList.add('reveal-ready');
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
      reveals.forEach(function (el) { observer.observe(el); });
    }

    // Active homepage nav scroll-spy
    var spyLinks = document.querySelectorAll('.nav__link[href^="#"]');
    if (spyLinks.length && 'IntersectionObserver' in window) {
      var sections = [];
      spyLinks.forEach(function (l) {
        var el = document.querySelector(l.getAttribute('href'));
        if (el) sections.push(el);
      });
      var spyObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            spyLinks.forEach(function (l) { l.classList.remove('is-active'); });
            var active = document.querySelector('.nav__link[href="#' + entry.target.id + '"]');
            if (active) active.classList.add('is-active');
          }
        });
      }, { rootMargin: '-28% 0px -60% 0px', threshold: 0 });
      sections.forEach(function (s) { spyObs.observe(s); });
    }

    // Interactive Architecture Blueprint Tabs
    var bpTabs = document.querySelectorAll('[data-blueprint-tab]');
    var bpPanes = document.querySelectorAll('[data-blueprint-pane]');
    if (bpTabs.length && bpPanes.length) {
      bpTabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          var id = tab.getAttribute('data-blueprint-tab');
          bpTabs.forEach(function (t) {
            var active = t === tab;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-selected', String(active));
          });
          bpPanes.forEach(function (p) {
            p.classList.toggle('is-active', p.getAttribute('data-blueprint-pane') === id);
          });
        });
      });
    }

    // Engagement composer
    var topicPills = document.querySelectorAll('[data-topic-pill]');
    var mailtoBtn = document.querySelector('[data-compose-mailto]');
    var copyBriefBtn = document.querySelector('[data-copy-brief]');
    var contextInput = document.querySelector('[data-compose-note]');
    var copyFeedback = document.querySelector('[data-copy-feedback]');

    function getSelectedTopics() {
      var selected = [];
      topicPills.forEach(function (p) {
        if (p.classList.contains('is-selected')) selected.push(p.textContent.trim());
      });
      return selected.length ? selected : ['Cloud Architecture & Platform Inquiry'];
    }

    function buildBrief() {
      var topics = getSelectedTopics();
      var note = contextInput ? contextInput.value.trim() : '';
      var subject = 'Engagement Inquiry: ' + topics.join(', ');
      var body = 'Hi Vaibhav,\n\nI am reaching out regarding:\n- ' + topics.join('\n- ') + '\n\n';
      if (note) body += 'Context:\n' + note + '\n\n';
      body += 'Looking forward to connecting.\n';
      return { subject: subject, body: body };
    }

    function syncMailto() {
      if (!mailtoBtn) return;
      var brief = buildBrief();
      mailtoBtn.setAttribute(
        'href',
        'mailto:vaibhavshukla.try@gmail.com?subject=' + encodeURIComponent(brief.subject) + '&body=' + encodeURIComponent(brief.body)
      );
    }

    topicPills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        pill.classList.toggle('is-selected');
        pill.setAttribute('aria-pressed', String(pill.classList.contains('is-selected')));
        syncMailto();
      });
    });
    if (contextInput) contextInput.addEventListener('input', syncMailto);
    syncMailto();

    if (copyBriefBtn && navigator.clipboard) {
      copyBriefBtn.addEventListener('click', function () {
        var brief = buildBrief();
        navigator.clipboard.writeText(brief.subject + '\n\n' + brief.body).then(function () {
          if (copyFeedback) {
            copyFeedback.textContent = 'Brief copied to clipboard.';
            setTimeout(function () { copyFeedback.textContent = ''; }, 2500);
          }
        });
      });
    }

    // Code block copy buttons
    document.querySelectorAll('[data-copy-code]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var block = btn.closest('.code-block');
        var codeEl = block ? block.querySelector('pre code') : null;
        if (!codeEl || !navigator.clipboard) return;
        navigator.clipboard.writeText(codeEl.textContent).then(function () {
          var prev = btn.textContent;
          btn.textContent = 'Copied';
          setTimeout(function () { btn.textContent = prev; }, 1800);
        });
      });
    });

    // Active TOC highlight on articles
    var tocLinks = document.querySelectorAll('.toc a[href^="#"]');
    if (tocLinks.length && 'IntersectionObserver' in window) {
      var headings = [];
      tocLinks.forEach(function (link) {
        var target = document.getElementById(link.getAttribute('href').slice(1));
        if (target) headings.push(target);
      });
      var tocObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            tocLinks.forEach(function (l) { l.classList.remove('is-active'); });
            var active = document.querySelector('.toc a[href="#' + entry.target.id + '"]');
            if (active) active.classList.add('is-active');
          }
        });
      }, { rootMargin: '-80px 0px -65% 0px', threshold: 0 });
      headings.forEach(function (h) { tocObserver.observe(h); });
    }

    // Blog index tag filtering
    var filterBtns = document.querySelectorAll('[data-filter-tag]');
    var filterCards = document.querySelectorAll('[data-post-tags]');
    if (filterBtns.length && filterCards.length) {
      filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var tag = btn.getAttribute('data-filter-tag');
          filterBtns.forEach(function (b) { b.classList.remove('is-selected'); });
          btn.classList.add('is-selected');
          filterCards.forEach(function (card) {
            var tags = (card.getAttribute('data-post-tags') || '').split(',');
            card.style.display = (tag === 'all' || tags.indexOf(tag) !== -1) ? '' : 'none';
          });
        });
      });
    }
  });
})();
