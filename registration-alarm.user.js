// ==UserScript==
// @name         Kimi registration alarm
// @namespace    kimi-alarm
// @version      1.0
// @description  Sounds an alarm when the "Registration opening soon" button on kimifromhere.com becomes active
// @match        https://kimifromhere.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const CHECK_EVERY_SECONDS = 20;   // how often to re-check the page
  const SOON_TEXT = /opening soon/i;

  // ---------- find the CTA button ----------
  function findCtas(root) {
    // The CTA has a hashed class ending in "_cta" (e.g. x8eJNa_cta); also match by text as a fallback.
    const els = [...root.querySelectorAll('button, a')];
    return els.filter(el =>
      /(^|\s)[\w-]*_cta(\s|$)/.test(el.getAttribute('class') || '') ||
      /registration|register|iscriviti|registrati/i.test(el.textContent || '')
    );
  }

  function isOpen(root) {
    const bodyText = (root.body && root.body.textContent) || '';
    if (bodyText.length < 200) return null; // bad/empty response → unknown, don't alarm

    const ctas = findCtas(root).filter(el => el.getAttribute('href') !== '#registrazione');
    const soonButtons = ctas.filter(el => SOON_TEXT.test(el.textContent));

    // Any CTA button that is enabled and no longer says "opening soon" → open
    const activeCta = ctas.find(el =>
      el.tagName === 'BUTTON' &&
      /_cta/.test(el.getAttribute('class') || '') &&
      !el.hasAttribute('disabled') &&
      !/disabled/.test(el.getAttribute('class') || '')
    );
    if (activeCta) return { reason: 'Button is now active: "' + activeCta.textContent.trim() + '"' };

    // The "opening soon" button vanished entirely → something changed, alarm
    if (soonButtons.length === 0 && !SOON_TEXT.test(bodyText)) {
      return { reason: '"Registration opening soon" text is gone from the page' };
    }
    return false;
  }

  // ---------- alarm ----------
  let audioCtx = null;
  let alarmTimer = null;

  function beepPattern() {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    for (let i = 0; i < 4; i++) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.value = i % 2 ? 660 : 990;
      gain.gain.setValueAtTime(0.25, t0 + i * 0.25);
      gain.gain.setValueAtTime(0, t0 + i * 0.25 + 0.2);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0 + i * 0.25);
      osc.stop(t0 + i * 0.25 + 0.22);
    }
  }

  let titleTimer = null;
  function startAlarm(reason) {
    if (alarmTimer) return;
    setStatus('🚨 REGISTRATION OPEN! ' + reason, '#d00');
    stopBtn.style.display = 'inline-block';
    beepPattern();
    alarmTimer = setInterval(beepPattern, 1200);
    const orig = document.title;
    titleTimer = setInterval(() => {
      document.title = document.title.startsWith('🚨') ? orig : '🚨 REGISTRATION OPEN!';
    }, 700);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Kimi registration is OPEN!', { body: reason, requireInteraction: true });
    }
  }

  function stopAlarm() {
    clearInterval(alarmTimer); alarmTimer = null;
    clearInterval(titleTimer); titleTimer = null;
    stopBtn.style.display = 'none';
    setStatus('Alarm stopped. Reload the page to see the live button.', '#555');
  }

  // ---------- polling ----------
  let pollTimer = null;
  async function check() {
    try {
      const res = await fetch(location.href, { cache: 'no-store', credentials: 'include' });
      if (!res.ok) { setStatus('Check failed (HTTP ' + res.status + '), retrying…', '#a60'); return; }
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const result = isOpen(doc) || isOpen(document); // also check the live page
      const time = new Date().toLocaleTimeString();
      if (result) {
        clearInterval(pollTimer);
        startAlarm(result.reason);
      } else if (result === null) {
        setStatus('Got an odd response at ' + time + ', retrying…', '#a60');
      } else {
        setStatus('👀 Watching… still "opening soon" (last check ' + time + ')', '#070');
      }
    } catch (e) {
      setStatus('Network error, retrying… (' + e.message + ')', '#a60');
    }
  }

  function startWatching() {
    // Clicking unlocks audio in the browser (needed for sound to play later)
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
    startBtn.style.display = 'none';
    testBtn.style.display = 'inline-block';
    check();
    pollTimer = setInterval(check, CHECK_EVERY_SECONDS * 1000);
  }

  // ---------- small control panel ----------
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:fixed;bottom:16px;right:16px;z-index:2147483647;background:#fff;color:#111;' +
    'font:14px/1.4 system-ui,sans-serif;padding:12px 14px;border-radius:10px;' +
    'box-shadow:0 4px 20px rgba(0,0,0,.3);max-width:320px';
  const status = document.createElement('div');
  status.style.marginBottom = '8px';
  const btnCss = 'margin-right:6px;padding:6px 10px;border-radius:6px;border:0;cursor:pointer;font:inherit;';
  const startBtn = Object.assign(document.createElement('button'), { textContent: '▶ Start watching' });
  startBtn.style.cssText = btnCss + 'background:#070;color:#fff';
  const testBtn = Object.assign(document.createElement('button'), { textContent: '🔊 Test sound' });
  testBtn.style.cssText = btnCss + 'background:#eee;display:none';
  const stopBtn = Object.assign(document.createElement('button'), { textContent: '⏹ Stop alarm' });
  stopBtn.style.cssText = btnCss + 'background:#d00;color:#fff;display:none';
  startBtn.onclick = startWatching;
  testBtn.onclick = beepPattern;
  stopBtn.onclick = stopAlarm;
  panel.append(status, startBtn, testBtn, stopBtn);
  function setStatus(text, color) { status.textContent = text; status.style.color = color; }
  setStatus('Kimi registration alarm — click Start (this enables sound).', '#111');
  (document.body || document.documentElement).appendChild(panel);

  // If it's already open when the page loads, say so right away
  const already = isOpen(document);
  if (already) setStatus('Registration already looks open! ' + already.reason, '#d00');
})();
