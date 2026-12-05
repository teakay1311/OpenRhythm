import {
  BeatItem,
  CountingMode,
  LoopEvidence,
  PracticeSetup,
  PreflightIssue,
  PreflightReport,
  WordPack,
} from '../types/reovan';
import { validatePackForScheme } from './rhymeEngine';

const GUARD_SECONDS = 0.05;

export function resolveEffectiveSourceBPM(beat: BeatItem): number | null {
  if (beat.userState.bpmConfirmedByUser && beat.userState.effectiveBPMOverride != null) {
    return beat.userState.effectiveBPMOverride;
  }
  if (beat.meta.bpmConfidence === 'publisherVerified' && beat.meta.sourceBPM != null) {
    return beat.meta.sourceBPM;
  }
  if (beat.meta.bpmConfidence === 'userConfirmed' && beat.meta.sourceBPM != null) {
    return beat.meta.sourceBPM;
  }
  return null;
}

export function resolveEffectiveDownbeat(beat: BeatItem): number | null {
  if (beat.userState.downbeatConfirmedByUser && beat.userState.downbeatOverrideSeconds != null) {
    return beat.userState.downbeatOverrideSeconds;
  }
  if (beat.meta.firstDownbeatSeconds != null) {
    return beat.meta.firstDownbeatSeconds;
  }
  return null;
}

export function isLoopEvidenceValid(
  beat: BeatItem,
  countingMode: CountingMode,
  effectiveSourceBPM: number,
  effectiveDownbeat: number
): boolean {
  const ev = beat.loopEvidence[countingMode];
  if (!ev) return false;
  if (ev.status !== 'verifiedPublisher' && ev.status !== 'verifiedUser') return false;
  if (ev.checkedAgainstSHA256 !== beat.meta.originalFileHashSHA256) return false;
  if (Math.abs(ev.checkedEffectiveBPM - effectiveSourceBPM) > 0.01) return false;
  if (Math.abs(ev.checkedDownbeatSeconds - effectiveDownbeat) > 0.005) return false;
  if (ev.beatId !== beat.meta.id || ev.countingMode !== countingMode) return false;
  if (ev.fileSampleRate !== beat.meta.sampleRate || ev.decodedFrameCount !== beat.meta.decodedFrameCount) return false;
  if (!ev.seamAuditionAccepted) return false;
  return true;
}

export function evaluateLoopMetrics(params: {
  beat: BeatItem;
  countingMode: CountingMode;
  effectiveSourceBPM: number;
  effectiveDownbeat: number;
  seamAuditionAccepted: boolean;
}): LoopEvidence {
  const { beat, countingMode, effectiveSourceBPM, effectiveDownbeat, seamAuditionAccepted } = params;
  const practiceBPM = countingMode === 'half' ? effectiveSourceBPM / 2 : effectiveSourceBPM;
  const duration = beat.meta.decodedFrameCount / beat.meta.sampleRate;
  const estimatedPracticeBeats = (duration * practiceBPM) / 60;
  const nearestBars = Math.round(estimatedPracticeBeats / 4);
  const expectedDuration = (nearestBars * 240) / practiceBPM;
  const phaseErrorSeconds = Math.abs(duration - expectedDuration);
  const phaseErrorFrames = Math.round(phaseErrorSeconds * beat.meta.sampleRate);
  const maxAllowedFrames = Math.max(1, Math.round(beat.meta.sampleRate * 0.005));

  const bpmOk = practiceBPM >= 50 && practiceBPM <= 200;
  const downbeatOk = effectiveDownbeat >= 0 && effectiveDownbeat <= 0.005;
  const mathOk = bpmOk && nearestBars >= 1 && phaseErrorFrames <= maxAllowedFrames && downbeatOk;

  return {
    beatId: beat.meta.id,
    countingMode,
    status: mathOk && seamAuditionAccepted ? 'verifiedUser' : mathOk ? 'unverified' : 'rejected',
    checkedAgainstSHA256: beat.meta.originalFileHashSHA256,
    checkedEffectiveBPM: effectiveSourceBPM,
    checkedDownbeatSeconds: effectiveDownbeat,
    fileSampleRate: beat.meta.sampleRate,
    decodedFrameCount: beat.meta.decodedFrameCount,
    estimatedPracticeBeats,
    phaseErrorFrames,
    seamAuditionAccepted,
    reviewedAt: new Date().toISOString(),
    reviewerNote: mathOk
      ? 'User-verified seam & phase within 5ms tolerance.'
      : 'Duration/downbeat does not align to integer 4/4 practice bars within 5ms.',
  };
}

