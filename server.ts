import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_LANGS = new Set([
  'ar',
  'ur',
  'en',
  'id',
  'tr',
  'bn',
  'ms',
  'fr',
  'es',
  'hi',
  'ru',
  'de',
]);
const MAX_TEXT_LENGTH = 220;
const MAX_CACHE_ENTRIES = 450;

const MAX_SURAH_CACHE_ENTRIES = 60;
const TTS_TIMEOUT_MS = 6500;
const QARI_TIMEOUT_MS = 7500;
const SURAH_TIMEOUT_MS = 7000;
const WBW_TIMEOUT_MS = 5500;

// Strict allowlists of verified key-free api.alquran.cloud translation editions
const ALLOWED_EN_EDITIONS = new Set([
  'en.asad',
  'en.sahih',
  'en.pickthall',
  'en.yusufali',
  'en.hilali',
  'en.shakir',
  'en.qarai',
]);
const ALLOWED_UR_EDITIONS = new Set([
  'ur.jalandhry',
  'ur.kanzuliman',
  'ur.junagarhi',
  'ur.maududi',
  'ur.qadri',
  'ur.ahmedali',
  'ur.jawadi',
  'ur.najafi',
]);
const ALLOWED_EXTRA_EDITIONS = new Set([
  'id.indonesian',
  'tr.diyanet',
  'bn.bengali',
  'ms.basmeih',
  'fr.hamidullah',
  'es.cortes',
  'fa.makarem',
  'hi.hindi',
  'ru.kuliev',
  'de.aburida',
]);

// Strict allowlist of real 128kbps human-recorded Arabic alphabet MP3s (zero SSRF)
const ALLOWED_LETTER_FILES = new Set([
  '1_alif.mp3',
  '2_baa.mp3',
  '3_taa.mp3',
  '4_thaa.mp3',
  '5_jeem.mp3',
  '6_haa.mp3',
  '7_khaa.mp3',
  '8_daal.mp3',
  '9_zaal.mp3',
  '10_raa.mp3',
  '11_zaa.mp3',
  '12_seen.mp3',
  '13_sheen.mp3',
  '14_saad.mp3',
  '15_daad.mp3',
  '16_taah.mp3',
  '17_zhaa.mp3',
  '18_ain.mp3',
  '19_ghain.mp3',
  '20_faa.mp3',
  '21_qaaf.mp3',
  '22_kaaf.mp3',
  '23_laam.mp3',
  '24_meem.mp3',
  '25_noon.mp3',
  '26_haah.mp3',
  '27_waw.mp3',
  '28_hamzah.mp3',
  '29_laaa.mp3',
  '30_yaa.mp3',
]);

// In-memory LRU cache for instant repeat voice playback
const ttsCache = new Map<string, Buffer>();
// In-memory LRU cache for opened Surahs + word-by-word data keyed by surah+editions
const surahCache = new Map<string, Record<string, unknown>>();

function putInCache(key: string, buffer: Buffer): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  }
  ttsCache.set(key, buffer);
  if (ttsCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
}

function putSurahInCache(cacheKey: string, payload: Record<string, unknown>): void {
  if (surahCache.has(cacheKey)) {
    surahCache.delete(cacheKey);
  }
  surahCache.set(cacheKey, payload);
  if (surahCache.size > MAX_SURAH_CACHE_ENTRIES) {
    const oldest = surahCache.keys().next().value;
    if (oldest !== undefined) {
      surahCache.delete(oldest);
    }
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const upstream = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AroojNooraniQaida/1.0)',
        Accept: 'application/json',
      },
    });
    if (!upstream.ok) {
      throw new Error(`HTTP ${upstream.status}`);
    }
    return await upstream.json();
  } finally {
    clearTimeout(timeout);
  }
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

