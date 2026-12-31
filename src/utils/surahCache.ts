import { DEFAULT_EN_EDITION, DEFAULT_UR_EDITION } from '../data/islamicSettings';
import type { CachedSurahData } from '../types';
import { fetchWithTimeout, hasServerProxy } from './voiceEngine';

const SURAH_WORDS_CACHE_NAME = 'arooj-surah-words-v1';
const SURAH_INDEX_KEY = 'arooj_cached_surahs_index_v1';
const SURAH_FEED_TIMEOUT_MS = 7500;

export interface SurahEditionOptions {
  enEdition?: string;
  urEdition?: string;
  extraEdition?: string;
  offlineOnly?: boolean;
}

function buildSurahUrl(
  surahNumber: number,
  enEdition?: string,
  urEdition?: string,
  extraEdition?: string
): string {
  const en = enEdition || DEFAULT_EN_EDITION;
  const ur = urEdition || DEFAULT_UR_EDITION;
  const extra = extraEdition || '';
  if (en === DEFAULT_EN_EDITION && ur === DEFAULT_UR_EDITION && !extra) {
    return `/api/surah/${surahNumber}`;
  }
  const params = new URLSearchParams({ en, ur });
  if (extra) params.set('extra', extra);
  return `/api/surah/${surahNumber}?${params.toString()}`;
}

function readCachedIndex(): number[] {
  try {
    const raw = window.localStorage.getItem(SURAH_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((n): n is number => typeof n === 'number' && n >= 1 && n <= 114);
    }
  } catch {
    // ignore
  }
  return [];
}

function writeCachedIndex(numbers: number[]): void {
  try {
    const uniqueSorted = Array.from(new Set(numbers)).sort((a, b) => a - b);
    window.localStorage.setItem(SURAH_INDEX_KEY, JSON.stringify(uniqueSorted));
  } catch {
    // ignore
  }
}

export async function getCachedSurahNumbers(): Promise<number[]> {
  const fromIndex = new Set<number>(readCachedIndex());
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SURAH_WORDS_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        const match = /\/api\/surah\/(\d+)/.exec(new URL(req.url).pathname);
        if (match) {
          fromIndex.add(Number(match[1]));
        }
      }
      const list = Array.from(fromIndex).sort((a, b) => a - b);
      writeCachedIndex(list);
      return list;
    } catch {
      // ignore
    }
  }
  return Array.from(fromIndex).sort((a, b) => a - b);
}