export function runPreflight(params: {
  setup: PracticeSetup;
  beat: BeatItem | null;
  pack: WordPack | null;
  micPermissionDenied?: boolean;
  reuseWordPlan?: boolean;
}): PreflightReport {
  const { setup, beat, pack, micPermissionDenied } = params;
  const issues: PreflightIssue[] = [];

  let resolvedEffectiveSourceBPM: number | null = null;
  let practiceBPM: number | null = null;
  let effectiveDownbeatSeconds = 0;
  let maxFiniteBarsAvailable: number | null = null;
  let estimatedDurationSeconds: number | null = null;
  let loopEligible = false;

  if (setup.sourceMode === 'metronome') {
    practiceBPM = setup.metronomeBPM;
    loopEligible = true;
    if (!Number.isFinite(practiceBPM) || practiceBPM < 50 || practiceBPM > 200) {
      issues.push({
        code: 'PRACTICE_BPM_OUT_OF_RANGE',
        field: 'bpm',
        messageKey: 'err.PRACTICE_BPM_OUT_OF_RANGE',
        params: { bpm: Number.isFinite(practiceBPM) ? practiceBPM : '—' },
        blocking: true,
      });
    } else if (setup.barGoal !== 'unlimited') {
      estimatedDurationSeconds = (setup.barGoal * 240) / practiceBPM;
    }
  } else {
    // Beat mode
    if (!beat || beat.missingAudio) {
      issues.push({
        code: 'BEAT_MISSING',
        field: 'beat',
        messageKey: 'err.BEAT_MISSING',
        blocking: true,
      });
    } else {
      if (beat.meta.unsupportedTempo) {
        issues.push({
          code: 'BEAT_UNSUPPORTED_TEMPO',
          field: 'beat',
          messageKey: 'err.BEAT_UNSUPPORTED_TEMPO',
          blocking: true,
        });
      }

      resolvedEffectiveSourceBPM = resolveEffectiveSourceBPM(beat);
      if (
        resolvedEffectiveSourceBPM == null ||
        resolvedEffectiveSourceBPM < 50 ||
        resolvedEffectiveSourceBPM > 240
      ) {
        issues.push({
          code: 'BEAT_BPM_UNCONFIRMED',
          field: 'bpm',
          messageKey: 'err.BEAT_BPM_UNCONFIRMED',
          blocking: true,
          action: 'openTiming',
        });
      }

      const downbeat = resolveEffectiveDownbeat(beat);
      if (downbeat == null || downbeat < 0 || downbeat >= beat.meta.durationSeconds) {
        issues.push({
          code: 'BEAT_DOWNBEAT_UNCONFIRMED',
          field: 'downbeat',
          messageKey: 'err.BEAT_DOWNBEAT_UNCONFIRMED',
          blocking: true,
          action: 'openTiming',
        });
      } else {
        effectiveDownbeatSeconds = downbeat;
      }

      if (resolvedEffectiveSourceBPM != null) {
        const divisor = setup.countingMode === 'half' ? 2 : 1;
        practiceBPM = resolvedEffectiveSourceBPM / divisor;

        if (practiceBPM < 50 || practiceBPM > 200) {
          issues.push({
            code: 'PRACTICE_BPM_OUT_OF_RANGE',
            field: 'counting',
            messageKey: 'err.PRACTICE_BPM_OUT_OF_RANGE',
            params: { bpm: Math.round(practiceBPM * 10) / 10 },
            blocking: true,
            action: setup.countingMode === 'half' ? 'useNormalCounting' : 'openTiming',
          });
        } else {
          const remaining = beat.meta.durationSeconds - effectiveDownbeatSeconds - GUARD_SECONDS;
          const secondsPerBar = 240 / practiceBPM;
          maxFiniteBarsAvailable = Math.max(0, Math.floor(remaining / secondsPerBar));
          loopEligible = isLoopEvidenceValid(
            beat,
            setup.countingMode,
            resolvedEffectiveSourceBPM,
            effectiveDownbeatSeconds
          );

          if (setup.barGoal === 'unlimited') {
            if (!loopEligible) {
              issues.push({
                code: 'BEAT_LOOP_UNVERIFIED',
                field: 'bars',
                messageKey: 'err.BEAT_LOOP_UNVERIFIED',
                blocking: true,
                action: 'useFiniteBars',
              });
            }
          } else {
            estimatedDurationSeconds = setup.barGoal * secondsPerBar;
            if (remaining < estimatedDurationSeconds) {
              issues.push({
                code: 'BEAT_TOO_SHORT',
                field: 'bars',
                messageKey: 'err.BEAT_TOO_SHORT',
                params: {
                  maxBars: Math.floor(maxFiniteBarsAvailable / 4) * 4,
                  bpm: Math.round(practiceBPM * 10) / 10,
                },
                blocking: true,
                action: 'useFiniteBars',
              });
            }
          }
        }
      }
    }
  }

  // Word pack & scheme validation
  if (!params.reuseWordPlan && !pack) {
    issues.push({
      code: 'WORD_POOL_INSUFFICIENT',
      field: 'pack',
      messageKey: 'err.WORD_POOL_INSUFFICIENT',
      params: { scheme: setup.scheme },
      blocking: true,
      action: 'openPackManager',
    });
  } else if (!params.reuseWordPlan && pack) {
    const packCheck = validatePackForScheme(pack, setup.scheme, setup.fillMode);
    if (!packCheck.ok) {
      if (packCheck.errorCode === 'FILL_UNSUPPORTED') {
        issues.push({
          code: 'FILL_UNSUPPORTED',
          field: 'fill',
          messageKey: 'err.FILL_UNSUPPORTED',
          blocking: true,
        });
      } else {
        issues.push({
          code: 'WORD_POOL_INSUFFICIENT',
          field: 'pack',
          messageKey: 'err.WORD_POOL_INSUFFICIENT',
          params: { scheme: setup.scheme },
          blocking: true,
          action: 'openPackManager',
        });
      }
    }
  }

  if (setup.recEnabled && micPermissionDenied) {
    issues.push({
      code: 'REC_PERMISSION_DENIED',
      field: 'rec',
      messageKey: 'err.REC_PERMISSION_DENIED',
      blocking: true,
      action: 'disableRec',
    });
  }

  const valid = issues.every((i) => !i.blocking);

  return {
    valid,
    issues,
    resolvedEffectiveSourceBPM,
    practiceBPM,
    effectiveDownbeatSeconds,
    maxFiniteBarsAvailable,
    estimatedDurationSeconds,
    loopEligible,
  };
}

