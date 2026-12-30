import { getQariClipForId, type QariReciterId } from '../data/qariAudio';
import type { LanguageCode, QaidaTile } from '../types';

export type VoiceSource = 'qari-real' | 'cache' | 'live' | 'device' | 'error';

export interface VoiceAvailability {
  ar: SpeechSynthesisVoice | null;
  ur: SpeechSynthesisVoice | null;
  en: SpeechSynthesisVoice | null;
  totalVoices: number;
  recognitionSupported: boolean;
  cacheSupported: boolean;
}

export interface SpeakResult {
  ok: boolean;
  source: VoiceSource;
  message?: string;
}

const TTS_CACHE_NAME = 'arooj-tts-v1';

type SpeechRecInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecEvent = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string; confidence: number };
  }>;
};

function getSpeechRecognitionCtor(): (new () => SpeechRecInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecInstance;
    webkitSpeechRecognition?: new () => SpeechRecInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let cachedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!cachedAudioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      cachedAudioCtx = new Ctx();
    }
  }
  if (cachedAudioCtx && cachedAudioCtx.state === 'suspended') {
    cachedAudioCtx.resume().catch(() => {});
  }
  return cachedAudioCtx;
}

export function playChime(type: 'tap' | 'success' | 'retry' | 'complete'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (
    freq: number,
    startOffset: number,
    dur: number,
    vol = 0.08,
    wave: OscillatorType = 'sine'
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + dur + 0.02);
  };

  if (type === 'tap') {
    playTone(520, 0, 0.08, 0.04, 'triangle');
  } else if (type === 'success') {
    playTone(523.25, 0, 0.22, 0.08);
    playTone(659.25, 0.09, 0.26, 0.08);
    playTone(783.99, 0.18, 0.34, 0.09);
  } else if (type === 'retry') {
    playTone(310, 0, 0.16, 0.055, 'triangle');
    playTone(260, 0.12, 0.22, 0.055, 'triangle');
  } else if (type === 'complete') {
    playTone(523.25, 0, 0.18, 0.08);
    playTone(659.25, 0.11, 0.18, 0.08);
    playTone(783.99, 0.22, 0.2, 0.08);
    playTone(1046.5, 0.34, 0.45, 0.1);
  }
}

export function getVoiceAvailability(): VoiceAvailability {
  const cacheSupported = typeof window !== 'undefined' && 'caches' in window;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      ar: null,
      ur: null,
      en: null,
      totalVoices: 0,
      recognitionSupported: Boolean(getSpeechRecognitionCtor()),
      cacheSupported,
    };
  }

  const voices = window.speechSynthesis.getVoices();
  const pick = (prefixes: string[]): SpeechSynthesisVoice | null => {
    for (const p of prefixes) {
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(p));
      if (match) return match;
    }
    return null;
  };

  return {
    ar: pick(['ar-sa', 'ar-eg', 'ar-ae', 'ar']),
    ur: pick(['ur-pk', 'ur-in', 'ur']),
    en: pick(['en-us', 'en-gb', 'en-au', 'en']),
    totalVoices: voices.length,
    recognitionSupported: Boolean(getSpeechRecognitionCtor()),
    cacheSupported,
  };
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activePlaybackToken = 0;

export function stopSpeaking(): void {
  activePlaybackToken += 1;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
      activeAudioEl.src = '';
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // ignore
    }
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function prepareSpeechText(raw: string, lang: LanguageCode): string {
  let clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length > 215) {
    clean = clean.slice(0, 215).trim();
  }
  // Remove uncommon Quranic combining stop symbols that occasionally confuse TTS
  if (lang === 'ar') {
    clean = clean.replace(/[۪ۭ۠۟۫۬ۮۯ]/g, '').replace(/\u0653/g, '');
  }
  return clean;
}

function buildTtsUrl(text: string, lang: LanguageCode, slow: boolean): string {
  const params = new URLSearchParams({
    lang,
    slow: slow ? '1' : '0',
    text,
  });
  return `/api/tts?${params.toString()}`;
}

const DEFAULT_FEED_TIMEOUT_MS = 6000;
const QARI_FEED_TIMEOUT_MS = 7500;

