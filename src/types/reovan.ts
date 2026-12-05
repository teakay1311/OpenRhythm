export type LanguageCode = 'vi' | 'en';
export type ThemeMode = 'light' | 'dark';
export type RhymeDepth = 'single' | 'double' | 'triple';

export type SourceMode = 'beat' | 'metronome';
export type CountingMode = 'normal' | 'half';
export type RhymeScheme = 'AABB' | 'ABAB' | 'AAAA' | 'FREE';
export type FillMode = 'ALL' | 'FIRST' | 'LAST' | 'NONE';
export type BarGoal = 8 | 16 | 32 | 64 | 'unlimited';

export type BeatGenre =
  | 'boom-bap'
  | 'trap'
  | 'lo-fi'
  | 'old-school'
  | 'jazz-hop'
  | 'drill'
  | 'other';

export type BeatMood = 'chill' | 'energetic' | 'dark' | 'melodic' | 'uplifting';
export type BeatEnergy = 'low' | 'medium' | 'high';
export type BeatSourceType = 'bundled' | 'imported';
export type BpmConfidence = 'publisherVerified' | 'userConfirmed' | 'unknown';
export type LoopStatus = 'unverified' | 'verifiedPublisher' | 'verifiedUser' | 'rejected';

export interface LoopEvidence {
  beatId: string;
  countingMode: CountingMode;
  status: LoopStatus;
  checkedAgainstSHA256: string;
  checkedEffectiveBPM: number;
  checkedDownbeatSeconds: number;
  fileSampleRate: number;
  decodedFrameCount: number;
  estimatedPracticeBeats: number;
  phaseErrorFrames: number;
  seamAuditionAccepted: boolean;
  reviewedAt: string;
  reviewerNote?: string;
}

export interface BeatMetadata {
  id: string;
  title: string;
  producer: string;
  rightsholder?: string;
  originalFileHashSHA256: string;
  sourceURL?: string | null;
  licenseID?: string | null;
  licenseURL?: string | null;
  attribution?: string | null;
  sourceType: BeatSourceType;
  originalFileUnmodified: true;
  genre: BeatGenre;
  moods: BeatMood[];
  energy: BeatEnergy;
  sourceBPM?: number | null;
  bpmConfidence: BpmConfidence;
  timeSignature: [4, 4];
  unsupportedTempo?: boolean;
  firstDownbeatSeconds?: number | null;
  durationSeconds: number;
  sampleRate: number;
  decodedFrameCount: number;
  reviewedAt?: string;
  fileName?: string;
}

export interface BeatUserState {
  beatId: string;
  isFavorite: boolean;
  lastPlayedAt?: string;
  importedAt?: string;
  effectiveBPMOverride?: number | null;
  bpmConfirmedByUser: boolean;
  downbeatOverrideSeconds?: number | null;
  downbeatConfirmedByUser: boolean;
  customTags: string[];
}

export interface BeatItem {
  meta: BeatMetadata;
  userState: BeatUserState;
  loopEvidence: Record<CountingMode, LoopEvidence | null>;
  missingAudio?: boolean;
}

export type RhymeQuality = 'perfect' | 'near' | 'userDefined';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type PackLevel = 'basic' | 'intermediate' | 'advanced';

export interface WordEntry {
  id: string;
  displayText: string;
  normalizedText: string;
  rhymeAnchor: string;
  pronunciation?: string;
  syllableCount?: number;
  approvalStatus: ApprovalStatus;
  notes?: string;
}

export interface RhymeFamily {
  id: string;
  label: string;
  language: LanguageCode;
  quality: RhymeQuality;
  phoneticKey: string;
  reviewedBy?: string;
  entries: WordEntry[];
}

export interface WordPack {
  id: string;
  language: LanguageCode;
  rhymeDepth?: RhymeDepth;
  title: string;
  topic: string;
  level: PackLevel;
  version: number;
  source: 'bundled' | 'user';
  rightsMetadata?: string;
  contentHash: string;
  families: RhymeFamily[];
  updatedAt?: string;
}

export interface PracticeSetup {
  sourceMode: SourceMode;
  beatId: string | null;
  metronomeBPM: number;
  practiceLanguage: LanguageCode;
  rhymeDepth: RhymeDepth;
  packId: string;
  scheme: RhymeScheme;
  fillMode: FillMode;
  barGoal: BarGoal;
  countingMode: CountingMode;
  recEnabled: boolean;
  countInBeats: 4;
}

export type RhymeGroupLabel = 'A' | 'B' | '–';

export interface PlannedBar {
  barNumber: number; // 1-indexed
  blockIndex: number;
  posInBlock: 0 | 1 | 2 | 3;
  groupLabel: RhymeGroupLabel;
  familyId: string | null;
  entry: WordEntry | null;
  wordVisible: boolean;
}

export interface RngStateSnapshot {
  stateLo: number;
  stateHi: number;
  incLo: number;
  incHi: number;
}

export interface WordPlanSnapshot {
  id: string;
  sessionId: string;
  generatorVersion: number;
  packId: string;
  packTitle: string;
  packContentHash: string;
  scheme: RhymeScheme;
  fillMode: FillMode;
  language: LanguageCode;
  seed: number;
  generatedBars: PlannedBar[];
  rngStateAfterLastBlock: RngStateSnapshot;
  recentFamilyIds: string[];
  recentEntryIds: string[];
  generatedUntilBar: number;
  version: 1;
}

