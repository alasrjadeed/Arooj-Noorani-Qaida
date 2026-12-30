import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  HelpCircle,
  Mic,
  MicOff,
  Play,
  Repeat,
  Square,
  Star,
  Volume2,
} from 'lucide-react';
import {
  QAIDA_LESSONS,
  getTajweedColorClass,
  getTajweedLabel,
} from '../data/qaidaLessons';
import type {
  ChildProfile,
  DisplaySettings,
  LanguageCode,
  ParentalSettings,
  QaidaLesson,
  QaidaTile,
} from '../types';
import { getQariClipForId } from '../data/qariAudio';
import {
  evaluateSpokenMatch,
  playChime,
  preloadLessonVoices,
  speakText,
  speakTileArabic,
  startVoiceRecognition,
  stopSpeaking,
  type RecognitionHandle,
} from '../utils/voiceEngine';

interface LessonViewProps {
  lesson: QaidaLesson;
  profile: ChildProfile;
  parental: ParentalSettings;
  display: DisplaySettings;
  initialTileId?: string;
  onBack: () => void;
  onNavigateLesson: (lessonId: number) => void;
  onUpdateResumePoint?: (lessonId: number, tileId: string) => void;
  onRecordPractice: (
    tileId: string,
    payload: {
      mastered?: boolean;
      voiceAttempt?: boolean;
      voiceCorrect?: boolean;
      quizAttempt?: boolean;
      quizCorrect?: boolean;
      starsEarned?: number;
    }
  ) => void;
}

