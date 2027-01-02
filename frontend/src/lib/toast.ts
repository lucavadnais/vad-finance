// Short messages to the user (an import done, an action that failed), over the
// page and its dialogs. What concerns one field or one dialog's form stays
// written there instead.
import { h, type Component } from 'vue';
import { Check, TriangleAlert, X } from '@lucide/vue';
import { toast, type CloseButtonProps, type CSSTransitionProps, type ToastOptions } from 'vue3-toastify';
import 'vue3-toastify/dist/index.css';

// Our own (index.css), shorter and lighter than the library's: most toasts come
// in while the page reloads its data
const transition: CSSTransitionProps = { enter: 'toast-enter', exit: 'toast-exit', collapseDuration: 150 };

// The app's own icon tile, like the rows of the phone's add sheet. Around it,
// an outline runs out with the time left (index.css), from the middle of its
// top side
const OUTLINE = 'M22 1H30A13 13 0 0 1 43 14V30A13 13 0 0 1 30 43H14A13 13 0 0 1 1 30V14A13 13 0 0 1 14 1Z';
const tile = (icon: Component, color: string, outline: string, duration: number) => () =>
  h('span', { class: `relative flex size-9 items-center justify-center rounded-lg ${color}` }, [
    h(icon, { class: 'size-4' }),
    h('svg', { viewBox: '0 0 44 44', class: `absolute -inset-1 size-11 ${outline}`, 'aria-hidden': 'true' }, [
      h('path', {
        d: OUTLINE,
        pathLength: 1,
        class: 'toast-outline',
        style: { animationDuration: `${duration}ms` },
      }),
    ]),
  ]);

// The dialogs' cross
const closeButton = ({ closeToast }: CloseButtonProps) =>
  h(
    'button',
    {
      type: 'button',
      class: 'shrink-0 self-center rounded-xs p-2 opacity-70 transition-opacity hover:opacity-100',
      'aria-label': 'Fermer',
      onClick: closeToast,
    },
    [h(X, { class: 'size-4' })],
  );

// A phone has its tab bar and its sheets at the bottom, a computer its header
// at the top
const options = (): ToastOptions => ({
  position: window.matchMedia('(max-width: 767px)').matches ? 'top-center' : 'bottom-right',
  theme: 'light',
  transition,
  closeButton,
  // Hidden, it still times the toast: the outline follows it
  hideProgressBar: true,
  // The app changes its address by itself (tabs, an account deleted)
  clearOnUrlChange: false,
});

const SUCCESS_MS = 5000;
// Longer: there is something to read, and maybe to do again
const ERROR_MS = 8000;

export const notifySuccess = (message: string) =>
  toast.success(message, {
    ...options(),
    autoClose: SUCCESS_MS,
    icon: tile(Check, 'bg-primary text-primary-foreground', 'text-primary', SUCCESS_MS),
  });
export const notifyError = (message: string) =>
  toast.error(message, {
    ...options(),
    autoClose: ERROR_MS,
    icon: tile(TriangleAlert, 'bg-destructive text-white', 'text-destructive', ERROR_MS),
  });

// Clicking a toast must not count as a click outside the open dialog, which
// would close it
window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.target instanceof Element && e.target.closest('.Toastify__toast')) e.stopPropagation();
  },
  true,
);
