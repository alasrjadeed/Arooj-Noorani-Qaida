import { QAIDA_LESSONS, TOTAL_QAIDA_TILES } from '../data/qaidaLessons';
import type { ChildProfile, ParentalSettings } from '../types';

export interface AdvanceUnlockStatus {
  masteredCount: number;
  totalItems: number;
  completedLessons: number;
  totalLessons: number;
  progressPct: number;
  isQaidaComplete: boolean;
  isEarlyUnlocked: boolean;
  isUnlocked: boolean;
}

export function getAdvanceUnlockStatus(
  profile: ChildProfile,
  parental: ParentalSettings
): AdvanceUnlockStatus {
  let masteredCount = 0;
  let completedLessons = 0;

  for (const lesson of QAIDA_LESSONS) {
    let lessonMastered = 0;
    for (const tile of lesson.tiles) {
      if (profile.tileProgress[tile.id]?.mastered) {
        masteredCount += 1;
        lessonMastered += 1;
      }
    }
    if (lesson.tiles.length > 0 && lessonMastered >= lesson.tiles.length) {
      completedLessons += 1;
    }
  }

  const totalItems = Math.max(1, TOTAL_QAIDA_TILES);
  const progressPct = Math.round((masteredCount / totalItems) * 100);
  const isQaidaComplete = masteredCount >= TOTAL_QAIDA_TILES;
  const isEarlyUnlocked = Boolean(parental.advanceEarlyUnlock);

  return {
    masteredCount,
    totalItems,
    completedLessons,
    totalLessons: QAIDA_LESSONS.length,
    progressPct,
    isQaidaComplete,
    isEarlyUnlocked,
    isUnlocked: isQaidaComplete || isEarlyUnlocked,
  };
}