async function fetchNaturalVoiceMP3(lang: string, text: string, slow: boolean): Promise<Buffer> {
  // Verified against live feed: ttsspeed=1 is natural human prosody; ttsspeed=0.24 is clear slow teacher prosody
  const speed = slow ? '0.24' : '1';
  const url = new URL('https://translate.googleapis.com/translate_tts');
  url.searchParams.set('ie', 'UTF-8');
  url.searchParams.set('client', 'tw-ob');
  url.searchParams.set('tl', lang);
  url.searchParams.set('ttsspeed', speed);
  url.searchParams.set('q', text);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TTS_TIMEOUT_MS);

  try {
    const upstream = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AroojNooraniQaida/1.0)',
        Accept: 'audio/mpeg, audio/*;q=0.9, */*;q=0.5',
      },
    });

    if (!upstream.ok) {
      throw new Error(`Upstream TTS HTTP ${upstream.status}`);
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.includes('audio')) {
      throw new Error('Upstream did not return audio');
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength < 128) {
      throw new Error('Received empty audio buffer');
    }

    return Buffer.from(arrayBuf);
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, keyFree: true, offlineReady: true });
  });

  // Key-free natural voice proxy for Arabic, Urdu, and English
  app.get('/api/tts', async (req: Request, res: Response) => {
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
    const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const slow = req.query.slow === '1' || req.query.slow === 'true';

    if (!ALLOWED_LANGS.has(rawLang)) {
      res.status(400).json({ error: 'Unsupported language code.' });
      return;
    }

    // Sanitize control characters & clamp length
    const cleanText = rawText.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanText || cleanText.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: 'Text must be between 1 and 220 characters.' });
      return;
    }

    const cacheKey = `${rawLang}|${slow ? '1' : '0'}|${cleanText}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      putInCache(cacheKey, cached);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(cached.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Voice-Cache', 'HIT');
      res.send(cached);
      return;
    }

    try {
      const audioBuf = await fetchNaturalVoiceMP3(rawLang, cleanText, slow);
      putInCache(cacheKey, audioBuf);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(audioBuf.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Voice-Cache', 'MISS');
      res.send(audioBuf);
    } catch (err) {
      const timedOut = isAbortError(err);
      res.status(timedOut ? 504 : 502).json({
        error: timedOut ? 'Voice service timed out.' : 'Voice service temporarily unavailable.',
      });
    }
  });

  // Real studio-recorded human Qari recitation proxy (strict allowlist, zero SSRF)
  app.get('/api/qari', async (req: Request, res: Response) => {
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const key = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    const reciter = typeof req.query.reciter === 'string' ? req.query.reciter.trim() : 'husary';

    let targetUrl = '';
    if (type === 'letter' && ALLOWED_LETTER_FILES.has(key)) {
      targetUrl = `https://raw.githubusercontent.com/adnan/Arabic-Alphabet/master/sounds/${key}`;
    } else if (type === 'wbw' && /^\d{3}_\d{3}_\d{3}$/.test(key)) {
      targetUrl = `https://audio.qurancdn.com/wbw/${key}.mp3`;
    } else if (type === 'ayah' && /^\d{6}$/.test(key)) {
      if (reciter === 'husary') {
        targetUrl = `https://everyayah.com/data/Husary_Muallim_128kbps/${key}.mp3`;
      } else if (reciter === 'alafasy') {
        const surah = parseInt(key.slice(0, 3), 10);
        const ayah = parseInt(key.slice(3, 6), 10);
        targetUrl = `https://everyayah.com/data/Alafasy_128kbps/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;
      } else if (reciter === 'minshawi') {
        targetUrl = `https://everyayah.com/data/Minshawy_Murattal_128kbps/${key}.mp3`;
      } else if (reciter === 'maher') {
        targetUrl = `https://everyayah.com/data/MaherAlMuaiqly128kbps/${key}.mp3`;
      } else if (reciter === 'ghamadi') {
        targetUrl = `https://everyayah.com/data/Ghamadi_40kbps/${key}.mp3`;
      } else {
        res.status(400).json({ error: 'Unsupported reciter.' });
        return;
      }
    } else {
      res.status(400).json({ error: 'Invalid Qari audio reference.' });
      return;
    }

    const cacheKey = `qari|${targetUrl}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      putInCache(cacheKey, cached);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(cached.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Voice-Cache', 'HIT');
      res.send(cached);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), QARI_TIMEOUT_MS);
    try {
      const upstream = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AroojNooraniQaida/1.0)',
          Accept: 'audio/mpeg, audio/*;q=0.9',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Qari recording unavailable.' });
        return;
      }
      const ct = upstream.headers.get('content-type') || '';
      if (!ct.includes('audio')) {
        res.status(502).json({ error: 'Unexpected audio response.' });
        return;
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength < 256) {
        res.status(502).json({ error: 'Empty Qari recording.' });
        return;
      }
      putInCache(cacheKey, buf);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', String(buf.length));
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Voice-Cache', 'MISS');
      res.send(buf);
    } catch (err) {
      const timedOut = isAbortError(err);
      res.status(timedOut ? 504 : 502).json({
        error: timedOut ? 'Qari audio timed out.' : 'Qari audio temporarily unavailable.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Key-free Quran Surah & word-by-word proxy (strictly 1..114, zero API key, cached offline)
  app.get('/api/surah/:id', async (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!/^\d{1,3}$/.test(rawId)) {
      res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
      return;
    }
    const surahNumber = Number(rawId);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
      return;
    }

    const rawEn = typeof req.query.en === 'string' ? req.query.en.trim() : 'en.asad';
    const rawUr = typeof req.query.ur === 'string' ? req.query.ur.trim() : 'ur.jalandhry';
    const rawExtra = typeof req.query.extra === 'string' ? req.query.extra.trim() : '';
    const enEdition = ALLOWED_EN_EDITIONS.has(rawEn) ? rawEn : 'en.asad';
    const urEdition = ALLOWED_UR_EDITIONS.has(rawUr) ? rawUr : 'ur.jalandhry';
    const extraEdition = ALLOWED_EXTRA_EDITIONS.has(rawExtra) ? rawExtra : '';
    const cacheKey = `${surahNumber}|${enEdition}|${urEdition}|${extraEdition}`;

    const cached = surahCache.get(cacheKey);
    if (cached) {
      putSurahInCache(cacheKey, cached);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Surah-Cache', 'HIT');
      res.json(cached);
      return;
    }

    const editionsList = extraEdition
      ? `quran-uthmani,${enEdition},${urEdition},${extraEdition}`
      : `quran-uthmani,${enEdition},${urEdition}`;
    const alquranUrl = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editionsList}`;
    const quranComUrl = `https://api.quran.com/api/v4/verses/by_chapter/${surahNumber}?words=true&word_fields=text_uthmani,transliteration&per_page=300`;

    try {
      const [editionsResult, wbwResult] = await Promise.allSettled([
        fetchJsonWithTimeout(alquranUrl, SURAH_TIMEOUT_MS),
        fetchJsonWithTimeout(quranComUrl, WBW_TIMEOUT_MS),
      ]);

      if (editionsResult.status !== 'fulfilled') {
        const timedOut = isAbortError(editionsResult.reason);
        res.status(timedOut ? 504 : 502).json({
          error: timedOut
            ? 'Surah feed timed out on slow connection.'
            : 'Surah feed temporarily unavailable.',
        });
        return;
      }

      const rawEditions = editionsResult.value as {
        data?: Array<{
          number: number;
          name: string;
          englishName: string;
          englishNameTranslation: string;
          revelationType: string;
          numberOfAyahs: number;
          ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
        }>;
      };

      const data = rawEditions.data;
      if (!Array.isArray(data) || data.length < 3) {
        res.status(502).json({ error: 'Incomplete Surah data received.' });
        return;
      }

      const [arEd, enEd, urEd, extraEd] = data;

      // Map optional word-by-word data keyed by verse_number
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
        const wbwJson = wbwResult.value as {
          verses?: Array<{
            verse_number: number;
            words?: Array<{
              id: number;
              position: number;
              char_type_name?: string;
              text_uthmani?: string;
              audio_url?: string | null;
              transliteration?: { text?: string | null };
              translation?: { text?: string | null };
            }>;
          }>;
        };

        if (Array.isArray(wbwJson.verses)) {
          for (const verse of wbwJson.verses) {
            if (!Array.isArray(verse.words)) continue;
            const mapped = verse.words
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

      const payload: Record<string, unknown> = {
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

      putSurahInCache(cacheKey, payload);
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Surah-Cache', 'MISS');
      res.json(payload);
    } catch (err) {
      const timedOut = isAbortError(err);
      res.status(timedOut ? 504 : 502).json({
        error: timedOut
          ? 'Surah feed timed out on slow connection.'
          : 'Surah feed temporarily unavailable.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath, { maxAge: '7d' }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Arooj Noorani Qaida server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
