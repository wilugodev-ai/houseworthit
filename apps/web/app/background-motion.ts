'use client';

import { useSyncExternalStore } from 'react';

const storageKey = 'houseworthit-background-motion';
const changeEvent = 'houseworthit-background-motion-change';
let temporaryPause: boolean | null = null;

function preference() {
  if (temporaryPause !== null) return temporaryPause;
  try { return localStorage.getItem(storageKey) === 'paused'; }
  catch { return false; }
}

function subscribePreference(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) { temporaryPause = null; listener(); }
  };
  window.addEventListener(changeEvent, listener);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(changeEvent, listener); window.removeEventListener('storage', onStorage); };
}

function subscribeReduced(listener: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function subscribeVisibility(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

export function useBackgroundMotion() {
  const pausedByUser = useSyncExternalStore(subscribePreference, preference, () => false);
  const reduced = useSyncExternalStore(subscribeReduced, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => true);
  const hidden = useSyncExternalStore(subscribeVisibility, () => document.hidden, () => true);
  return {
    paused: pausedByUser || reduced || hidden,
    pausedByUser,
    reduced,
    toggle() {
      const paused = !preference();
      try { localStorage.setItem(storageKey, paused ? 'paused' : 'playing'); temporaryPause = null; }
      catch { temporaryPause = paused; }
      window.dispatchEvent(new Event(changeEvent));
    },
  };
}