/**
 * Tap BPM median estimator per Spec §3.3 & T-BPM-08:
 * - Minimum 4 taps, max 12 recent taps kept
 * - Pauses > 2.0s reset sequence
 * - Filters outlier intervals outside 0.25s..1.2s (50..240 BPM)
 * - Uses median interval -> 60 / medianInterval
 */
export interface TapBpmState {
  timestampsMs: number[];
  estimatedBpm: number | null;
  tapCount: number;
  outOfRange: boolean;
}

export function processTapBpm(
  prevTimestamps: number[],
  nowMs: number,
  minBpm = 50,
  maxBpm = 240
): TapBpmState {
  let next = prevTimestamps;
  if (next.length > 0 && nowMs - next[next.length - 1] > 2000) {
    next = [];
  }
  next = [...next, nowMs].slice(-12);

  if (next.length < 4) {
    return {
      timestampsMs: next,
      estimatedBpm: null,
      tapCount: next.length,
      outOfRange: false,
    };
  }

  const intervalsSec: number[] = [];
  for (let i = 1; i < next.length; i++) {
    const dt = (next[i] - next[i - 1]) / 1000;
    if (dt >= 0.25 && dt <= 1.2) {
      intervalsSec.push(dt);
    }
  }

  if (intervalsSec.length === 0) {
    return {
      timestampsMs: next,
      estimatedBpm: null,
      tapCount: next.length,
      outOfRange: true,
    };
  }

  intervalsSec.sort((a, b) => a - b);
  const mid = Math.floor(intervalsSec.length / 2);
  const median =
    intervalsSec.length % 2 === 0
      ? (intervalsSec[mid - 1] + intervalsSec[mid]) / 2
      : intervalsSec[mid];

  const bpm = Math.round((60 / median) * 10) / 10;
  const outOfRange = bpm < minBpm || bpm > maxBpm;

  return {
    timestampsMs: next,
    estimatedBpm: bpm,
    tapCount: next.length,
    outOfRange,
  };
}
