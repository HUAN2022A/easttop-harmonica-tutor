/**
 * Shared Web Audio API context helper with safe autoplay-policy handling.
 * Lazily creates the AudioContext so importing audio modules in Node/Vitest never throws.
 */

type WindowWithWebkitAudio = typeof globalThis & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof globalThis === 'undefined') return null;
  const w = globalThis as WindowWithWebkitAudio;
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Returns the shared AudioContext instance, creating it lazily if supported.
 * Returns null in environments without Web Audio (e.g. Node unit tests).
 */
export function getSharedAudioContext(): AudioContext | null {
  if (sharedAudioContext && sharedAudioContext.state !== 'closed') {
    return sharedAudioContext;
  }
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  try {
    sharedAudioContext = new Ctor();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

/**
 * Ensures the shared AudioContext exists and attempts to resume it if suspended.
 * Safe to call inside click/pointer/key handlers.
 */
export async function ensureAudioContextResumed(): Promise<AudioContext | null> {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Browser may still require a direct user gesture; fail silently.
    }
  }
  return ctx;
}

/**
 * Synchronously triggers resume() without awaiting (ideal inside pointerdown handlers
 * so audio starts on the exact same gesture frame).
 */
export function primeAudioContextSync(): AudioContext | null {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Ignore autoplay errors until a user gesture occurs.
    });
  }
  return ctx;
}