export async function fetchWithTimeout(
  url: string,
  timeoutMs = DEFAULT_FEED_TIMEOUT_MS,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchOrReadCachedAudioBlob(
  url: string,
  allowNetwork: boolean,
  timeoutMs = DEFAULT_FEED_TIMEOUT_MS
): Promise<{ blob: Blob; source: 'cache' | 'live'; timedOut?: boolean } | null> {
  // Tier 1: Persistent browser Cache Storage (instant offline playback)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await caches.open(TTS_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        const blob = await cached.blob();
        if (blob.size > 128) {
          return { blob, source: 'cache' };
        }
      }
    } catch {
      // ignore cache read failures
    }
  }

  if (!allowNetwork) return null;

  // Tier 2: Key-free server proxy /api/tts or /api/qari with strict timeout
  try {
    const res = await fetchWithTimeout(url, timeoutMs);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('audio')) return null;

    const clone = res.clone();
    const blob = await res.blob();
    if (blob.size <= 128) return null;

    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await caches.open(TTS_CACHE_NAME);
        await cache.put(url, clone);
      } catch {
        // ignore storage quota errors
      }
    }

    return { blob, source: 'live' };
  } catch {
    return null;
  }
}

function playBlobWithNaturalSpeed(
  blob: Blob,
  rate: number,
  token: number,
  options?: { onStart?: () => void; onEnd?: () => void }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (token !== activePlaybackToken) {
      resolve(false);
      return;
    }

    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    activeObjectUrl = url;
    activeAudioEl = audio;

    // Keep voice natural & human — avoid robotic time-stretching artifacts
    const clampedRate = Math.max(0.88, Math.min(1.12, rate));
    audio.playbackRate = clampedRate;
    const anyAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    anyAudio.preservesPitch = true;
    anyAudio.mozPreservesPitch = true;
    anyAudio.webkitPreservesPitch = true;

    let done = false;
    let safetyTimer = 0;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      if (safetyTimer) window.clearTimeout(safetyTimer);
      if (activeAudioEl === audio) activeAudioEl = null;
      if (activeObjectUrl === url) {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
        activeObjectUrl = null;
      }
      options?.onEnd?.();
      resolve(ok);
    };

    // Guard against stalled audio streams on flaky Wi-Fi
    safetyTimer = window.setTimeout(() => finish(false), 30000);
    audio.onplay = () => {
      if (safetyTimer) window.clearTimeout(safetyTimer);
      options?.onStart?.();
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);

    audio.play().catch(() => finish(false));
  });
}

async function waitForVoices(maxMs = 600): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const current = window.speechSynthesis.getVoices();
  if (current.length > 0) return current;

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      resolve(window.speechSynthesis.getVoices());
    }, maxMs);

    const handler = () => {
      window.clearTimeout(timer);
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      resolve(window.speechSynthesis.getVoices());
    };

    window.speechSynthesis.addEventListener('voiceschanged', handler);
  });
}

async function speakWithDeviceFallback(
  text: string,
  lang: LanguageCode,
  rate: number,
  token: number,
  options?: { onStart?: () => void; onEnd?: () => void }
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onEnd?.();
    return false;
  }
  if (token !== activePlaybackToken) return false;

  const voices = await waitForVoices();
  if (token !== activePlaybackToken) return false;

  const pick = (prefixes: string[]) => {
    for (const p of prefixes) {
      const v = voices.find((item) => item.lang.toLowerCase().startsWith(p));
      if (v) return v;
    }
    return null;
  };

  // Use Hindi fallback for Urdu only when no native ur voice is installed
  const voice =
    lang === 'ar'
      ? pick(['ar-sa', 'ar-eg', 'ar-ae', 'ar'])
      : lang === 'ur'
      ? pick(['ur-pk', 'ur-in', 'ur', 'hi-in', 'hi'])
      : pick(['en-us', 'en-gb', 'en-au', 'en']);

  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang ?? (lang === 'ar' ? 'ar-SA' : lang === 'ur' ? 'ur-PK' : 'en-US');
    if (voice) utterance.voice = voice;
    utterance.rate = Math.max(0.5, Math.min(1.25, rate));
    utterance.pitch = 1.0;

    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      options?.onEnd?.();
      resolve(ok);
    };

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);

    try {
      window.speechSynthesis.speak(utterance);
      window.setTimeout(() => finish(true), 8500);
    } catch {
      finish(false);
    }
  });
}

