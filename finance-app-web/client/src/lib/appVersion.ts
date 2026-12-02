declare const __APP_VERSION__: string | undefined;

// Version from package.json, injected at build time by vite.config.ts. "dev" when it isn't injected,
// for example in tests.
export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";
