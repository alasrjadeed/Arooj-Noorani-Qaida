/**
 * Verified studio-recorded human Qari audio mappings (no API key required).
 * - `wbw`: Word-by-word Quranic recitation from audio.qurancdn.com
 * - `ayah`: Full ayah teaching recitation from Sheikh Al-Husary Muallim / Mishary Alafasy / Minshawi
 */
export type QariReciterId = 'husary' | 'alafasy' | 'minshawi' | 'maher' | 'ghamadi';

export interface QariClipSpec {
  letter?: string; // Verified human-recorded Arabic letter MP3 filename for /api/qari?type=letter
  wbw?: string[]; // Sequence of WBW clips, e.g. ['001_001_001', '001_001_002']
  ayah?: string; // 6-digit SSSAAA key, e.g. '001001'
  label: string; // Human-readable recitation label
}

export const QARI_RECITERS: { id: QariReciterId; name: string; style: string }[] = [
  { id: 'husary', name: 'Sheikh Al-Husary (Muallim)', style: 'Slow teacher Tajweed' },
  { id: 'alafasy', name: 'Sheikh Mishary Alafasy', style: 'Clear melodic reading' },
  { id: 'minshawi', name: 'Sheikh Al-Minshawi', style: 'Calm classic recitation' },
  { id: 'maher', name: 'Sheikh Maher Al-Muaiqly', style: 'Clear Haram style' },
  { id: 'ghamadi', name: 'Sheikh Saad Al-Ghamadi', style: 'Light offline size' },
];