export async function speakText(
  rawText: string,
  lang: LanguageCode,
  rate = 0.85,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    offlineOnly?: boolean;
  }
): Promise<SpeakResult> {
  stopSpeaking();
  const token = activePlaybackToken;
  const text = prepareSpeechText(rawText, lang);
  if (!text) {
    options?.onEnd?.();
    return { ok: false, source: 'error', message: 'Empty text.' };
  }

  // Gentle Teacher mode (rate <= 0.85) fetches native clear-slow server prosody (ttsspeed=0.24)
  // and plays it at pure 1.0x so the voice NEVER gets double-stretched or robotic!
  const slow = rate <= 0.85;
  const audioRate = slow ? 1.0 : Math.max(0.94, Math.min(1.1, rate));
  const url = buildTtsUrl(text, lang, slow);

  const allowNetwork = !options?.offlineOnly && (typeof navigator === 'undefined' || navigator.onLine);
  const fetched = await fetchOrReadCachedAudioBlob(url, allowNetwork);

  if (token !== activePlaybackToken) {
    return { ok: false, source: 'error' };
  }

  if (fetched) {
    const played = await playBlobWithNaturalSpeed(fetched.blob, audioRate, token, options);
    if (played) {
      return {
        ok: true,
        source: fetched.source,
        message:
          fetched.source === 'cache'
            ? slow
              ? 'Playing gentle teacher voice (offline)'
              : 'Playing natural cached voice'
            : slow
            ? 'Playing gentle teacher voice (saved offline)'
            : 'Playing natural human voice (saved offline)',
      };
    }
  }

  // Tier 3: Device SpeechSynthesis fallback
  const okDevice = await speakWithDeviceFallback(text, lang, rate, token, options);
  if (okDevice) {
    return {
      ok: true,
      source: 'device',
      message: 'Playing device offline voice',
    };
  }

  playChime('tap');
  return {
    ok: false,
    source: 'error',
    message:
      'Voice playback could not start. Connect briefly to cache Arabic, Urdu, and English voices offline.',
  };
}

async function playQariUrls(
  urls: string[],
  rate: number,
  token: number,
  allowNetwork: boolean,
  options?: { onStart?: () => void; onEnd?: () => void }
): Promise<{ ok: boolean; fromCache: boolean }> {
  let anyFromCache = false;
  let started = false;
  for (let i = 0; i < urls.length; i++) {
    if (token !== activePlaybackToken) return { ok: false, fromCache: anyFromCache };
    const fetched = await fetchOrReadCachedAudioBlob(urls[i], allowNetwork, QARI_FEED_TIMEOUT_MS);
    if (!fetched) return { ok: false, fromCache: anyFromCache };
    if (fetched.source === 'cache') anyFromCache = true;

    // Real human studio recordings stay natural & warm (never slowed into robotic artifacts)
    const humanRate = rate <= 0.85 ? 0.94 : Math.max(0.94, Math.min(1.08, rate));
    const played = await playBlobWithNaturalSpeed(
      fetched.blob,
      humanRate,
      token,
      {
        onStart: () => {
          if (!started) {
            started = true;
            options?.onStart?.();
          }
        },
      }
    );
    if (!played) return { ok: false, fromCache: anyFromCache };
    if (i < urls.length - 1) {
      await new Promise((r) => window.setTimeout(r, 140));
    }
  }
  options?.onEnd?.();
  return { ok: true, fromCache: anyFromCache };
}

export async function speakQariById(
  clipId: string,
  reciter: QariReciterId = 'husary',
  rate = 1.0,
  options?: { onStart?: () => void; onEnd?: () => void; offlineOnly?: boolean }
): Promise<SpeakResult | null> {
  const spec = getQariClipForId(clipId);
  if (!spec) return null;

  stopSpeaking();
  const token = activePlaybackToken;
  const allowNetwork =
    !options?.offlineOnly && (typeof navigator === 'undefined' || navigator.onLine);

  const urls: string[] = [];
  if (spec.letter) {
    urls.push(`/api/qari?type=letter&key=${spec.letter}`);
  } else if (spec.ayah) {
    urls.push(`/api/qari?type=ayah&key=${spec.ayah}&reciter=${reciter}`);
  } else if (spec.wbw && spec.wbw.length > 0) {
    for (const k of spec.wbw) {
      urls.push(`/api/qari?type=wbw&key=${k}`);
    }
  }
  if (urls.length === 0) return null;

  const result = await playQariUrls(urls, rate, token, allowNetwork, options);
  if (result.ok) {
    const reciterLabel = spec.letter
      ? 'Real Arabic letter recording'
      : spec.ayah
      ? reciter === 'husary'
        ? 'Sheikh Al-Husary'
        : reciter === 'alafasy'
        ? 'Sheikh Alafasy'
        : reciter === 'minshawi'
        ? 'Sheikh Al-Minshawi'
        : reciter === 'maher'
        ? 'Sheikh Al-Muaiqly'
        : 'Sheikh Al-Ghamadi'
      : 'Real Qari recitation';
    return {
      ok: true,
      source: 'qari-real',
      message: `${reciterLabel} · ${spec.label}${result.fromCache ? ' (offline)' : ''}`,
    };
  }
  return null;
}

