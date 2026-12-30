/**
 * Keyless Quran text + audio API (ported from the MyDesk reference).
 * Sources: api.alquran.cloud, api.quran.com, cdn.islamic.network, everyayah.com,
 * cdn.mp3quran.net, d.quranenc.com, archive.org — all free, no API keys.
 */
import {
  VOICE_OPTIONS,
  buildSurahSpokenAudioUrl,
  buildVerseAudioUrl,
  getRequiredAudioEditions,
  getTextEdition,
} from './quranLanguages';
import type { UrduTranslationId } from '../types';

const SURAH_CACHE_PREFIX = 'arooj_surah_v1_';

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

export const URDU_TRANSLATIONS: {
  id: UrduTranslationId;
  label: string;
  urduName: string;
}[] = [
  { id: 'ur.jawadi', label: 'Allama Zeeshan Haider Jawadi', urduName: 'علامہ ذیشان حیدر جوادی' },
  { id: 'ur.najafi', label: 'Allama Muhammad Hussain Najafi', urduName: 'علامہ محمد حسین نجفی' },
  { id: 'ur.jalandhry', label: 'Fateh Muhammad Jalandhry', urduName: 'فتح محمد جالندہری' },
  { id: 'ur.ahmedali', label: 'Ahmed Ali', urduName: 'احمد علی' },
  { id: 'ur.kanzuliman', label: 'Ahmed Raza Khan (Kanzul Iman)', urduName: 'احمد رضا خان' },
  { id: 'ur.qadri', label: 'Dr. Tahir-ul-Qadri', urduName: 'طاہر القادری' },
  { id: 'ur.maududi', label: 'Syed Abul A’la Maududi', urduName: 'ابوالاعلیٰ مودودی' },
  { id: 'ur.junagarhi', label: 'Muhammad Junagarhi', urduName: 'محمد جوناگڑھی' },
];

export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface QuranAyahItem {
  number: number; // global 1..6236
  numberInSurah: number;
  arabic: string;
  english: string;
  urdu: string;
  /** Text of the currently selected translation edition. */
  translationText: string;
  /** Verse-by-verse audio URL per voice ID (see quranLanguages.ts). */
  audioTracks: Record<string, string>;
  audioAr: string;
  audioArAlt?: string;
  audioUr: string;
  audioUrAlt?: string;
  audioEn: string;
  audioEnAlt?: string;
}

export interface SurahBundle {
  meta: SurahMeta;
  ayahs: QuranAyahItem[];
  /** Surah-level spoken translation MP3 per voice ID (e.g. Bengali / Filipino). */
  spokenSurahAudio: Record<string, string>;
}

const SURAH_LIST_KEY = 'arooj_surah_list_v1';

/**
 * Fetches all 114 Surahs metadata from Al-Quran Cloud (free, no key, cached locally).
 */