export async function readCachedSurah(
  surahNumber: number,
  options?: SurahEditionOptions
): Promise<CachedSurahData | null> {
  const exactUrl = buildSurahUrl(
    surahNumber,
    options?.enEdition,
    options?.urEdition,
    options?.extraEdition
  );
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SURAH_WORDS_CACHE_NAME);
      const matched = await cache.match(exactUrl);
      if (matched && matched.ok) {
        const data = (await matched.json()) as CachedSurahData;
        if (data && Array.isArray(data.ayahs) && data.ayahs.length > 0) {
          return data;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function readAnyCachedSurahEdition(surahNumber: number): Promise<CachedSurahData | null> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SURAH_WORDS_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        const parsed = new URL(req.url);
        if (parsed.pathname === `/api/surah/${surahNumber}`) {
          const matched = await cache.match(req);
          if (matched && matched.ok) {
            const data = (await matched.json()) as CachedSurahData;
            if (data && Array.isArray(data.ayahs) && data.ayahs.length > 0) {
              return data;
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

interface DirectEditionPayload {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
}

/**
 * Static GitHub Pages / Android WebView have no /api/surah backend.
 * Fetch the same key-free alquran.cloud + quran.com feeds directly so word-by-word
 * Arabic, Urdu, and English remain available online, then cache offline normally.
 */
async function fetchDirectSurahData(
  surahNumber: number,
  enEdition: string,
  urEdition: string,
  extraEdition: string
): Promise<CachedSurahData> {
  const editionsList = extraEdition
    ? `quran-uthmani,${enEdition},${urEdition},${extraEdition}`
    : `quran-uthmani,${enEdition},${urEdition}`;
  const alquranUrl = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editionsList}`;
  const quranComUrl = `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?words=true&word_fields=text_uthmani,transliteration&per_page=300`;

  const [editionsResult, wbwResult] = await Promise.allSettled([
    fetchWithTimeout(alquranUrl, SURAH_FEED_TIMEOUT_MS).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }),
    fetchWithTimeout(quranComUrl, 5500).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    }),
  ]);

  if (editionsResult.status !== 'fulfilled') {
    throw editionsResult.reason;
  }
  const data = editionsResult.value?.data as DirectEditionPayload[] | undefined;
  if (!Array.isArray(data) || data.length < 3) {
    throw new Error('Incomplete Surah data received.');
  }
  const [arEd, enEd, urEd, extraEd] = data;

  const wbwByAyah = new Map<
    number,
    Array<{
      id: string;
      position: number;
      textUthmani: string;
      transliteration?: string;
      translationEn?: string;
      audioKey?: string;
    }>
  >();
  let hasWordByWord = false;
  if (wbwResult.status === 'fulfilled') {
    const verses = wbwResult.value?.verses as
      | Array<{
          verse_number: number;
          words?: Array<{
            position: number;
            char_type_name?: string;
            text_uthmani?: string;
            transliteration?: { text?: string | null };
            translation?: { text?: string | null };
            audio_url?: string | null;
          }>;
        }>
      | undefined;
    if (Array.isArray(verses)) {
      for (const verse of verses) {
        const mapped = (verse.words ?? [])
          .filter((w) => w.char_type_name === 'word' && w.text_uthmani)
          .map((w) => {
            const match =
              typeof w.audio_url === 'string'
                ? /^wbw\/(\d{3}_\d{3}_\d{3})\.mp3$/.exec(w.audio_url)
                : null;
            return {
              id: `${surahNumber}:${verse.verse_number}:${w.position}`,
              position: w.position,
              textUthmani: w.text_uthmani ?? '',
              transliteration: w.transliteration?.text ?? undefined,
              translationEn: w.translation?.text ?? undefined,
              audioKey: match ? match[1] : undefined,
            };
          });
        if (mapped.length > 0) {
          wbwByAyah.set(verse.verse_number, mapped);
          hasWordByWord = true;
        }
      }
    }
  }

  const ayahs = arEd.ayahs.map((ayah, idx) => {
    const cleanAr = ayah.text.replace(/^\uFEFF/, '').trim();
    const wbwWords = wbwByAyah.get(ayah.numberInSurah);
    const fallbackWords = cleanAr
      .split(/\s+/)
      .filter(Boolean)
      .map((token, wi) => ({
        id: `${surahNumber}:${ayah.numberInSurah}:${wi + 1}`,
        position: wi + 1,
        textUthmani: token,
      }));
    return {
      numberInSurah: ayah.numberInSurah,
      globalNumber: ayah.number,
      textAr: cleanAr,
      textEn: (enEd.ayahs[idx]?.text ?? '').trim(),
      textUr: (urEd.ayahs[idx]?.text ?? '').trim(),
      textExtra: extraEd ? (extraEd.ayahs[idx]?.text ?? '').trim() : undefined,
      words: wbwWords && wbwWords.length > 0 ? wbwWords : fallbackWords,
    };
  });

  return {
    number: arEd.number,
    nameAr: arEd.name,
    englishName: arEd.englishName,
    englishNameTranslation: arEd.englishNameTranslation,
    revelationType: arEd.revelationType,
    numberOfAyahs: arEd.numberOfAyahs,
    hasWordByWord,
    enEdition,
    urEdition,
    extraEdition: extraEdition || undefined,
    cachedAt: Date.now(),
    source: hasWordByWord ? 'alquran.cloud + quran.com' : 'alquran.cloud',
    ayahs,
  };
}

export async function loadSurahOfflineFirst(
  surahNumber: number,
  options?: SurahEditionOptions
): Promise<{
  ok: boolean;
  data?: CachedSurahData;
  source?: 'cache' | 'live';
  error?: string;
  timedOut?: boolean;
}> {
  // Tier 1: Once opened in the selected translation edition, read instantly offline
  const cached = await readCachedSurah(surahNumber, options);
  if (cached) {
    return { ok: true, data: cached, source: 'cache' };
  }

  const isOffline =
    Boolean(options?.offlineOnly) || (typeof navigator !== 'undefined' && !navigator.onLine);
  if (isOffline) {
    // Graceful offline fallback: if another translation edition of this Surah is already cached, serve it
    const anyEdition = await readAnyCachedSurahEdition(surahNumber);
    if (anyEdition) {
      return { ok: true, data: anyEdition, source: 'cache' };
    }
    return {
      ok: false,
      error:
        'This Surah has not been opened offline yet. Connect briefly once to save its Arabic words and translations on this device.',
    };
  }

  // Tier 2: Key-free direct feeds (static Pages/WebView) or dev server proxy
  const enEdition = options?.enEdition || DEFAULT_EN_EDITION;
  const urEdition = options?.urEdition || DEFAULT_UR_EDITION;
  const extraEdition = options?.extraEdition || '';
  const url = buildSurahUrl(surahNumber, enEdition, urEdition, extraEdition);
  try {
    const useProxy = await hasServerProxy();
    let data: CachedSurahData;
    let cacheResponse: Response;

    if (useProxy) {
      const res = await fetchWithTimeout(url, SURAH_FEED_TIMEOUT_MS);
      if (!res.ok) {
        const anyEdition = await readAnyCachedSurahEdition(surahNumber);
        if (anyEdition) return { ok: true, data: anyEdition, source: 'cache' };
        return {
          ok: false,
          timedOut: res.status === 504,
          error:
            res.status === 504
              ? 'Connection timed out on slow Wi-Fi. Previously opened Surahs remain readable offline.'
              : 'Surah words feed is temporarily unavailable. Previously opened Surahs stay readable offline.',
        };
      }
      cacheResponse = res.clone();
      data = (await res.json()) as CachedSurahData;
    } else {
      data = await fetchDirectSurahData(surahNumber, enEdition, urEdition, extraEdition);
      cacheResponse = new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!data || !Array.isArray(data.ayahs) || data.ayahs.length === 0) {
      return { ok: false, error: 'Received incomplete Surah data.' };
    }

    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await window.caches.open(SURAH_WORDS_CACHE_NAME);
        await cache.put(url, cacheResponse);
      } catch {
        // storage quota full
      }
    }

    const nextIndex = readCachedIndex();
    nextIndex.push(surahNumber);
    writeCachedIndex(nextIndex);

    return { ok: true, data, source: 'live' };
  } catch (err) {
    const anyEdition = await readAnyCachedSurahEdition(surahNumber);
    if (anyEdition) {
      return { ok: true, data: anyEdition, source: 'cache' };
    }
    const timedOut = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      timedOut,
      error: timedOut
        ? 'Network timed out after 7.5s. Falling back cleanly so the app never hangs.'
        : 'Could not reach Surah feed right now. Check Wi-Fi or open a saved offline Surah.',
    };
  }
}

export async function removeCachedSurah(surahNumber: number): Promise<void> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(SURAH_WORDS_CACHE_NAME);
      const keys = await cache.keys();
      for (const req of keys) {
        if (new URL(req.url).pathname === `/api/surah/${surahNumber}`) {
          await cache.delete(req);
        }
      }
    } catch {
      // ignore
    }
  }
  const filtered = readCachedIndex().filter((n) => n !== surahNumber);
  writeCachedIndex(filtered);
}
