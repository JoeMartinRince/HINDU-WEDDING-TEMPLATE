(function () {
  'use strict';

  if (window.__rifaSimnadMusicInit) return;
  window.__rifaSimnadMusicInit = true;

  var AUDIO_SRC = './music.m4a';
  var STORAGE_KEY = 'rifa_simnad_music_muted';
  var TARGET_VOLUME = 0.4;

  var userMuted = false;
  try {
    userMuted = localStorage.getItem(STORAGE_KEY) === 'true';
  } catch (e) {}

  // Single persistent Audio instance
  var audio = new Audio(AUDIO_SRC);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = TARGET_VOLUME;
  audio.muted = userMuted;

  // Separate, truthful audio state flags driven by actual Audio element events
  var isPlaying = false;
  var isMuted = audio.muted;
  var hasError = false;
  var isPlayPending = false;
  var wasPlayingBeforeHide = false;
  var fallbackActive = false;

  // Minimal floating button (transparent, icon-only, >= 44x44px)
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ww-music-btn';

  var ICON_PLAYING =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
    '<path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>' +
    '<path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>' +
    '</svg>';

  var ICON_MUTED =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>' +
    '<line x1="23" y1="9" x2="17" y2="15"></line>' +
    '<line x1="17" y1="9" x2="23" y2="15"></line>' +
    '</svg>';

  function syncIcon() {
    var actuallyAudible = isPlaying && !isMuted && !audio.paused && !audio.muted && !hasError;
    btn.innerHTML = actuallyAudible ? ICON_PLAYING : ICON_MUTED;
    btn.setAttribute('aria-label', actuallyAudible ? 'Mute background music' : 'Play or unmute background music');
    btn.setAttribute('aria-pressed', String(actuallyAudible));
    btn.dataset.state = actuallyAudible ? 'playing' : (isMuted ? 'muted' : 'paused');
  }

  function attemptPlay() {
    if (userMuted) return;
    if (hasError) {
      hasError = false;
      audio.load();
    }
    audio.volume = TARGET_VOLUME;
    audio.muted = false;
    try {
      var p = audio.play();
      if (p && typeof p.then === 'function') {
        isPlayPending = true;
        p.then(
          function () {
            isPlayPending = false;
            syncIcon();
          },
          function () {
            isPlayPending = false;
            isPlaying = false;
            syncIcon();
            if (!userMuted) {
              addInteractionListeners();
            }
          }
        );
      }
    } catch (e) {
      isPlayPending = false;
      isPlaying = false;
      syncIcon();
    }
  }

  // Guaranteed user-activation gestures (click, touchend, keydown) must always
  // retry play() even if an earlier touchstart/scroll promise is pending.
  var STRONG_GESTURES = { click: true, touchend: true, keydown: true };

  function onFirstInteraction(ev) {
    if (ev && ev.target && (ev.target === btn || btn.contains(ev.target))) {
      return;
    }
    if (userMuted) return;
    var isStrong = ev && STRONG_GESTURES[ev.type];
    if (!isStrong && isPlayPending) return;
    if (audio.paused || !isPlaying) {
      attemptPlay();
    }
  }

  var DOC_INTERACTION_EVENTS = ['pointerdown', 'click', 'touchstart', 'touchend', 'keydown'];

  function addInteractionListeners() {
    if (fallbackActive) return;
    fallbackActive = true;
    DOC_INTERACTION_EVENTS.forEach(function (evt) {
      document.addEventListener(evt, onFirstInteraction, { passive: true, capture: true });
    });
    window.addEventListener('scroll', onFirstInteraction, { passive: true });
    document.addEventListener('scroll', onFirstInteraction, { passive: true, capture: true });
  }

  function removeInteractionListeners() {
    if (!fallbackActive) return;
    fallbackActive = false;
    DOC_INTERACTION_EVENTS.forEach(function (evt) {
      document.removeEventListener(evt, onFirstInteraction, { capture: true });
    });
    window.removeEventListener('scroll', onFirstInteraction);
    document.removeEventListener('scroll', onFirstInteraction, { capture: true });
  }

  // Audio element events as single source of truth
  audio.addEventListener('playing', function () {
    isPlaying = true;
    isPlayPending = false;
    isMuted = audio.muted || audio.volume === 0;
    if (!audio.muted && !userMuted) {
      removeInteractionListeners();
    }
    syncIcon();
  });

  audio.addEventListener('pause', function () {
    isPlaying = false;
    syncIcon();
  });

  audio.addEventListener('waiting', function () {
    isPlaying = false;
    syncIcon();
  });

  audio.addEventListener('stalled', function () {
    isPlaying = false;
    syncIcon();
  });

  audio.addEventListener('ended', function () {
    isPlaying = false;
    syncIcon();
  });

  audio.addEventListener('volumechange', function () {
    isMuted = audio.muted || audio.volume === 0;
    syncIcon();
  });

  audio.addEventListener('error', function () {
    hasError = true;
    isPlaying = false;
    isPlayPending = false;
    syncIcon();
  });

  // Toggle mute/unmute directly in click handler
  btn.addEventListener('click', function () {
    var currentlyAudible = isPlaying && !audio.muted && !audio.paused && !hasError;
    if (currentlyAudible) {
      userMuted = true;
      audio.muted = true;
      try { localStorage.setItem(STORAGE_KEY, 'true'); } catch (e) {}
      syncIcon();
      return;
    }

    // Visitor wants to unmute / start playback
    userMuted = false;
    audio.muted = false;
    audio.volume = TARGET_VOLUME;
    try { localStorage.setItem(STORAGE_KEY, 'false'); } catch (e) {}
    if (audio.paused || !isPlaying) {
      attemptPlay();
    }
    syncIcon();
  });

  // Scroll visibility: hide in hero, reveal after scrolling past hero
  var rafId = 0;
  function updateVisibility() {
    rafId = 0;
    var hero = document.querySelector('[data-framer-name="Hero"]');
    if (!hero) {
      btn.classList.add('is-visible');
      return;
    }
    var rect = hero.getBoundingClientRect();
    var pastHero = rect.bottom <= 80;
    btn.classList.toggle('is-visible', pastHero);
  }

  function onScrollOrResize() {
    if (!rafId) {
      rafId = window.requestAnimationFrame(updateVisibility);
    }
  }

  // Tab visibility: pause when hidden, resume only if previously playing & unmuted
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      wasPlayingBeforeHide = isPlaying && !audio.paused && !audio.muted && !userMuted;
      if (!audio.paused) {
        audio.pause();
      }
    } else {
      if (wasPlayingBeforeHide && !userMuted && !audio.muted) {
        attemptPlay();
      }
      wasPlayingBeforeHide = false;
    }
  });

  function mount() {
    if (!btn.parentNode && document.body) {
      document.body.appendChild(btn);
    }
    syncIcon();
    updateVisibility();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });

    if (!userMuted) {
      addInteractionListeners();
      attemptPlay();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  window.__rifaSimnadMusic = {
    get audio() { return audio; },
    get button() { return btn; },
    get state() {
      return {
        isPlaying: isPlaying,
        isMuted: isMuted,
        userMuted: userMuted,
        hasError: hasError,
        fallbackActive: fallbackActive
      };
    }
  };
})();