export async function speakTileArabic(
  tile: QaidaTile,
  reciter: QariReciterId = 'husary',
  rate = 0.85,
  options?: { onStart?: () => void; onEnd?: () => void; offlineOnly?: boolean }
): Promise<SpeakResult> {
  // Prefer studio-recorded human Qari audio whenever available for this tile!
  const qariRes = await speakQariById(tile.id, reciter, rate, options);
  if (qariRes && qariRes.ok) {
    return qariRes;
  }
  return speakText(tile.speechAr, 'ar', rate, options);
}

export async function speakDirectQariWord(
  audioKey: string | undefined,
  fallbackArabic: string,
  rate = 0.88,
  options?: { onStart?: () => void; onEnd?: () => void; offlineOnly?: boolean }
): Promise<SpeakResult> {
  if (audioKey && /^\d{3}_\d{3}_\d{3}$/.test(audioKey)) {
    stopSpeaking();
    const token = activePlaybackToken;
    const allowNetwork =
      !options?.offlineOnly && (typeof navigator === 'undefined' || navigator.onLine);
    const result = await playQariUrls(
      [`/api/qari?type=wbw&key=${audioKey}`],
      rate,
      token,
      allowNetwork,
      options
    );
    if (result.ok) {
      return {
        ok: true,
        source: 'qari-real',
        message: result.fromCache
          ? 'Playing cached Qari word'
          : 'Playing real Qari word (saved offline)',
      };
    }
  }
  return speakText(fallbackArabic, 'ar', rate, options);
}

export async function speakDirectAyah(
  surahNumber: number,
  ayahNumber: number,
  fallbackArabic: string,
  reciter: QariReciterId = 'husary',
  rate = 0.9,
  options?: { onStart?: () => void; onEnd?: () => void; offlineOnly?: boolean }
): Promise<SpeakResult> {
  stopSpeaking();
  const token = activePlaybackToken;
  const allowNetwork =
    !options?.offlineOnly && (typeof navigator === 'undefined' || navigator.onLine);
  const key = `${String(surahNumber).padStart(3, '0')}${String(ayahNumber).padStart(3, '0')}`;
  const result = await playQariUrls(
    [`/api/qari?type=ayah&key=${key}&reciter=${reciter}`],
    rate,
    token,
    allowNetwork,
    options
  );
  if (result.ok) {
    const label =
      reciter === 'husary'
        ? 'Sheikh Al-Husary'
        : reciter === 'alafasy'
        ? 'Sheikh Alafasy'
        : reciter === 'minshawi'
        ? 'Sheikh Al-Minshawi'
        : reciter === 'maher'
        ? 'Sheikh Al-Muaiqly'
        : 'Sheikh Al-Ghamadi';
    return {
      ok: true,
      source: 'qari-real',
      message: `${label} · ${surahNumber}:${ayahNumber}${result.fromCache ? ' (offline)' : ''}`,
    };
  }
  return speakText(fallbackArabic, 'ar', rate, options);
}

export async function preloadQariUrlsOffline(
  urls: string[],
  onProgress?: (done: number, total: number) => void
): Promise<{ cached: number; total: number; abortedEarly: boolean }> {
  let done = 0;
  let cached = 0;
  let consecutiveFailures = 0;
  let abortedEarly = false;

  for (const url of urls) {
    const res = await fetchOrReadCachedAudioBlob(url, true, QARI_FEED_TIMEOUT_MS);
    if (res) {
      cached += 1;
      consecutiveFailures = 0;
    } else {
      consecutiveFailures += 1;
    }
    done += 1;
    onProgress?.(done, urls.length);
    if (consecutiveFailures >= 3) {
      abortedEarly = true;
      break;
    }
  }
  return { cached, total: urls.length, abortedEarly };
}

export async function preloadLessonVoices(
  tiles: QaidaTile[],
  languages: LanguageCode[],
  reciter: QariReciterId = 'husary',
  onProgress?: (done: number, total: number) => void
): Promise<{ cached: number; total: number }> {
  const urls: string[] = [];
  for (const tile of tiles) {
    const qariSpec = getQariClipForId(tile.id);
    if (qariSpec?.letter) {
      urls.push(`/api/qari?type=letter&key=${qariSpec.letter}`);
    } else if (qariSpec?.ayah) {
      urls.push(`/api/qari?type=ayah&key=${qariSpec.ayah}&reciter=${reciter}`);
    } else if (qariSpec?.wbw) {
      for (const k of qariSpec.wbw) {
        urls.push(`/api/qari?type=wbw&key=${k}`);
      }
    }
    for (const lang of languages) {
      if (lang === 'ar' && qariSpec) continue;
      const raw = lang === 'ar' ? tile.speechAr : lang === 'ur' ? tile.speechUr : tile.speechEn;
      const text = prepareSpeechText(raw, lang);
      if (text) urls.push(buildTtsUrl(text, lang, false));
    }
  }

  let done = 0;
  let cached = 0;
  let consecutiveFailures = 0;
  for (const url of urls) {
    const res = await fetchOrReadCachedAudioBlob(url, true, DEFAULT_FEED_TIMEOUT_MS);
    if (res) {
      cached += 1;
      consecutiveFailures = 0;
    } else {
      consecutiveFailures += 1;
    }
    done += 1;
    onProgress?.(done, urls.length);
    if (consecutiveFailures >= 3) break;
  }
  return { cached, total: urls.length };
}

