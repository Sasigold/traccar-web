import { useSyncExternalStore } from 'react';
import { isStandalone, platform } from './platform';
import { nativeEnvironment } from '../components/NativeInterface';

// MOB-02: installing the app on the phone's home screen. Chrome offers its own dialog through
// an event that is kept here until the user asks for it; Safari has no such dialog, so the user
// gets the steps.
let offer = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export const installAppListener = () => {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    notify();
  });
};

export const promptInstall = async () => {
  const event = offer;
  if (!event) return;
  // The event can be used once.
  offer = null;
  notify();
  await event.prompt();
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// 'prompt' (the browser's dialog), 'steps' (written steps, iOS) or null (installed, or the
// browser cannot install).
const installMode = () => {
  if (nativeEnvironment || isStandalone()) return null;
  if (offer) return 'prompt';
  return platform === 'ios' ? 'steps' : null;
};

export const useInstallMode = () => useSyncExternalStore(subscribe, installMode);
