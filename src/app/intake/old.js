import { native } from '../platform.js';

/* Said where the reader cannot run (reader/client.js, supported). */
export const TOO_OLD = native
  ? 'This device is too old for the reader inside the app. It needs iOS 16.4 or later, or Android with a current WebView.'
  : 'This browser is too old for the reader. It needs Safari on iOS 16.4 or later, or a current Chrome, Edge or Firefox.';
