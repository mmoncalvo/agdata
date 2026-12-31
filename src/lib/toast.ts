import { Toast } from '@base-ui/react/toast';

/** Único manager: permite disparar toasts desde fuera de React (api, hooks). */
export const toastManager = Toast.createToastManager();

interface Options {
  description?: string;
  timeout?: number;
  id?: string;
}

const show = (type: string, title: string, { description, timeout, id }: Options = {}) =>
  toastManager.add({ type, title, description, timeout, id, priority: type === 'error' ? 'high' : 'low' });

export const toast = {
  success: (title: string, options?: Options) => show('success', title, { timeout: 4000, ...options }),
  error: (title: string, options?: Options) => show('error', title, { timeout: 6000, ...options }),
  warning: (title: string, options?: Options) => show('warning', title, { timeout: 6000, ...options }),
  info: (title: string, options?: Options) => show('info', title, { timeout: 4000, ...options }),
};