export const LessonView: React.FC<LessonViewProps> = ({
  lesson,
  profile,
  parental,
  display,
  initialTileId,
  onBack,
  onNavigateLesson,
  onUpdateResumePoint,
  onRecordPractice,
}) => {
  const resolveTileId = (candidate?: string) => {
    if (candidate && lesson.tiles.some((t) => t.id === candidate)) return candidate;
    return lesson.tiles[0].id;
  };

  const [selectedId, setSelectedId] = useState<string>(() => resolveTileId(initialTileId));
  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [voiceLang, setVoiceLang] = useState<LanguageCode>(parental.defaultLanguage);
  const [recLang, setRecLang] = useState<LanguageCode>('ar');
  const [speaking, setSpeaking] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState('');
  const [isAutoReading, setIsAutoReading] = useState(false);
  const [cachingState, setCachingState] = useState<{ active: boolean; done: number; total: number; finished: boolean }>({
    active: false,
    done: 0,
    total: 0,
    finished: false,
  });
  const autoReadCancelRef = useRef(false);

  // Voice Recognition state
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [recFeedback, setRecFeedback] = useState<{
    status: 'idle' | 'matched' | 'retry' | 'error';
    message: string;
    heard?: string;
  }>({ status: 'idle', message: '' });
  const recHandleRef = useRef<RecognitionHandle | null>(null);

  // Quiz state
  const [quizTarget, setQuizTarget] = useState<QaidaTile | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{
    status: 'idle' | 'correct' | 'wrong';
    message: string;
  }>({ status: 'idle', message: '' });
  const [quizStreak, setQuizStreak] = useState(0);

  // Reset selected tile when switching lessons (respecting resume tile when provided)
  useEffect(() => {
    const nextTileId =
      initialTileId && lesson.tiles.some((t) => t.id === initialTileId)
        ? initialTileId
        : lesson.tiles[0].id;
    setSelectedId(nextTileId);
    onUpdateResumePoint?.(lesson.id, nextTileId);
    setRecFeedback({ status: 'idle', message: '' });
    setInterimText('');
    setMode('learn');
    autoReadCancelRef.current = true;
    setIsAutoReading(false);
    stopSpeaking();
    recHandleRef.current?.stop();
  }, [lesson.id, initialTileId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      autoReadCancelRef.current = true;
      stopSpeaking();
      recHandleRef.current?.stop();
    };
  }, []);

  const selectedTile = useMemo(() => {
    return lesson.tiles.find((t) => t.id === selectedId) ?? lesson.tiles[0];
  }, [lesson.tiles, selectedId]);

  const selectedIndex = lesson.tiles.findIndex((t) => t.id === selectedTile.id);
  const selectedProgress = profile.tileProgress[selectedTile.id];

  const handlePlay = async (tile: QaidaTile, lang: LanguageCode, times = 1) => {
    autoReadCancelRef.current = true;
    setIsAutoReading(false);
    const text =
      lang === 'ar' ? tile.speechAr : lang === 'ur' ? tile.speechUr : tile.speechEn;

    for (let i = 0; i < times; i++) {
      setSpeaking(lang);
      const res =
        lang === 'ar'
          ? await speakTileArabic(tile, parental.reciter, parental.speechRate, {
              offlineOnly: parental.offlineOnlyAudio,
              onEnd: () => {
                if (i === times - 1) setSpeaking(null);
              },
            })
          : await speakText(text, lang, parental.speechRate, {
              offlineOnly: parental.offlineOnlyAudio,
              onEnd: () => {
                if (i === times - 1) setSpeaking(null);
              },
            });
      if (i === 0 && res.message) setVoiceNote(res.message);
      if (i < times - 1) {
        await new Promise((r) => window.setTimeout(r, 420));
      }
    }
    setSpeaking(null);
    onRecordPractice(tile.id, { mastered: false });
  };

  const handleCacheLesson = async () => {
    if (cachingState.active) return;
    setCachingState({ active: true, done: 0, total: lesson.tiles.length * 3, finished: false });
    const res = await preloadLessonVoices(
      lesson.tiles,
      ['ar', 'ur', 'en'],
      parental.reciter,
      (done, total) => {
        setCachingState({ active: true, done, total, finished: false });
      }
    );
    setCachingState({ active: false, done: res.cached, total: res.total, finished: true });
    setVoiceNote(`Saved ${res.cached}/${res.total} Qari & voice clips offline for Lesson ${lesson.number}.`);
  };

  const handleSelectTile = (tile: QaidaTile) => {
    if (mode === 'quiz' && quizTarget) {
      if (tile.id === quizTarget.id) {
        playChime('success');
        setQuizStreak((s) => s + 1);
        setQuizFeedback({
          status: 'correct',
          message: `Well done! That is ${quizTarget.englishName} (${quizTarget.urduName}).`,
        });
        onRecordPractice(tile.id, {
          quizAttempt: true,
          quizCorrect: true,
          mastered: true,
          starsEarned: 2,
        });
        window.setTimeout(() => pickNextQuizTarget(tile.id), 1200);
      } else {
        playChime('retry');
        setQuizStreak(0);
        setQuizFeedback({
          status: 'wrong',
          message: `You tapped ${tile.englishName}. Listen again and find the matching letter.`,
        });
        onRecordPractice(quizTarget.id, { quizAttempt: true, quizCorrect: false });
      }
      return;
    }

    playChime('tap');
    setSelectedId(tile.id);
    onUpdateResumePoint?.(lesson.id, tile.id);
    setRecFeedback({ status: 'idle', message: '' });
    setInterimText('');
    void handlePlay(tile, voiceLang, 1);
  };

  const handleAutoReadLesson = async () => {
    if (isAutoReading) {
      autoReadCancelRef.current = true;
      setIsAutoReading(false);
      stopSpeaking();
      setSpeaking(null);
      return;
    }

    autoReadCancelRef.current = false;
    setIsAutoReading(true);

    for (const tile of lesson.tiles) {
      if (autoReadCancelRef.current) break;
      setSelectedId(tile.id);
      onUpdateResumePoint?.(lesson.id, tile.id);
      setSpeaking('ar');
      const res = await speakTileArabic(tile, parental.reciter, parental.speechRate, {
        offlineOnly: parental.offlineOnlyAudio,
      });
      if (res.message) setVoiceNote(res.message);
      if (autoReadCancelRef.current) break;
      await new Promise((r) => window.setTimeout(r, 550));
    }

    setIsAutoReading(false);
    setSpeaking(null);
  };

  const handleToggleMic = () => {
    if (!parental.allowMicrophone) {
      setRecFeedback({
        status: 'error',
        message: 'Microphone practice is turned off in Parental Controls.',
      });
      return;
    }

    if (isListening) {
      recHandleRef.current?.stop();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setSpeaking(null);
    setInterimText('');
    setRecFeedback({ status: 'idle', message: 'Listening... speak the letter or word clearly.' });
    setIsListening(true);

    recHandleRef.current = startVoiceRecognition(recLang, {
      onInterim: (txt) => setInterimText(txt),
      onResult: (transcript) => {
        setInterimText('');
        const res = evaluateSpokenMatch(transcript, selectedTile);
        if (res.matched) {
          playChime('success');
          setRecFeedback({
            status: 'matched',
            heard: transcript,
            message: `MashaAllah! Matched "${transcript}". Star earned!`,
          });
          onRecordPractice(selectedTile.id, {
            voiceAttempt: true,
            voiceCorrect: true,
            mastered: true,
            starsEarned: 3,
          });
        } else {
          playChime('retry');
          setRecFeedback({
            status: 'retry',
            heard: transcript,
            message: res.hint
              ? `Heard "${transcript}". ${res.hint}`
              : `Heard "${transcript}". Listen once more and try again.`,
          });
          onRecordPractice(selectedTile.id, {
            voiceAttempt: true,
            voiceCorrect: false,
          });
        }
      },
      onError: (msg) => {
        setRecFeedback({ status: 'error', message: msg });
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  const pickNextQuizTarget = (excludeId?: string) => {
    const pool = lesson.tiles.filter((t) => t.id !== excludeId);
    const next = pool[Math.floor(Math.random() * pool.length)] ?? lesson.tiles[0];
    setQuizTarget(next);
    setQuizFeedback({ status: 'idle', message: '' });
    void speakText(
      voiceLang === 'ar'
        ? next.speechAr
        : voiceLang === 'ur'
        ? `${next.urduName} تلاش کریں`
        : `Find ${next.englishName}`,
      voiceLang,
      parental.speechRate
    );
  };

  const handleToggleMode = (nextMode: 'learn' | 'quiz') => {
    autoReadCancelRef.current = true;
    setIsAutoReading(false);
    stopSpeaking();
    setMode(nextMode);
    if (nextMode === 'quiz') {
      pickNextQuizTarget();
    } else {
      setQuizTarget(null);
      setQuizFeedback({ status: 'idle', message: '' });
    }
  };

  const handleMarkMastered = () => {
    playChime('complete');
    onRecordPractice(selectedTile.id, {
      mastered: true,
      starsEarned: selectedProgress?.mastered ? 0 : 1,
    });
  };

  const prevLesson = QAIDA_LESSONS.find((l) => l.id === lesson.id - 1);
  const nextLesson = QAIDA_LESSONS.find(
    (l) => l.id === lesson.id + 1 && !parental.lockedLessonIds.includes(l.id)
  );

  const tajweedLabel = getTajweedLabel(selectedTile.category);
  const masteredInLesson = lesson.tiles.filter((t) => profile.tileProgress[t.id]?.mastered).length;

  return (
    <div className="space-y-8">
      {/* Lesson Top Breadcrumb & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>All 17 Lessons</span>
          </button>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
              Lesson {lesson.number}: {lesson.titleEn}
            </h1>
            <span className="font-arabic text-2xl text-[#9E7428] dark:text-[#D2AB5D]" dir="rtl">
              {lesson.titleAr}
            </span>
          </div>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
            {lesson.pdfPage} · {masteredInLesson}/{lesson.tiles.length} mastered · {lesson.tajweedRuleTitle}
          </p>
        </div>

        {/* Mode switch & Auto-read */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#ECE4D3] dark:bg-[#26231E]">
            <button
              type="button"
              onClick={() => handleToggleMode('learn')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                mode === 'learn'
                  ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E]'
              }`}
            >
              Study Mode
            </button>
            <button
              type="button"
              onClick={() => handleToggleMode('quiz')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                mode === 'quiz'
                  ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voice Quiz</span>
            </button>
          </div>

          {mode === 'learn' && (
            <>
              <button
                type="button"
                onClick={() => void handleAutoReadLesson()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] cursor-pointer whitespace-nowrap"
              >
                {isAutoReading ? (
                  <>
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Stop Reading</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Auto-Read All</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={cachingState.active || parental.offlineOnlyAudio}
                onClick={() => void handleCacheLesson()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {cachingState.active
                    ? `Saving ${cachingState.done}/${cachingState.total}`
                    : cachingState.finished
                    ? 'Saved Offline'
                    : 'Save Voices'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Trilingual Instruction Strip */}
      <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
            Guidance · {lesson.tajweedRuleTitle}
          </p>
          <p className="mt-1 text-sm text-[#1C1A17] dark:text-[#F3EDE0] leading-relaxed">
            {lesson.instructionEn}
          </p>
          <p className="mt-1.5 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            {lesson.tajweedRuleDetail}
          </p>
        </div>
        <div className="text-right" dir="rtl">
          <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">ہدایت (اردو و عربی)</p>
          <p className="mt-1 font-urdu text-sm text-[#1C1A17] dark:text-[#F3EDE0]">
            {lesson.instructionUr}
          </p>
          <p className="mt-1 font-arabic text-base text-[#5C5449] dark:text-[#B8AF9E]">
            {lesson.instructionAr}
          </p>
        </div>
      </div>

      {/* Quiz Banner when active */}
      {mode === 'quiz' && quizTarget && (
        <div className="rounded-xl border border-[#9E7428]/50 dark:border-[#D2AB5D]/50 bg-[#ECE4D3]/60 dark:bg-[#26231E] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
              Listen &amp; Find Quiz · Streak: <span className="tabular-nums">{quizStreak}</span>
            </p>
            <p className="mt-1 text-base font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
              Tap the Arabic tile matching the sound you hear.
            </p>
            {quizFeedback.status !== 'idle' && (
              <p
                className={`mt-1.5 text-sm font-medium ${
                  quizFeedback.status === 'correct'
                    ? 'text-[#1F6B54] dark:text-[#57B593]'
                    : 'text-[#A66212] dark:text-[#F0AE59]'
                }`}
              >
                {quizFeedback.message}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handlePlay(quizTarget, voiceLang, 1)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2 text-sm font-medium cursor-pointer"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span>Replay Sound</span>
            </button>
            <button
              type="button"
              onClick={() => pickNextQuizTarget(quizTarget.id)}
              className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-3.5 py-2 text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Two-zone interactive learning layout: RTL Qaida Tile Grid + Sticky Study Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Interactive Qaida Grid (RTL reading order like the printed Qaida!) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            <span>Read right to left ({lesson.tiles.length} tiles)</span>
            <div className="flex items-center gap-1.5">
              <span>Tap sound:</span>
              {(['ar', 'ur', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setVoiceLang(code)}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
                    voiceLang === code
                      ? 'bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'bg-[#ECE4D3] dark:bg-[#26231E] text-[#5C5449] dark:text-[#B8AF9E]'
                  }`}
                >
                  {code === 'ar' ? 'Arabic' : code === 'ur' ? 'Urdu' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`grid gap-3 ${
              lesson.tiles.some((t) => t.arabic.length > 8)
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5'
            }`}
            dir="rtl"
          >
            {lesson.tiles.map((tile) => {
              const isSelected = mode === 'learn' && tile.id === selectedTile.id;
              const isMastered = Boolean(profile.tileProgress[tile.id]?.mastered);
              const colorClass = getTajweedColorClass(tile.category, display.colorfulMode);

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => handleSelectTile(tile)}
                  className={`relative rounded-xl border p-3 sm:p-4 flex flex-col items-center justify-center min-h-[104px] transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/80 dark:bg-[#26231E] ring-1 ring-[#9E7428]/50'
                      : 'border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] hover:border-[#9E7428]/60 dark:hover:border-[#D2AB5D]/60'
                  }`}
                >
                  {isMastered && (
                    <Star
                      className="absolute top-2 left-2 h-3.5 w-3.5 fill-[#C99D4A] text-[#C99D4A]"
                      aria-label="Mastered"
                    />
                  )}
                  <span
                    className={`font-quran font-normal text-center ${colorClass}`}
                    style={{
                      fontSize: `${
                        (tile.arabic.length > 10 ? 1.55 : tile.arabic.length > 5 ? 2.0 : 2.55) *
                        Math.min(1.25, display.arabicScale)
                      }rem`,
                    }}
                  >
                    {tile.arabic}
                  </span>
                  {display.showTransliteration && mode === 'learn' && (
                    <span className="mt-1 text-[11px] text-[#5C5449] dark:text-[#B8AF9E] truncate max-w-full" dir="ltr">
                      {tile.transliteration}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Focused Study & Voice Recognition Stage */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 sm:p-7 space-y-6">
          <div className="flex items-center justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            <span>
              Item {selectedIndex + 1} of {lesson.tiles.length} · {tajweedLabel.en}
            </span>
            <button
              type="button"
              onClick={handleMarkMastered}
              className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                selectedProgress?.mastered
                  ? 'text-[#1F6B54] dark:text-[#57B593]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{selectedProgress?.mastered ? 'Mastered' : 'Mark mastered'}</span>
            </button>
          </div>

          {/* Giant Arabic focal display */}
          <div className="py-6 px-4 rounded-xl bg-[#F5EFE2] dark:bg-[#141210] border border-[#ECE4D3] dark:border-[#2A2620] text-center">
            <div
              className={`font-quran leading-relaxed ${getTajweedColorClass(
                selectedTile.category,
                display.colorfulMode
              )}`}
              dir="rtl"
              style={{
                fontSize: `${
                  (selectedTile.arabic.length > 10 ? 2.6 : selectedTile.arabic.length > 5 ? 3.5 : 5.0) *
                  display.arabicScale
                }rem`,
              }}
            >
              {selectedTile.arabic}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
              <span className="font-display font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                {selectedTile.englishName}
              </span>
              {display.showUrduNames && (
                <>
                  <span className="text-[#DFD5C2] dark:text-[#322E27]" aria-hidden="true">·</span>
                  <span className="font-urdu text-base text-[#5C5449] dark:text-[#B8AF9E]" dir="rtl">
                    {selectedTile.urduName}
                  </span>
                </>
              )}
            </div>
            {display.showHijjay && selectedTile.hijjay && (
              <p className="mt-2 font-arabic text-lg text-[#9E7428] dark:text-[#D2AB5D]" dir="rtl">
                ہجے: {selectedTile.hijjay}
              </p>
            )}
          </div>

          {/* Articulation / Makhraj info */}
          {(selectedTile.makhrajEn || selectedTile.makhrajUr) && (
            <div className="space-y-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              {selectedTile.makhrajEn && <p><strong className="text-[#1C1A17] dark:text-[#F3EDE0]">How to pronounce:</strong> {selectedTile.makhrajEn}</p>}
              {selectedTile.makhrajUr && (
                <p className="font-urdu text-right text-sm" dir="rtl">
                  {selectedTile.makhrajUr}
                </p>
              )}
            </div>
          )}

          {/* 3-Language Free Voice Playback Buttons */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
              {getQariClipForId(selectedTile.id)
                ? `Real Qari recording ready · ${getQariClipForId(selectedTile.id)?.label}`
                : 'Listen with natural voice guide (works offline)'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'ar', label: 'Arabic' },
                  { code: 'ur', label: 'Urdu' },
                  { code: 'en', label: 'English' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => void handlePlay(selectedTile, item.code, 1)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    speaking === item.code
                      ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handlePlay(selectedTile, 'ar', 3)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] py-2 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] cursor-pointer"
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Repeat Arabic 3× (Hifz Drill)</span>
            </button>
            {voiceNote && (
              <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E] text-center">
                {voiceNote}
              </p>
            )}
          </div>

          {/* Live Voice Recognition Practice */}
          <div className="pt-5 border-t border-[#ECE4D3] dark:border-[#2A2620] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                Voice Recognition Practice
              </p>
              <div className="flex items-center gap-1">
                {(['ar', 'ur', 'en'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setRecLang(code)}
                    className={`px-2 py-0.5 text-[11px] rounded font-medium cursor-pointer ${
                      recLang === code
                        ? 'bg-[#9E7428] text-white dark:bg-[#D2AB5D] dark:text-[#1C1A17]'
                        : 'text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMic}
              className={`w-full inline-flex items-center justify-center gap-2.5 rounded-xl py-3 text-sm font-medium transition-colors cursor-pointer ${
                isListening
                  ? 'bg-[#8C2D53] text-white hover:bg-[#722343]'
                  : 'bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] hover:bg-[#332E27] dark:hover:bg-[#E4DAC6]'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                  <span>Stop Listening</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  <span>Speak &amp; Check Pronunciation</span>
                </>
              )}
            </button>

            {/* Live microphone bars strictly while actively recording */}
            {isListening && (
              <div className="flex flex-col items-center gap-2 py-2">
                <div className="flex items-center gap-1 h-7" aria-label="Microphone listening">
                  {[0, 0.15, 0.3, 0.1, 0.25, 0.05, 0.2].map((delay, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 h-6 rounded-full bg-[#9E7428] dark:bg-[#D2AB5D] animate-voice-bar"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                </div>
                {interimText && (
                  <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                    Hearing: &ldquo;{interimText}&rdquo;
                  </p>
                )}
              </div>
            )}

            {recFeedback.message && !isListening && (
              <p
                className={`text-xs leading-relaxed ${
                  recFeedback.status === 'matched'
                    ? 'text-[#1F6B54] dark:text-[#57B593] font-medium'
                    : recFeedback.status === 'retry'
                    ? 'text-[#A66212] dark:text-[#F0AE59] font-medium'
                    : 'text-[#5C5449] dark:text-[#B8AF9E]'
                }`}
              >
                {recFeedback.message}
              </p>
            )}
          </div>

          {/* Prev / Next tile controls */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => {
                const prev = lesson.tiles[selectedIndex - 1];
                if (prev) {
                  setSelectedId(prev.id);
                  onUpdateResumePoint?.(lesson.id, prev.id);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] disabled:opacity-40 hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={selectedIndex >= lesson.tiles.length - 1}
              onClick={() => {
                const next = lesson.tiles[selectedIndex + 1];
                if (next) {
                  setSelectedId(next.id);
                  onUpdateResumePoint?.(lesson.id, next.id);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] disabled:opacity-40 hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Item</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Lesson Navigation */}
      <div className="flex items-center justify-between pt-6 border-t border-[#DFD5C2] dark:border-[#322E27]">
        {prevLesson ? (
          <button
            type="button"
            onClick={() => onNavigateLesson(prevLesson.id)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Lesson {prevLesson.number}: {prevLesson.titleEn}</span>
          </button>
        ) : (
          <span />
        )}
        {nextLesson && (
          <button
            type="button"
            onClick={() => onNavigateLesson(nextLesson.id)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:text-[#9E7428] dark:hover:text-[#D2AB5D] cursor-pointer"
          >
            <span>Next: Lesson {nextLesson.number}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
