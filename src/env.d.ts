/// <reference types="astro/client" />

// Cloudflare Email Workers — cloudflare:email module types
// (available at runtime in CF Workers; no package needed)
declare module 'cloudflare:email' {
  export class EmailMessage {
    constructor(from: string, to: string, raw: ReadableStream);
  }
}

// Cloudflare Workers runtime bindings/env — cloudflare:workers module types
// (available at runtime in CF Workers; no package needed)
declare module 'cloudflare:workers' {
  export const env: Record<string, string | undefined>;
}