export function normalizeArabic(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىيی]/g, 'ي')
    .replace(/[ةهہ]/g, 'ه')
    .replace(/[کك]/g, 'ك')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateSpokenMatch(
  transcript: string,
  tile: QaidaTile
): { matched: boolean; score: number; matchedToken?: string; hint?: string } {
  const cleanTranscript = normalizeArabic(transcript);
  if (!cleanTranscript) {
    return { matched: false, score: 0 };
  }

  const words = cleanTranscript.split(' ').filter(Boolean);

  for (const rawToken of tile.matchTokens) {
    const token = normalizeArabic(rawToken);
    if (!token) continue;

    if (cleanTranscript === token) {
      return { matched: true, score: 1, matchedToken: rawToken };
    }
    if (token.length >= 2 && (cleanTranscript.includes(token) || words.includes(token))) {
      return { matched: true, score: 0.94, matchedToken: rawToken };
    }
    if (token.length === 1 && words.some((w) => w === token || w.startsWith(token))) {
      return { matched: true, score: 0.88, matchedToken: rawToken };
    }
    const dist = levenshtein(cleanTranscript, token);
    const maxLen = Math.max(cleanTranscript.length, token.length);
    if (maxLen >= 2 && 1 - dist / maxLen >= 0.62) {
      return { matched: true, score: 1 - dist / maxLen, matchedToken: rawToken };
    }
  }

  let best = 0;
  for (const rawToken of tile.matchTokens) {
    const token = normalizeArabic(rawToken);
    if (!token) continue;
    const dist = levenshtein(cleanTranscript, token);
    const maxLen = Math.max(cleanTranscript.length, token.length, 1);
    const sim = 1 - dist / maxLen;
    if (sim > best) best = sim;
  }

  const hint =
    tile.category === 'heavy'
      ? `Tip: ${tile.englishName} is a heavy letter — raise the back of your tongue.`
      : tile.category === 'throat'
      ? `Tip: ${tile.englishName} comes cleanly from the throat.`
      : tile.category === 'qalqalah'
      ? `Tip: Give ${tile.englishName} a light gentle echo when resting.`
      : undefined;

  return { matched: false, score: best, hint };
}

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array<number>(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export interface RecognitionHandle {
  stop: () => void;
}

export function startVoiceRecognition(
  lang: LanguageCode,
  callbacks: {
    onInterim?: (text: string) => void;
    onResult: (transcript: string, confidence: number) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): RecognitionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Voice recognition is not supported on this browser. Please use Chrome, Edge, or mark self-practice.'
    );
    callbacks.onEnd();
    return null;
  }

  const rec = new Ctor();
  rec.lang = lang === 'ar' ? 'ar-SA' : lang === 'ur' ? 'ur-PK' : 'en-US';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        callbacks.onResult(res[0]?.transcript ?? '', res[0]?.confidence ?? 0.7);
      } else {
        interim += res[0]?.transcript ?? '';
      }
    }
    if (interim) callbacks.onInterim?.(interim);
  };

  rec.onerror = (event) => {
    const code = event.error;
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      callbacks.onError(
        'Microphone permission denied. Ask a parent to allow microphone access in browser settings.'
      );
    } else if (code === 'network') {
      callbacks.onError(
        'Live voice recognition needs internet on this browser. Cached Arabic, Urdu, and English audio playback works fully offline.'
      );
    } else if (code === 'no-speech') {
      callbacks.onError('No voice heard. Tap the microphone and speak clearly.');
    } else if (code !== 'aborted') {
      callbacks.onError('Could not hear clearly. Please try again.');
    }
  };

  rec.onend = () => callbacks.onEnd();

  try {
    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    callbacks.onError('Microphone could not start. Please try again.');
    callbacks.onEnd();
    return null;
  }
}