export async function fetchSurahList(): Promise<SurahMeta[]> {
  try {
    const cached = window.localStorage.getItem(SURAH_LIST_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahMeta[];
      if (Array.isArray(parsed) && parsed.length === 114) return parsed;
    }
  } catch {
    // Ignore storage issues
  }

  const res = await fetchWithTimeout('https://api.alquran.cloud/v1/surah');
  if (!res.ok) throw new Error('Could not load Surah list');
  const json = await res.json();
  const data = Array.isArray(json?.data) ? json.data : [];
  const list: SurahMeta[] = data.map((s: Record<string, unknown>) => ({
    number: Number(s.number),
    name: String(s.name ?? ''),
    englishName: String(s.englishName ?? ''),
    englishNameTranslation: String(s.englishNameTranslation ?? ''),
    numberOfAyahs: Number(s.numberOfAyahs ?? 0),
    revelationType: String(s.revelationType ?? ''),
  }));

  try {
    window.localStorage.setItem(SURAH_LIST_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota issues
  }
  return list;
}

interface RawAyahNode {
  number?: number;
  numberInSurah?: number;
  text?: string;
  audio?: string;
  audioSecondary?: string[];
}

interface RawEditionNode {
  edition?: { identifier?: string };
  number?: number;
  name?: string;
  englishName?: string;
  englishNameTranslation?: string;
  numberOfAyahs?: number;
  revelationType?: string;
  ayahs?: RawAyahNode[];
}

/**
 * Fetches a full Surah with Arabic Uthmani, the selected translation text (any supported
 * language), and verse-by-verse / surah-by-surah audio URLs for all free voice options.
 */
export async function fetchSurahWithAudio(
  surahNumber: number,
  textEditionId: string = 'en.sahih'
): Promise<SurahBundle> {
  const selectedEdition = getTextEdition(textEditionId);
  const cacheKey = `${SURAH_CACHE_PREFIX}${surahNumber}_${selectedEdition.id}`;
  try {
    const cached = window.localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahBundle;
      if (
        parsed?.meta &&
        Array.isArray(parsed?.ayahs) &&
        parsed.ayahs.length > 0 &&
        parsed.spokenSurahAudio
      ) {
        // Backfill audio URLs for voices added after this surah was cached offline.
        for (const ayah of parsed.ayahs) {
          if (!ayah.audioTracks) ayah.audioTracks = {};
          for (const voice of VOICE_OPTIONS) {
            if (voice.kind === 'surah') continue;
            if (!ayah.audioTracks[voice.id]) {
              ayah.audioTracks[voice.id] = buildVerseAudioUrl(
                voice,
                surahNumber,
                ayah.numberInSurah,
                ayah.number
              );
            }
          }
        }
        return parsed;
      }
    }
  } catch {
    // Ignore storage read issues
  }

  const editionIds = Array.from(
    new Set([
      'quran-uthmani',
      'en.sahih',
      'ur.jawadi',
      ...(selectedEdition.source === 'alquran' && selectedEdition.editionId
        ? [selectedEdition.editionId]
        : []),
      ...getRequiredAudioEditions(),
    ])
  );
  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editionIds.join(',')}`;
  const res = await fetchWithTimeout(url, 20000);
  if (!res.ok) throw new Error('Could not load Surah audio');
  const json = await res.json();
  const list: RawEditionNode[] = Array.isArray(json?.data) ? json.data : [];

  const findEd = (id: string) =>
    list.find((d) => d?.edition?.identifier?.includes(id));

  const arText = findEd('quran-uthmani');
  const enText = findEd('en.sahih');
  const urText = findEd('ur.jawadi');
  const selectedText =
    selectedEdition.source === 'alquran' && selectedEdition.editionId
      ? findEd(selectedEdition.editionId) ?? enText
      : null;

  if (!arText?.ayahs?.length) {
    throw new Error('Surah verses unavailable');
  }

  // Quran.com fallback for languages/translations not on Al-Quran Cloud (e.g. Filipino/Tagalog)
  let quranComTexts: string[] | null = null;
  if (selectedEdition.source === 'qurancom' && selectedEdition.resourceId) {
    try {
      const qcUrl = `https://api.quran.com/api/v4/quran/translations/${selectedEdition.resourceId}?chapter_number=${surahNumber}`;
      const qcRes = await fetchWithTimeout(qcUrl, 12000);
      if (qcRes.ok) {
        const qcJson = await qcRes.json();
        const rows = Array.isArray(qcJson?.translations) ? qcJson.translations : [];
        if (rows.length === arText.ayahs.length) {
          quranComTexts = rows.map((r: { text?: unknown }) =>
            String(typeof r.text === 'string' ? r.text.replace(/<[^>]+>/g, '') : '')
          );
        }
      }
    } catch {
      // Fall back to English if Quran.com is unreachable
    }
  }

  const ayahs: QuranAyahItem[] = arText.ayahs.map((a, idx) => {
    const globalNum = Number(a.number ?? 1);
    const numberInSurah = Number(a.numberInSurah ?? idx + 1);
    const audioTracks: Record<string, string> = {};
    for (const voice of VOICE_OPTIONS) {
      if (voice.kind === 'surah') continue;
      const node = voice.editionId
        ? findEd(voice.editionId)?.ayahs?.[idx]
        : undefined;
      audioTracks[voice.id] =
        node?.audio || buildVerseAudioUrl(voice, surahNumber, numberInSurah, globalNum);
    }
    const primary = findEd('ar.alafasy')?.ayahs?.[idx];
    const urNode = findEd('ur.khan')?.ayahs?.[idx];
    const enNode = findEd('en.walk')?.ayahs?.[idx];
    const translationText =
      quranComTexts?.[idx] ??
      selectedText?.ayahs?.[idx]?.text ??
      enText?.ayahs?.[idx]?.text ??
      '';

    return {
      number: globalNum,
      numberInSurah,
      arabic: String(a.text ?? ''),
      english: String(enText?.ayahs?.[idx]?.text ?? ''),
      urdu: String(urText?.ayahs?.[idx]?.text ?? ''),
      translationText,
      audioTracks,
      audioAr:
        primary?.audio ||
        `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`,
      audioArAlt: primary?.audioSecondary?.[0],
      audioUr:
        urNode?.audio ||
        `https://cdn.islamic.network/quran/audio/64/ur.khan/${globalNum}.mp3`,
      audioUrAlt: urNode?.audioSecondary?.[0],
      audioEn:
        enNode?.audio ||
        `https://cdn.islamic.network/quran/audio/192/en.walk/${globalNum}.mp3`,
      audioEnAlt: enNode?.audioSecondary?.[0],
    };
  });

  const spokenSurahAudio: Record<string, string> = {};
  for (const voice of VOICE_OPTIONS) {
    if (voice.kind !== 'surah') continue;
    const audioUrl = buildSurahSpokenAudioUrl(voice, surahNumber);
    if (audioUrl) spokenSurahAudio[voice.id] = audioUrl;
  }

  const result: SurahBundle = {
    meta: {
      number: Number(arText.number ?? surahNumber),
      name: String(arText.name ?? ''),
      englishName: String(arText.englishName ?? `Surah ${surahNumber}`),
      englishNameTranslation: String(arText.englishNameTranslation ?? ''),
      numberOfAyahs: Number(arText.numberOfAyahs ?? ayahs.length),
      revelationType: String(arText.revelationType ?? ''),
    },
    ayahs,
    spokenSurahAudio,
  };

  // Cache for offline reading; evict older cached Surahs if quota is tight
  try {
    window.localStorage.setItem(cacheKey, JSON.stringify(result));
  } catch {
    try {
      const keys = Object.keys(window.localStorage).filter((k) =>
        k.startsWith(SURAH_CACHE_PREFIX)
      );
      for (const oldKey of keys.slice(0, 3)) {
        window.localStorage.removeItem(oldKey);
      }
      window.localStorage.setItem(cacheKey, JSON.stringify(result));
    } catch {
      // Ignore if still over quota
    }
  }

  return result;
}