export interface SessionSnapshot {
  id: string;
  setup: PracticeSetup;
  beatTitle: string | null;
  beatProducer: string | null;
  beatHash: string | null;
  resolvedEffectiveSourceBPM: number | null;
  practiceBPM: number;
  firstDownbeatSeconds: number;
  wordPackVersion: number;
  packContentHash: string;
  randomSeed: number;
  createdAt: string;
  immutableWordPlanId: string;
  clockCountingMode: CountingMode;
  loopEnabled: boolean;
  loopDurationSeconds: number | null;
}

export type SessionLifecycleState =
  | 'Idle'
  | 'Preparing'
  | 'CountIn'
  | 'Playing'
  | 'Paused'
  | 'Completed'
  | 'Cancelled'
  | 'Error';

export type SessionResultStatus = 'completed' | 'cancelled' | 'error';

export interface SessionResult {
  sessionId: string;
  status: SessionResultStatus;
  startAt: string;
  endAt: string;
  playingSeconds: number;
  barsCompleted: number;
  barGoal: BarGoal;
  sourceMode: SourceMode;
  beatId: string | null;
  beatTitle: string | null;
  producer: string | null;
  practiceLanguage: LanguageCode;
  packId: string;
  packTitle: string;
  scheme: RhymeScheme;
  fillMode: FillMode;
  sourceBPM: number | null;
  practiceBPM: number;
  countingMode: CountingMode;
  wordPlanSnapshotId: string;
  vocalDraftId: string | null;
  errorMessage?: string;
}

export type VocalDraftStatus =
  | 'recording'
  | 'paused'
  | 'finalized'
  | 'saved'
  | 'discarded'
  | 'recoverable';

export interface VocalDraft {
  id: string;
  sessionId: string;
  createdAt: string;
  durationSeconds: number;
  sampleRate: number;
  format: 'wav';
  status: VocalDraftStatus;
  beatTitle: string | null;
  producer: string | null;
  barsCompleted: number;
  practiceLanguage: LanguageCode;
  sessionSnapshot?: SessionSnapshot;
  wavBlob?: Blob;
  waveformPeaks: number[];
}

export interface AppSettings {
  schemaVersion: 4;
  theme: ThemeMode;
  uiLanguage: LanguageCode;
  defaultPracticeLanguage: LanguageCode;
  defaultRhymeDepth: RhymeDepth;
  lastWordPackByLang: Record<LanguageCode, string>;
  lastBeatId: string | null;
  lastSourceMode: SourceMode;
  lastMetronomeBPM: number;
  masterVolume: number; // 0..1, default 0.7
  clickVolume: number; // 0..1, default 0.75
  clickEnabled: boolean;
  reduceMotion: boolean;
  visualCorrectionMs: number; // -250..+250 step 5
  defaultScheme: RhymeScheme;
  defaultFillMode: FillMode;
  defaultBars: BarGoal;
  defaultCountingMode: CountingMode;
  onboardingDone: boolean;
}

export type PreflightErrorCode =
  | 'BEAT_MISSING'
  | 'BEAT_DECODE_FAILED'
  | 'BEAT_BPM_UNCONFIRMED'
  | 'BEAT_DOWNBEAT_UNCONFIRMED'
  | 'BEAT_UNSUPPORTED_TEMPO'
  | 'BEAT_TOO_SHORT'
  | 'BEAT_LOOP_UNVERIFIED'
  | 'PRACTICE_BPM_OUT_OF_RANGE'
  | 'WORD_POOL_INSUFFICIENT'
  | 'FILL_UNSUPPORTED'
  | 'AUDIO_OUTPUT_UNAVAILABLE'
  | 'REC_PERMISSION_DENIED';

export interface PreflightIssue {
  code: PreflightErrorCode;
  field: 'beat' | 'bpm' | 'downbeat' | 'bars' | 'pack' | 'fill' | 'counting' | 'rec' | 'audio';
  messageKey: string;
  params?: Record<string, string | number>;
  blocking: boolean;
  action?: 'openTiming' | 'openPackManager' | 'disableRec' | 'useFiniteBars' | 'useNormalCounting';
}

export interface PreflightReport {
  valid: boolean;
  issues: PreflightIssue[];
  resolvedEffectiveSourceBPM: number | null;
  practiceBPM: number | null;
  effectiveDownbeatSeconds: number;
  maxFiniteBarsAvailable: number | null;
  estimatedDurationSeconds: number | null;
  loopEligible: boolean;
}

export interface AudioClockSnapshot {
  audioEpochId: number;
  phase: 'idle' | 'countIn' | 'playing' | 'paused' | 'completed';
  countInBeat: number; // 1..4 during countIn, 0 otherwise
  countInFraction: number; // 0..1
  playedSinceDownbeatSeconds: number;
  logicalPracticeBeats: number;
  displayPracticeBeats: number;
  currentDisplayBar1: number;
  currentDisplayBeat1: 1 | 2 | 3 | 4;
  beatFraction: number; // 0..1
  barsCompleted: number;
  loopIndex: number;
}

export type BeatSortOption = 'az' | 'bpmAsc' | 'bpmDesc' | 'newestImport';

export interface BeatFilterQuery {
  search: string;
  genre: BeatGenre | 'all';
  bpmMin: number | null;
  bpmMax: number | null;
  mood: BeatMood | 'all';
  energy: BeatEnergy | 'all';
  source: BeatSourceType | 'all';
  favoritesOnly: boolean;
  sort: BeatSortOption;
}
