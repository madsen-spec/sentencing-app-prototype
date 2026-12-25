/* The app's own modules, for the tests and the tools. Each process keeps its cache in a folder of its own, so several can run at once, and removes that folder when it ends. */
import { serve } from './serve.mjs';
export const server = await serve();