export const QARI_CLIP_MAP: Record<string, QariClipSpec> = {
  // Global Bismillah preview
  'bismillah': { ayah: '001001', label: 'Surah Al-Fatihah 1:1' },

  // Takhti 1: ALL 29 Individual Arabic Letters — real 128kbps human recordings!
  't1-alif': { letter: '1_alif.mp3', label: 'Real Arabic voice (Alif)' },
  't1-ba': { letter: '2_baa.mp3', label: 'Real Arabic voice (Ba)' },
  't1-ta': { letter: '3_taa.mp3', label: 'Real Arabic voice (Ta)' },
  't1-tha': { letter: '4_thaa.mp3', label: 'Real Arabic voice (Tha)' },
  't1-jeem': { letter: '5_jeem.mp3', label: 'Real Arabic voice (Jeem)' },
  't1-ha': { letter: '6_haa.mp3', label: 'Real Arabic voice (Ha)' },
  't1-kha': { letter: '7_khaa.mp3', label: 'Real Arabic voice (Kha)' },
  't1-dal': { letter: '8_daal.mp3', label: 'Real Arabic voice (Dal)' },
  't1-zal': { letter: '9_zaal.mp3', label: 'Real Arabic voice (Dhal)' },
  't1-ra': { letter: '10_raa.mp3', label: 'Real Arabic voice (Ra)' },
  't1-za': { letter: '11_zaa.mp3', label: 'Real Arabic voice (Za)' },
  't1-seen': { letter: '12_seen.mp3', label: 'Real Arabic voice (Seen)' },
  't1-sheen': { letter: '13_sheen.mp3', label: 'Real Arabic voice (Sheen)' },
  't1-sad': { letter: '14_saad.mp3', label: 'Real Arabic voice (Sad)' },
  't1-dad': { letter: '15_daad.mp3', label: 'Real Arabic voice (Dad)' },
  't1-tta': { letter: '16_taah.mp3', label: 'Real Arabic voice (Tta)' },
  't1-zza': { letter: '17_zhaa.mp3', label: 'Real Arabic voice (Zza)' },
  't1-ain': { letter: '18_ain.mp3', label: 'Real Arabic voice (Ain)' },
  't1-ghain': { letter: '19_ghain.mp3', label: 'Real Arabic voice (Ghain)' },
  't1-fa': { letter: '20_faa.mp3', label: 'Real Arabic voice (Fa)' },
  't1-qaf': { letter: '21_qaaf.mp3', label: 'Real Arabic voice (Qaf)' },
  't1-kaf': { letter: '22_kaaf.mp3', label: 'Real Arabic voice (Kaf)' },
  't1-lam': { letter: '23_laam.mp3', label: 'Real Arabic voice (Lam)' },
  't1-meem': { letter: '24_meem.mp3', label: 'Real Arabic voice (Meem)' },
  't1-noon': { letter: '25_noon.mp3', label: 'Real Arabic voice (Noon)' },
  't1-wao': { letter: '27_waw.mp3', label: 'Real Arabic voice (Wao)' },
  't1-ha2': { letter: '26_haah.mp3', label: 'Real Arabic voice (Ha)' },
  't1-hamza': { letter: '28_hamzah.mp3', label: 'Real Arabic voice (Hamza)' },
  't1-ya': { letter: '30_yaa.mp3', label: 'Real Arabic voice (Ya)' },

  // Takhti 3: ALL 14 Huroof-e-Muqatta'at — genuine studio Qari recitation!
  't3-1': { wbw: ['002_001_001'], label: 'Al-Baqarah 2:1 (الم)' },
  't3-2': { wbw: ['007_001_001'], label: 'Al-A’raf 7:1 (المص)' },
  't3-3': { wbw: ['010_001_001'], label: 'Yunus 10:1 (الر)' },
  't3-4': { wbw: ['013_001_001'], label: 'Ar-Ra’d 13:1 (المر)' },
  't3-5': { wbw: ['019_001_001'], label: 'Maryam 19:1 (كهيعص)' },
  't3-6': { wbw: ['020_001_001'], label: 'Ta-Ha 20:1 (طه)' },
  't3-7': { wbw: ['026_001_001'], label: 'Ash-Shu’ara 26:1 (طسم)' },
  't3-8': { wbw: ['027_001_001'], label: 'An-Naml 27:1 (طس)' },
  't3-9': { wbw: ['036_001_001'], label: 'Ya-Sin 36:1 (يس)' },
  't3-10': { wbw: ['038_001_001'], label: 'Sad 38:1 (ص)' },
  't3-11': { wbw: ['040_001_001'], label: 'Ghafir 40:1 (حم)' },
  't3-12': { wbw: ['042_002_001'], label: 'Ash-Shura 42:2 (عسق)' },
  't3-13': { wbw: ['050_001_001'], label: 'Qaf 50:1 (ق)' },
  't3-14': { wbw: ['068_001_001'], label: 'Al-Qalam 68:1 (ن)' },

  // Takhti 6: Harakaat & Tanween real Quranic words
  't6-2': { wbw: ['112_001_004'], label: 'Al-Ikhlas 112:1 (أَحَدٌ)' },
  't6-9': { wbw: ['113_005_005'], label: 'Al-Falaq 113:5 (حَسَدَ)' },
  't6-11': { wbw: ['096_001_005'], label: 'Al-Alaq 96:1 (خَلَقَ)' },
  't6-15': { wbw: ['080_001_001'], label: 'Abasa 80:1 (عَبَسَ)' },
  't6-22': { wbw: ['002_002_008'], label: 'Al-Baqarah 2:2 (هُدًى)' },

  // Takhti 9: Maddah & Leen real Quranic words
  't9-7': { wbw: ['002_002_001'], label: 'Al-Baqarah 2:2 (ذٰلِكَ)' },
  't9-8': { wbw: ['001_004_001'], label: 'Al-Fatihah 1:4 (مٰلِكِ)' },
  't9-14': { wbw: ['106_001_002'], label: 'Quraysh 106:1 (قُرَيْشٍ)' },

  // Takhti 11: Sukoon & Waqf real Quranic words
  't11-6': { wbw: ['096_001_001'], label: 'Al-Alaq 96:1 (اقْرَأْ)' },
  't11-7': { wbw: ['094_007_003'], label: 'Ash-Sharh 94:7 (فَانْصَبْ)' },
  't11-8': { wbw: ['001_002_001'], label: 'Al-Fatihah 1:2 (الْحَمْدُ)' },
  't11-9': { wbw: ['089_001_001'], label: 'Al-Fajr 89:1 (وَالْفَجْرِ)' },
  't11-10': { wbw: ['103_001_001'], label: 'Al-Asr 103:1 (وَالْعَصْرِ)' },
  't11-11': { wbw: ['097_001_004', '097_001_005'], label: 'Al-Qadr 97:1 (لَيْلَةِ الْقَدْرِ)' },
  't11-12': { wbw: ['108_001_002', '108_001_003'], label: 'Al-Kawthar 108:1 (أَعْطَيْنٰكَ الْكَوْثَرَ)' },

  // Takhti 13: Tashdeed real Quranic words
  't13-8': { wbw: ['001_005_001'], label: 'Al-Fatihah 1:5 (إِيَّاكَ)' },
  't13-9': { wbw: ['001_002_002'], label: 'Al-Fatihah 1:2 (لِلّٰهِ)' },
  't13-10': { wbw: ['087_014_004'], label: 'Al-A’la 87:14 (تَزَكّٰى)' },
  't13-11': { wbw: ['086_001_001'], label: 'At-Tariq 86:1 (وَالسَّمَآءِ)' },
  't13-12': { ayah: '001006', label: 'Al-Fatihah 1:6' },

  // Takhti 14: Tashdeed with Sukoon
  't14-4': { wbw: ['111_001_001'], label: 'Al-Masad 111:1 (تَبَّتْ)' },
  't14-6': { wbw: ['091_001_001'], label: 'Ash-Shams 91:1 (وَالشَّمْسِ)' },
  't14-8': { wbw: ['092_001_001'], label: 'Al-Layl 92:1 (وَاللَّيْلِ)' },
  't14-9': { wbw: ['095_001_001'], label: 'At-Tin 95:1 (وَالتِّيْنِ)' },
  't14-10': { wbw: ['095_001_002'], label: 'At-Tin 95:1 (وَالزَّيْتُوْنِ)' },
  't14-12': { wbw: ['114_004_004'], label: 'An-Nas 114:4 (الْخَنَّاسِ)' },

  // Takhti 15: Double Tashdeed
  't15-3': { wbw: ['074_001_002'], label: 'Al-Muddaththir 74:1' },
  't15-4': { wbw: ['073_001_002'], label: 'Al-Muzzammil 73:1' },
  't15-5': { wbw: ['083_018_006'], label: 'Al-Mutaffifin 83:18' },
  't15-8': { ayah: '085016', label: 'Al-Buruj 85:16' },

  // Takhti 16: Madd Lazim
  't16-5': { wbw: ['001_007_008', '001_007_009'], label: 'Al-Fatihah 1:7 (وَلَا الضَّآلِّيْنَ)' },
  't16-6': { wbw: ['037_001_001'], label: 'As-Saffat 37:1 (وَالصَّآفّٰتِ)' },
  't16-7': { wbw: ['080_033_003'], label: 'Abasa 80:33 (الصَّآخَّةُ)' },
  't16-8': { wbw: ['079_034_003', '079_034_004'], label: 'An-Nazi’at 79:34' },

  // Takhti 17: Final Rules
  't17-3': { wbw: ['099_007_005', '099_007_006'], label: 'Az-Zalzalah 99:7 (خَيْرًا يَّرَهٗ)' },
  't17-5': { wbw: ['001_001_001', '001_001_002'], label: 'Bismillaahi' },
  't17-7': { wbw: ['109_006_001', '109_006_002'], label: 'Al-Kafirun 109:6 (لَكُمْ دِيْنُكُمْ)' },
};

export function getQariClipForId(id: string): QariClipSpec | undefined {
  return QARI_CLIP_MAP[id];
}
