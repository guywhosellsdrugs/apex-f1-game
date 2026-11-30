import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PartCategoryKey } from '../game/carMods';

export interface MechanicSkillJob {
  mode: 'part' | 'dyno';
  carId: string;
  carName: string;
  category?: PartCategoryKey;
  tier?: string;
  partLabel: string;
  price: number;
  isOwned: boolean;
  difficulty: 1 | 2 | 3; // 1 = street, 2 = sport/pro, 3 = race/forced-induction/swap
}

export interface MechanicSkillOutcome {
  accuracyPct: number;
  grade: 'MASTER' | 'GOOD' | 'PASS';
}

interface MechanicInstallMinigameProps {
  job: MechanicSkillJob;
  onSuccess: (outcome: MechanicSkillOutcome) => void;
  onFailedMishap: (mishapFee: number) => void;
  onCancel: () => void;
}

type MiniGameState = 'PLAYING' | 'VICTORY' | 'FAILED';
type ChallengeStage =
  | 'cam_timing'
  | 'dyno_sweep'
  | 'shift_rhythm'
  | 'alignment_balance'
  | 'impact_torque';

const CANVAS_W = 540;
const CANVAS_H = 290;

function getStagesForJob(job: MechanicSkillJob): ChallengeStage[] {
  if (job.mode === 'dyno') {
    return ['cam_timing', 'dyno_sweep', 'shift_rhythm'];
  }
  const cat = job.category;
  if (job.difficulty === 3) {
    switch (cat) {
      case 'forcedInduction':
        return ['impact_torque', 'dyno_sweep'];
      case 'ecuTune':
        return ['cam_timing', 'dyno_sweep'];
      case 'engineBlock':
      case 'cams':
        return ['cam_timing', 'impact_torque'];
      case 'transmission':
      case 'drivetrainSwap':
      case 'differential':
      case 'tires':
        return ['impact_torque', 'shift_rhythm'];
      case 'suspension':
      case 'brakes':
      case 'chassis':
      case 'frontAero':
      case 'rearAero':
      case 'bodyKit':
      case 'weight':
      case 'cooling':
        return ['impact_torque', 'alignment_balance'];
      default:
        return ['cam_timing', 'impact_torque'];
    }
  }
  if (job.difficulty === 2) {
    switch (cat) {
      case 'forcedInduction':
        return ['impact_torque', 'dyno_sweep'];
      case 'cams':
      case 'engineBlock':
        return ['cam_timing', 'impact_torque'];
      case 'suspension':
      case 'brakes':
        return ['impact_torque', 'alignment_balance'];
      case 'ecuTune':
        return ['dyno_sweep'];
      case 'transmission':
      case 'differential':
      case 'drivetrainSwap':
      case 'tires':
        return ['shift_rhythm'];
      case 'chassis':
        return ['alignment_balance'];
      default:
        return ['impact_torque'];
    }
  }
  switch (cat) {
    case 'forcedInduction':
    case 'ecuTune':
      return ['dyno_sweep'];
    case 'transmission':
    case 'differential':
    case 'drivetrainSwap':
    case 'tires':
      return ['shift_rhythm'];
    case 'suspension':
    case 'brakes':
    case 'chassis':
      return ['alignment_balance'];
    case 'frontAero':
    case 'rearAero':
    case 'bodyKit':
    case 'weight':
    case 'cooling':
      return ['impact_torque'];
    case 'intake':
    case 'exhaust':
    case 'cams':
    case 'engineBlock':
    default:
      return ['cam_timing'];
  }
}

function getStationLabel(stage: ChallengeStage): string {
  switch (stage) {
    case 'cam_timing':
      return 'Crank & Piston TDC Timing Bench';
    case 'dyno_sweep':
      return 'Boost & Knock Dyno Pull';
    case 'shift_rhythm':
      return 'Sequential Shift Rig';
    case 'alignment_balance':
      return 'Laser Camber & Suspension Rack';
    case 'impact_torque':
      return 'Precision Torque Wrench Station';
  }
}

function getBoltSpec(boltIdx: number, difficulty: 1 | 2 | 3, seed: number): { min: number; max: number } {
  const halfWidth = difficulty === 3 ? 4.5 : difficulty === 2 ? 6.0 : 8.0;
  const center = 62 + ((boltIdx * 13 + seed * 7) % 23); // 62..84 Nm
  return {
    min: Math.round(center - halfWidth),
    max: Math.round(center + halfWidth),
  };
}

export const MechanicInstallMinigame: React.FC<MechanicInstallMinigameProps> = ({
  job,
  onSuccess,
  onFailedMishap,
  onCancel,
}) => {
  const stages = useMemo(() => getStagesForJob(job), [job]);
  const maxStrikes = job.difficulty === 3 ? 2 : 3;

  const [runSeed, setRunSeed] = useState<number>(() => 1 + Math.floor(Math.random() * 10000));
  const [gameState, setGameState] = useState<MiniGameState>('PLAYING');
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [strikesLeft, setStrikesLeft] = useState<number>(maxStrikes);
  const [stageScores, setStageScores] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; kind: 'ok' | 'gold' | 'warn' } | null>(null);

  const activeStage = stages[Math.min(stageIdx, stages.length - 1)];
  const mishapFee = job.difficulty === 3 ? 350 : job.difficulty === 2 ? 250 : 175;

  // Stage config parameters (randomized per run & tightened for real mechanical skill)
  const pistonCount = job.difficulty >= 2 ? 3 : 2;
  const tdcTarget = 71 + ((runSeed * 13) % 16); // 71..86%
  const tdcHalfGood = job.difficulty === 1 ? 13 : job.difficulty === 2 ? 10.5 : 8.5;
  const tdcHalfGold = job.difficulty === 1 ? 4.8 : job.difficulty === 2 ? 3.8 : 3.0;
  const camTimeLimit = job.difficulty === 3 ? 14.5 : 16.5;

  const boostBandWidth = job.difficulty === 3 ? 13 : job.difficulty === 2 ? 17 : 20;
  const boostZoneMin = 56 + ((runSeed * 7) % 14); // 56..69%
  const boostZoneMax = boostZoneMin + boostBandWidth;
  const boostGoldMin = Math.round((boostZoneMin + boostZoneMax) / 2 - 3.5);
  const boostGoldMax = Math.round((boostZoneMin + boostZoneMax) / 2 + 3.5);
  const boostKnockCeiling = job.difficulty === 3 ? 91 : job.difficulty === 2 ? 93 : 94;
  const boostHoldGoalSec = job.difficulty === 3 ? 3.3 : job.difficulty === 2 ? 2.9 : 2.4;
  const boostTotalTimeLimit = 15.5;

  const totalGears = job.difficulty === 1 ? 4 : job.difficulty === 2 ? 5 : 6;
  const shiftBandWidth = job.difficulty === 3 ? 8.5 : job.difficulty === 2 ? 11.5 : 15;
  const shiftZoneMin = 73 + ((runSeed * 5) % 8); // 73..80%
  const shiftZoneMax = Math.min(91.5, shiftZoneMin + shiftBandWidth);
  const shiftGoldCenter = Number(((shiftZoneMin + shiftZoneMax) / 2).toFixed(1));
  const shiftGoldHalf = job.difficulty === 3 ? 2.2 : 2.8;
  const shiftTimeLimit = 16.0;

  const alignHalfGood = job.difficulty === 1 ? 19 : job.difficulty === 2 ? 15 : 12;
  const alignHalfGold = job.difficulty === 1 ? 6.5 : job.difficulty === 2 ? 5.2 : 4.2;
  const alignHoldGoalSec = job.difficulty === 1 ? 2.5 : job.difficulty === 2 ? 3.0 : 3.5;
  const alignTimeLimit = 15.5;

  const boltTotalCount = job.difficulty === 1 ? 3 : job.difficulty === 2 ? 4 : 6;
  const torqueTimeLimit = job.difficulty === 3 ? 18.0 : 16.5;

  // Discrete UI button state (never updated per-frame!)
  const [lockedPistons, setLockedPistons] = useState<boolean[]>([false, false, false]);
  const [pistonScores, setPistonScores] = useState<number[]>([]);
  const [isThrottleHeld, setIsThrottleHeld] = useState<boolean>(false);
  const [currentGearUi, setCurrentGearUi] = useState<number>(1);
  const [alignDirUi, setAlignDirUi] = useState<-1 | 0 | 1>(0);
  const [currentBoltUi, setCurrentBoltUi] = useState<number>(0);
  const [isTorqueHeld, setIsTorqueHeld] = useState<boolean>(false);

  // Shared single AudioContext (zero per-click allocation lag)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playTone = useCallback((freq: number, durationSec: number, type: OscillatorType, gainVal = 0.065) => {
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    } catch {
      // Audio unavailable
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
    };
  }, []);

  // Mutable 60-120fps canvas simulation refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerDownActiveRef = useRef<boolean>(false);
  const strikesLeftRef = useRef<number>(strikesLeft);
  strikesLeftRef.current = strikesLeft;
  const stageIdxRef = useRef<number>(stageIdx);
  stageIdxRef.current = stageIdx;
  const stageScoresRef = useRef<number[]>(stageScores);
  stageScoresRef.current = stageScores;

  // Cam Timing refs
  const pistonPhaseRef = useRef<number>(0);
  const pistonHeightsRef = useRef<number[]>([25, 62, 42]);
  const lockedPistonsRef = useRef<boolean[]>([false, false, false]);
  const camTimeLeftRef = useRef<number>(camTimeLimit);
  const camFlashRef = useRef<{ idx: number; kind: 'ok' | 'gold' | 'bad'; until: number } | null>(null);

  // Dyno Sweep refs
  const boostPctRef = useRef<number>(28);
  const boostVelRef = useRef<number>(0);
  const boostHoldRef = useRef<number>(0);
  const boostTimeLeftRef = useRef<number>(boostTotalTimeLimit);
  const boostGoldTimeRef = useRef<number>(0);
  const throttleHeldRef = useRef<boolean>(false);
  const knockDangerSecRef = useRef<number>(0);
  const boostTraceRef = useRef<number[]>(new Array(90).fill(28));
  const lastKnockBuzzAtRef = useRef<number>(0);

  // Shift Rhythm refs
  const rpmPctRef = useRef<number>(24);
  const gearIdxRef = useRef<number>(1);
  const shiftScoresRef = useRef<number[]>([]);
  const shiftTimeLeftRef = useRef<number>(shiftTimeLimit);
  const limiterGraceRef = useRef<number>(0);
  const shiftFlashRef = useRef<{ text: string; kind: 'gold' | 'ok' | 'bad'; until: number } | null>(null);
  const exhaustPopUntilRef = useRef<number>(0);

  // Alignment Balance refs
  const alignPosRef = useRef<number>(14);
  const alignVelRef = useRef<number>(0);
  const alignInputDirRef = useRef<-1 | 0 | 1>(0);
  const alignHoldRef = useRef<number>(0);
  const alignGoldTimeRef = useRef<number>(0);
  const alignTimeLeftRef = useRef<number>(alignTimeLimit);
  const alignRailGraceRef = useRef<number>(0);
  const alignTraceRef = useRef<number[]>(new Array(80).fill(14));

  // Impact Torque Wrench refs
  const torqueBoltIdxRef = useRef<number>(0);
  const torquePctRef = useRef<number>(0);
  const torqueHeldRef = useRef<boolean>(false);
  const torqueScoresRef = useRef<number[]>([]);
  const torqueTimeLeftRef = useRef<number>(torqueTimeLimit);
  const torqueSeedRef = useRef<number>(1 + Math.floor(Math.random() * 10000));
  const torqueFlashRef = useRef<{ text: string; kind: 'gold' | 'ok' | 'bad'; until: number } | null>(null);

  const initStageRefs = useCallback(
    (stage: ChallengeStage) => {
      throttleHeldRef.current = false;
      setIsThrottleHeld(false);
      alignInputDirRef.current = 0;
      setAlignDirUi(0);
      torqueHeldRef.current = false;
      setIsTorqueHeld(false);

      if (stage === 'cam_timing') {
        pistonPhaseRef.current = Math.random() * Math.PI * 2;
        lockedPistonsRef.current = [false, false, false];
        setLockedPistons([false, false, false]);
        setPistonScores([]);
        camTimeLeftRef.current = camTimeLimit;
        camFlashRef.current = null;
      } else if (stage === 'dyno_sweep') {
        boostPctRef.current = 24 + Math.random() * 10;
        boostVelRef.current = 0;
        boostHoldRef.current = 0;
        boostTimeLeftRef.current = boostTotalTimeLimit;
        boostGoldTimeRef.current = 0;
        knockDangerSecRef.current = 0;
        boostTraceRef.current = new Array(90).fill(boostPctRef.current);
      } else if (stage === 'shift_rhythm') {
        rpmPctRef.current = 20 + Math.random() * 8;
        gearIdxRef.current = 1;
        setCurrentGearUi(1);
        shiftScoresRef.current = [];
        shiftTimeLeftRef.current = shiftTimeLimit;
        limiterGraceRef.current = 0;
        shiftFlashRef.current = null;
      } else if (stage === 'alignment_balance') {
        const startSign = Math.random() < 0.5 ? -1 : 1;
        alignPosRef.current = startSign * (job.difficulty === 3 ? 17 : 13);
        alignVelRef.current = 0;
        alignHoldRef.current = 0;
        alignGoldTimeRef.current = 0;
        alignTimeLeftRef.current = alignTimeLimit;
        alignRailGraceRef.current = 0;
        alignTraceRef.current = new Array(80).fill(alignPosRef.current);
      } else if (stage === 'impact_torque') {
        torqueSeedRef.current = 1 + Math.floor(Math.random() * 10000);
        torqueBoltIdxRef.current = 0;
        setCurrentBoltUi(0);
        torquePctRef.current = 0;
        torqueScoresRef.current = [];
        torqueTimeLeftRef.current = torqueTimeLimit;
        torqueFlashRef.current = null;
      }
    },
    [camTimeLimit, boostTotalTimeLimit, shiftTimeLimit, alignTimeLimit, torqueTimeLimit, job.difficulty]
  );

  const completeStage = useCallback(
    (score: number, msg: string, kind: 'ok' | 'gold' = 'ok') => {
      const nextScores = [...stageScoresRef.current, score];
      stageScoresRef.current = nextScores;
      setStageScores(nextScores);
      setFeedback({ text: msg, kind });
      playTone(kind === 'gold' ? 880 : 620, 0.14, 'triangle', 0.075);

      const curIdx = stageIdxRef.current;
      if (curIdx + 1 >= stages.length) {
        playTone(1046, 0.24, 'sine', 0.085);
        throttleHeldRef.current = false;
        setIsThrottleHeld(false);
        alignInputDirRef.current = 0;
        setAlignDirUi(0);
        torqueHeldRef.current = false;
        setIsTorqueHeld(false);
        setGameState('VICTORY');
      } else {
        const nextStage = stages[curIdx + 1];
        initStageRefs(nextStage);
        stageIdxRef.current = curIdx + 1;
        setStageIdx(curIdx + 1);
      }
    },
    [stages, initStageRefs, playTone]
  );

  const registerStrike = useCallback(
    (reason: string, onStillAlive?: () => void) => {
      const next = strikesLeftRef.current - 1;
      strikesLeftRef.current = next;
      setStrikesLeft(next);
      playTone(150, 0.2, 'sawtooth', 0.07);
      if (next <= 0) {
        throttleHeldRef.current = false;
        setIsThrottleHeld(false);
        alignInputDirRef.current = 0;
        setAlignDirUi(0);
        torqueHeldRef.current = false;
        setIsTorqueHeld(false);
        setFeedback({ text: `${reason} — out of integrity ($${mishapFee} shop fee)`, kind: 'warn' });
        setGameState('FAILED');
        onFailedMishap(mishapFee);
        return;
      }
      setFeedback({ text: `${reason} · ${next} ${next === 1 ? 'strike' : 'strikes'} left`, kind: 'warn' });
      onStillAlive?.();
    },
    [mishapFee, onFailedMishap, playTone]
  );

  const resetAttempt = useCallback(() => {
    setGameState('PLAYING');
    setRunSeed((s) => s + 13 + Math.floor(Math.random() * 50));
    stageIdxRef.current = 0;
    setStageIdx(0);
    strikesLeftRef.current = maxStrikes;
    setStrikesLeft(maxStrikes);
    stageScoresRef.current = [];
    setStageScores([]);
    setFeedback(null);
    torqueSeedRef.current += 7;
    initStageRefs(stages[0]);
  }, [stages, initStageRefs, maxStrikes]);

  // Action: Stage 1 / Engine Internals — Lock Piston
  const handleLockPiston = useCallback(
    (idx: number) => {
      if (gameState !== 'PLAYING' || activeStage !== 'cam_timing') return;
      if (idx >= pistonCount || lockedPistonsRef.current[idx]) return;

      const h = pistonHeightsRef.current[idx];
      const dist = Math.abs(h - tdcTarget);
      const now = performance.now();

      if (dist <= tdcHalfGood) {
        const isGold = dist <= tdcHalfGold;
        const score = isGold ? 100 : Math.round(76 + ((tdcHalfGood - dist) / tdcHalfGood) * 20);
        const nextLocked = [...lockedPistonsRef.current];
        nextLocked[idx] = true;
        lockedPistonsRef.current = nextLocked;
        setLockedPistons(nextLocked);

        const nextScores = [...pistonScores, score];
        setPistonScores(nextScores);
        camFlashRef.current = { idx, kind: isGold ? 'gold' : 'ok', until: now + 320 };
        playTone(isGold ? 840 : 610, 0.1, 'triangle', 0.075);
        setFeedback({
          text: isGold ? `Cam #${idx + 1} BULLSEYE TDC (${score}%)` : `Cam #${idx + 1} synced (${score}%)`,
          kind: isGold ? 'gold' : 'ok',
        });

        const allLocked = Array.from({ length: pistonCount }, (_, i) => nextLocked[i]).every(Boolean);
        if (allLocked) {
          const avg = Math.round(nextScores.reduce((a, b) => a + b, 0) / nextScores.length);
          completeStage(avg, `All ${pistonCount} cams synced at TDC (${avg}%)`, avg >= 93 ? 'gold' : 'ok');
        }
      } else {
        camFlashRef.current = { idx, kind: 'bad', until: now + 360 };
        registerStrike(`Missed TDC on Cam #${idx + 1} (${Math.round(h)}% — aim near ${tdcTarget}%)`);
      }
    },
    [
      gameState,
      activeStage,
      pistonCount,
      tdcTarget,
      tdcHalfGood,
      tdcHalfGold,
      pistonScores,
      completeStage,
      registerStrike,
      playTone,
    ]
  );

  // Action: Transmission / Drivetrain / Tires — Upshift
  const handleShiftGear = useCallback(() => {
    if (gameState !== 'PLAYING' || activeStage !== 'shift_rhythm') return;
    const rpm = rpmPctRef.current;
    const now = performance.now();

    if (rpm >= shiftZoneMin && rpm <= shiftZoneMax) {
      const dist = Math.abs(rpm - shiftGoldCenter);
      const isGold = dist <= shiftGoldHalf;
      const score = isGold ? 100 : Math.round(78 + (1 - dist / Math.max(1, (shiftZoneMax - shiftZoneMin) * 0.55)) * 18);
      shiftScoresRef.current.push(score);
      exhaustPopUntilRef.current = now + 220;
      shiftFlashRef.current = {
        text: isGold ? `PERFECT SHIFT! (${score}%)` : `CLEAN SHIFT (${score}%)`,
        kind: isGold ? 'gold' : 'ok',
        until: now + 450,
      };
      playTone(isGold ? 920 : 680, 0.1, 'sawtooth', 0.06);

      if (gearIdxRef.current >= totalGears) {
        const avg = Math.round(
          shiftScoresRef.current.reduce((a, b) => a + b, 0) / shiftScoresRef.current.length
        );
        completeStage(avg, `All ${totalGears} shifts nailed cleanly (${avg}%)`, avg >= 93 ? 'gold' : 'ok');
      } else {
        gearIdxRef.current += 1;
        setCurrentGearUi(gearIdxRef.current);
        rpmPctRef.current = 38 + Math.min(12, gearIdxRef.current * 2);
        limiterGraceRef.current = 0;
        setFeedback({
          text: `Gear ${gearIdxRef.current}/${totalGears} engaged — watch the shift lights!`,
          kind: isGold ? 'gold' : 'ok',
        });
      }
    } else if (rpm < shiftZoneMin) {
      shiftFlashRef.current = { text: 'TOO EARLY!', kind: 'bad', until: now + 420 };
      rpmPctRef.current = 28;
      registerStrike(`Short-shifted Gear ${gearIdxRef.current} too early (${Math.round(rpm)}%)`);
    } else {
      shiftFlashRef.current = { text: 'OVER-REV!', kind: 'bad', until: now + 420 };
      rpmPctRef.current = 42;
      limiterGraceRef.current = 0;
      registerStrike(`Missed shift past redline (${Math.round(rpm)}%)`);
    }
  }, [gameState, activeStage, shiftZoneMin, shiftZoneMax, shiftGoldCenter, shiftGoldHalf, totalGears, completeStage, registerStrike, playTone]);

  // Action: Aero / Bodykit / Weight — Release Torque Wrench
  const handleReleaseTorque = useCallback(() => {
    if (gameState !== 'PLAYING' || activeStage !== 'impact_torque') return;
    if (!torqueHeldRef.current) return;
    torqueHeldRef.current = false;
    setIsTorqueHeld(false);

    const boltIdx = torqueBoltIdxRef.current;
    const spec = getBoltSpec(boltIdx, job.difficulty, torqueSeedRef.current);
    const val = torquePctRef.current;
    const now = performance.now();

    if (val >= spec.min && val <= spec.max) {
      const center = (spec.min + spec.max) * 0.5;
      const dist = Math.abs(val - center);
      const half = Math.max(1, (spec.max - spec.min) * 0.5);
      const isGold = dist <= half * 0.42;
      const score = isGold ? 100 : Math.round(82 + (1 - dist / half) * 16);

      torqueScoresRef.current.push(score);
      torqueFlashRef.current = {
        text: isGold ? `BOLT #${boltIdx + 1} TORQUE BULLSEYE!` : `BOLT #${boltIdx + 1} SNUG (${score}%)`,
        kind: isGold ? 'gold' : 'ok',
        until: now + 450,
      };
      playTone(isGold ? 880 : 660, 0.09, 'triangle', 0.075);

      if (boltIdx + 1 >= boltTotalCount) {
        const avg = Math.round(
          torqueScoresRef.current.reduce((a, b) => a + b, 0) / torqueScoresRef.current.length
        );
        completeStage(avg, `All ${boltTotalCount} bolts torqued to spec (${avg}%)`, avg >= 92 ? 'gold' : 'ok');
      } else {
        torqueBoltIdxRef.current = boltIdx + 1;
        setCurrentBoltUi(boltIdx + 1);
        torquePctRef.current = 0;
        setFeedback({
          text: `Bolt #${boltIdx + 1} torqued (${score}%) — tighten Bolt #${boltIdx + 2}!`,
          kind: isGold ? 'gold' : 'ok',
        });
      }
    } else if (val < spec.min - 18) {
      torqueFlashRef.current = { text: 'SOCKET SLIPPED — WAY TOO LOW!', kind: 'bad', until: now + 450 };
      torquePctRef.current = 0;
      registerStrike(`Socket slipped on Bolt #${boltIdx + 1} (${Math.round(val)} Nm — hold into ${spec.min}–${spec.max} Nm)`);
    } else if (val < spec.min) {
      // Close under-torque costs time on the clock without losing a strike
      torqueFlashRef.current = { text: 'UNDER-TORQUED — HOLD LONGER', kind: 'bad', until: now + 420 };
      torquePctRef.current = 0;
      playTone(300, 0.08, 'triangle', 0.05);
      setFeedback({ text: `Under-torqued (${Math.round(val)} Nm) — release inside ${spec.min}–${spec.max} Nm`, kind: 'warn' });
    } else {
      torqueFlashRef.current = { text: 'STRIPPED THREAD!', kind: 'bad', until: now + 480 };
      torquePctRef.current = 0;
      registerStrike(`Over-torqued Bolt #${boltIdx + 1} (${Math.round(val)} Nm)`);
    }
  }, [gameState, activeStage, job.difficulty, boltTotalCount, completeStage, registerStrike, playTone]);

  // =========================================================================
  // UNIFIED 60-120FPS CANVAS SIMULATION & RENDER LOOP
  // =========================================================================
  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(CANVAS_W * dpr);
    canvas.height = Math.round(CANVAS_H * dpr);

    let raf = 0;
    let last = performance.now();
    let stageCompletedLock = false;
    let frameCounter = 0;

    const camFreqs =
      job.difficulty === 1
        ? [1.85, 2.45, 3.0]
        : job.difficulty === 2
        ? [2.15, 2.8, 3.35]
        : [2.45, 3.1, 3.65];

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      frameCounter++;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Clean dark garage bench grid
      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = 20; gx < CANVAS_W; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 20; gy < CANVAS_H; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      if (!stageCompletedLock) {
        // -------------------------------------------------------------------
        // 1. CAM & PISTON TDC TIMING (Intake, Exhaust, Cams, Engine Block)
        // -------------------------------------------------------------------
        if (activeStage === 'cam_timing') {
          pistonPhaseRef.current += dt;
          camTimeLeftRef.current = Math.max(0, camTimeLeftRef.current - dt);

          const nextHeights = [0, 1, 2].map((idx) => {
            if (lockedPistonsRef.current[idx]) return pistonHeightsRef.current[idx];
            const phase = pistonPhaseRef.current * camFreqs[idx] + idx * 1.85;
            return 50 + 46 * Math.sin(phase);
          });
          pistonHeightsRef.current = nextHeights;

          if (camTimeLeftRef.current <= 0) {
            registerStrike('Camshaft sync clock expired', () => {
              lockedPistonsRef.current = [false, false, false];
              setLockedPistons([false, false, false]);
              setPistonScores([]);
              camTimeLeftRef.current = camTimeLimit;
            });
            if (strikesLeftRef.current <= 0) stageCompletedLock = true;
          }

          const timerRatio = camTimeLeftRef.current / camTimeLimit;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 14, CANVAS_W - 40, 10);
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillRect(20, 14, (CANVAS_W - 40) * Math.max(0, timerRatio), 10);

          ctx.font = 'bold 12px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText(`LOCK ALL ${pistonCount} PISTONS INSIDE GREEN TDC ZONE`, 20, 40);
          ctx.textAlign = 'right';
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillText(`${camTimeLeftRef.current.toFixed(1)}s`, CANVAS_W - 20, 40);

          const colAreaW = CANVAS_W - 60;
          const colGap = 24;
          const boreW = Math.min(130, (colAreaW - colGap * (pistonCount - 1)) / pistonCount);
          const totalGroupW = boreW * pistonCount + colGap * (pistonCount - 1);
          const startX = (CANVAS_W - totalGroupW) * 0.5;
          const boreTop = 58;
          const boreH = 166;
          const flash = camFlashRef.current && now < camFlashRef.current.until ? camFlashRef.current : null;

          for (let i = 0; i < pistonCount; i++) {
            const bx = startX + i * (boreW + colGap);
            const hPct = nextHeights[i];
            const isLocked = lockedPistonsRef.current[i];
            const dist = Math.abs(hPct - tdcTarget);
            const inWindow = dist <= tdcHalfGood;
            const inGold = dist <= tdcHalfGold;
            const isFlashingBad = flash?.idx === i && flash.kind === 'bad';

            ctx.fillStyle = '#121216';
            ctx.fillRect(bx, boreTop, boreW, boreH);
            ctx.strokeStyle = isFlashingBad ? '#fb7185' : isLocked ? '#34d399' : 'rgba(255,255,255,0.16)';
            ctx.lineWidth = isLocked || isFlashingBad ? 2.5 : 1.5;
            ctx.strokeRect(bx, boreTop, boreW, boreH);

            const pctToY = (pct: number) => boreTop + boreH - (pct / 100) * boreH;
            const goodTopY = pctToY(tdcTarget + tdcHalfGood);
            const goodBotY = pctToY(tdcTarget - tdcHalfGood);
            ctx.fillStyle = 'rgba(16,185,129,0.22)';
            ctx.fillRect(bx + 2, goodTopY, boreW - 4, goodBotY - goodTopY);

            const goldTopY = pctToY(tdcTarget + tdcHalfGold);
            const goldBotY = pctToY(tdcTarget - tdcHalfGold);
            ctx.fillStyle = 'rgba(251,191,36,0.44)';
            ctx.fillRect(bx + 2, goldTopY, boreW - 4, goldBotY - goldTopY);

            const crankCx = bx + boreW * 0.5;
            const crankCy = boreTop + boreH + 28;
            const crankR = 19;
            const phase = pistonPhaseRef.current * camFreqs[i] + i * 1.85;
            const throwX = isLocked ? crankCx : crankCx + Math.cos(phase) * crankR;
            const throwY = isLocked ? crankCy - crankR * 0.6 : crankCy - Math.sin(phase) * crankR;

            ctx.beginPath();
            ctx.arc(crankCx, crankCy, crankR + 3, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 2;
            ctx.stroke();

            const pistonY = pctToY(hPct);
            ctx.strokeStyle = isLocked ? '#34d399' : '#71717a';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(crankCx, pistonY + 10);
            ctx.lineTo(throwX, throwY);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(throwX, throwY, 5, 0, Math.PI * 2);
            ctx.fillStyle = '#fb923c';
            ctx.fill();

            const crownH = 22;
            ctx.fillStyle = isFlashingBad
              ? '#e11d48'
              : isLocked
              ? '#34d399'
              : inGold
              ? '#fbbf24'
              : inWindow
              ? '#10b981'
              : '#52525b';
            ctx.fillRect(bx + 8, pistonY - crownH * 0.5, boreW - 16, crownH);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx + 8, pistonY - crownH * 0.5, boreW - 16, crownH);

            ctx.fillStyle = isLocked || inWindow ? '#09090b' : '#ffffff';
            ctx.font = 'bold 11px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(isLocked ? 'SYNCED' : `CAM ${i + 1}`, crankCx, pistonY);

            ctx.fillStyle = isLocked ? '#34d399' : '#a1a1aa';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.fillText(isLocked ? 'LOCKED' : `KEY [${i + 1}]`, crankCx, CANVAS_H - 12);
          }
        }

        // -------------------------------------------------------------------
        // 2. DYNO BOOST & KNOCK FEATHERING (Forced Induction & Pro Dyno)
        // -------------------------------------------------------------------
        else if (activeStage === 'dyno_sweep') {
          boostTimeLeftRef.current = Math.max(0, boostTimeLeftRef.current - dt);

          const harmonicLoad =
            Math.sin(now * 0.0028) * (job.difficulty === 3 ? 13.5 : job.difficulty === 2 ? 10.5 : 8) +
            Math.cos(now * 0.0048) * (job.difficulty === 3 ? 6.5 : 4.2);
          const accel = throttleHeldRef.current
            ? job.difficulty === 3
              ? 162
              : job.difficulty === 2
              ? 145
              : 132
            : job.difficulty === 3
            ? -168
            : job.difficulty === 2
            ? -150
            : -138;
          boostVelRef.current = Math.max(
            -56,
            Math.min(58, boostVelRef.current * Math.exp(-3.1 * dt) + (accel + harmonicLoad * 3.2) * dt)
          );
          const nextBoost = Math.max(6, Math.min(100, boostPctRef.current + boostVelRef.current * dt));
          boostPctRef.current = nextBoost;

          if (frameCounter % 2 === 0) {
            boostTraceRef.current.push(nextBoost);
            if (boostTraceRef.current.length > 90) boostTraceRef.current.shift();
          }

          if (nextBoost >= boostKnockCeiling) {
            knockDangerSecRef.current += dt;
            if (now - lastKnockBuzzAtRef.current > 140) {
              lastKnockBuzzAtRef.current = now;
              playTone(230, 0.09, 'sawtooth', 0.055);
            }
            if (knockDangerSecRef.current >= 0.34) {
              throttleHeldRef.current = false;
              setIsThrottleHeld(false);
              boostPctRef.current = 34;
              boostVelRef.current = 0;
              knockDangerSecRef.current = 0;
              boostHoldRef.current = Math.max(0, boostHoldRef.current - 0.45);
              registerStrike(`Sustained redline ENGINE KNOCK (>${boostKnockCeiling}%)!`);
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          } else {
            knockDangerSecRef.current = Math.max(0, knockDangerSecRef.current - dt * 2.5);
          }

          if (!stageCompletedLock) {
            if (nextBoost >= boostZoneMin && nextBoost <= boostZoneMax) {
              boostHoldRef.current = Math.min(boostHoldGoalSec, boostHoldRef.current + dt);
              if (nextBoost >= boostGoldMin && nextBoost <= boostGoldMax) {
                boostGoldTimeRef.current += dt;
              }
            } else {
              boostHoldRef.current = Math.max(0, boostHoldRef.current - dt * 0.22);
            }

            if (boostHoldRef.current >= boostHoldGoalSec) {
              stageCompletedLock = true;
              const goldRatio = Math.min(1, boostGoldTimeRef.current / boostHoldGoalSec);
              const score = Math.min(100, Math.round(78 + goldRatio * 22));
              completeStage(score, `Dyno boost pull locked cleanly (${score}%)`, score >= 93 ? 'gold' : 'ok');
            } else if (boostTimeLeftRef.current <= 0) {
              boostPctRef.current = 28;
              boostVelRef.current = 0;
              boostHoldRef.current = 0;
              boostTimeLeftRef.current = boostTotalTimeLimit;
              knockDangerSecRef.current = 0;
              registerStrike('Dyno sweep timed out before full boost hold');
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          }

          const timerRatio = boostTimeLeftRef.current / boostTotalTimeLimit;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 14, CANVAS_W - 40, 10);
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#fbbf24';
          ctx.fillRect(20, 14, (CANVAS_W - 40) * Math.max(0, timerRatio), 10);

          ctx.font = 'bold 12px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText(`FEATHER THROTTLE INSIDE ${boostZoneMin}–${boostZoneMax}% BOOST BAND`, 20, 40);
          ctx.textAlign = 'right';
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#fbbf24';
          ctx.fillText(`${boostTimeLeftRef.current.toFixed(1)}s`, CANVAS_W - 20, 40);

          const chartX = 20;
          const chartY = 54;
          const chartW = CANVAS_W - 40;
          const chartH = 112;
          ctx.fillStyle = '#111115';
          ctx.fillRect(chartX, chartY, chartW, chartH);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(chartX, chartY, chartW, chartH);

          const pctToChartY = (pct: number) => chartY + chartH - (pct / 100) * chartH;
          ctx.fillStyle = 'rgba(16,185,129,0.18)';
          ctx.fillRect(chartX + 1, pctToChartY(boostZoneMax), chartW - 2, pctToChartY(boostZoneMin) - pctToChartY(boostZoneMax));
          ctx.fillStyle = 'rgba(251,191,36,0.28)';
          ctx.fillRect(chartX + 1, pctToChartY(boostGoldMax), chartW - 2, pctToChartY(boostGoldMin) - pctToChartY(boostGoldMax));
          ctx.fillStyle = 'rgba(225,29,72,0.3)';
          ctx.fillRect(chartX + 1, chartY + 1, chartW - 2, pctToChartY(boostKnockCeiling) - chartY);

          ctx.beginPath();
          boostTraceRef.current.forEach((val, idx) => {
            const px = chartX + (idx / (boostTraceRef.current.length - 1)) * chartW;
            const py = pctToChartY(val);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.strokeStyle =
            nextBoost >= boostKnockCeiling ? '#fb7185' : nextBoost >= boostZoneMin && nextBoost <= boostZoneMax ? '#34d399' : '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          const barX = 20;
          const barY = 186;
          const barW = CANVAS_W - 40;
          const barH = 34;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(barX, barY, barW, barH);
          ctx.fillStyle = 'rgba(16,185,129,0.26)';
          ctx.fillRect(barX + (boostZoneMin / 100) * barW, barY, ((boostZoneMax - boostZoneMin) / 100) * barW, barH);
          ctx.fillStyle = 'rgba(251,191,36,0.48)';
          ctx.fillRect(barX + (boostGoldMin / 100) * barW, barY, ((boostGoldMax - boostGoldMin) / 100) * barW, barH);
          ctx.fillStyle = 'rgba(225,29,72,0.45)';
          ctx.fillRect(barX + (boostKnockCeiling / 100) * barW, barY, ((100 - boostKnockCeiling) / 100) * barW, barH);
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.strokeRect(barX, barY, barW, barH);

          const needleX = barX + (nextBoost / 100) * barW;
          ctx.fillStyle =
            nextBoost >= boostKnockCeiling ? '#fb7185' : nextBoost >= boostZoneMin && nextBoost <= boostZoneMax ? '#34d399' : '#ffffff';
          ctx.fillRect(needleX - 4, barY - 3, 8, barH + 6);

          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.textBaseline = 'alphabetic';
          ctx.textAlign = 'left';
          ctx.fillStyle = nextBoost >= boostKnockCeiling ? '#fb7185' : '#e4e4e7';
          ctx.fillText(
            nextBoost >= boostKnockCeiling ? `KNOCK WARNING! LIFT OFF! (${Math.round(nextBoost)}%)` : `BOOST: ${Math.round(nextBoost)}%`,
            20,
            180
          );
          ctx.textAlign = 'right';
          ctx.fillStyle = '#34d399';
          ctx.fillText(`DYNO HOLD: ${boostHoldRef.current.toFixed(1)}s / ${boostHoldGoalSec.toFixed(1)}s`, CANVAS_W - 20, 180);

          const holdRatio = Math.min(1, boostHoldRef.current / boostHoldGoalSec);
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 238, CANVAS_W - 40, 18);
          const grad = ctx.createLinearGradient(20, 0, CANVAS_W - 20, 0);
          grad.addColorStop(0, '#f97316');
          grad.addColorStop(1, '#34d399');
          ctx.fillStyle = grad;
          ctx.fillRect(20, 238, (CANVAS_W - 40) * holdRatio, 18);
          ctx.strokeStyle = 'rgba(255,255,255,0.15)';
          ctx.strokeRect(20, 238, CANVAS_W - 40, 18);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${Math.round(holdRatio * 100)}% DYNO SWEEP COMPLETE`, CANVAS_W * 0.5, 247);
        }

        // -------------------------------------------------------------------
        // 3. SEQUENTIAL SHIFT TIMING (Transmission, Drivetrain, Tires)
        // -------------------------------------------------------------------
        else if (activeStage === 'shift_rhythm') {
          shiftTimeLeftRef.current = Math.max(0, shiftTimeLeftRef.current - dt);

          // Realistic gear-dependent RPM sweep (lower gears climb brisker)
          const gearSpeedFactor = Math.max(0.7, 1.18 - (gearIdxRef.current - 1) * 0.09);
          const baseClimb = (job.difficulty === 3 ? 50 : job.difficulty === 2 ? 43 : 36) * gearSpeedFactor;
          const torqueCurve = 0.76 + 0.48 * (rpmPctRef.current / 100);
          rpmPctRef.current = Math.min(100, rpmPctRef.current + baseClimb * torqueCurve * dt);

          if (rpmPctRef.current >= 95.5) {
            limiterGraceRef.current += dt;
            if (limiterGraceRef.current >= 0.27) {
              limiterGraceRef.current = 0;
              rpmPctRef.current = 38;
              registerStrike(`Bounced off rev limiter in Gear ${gearIdxRef.current}!`);
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          } else {
            limiterGraceRef.current = 0;
          }

          if (!stageCompletedLock && shiftTimeLeftRef.current <= 0) {
            shiftTimeLeftRef.current = shiftTimeLimit;
            rpmPctRef.current = 24;
            registerStrike('Shift test clock expired — resetting tach pull');
            if (strikesLeftRef.current <= 0) stageCompletedLock = true;
          }

          // Top timer bar
          const timerRatio = shiftTimeLeftRef.current / shiftTimeLimit;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 14, CANVAS_W - 40, 10);
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillRect(20, 14, (CANVAS_W - 40) * Math.max(0, timerRatio), 10);

          ctx.font = 'bold 12px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText(`SHIFT GEARS IN GREEN/GOLD SHIFT WINDOW (${gearIdxRef.current}/${totalGears})`, 20, 40);
          ctx.textAlign = 'right';
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillText(`${shiftTimeLeftRef.current.toFixed(1)}s`, CANVAS_W - 20, 40);

          // Analog Motorsport Tachometer Dial (left/center) + Shift Light LEDs
          const dialCx = 160;
          const dialCy = 178;
          const dialR = 94;
          const startAng = Math.PI * 0.8;
          const endAng = Math.PI * 2.2;
          const pctToAng = (p: number) => startAng + (p / 100) * (endAng - startAng);

          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, startAng, endAng);
          ctx.strokeStyle = '#27272a';
          ctx.lineWidth = 14;
          ctx.stroke();

          // Shift window arc
          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, pctToAng(shiftZoneMin), pctToAng(shiftZoneMax));
          ctx.strokeStyle = 'rgba(16,185,129,0.75)';
          ctx.lineWidth = 14;
          ctx.stroke();

          // Gold core arc
          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, pctToAng(shiftGoldCenter - shiftGoldHalf), pctToAng(shiftGoldCenter + shiftGoldHalf));
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 14;
          ctx.stroke();

          // Redline arc
          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, pctToAng(93), endAng);
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 14;
          ctx.stroke();

          // Sweeping Tach Needle
          const nAng = pctToAng(rpmPctRef.current);
          ctx.beginPath();
          ctx.moveTo(dialCx, dialCy);
          ctx.lineTo(dialCx + Math.cos(nAng) * (dialR - 12), dialCy + Math.sin(nAng) * (dialR - 12));
          ctx.strokeStyle = rpmPctRef.current >= shiftZoneMin && rpmPctRef.current <= shiftZoneMax ? '#34d399' : '#fb923c';
          ctx.lineWidth = 4;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(dialCx, dialCy, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#18181b';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Gear Display & RPM Readout
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 28px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`G${gearIdxRef.current}`, dialCx, dialCy + 36);
          ctx.fillStyle = '#a1a1aa';
          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.fillText(`${Math.round(rpmPctRef.current * 90)} RPM`, dialCx, dialCy + 58);

          // Right Side: Shift Light LED Stack + Linear Shift Bar + Exhaust Pop Flash
          const ledX = 290;
          const ledW = 225;
          for (let i = 0; i < 8; i++) {
            const threshold = 42 + i * 7;
            const lit = rpmPctRef.current >= threshold;
            const x = ledX + i * 28;
            ctx.beginPath();
            ctx.arc(x + 10, 82, 9, 0, Math.PI * 2);
            ctx.fillStyle = !lit
              ? '#18181b'
              : i >= 7
              ? '#fb7185'
              : i >= 5
              ? '#34d399'
              : '#fbbf24';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          // Linear Precision Shift Bar
          const sBarY = 122;
          const sBarH = 30;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(ledX, sBarY, ledW, sBarH);
          ctx.fillStyle = 'rgba(16,185,129,0.28)';
          ctx.fillRect(
            ledX + (shiftZoneMin / 100) * ledW,
            sBarY,
            ((shiftZoneMax - shiftZoneMin) / 100) * ledW,
            sBarH
          );
          ctx.fillStyle = 'rgba(251,191,36,0.6)';
          ctx.fillRect(
            ledX + ((shiftGoldCenter - shiftGoldHalf) / 100) * ledW,
            sBarY,
            ((shiftGoldHalf * 2) / 100) * ledW,
            sBarH
          );
          ctx.fillStyle = 'rgba(225,29,72,0.5)';
          ctx.fillRect(ledX + 0.93 * ledW, sBarY, 0.07 * ledW, sBarH);
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.strokeRect(ledX, sBarY, ledW, sBarH);

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ledX + (rpmPctRef.current / 100) * ledW - 3, sBarY - 3, 6, sBarH + 6);

          // Gear Progress Boxes
          for (let g = 1; g <= totalGears; g++) {
            const boxW = Math.floor((ledW - (totalGears - 1) * 6) / totalGears);
            const bx = ledX + (g - 1) * (boxW + 6);
            const done = g < gearIdxRef.current;
            const active = g === gearIdxRef.current;
            ctx.fillStyle = done ? '#10b981' : active ? '#f97316' : '#18181b';
            ctx.fillRect(bx, 174, boxW, 30);
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.strokeRect(bx, 174, boxW, 30);
            ctx.fillStyle = done || active ? '#09090b' : '#71717a';
            ctx.font = 'bold 12px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${g}`, bx + boxW * 0.5, 189);
          }

          if (now < exhaustPopUntilRef.current) {
            ctx.fillStyle = 'rgba(251,146,60,0.85)';
            ctx.font = 'bold 12px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText('EXHAUST POP! GEAR LOCKED', ledX + ledW * 0.5, 226);
          } else if (shiftFlashRef.current && now < shiftFlashRef.current.until) {
            ctx.fillStyle =
              shiftFlashRef.current.kind === 'gold'
                ? '#fbbf24'
                : shiftFlashRef.current.kind === 'bad'
                ? '#fb7185'
                : '#34d399';
            ctx.font = 'bold 12px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(shiftFlashRef.current.text, ledX + ledW * 0.5, 226);
          }
        }

        // -------------------------------------------------------------------
        // 4. LASER ALIGNMENT & SUSPENSION BALANCE (Suspension, Brakes, Chassis)
        // -------------------------------------------------------------------
        else if (activeStage === 'alignment_balance') {
          alignTimeLeftRef.current = Math.max(0, alignTimeLeftRef.current - dt);

          const pullForce =
            Math.sin(now * 0.0021) * (job.difficulty === 3 ? 68 : job.difficulty === 2 ? 56 : 44) +
            Math.cos(now * 0.0036) * (job.difficulty === 3 ? 34 : 24);
          const playerForce = alignInputDirRef.current * (job.difficulty === 3 ? 136 : 126);
          alignVelRef.current =
            alignVelRef.current * Math.exp(-3.2 * dt) + (pullForce + playerForce) * dt;
          alignPosRef.current = Math.max(-100, Math.min(100, alignPosRef.current + alignVelRef.current * dt));

          if (frameCounter % 2 === 0) {
            alignTraceRef.current.push(alignPosRef.current);
            if (alignTraceRef.current.length > 80) alignTraceRef.current.shift();
          }

          if (Math.abs(alignPosRef.current) >= 92) {
            alignRailGraceRef.current += dt;
            if (alignRailGraceRef.current >= 0.34) {
              alignRailGraceRef.current = 0;
              alignPosRef.current = 0;
              alignVelRef.current = 0;
              registerStrike('Suspension alignment bottomed out past red rail!');
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          } else {
            alignRailGraceRef.current = 0;
          }

          if (!stageCompletedLock) {
            const absPos = Math.abs(alignPosRef.current);
            if (absPos <= alignHalfGood) {
              alignHoldRef.current = Math.min(alignHoldGoalSec, alignHoldRef.current + dt);
              if (absPos <= alignHalfGold) {
                alignGoldTimeRef.current += dt;
              }
            } else {
              alignHoldRef.current = Math.max(0, alignHoldRef.current - dt * 0.22);
            }

            if (alignHoldRef.current >= alignHoldGoalSec) {
              stageCompletedLock = true;
              const goldRatio = Math.min(1, alignGoldTimeRef.current / alignHoldGoalSec);
              const score = Math.min(100, Math.round(78 + goldRatio * 22));
              completeStage(score, `Laser camber alignment zeroed (${score}%)`, score >= 93 ? 'gold' : 'ok');
            } else if (alignTimeLeftRef.current <= 0) {
              alignTimeLeftRef.current = alignTimeLimit;
              alignPosRef.current = 0;
              alignVelRef.current = 0;
              alignHoldRef.current = 0;
              registerStrike('Alignment rack clock expired before zeroing');
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          }

          const timerRatio = alignTimeLeftRef.current / alignTimeLimit;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 14, CANVAS_W - 40, 10);
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillRect(20, 14, (CANVAS_W - 40) * Math.max(0, timerRatio), 10);

          ctx.font = 'bold 12px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText('KEEP LASER ALIGNMENT INSIDE CENTER 0.0° SPEC', 20, 40);
          ctx.textAlign = 'right';
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillText(`${alignTimeLeftRef.current.toFixed(1)}s`, CANVAS_W - 20, 40);

          // Live Laser Drift History Scope
          const scopeX = 20;
          const scopeY = 54;
          const scopeW = CANVAS_W - 40;
          const scopeH = 98;
          ctx.fillStyle = '#111115';
          ctx.fillRect(scopeX, scopeY, scopeW, scopeH);
          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.strokeRect(scopeX, scopeY, scopeW, scopeH);

          const posToScopeX = (p: number) => scopeX + ((p + 100) / 200) * scopeW;
          ctx.fillStyle = 'rgba(16,185,129,0.2)';
          ctx.fillRect(
            posToScopeX(-alignHalfGood),
            scopeY,
            posToScopeX(alignHalfGood) - posToScopeX(-alignHalfGood),
            scopeH
          );
          ctx.fillStyle = 'rgba(251,191,36,0.28)';
          ctx.fillRect(
            posToScopeX(-alignHalfGold),
            scopeY,
            posToScopeX(alignHalfGold) - posToScopeX(-alignHalfGold),
            scopeH
          );

          ctx.beginPath();
          alignTraceRef.current.forEach((val, idx) => {
            const px = posToScopeX(val);
            const py = scopeY + (idx / (alignTraceRef.current.length - 1)) * scopeH;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.strokeStyle = Math.abs(alignPosRef.current) <= alignHalfGood ? '#34d399' : '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Bubble Level / Camber Track
          const railX = 20;
          const railY = 176;
          const railW = CANVAS_W - 40;
          const railH = 38;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(railX, railY, railW, railH);

          const railMap = (p: number) => railX + ((p + 100) / 200) * railW;
          ctx.fillStyle = 'rgba(225,29,72,0.45)';
          ctx.fillRect(railX, railY, railMap(-92) - railX, railH);
          ctx.fillRect(railMap(92), railY, railX + railW - railMap(92), railH);

          ctx.fillStyle = 'rgba(16,185,129,0.28)';
          ctx.fillRect(railMap(-alignHalfGood), railY, railMap(alignHalfGood) - railMap(-alignHalfGood), railH);
          ctx.fillStyle = 'rgba(251,191,36,0.5)';
          ctx.fillRect(railMap(-alignHalfGold), railY, railMap(alignHalfGold) - railMap(-alignHalfGold), railH);
          ctx.strokeStyle = 'rgba(255,255,255,0.2)';
          ctx.strokeRect(railX, railY, railW, railH);

          // Laser puck
          const puckX = railMap(alignPosRef.current);
          ctx.beginPath();
          ctx.arc(puckX, railY + railH * 0.5, 13, 0, Math.PI * 2);
          ctx.fillStyle =
            Math.abs(alignPosRef.current) >= 92
              ? '#fb7185'
              : Math.abs(alignPosRef.current) <= alignHalfGood
              ? '#34d399'
              : '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = 2;
          ctx.stroke();

          const degVal = (alignPosRef.current * 0.05).toFixed(2);
          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText(`CAMBER OFFSET: ${Number(degVal) >= 0 ? '+' : ''}${degVal}°`, 20, 170);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#34d399';
          ctx.fillText(`ALIGN HOLD: ${alignHoldRef.current.toFixed(1)}s / ${alignHoldGoalSec.toFixed(1)}s`, CANVAS_W - 20, 170);

          const holdRatio = Math.min(1, alignHoldRef.current / alignHoldGoalSec);
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 234, CANVAS_W - 40, 18);
          ctx.fillStyle = '#34d399';
          ctx.fillRect(20, 234, (CANVAS_W - 40) * holdRatio, 18);
          ctx.strokeStyle = 'rgba(255,255,255,0.15)';
          ctx.strokeRect(20, 234, CANVAS_W - 40, 18);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${Math.round(holdRatio * 100)}% ALIGNMENT LOCKED`, CANVAS_W * 0.5, 243);
        }

        // -------------------------------------------------------------------
        // 5. DIGITAL TORQUE WRENCH (Front Aero, Rear Wing, Widebody, Weight)
        // -------------------------------------------------------------------
        else if (activeStage === 'impact_torque') {
          torqueTimeLeftRef.current = Math.max(0, torqueTimeLeftRef.current - dt);

          const boltIdx = torqueBoltIdxRef.current;
          const spec = getBoltSpec(boltIdx, job.difficulty, torqueSeedRef.current);

          if (torqueHeldRef.current) {
            // Fast, crisp torque climb that tightens faster as threads seat
            const speedBase = job.difficulty === 3 ? 76 : job.difficulty === 2 ? 64 : 54;
            const seatBoost = 0.8 + 0.6 * (torquePctRef.current / 100);
            torquePctRef.current = Math.min(100, torquePctRef.current + speedBase * seatBoost * dt);

            if (torquePctRef.current >= 95) {
              torqueHeldRef.current = false;
              setIsTorqueHeld(false);
              torquePctRef.current = 0;
              torqueFlashRef.current = { text: 'BOLT HEAD SNAPPED!', kind: 'bad', until: now + 480 };
              registerStrike(`Over-torqued Bolt #${boltIdx + 1} past 95 Nm!`);
              if (strikesLeftRef.current <= 0) stageCompletedLock = true;
            }
          } else {
            torquePctRef.current = Math.max(0, torquePctRef.current - 110 * dt);
          }

          if (!stageCompletedLock && torqueTimeLeftRef.current <= 0) {
            torqueHeldRef.current = false;
            setIsTorqueHeld(false);
            torquePctRef.current = 0;
            torqueTimeLeftRef.current = torqueTimeLimit;
            registerStrike('Torque bench clock expired');
            if (strikesLeftRef.current <= 0) stageCompletedLock = true;
          }

          const timerRatio = torqueTimeLeftRef.current / torqueTimeLimit;
          ctx.fillStyle = '#18181b';
          ctx.fillRect(20, 14, CANVAS_W - 40, 10);
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillRect(20, 14, (CANVAS_W - 40) * Math.max(0, timerRatio), 10);

          ctx.font = 'bold 12px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillStyle = '#e4e4e7';
          ctx.fillText(
            `HOLD & RELEASE INSIDE ${spec.min}–${spec.max} Nm (BOLT ${boltIdx + 1}/${boltTotalCount})`,
            20,
            40
          );
          ctx.textAlign = 'right';
          ctx.fillStyle = timerRatio < 0.25 ? '#fb7185' : '#34d399';
          ctx.fillText(`${torqueTimeLeftRef.current.toFixed(1)}s`, CANVAS_W - 20, 40);

          // Rotary Torque Dial
          const dialCx = CANVAS_W * 0.5;
          const dialCy = 172;
          const dialR = 90;
          const startAng = Math.PI * 0.8;
          const endAng = Math.PI * 2.2;
          const mapNm = (p: number) => startAng + (p / 100) * (endAng - startAng);

          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, startAng, endAng);
          ctx.strokeStyle = '#27272a';
          ctx.lineWidth = 18;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, mapNm(spec.min), mapNm(spec.max));
          ctx.strokeStyle = 'rgba(16,185,129,0.8)';
          ctx.lineWidth = 18;
          ctx.stroke();

          const specMid = (spec.min + spec.max) * 0.5;
          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, mapNm(specMid - 2.5), mapNm(specMid + 2.5));
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 18;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(dialCx, dialCy, dialR, mapNm(95), endAng);
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 18;
          ctx.stroke();

          // Wrench Needle
          const wAng = mapNm(torquePctRef.current);
          ctx.beginPath();
          ctx.moveTo(dialCx, dialCy);
          ctx.lineTo(dialCx + Math.cos(wAng) * (dialR - 14), dialCy + Math.sin(wAng) * (dialR - 14));
          ctx.strokeStyle =
            torquePctRef.current >= spec.min && torquePctRef.current <= spec.max ? '#34d399' : '#fb923c';
          ctx.lineWidth = 5;
          ctx.stroke();

          // Rotating Hex Bolt in Center
          ctx.save();
          ctx.translate(dialCx, dialCy);
          ctx.rotate((torquePctRef.current / 100) * Math.PI * 2);
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s * Math.PI) / 3;
            const px = Math.cos(a) * 24;
            const py = Math.sin(a) * 24;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = '#27272a';
          ctx.fill();
          ctx.strokeStyle = '#fb923c';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 20px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${Math.round(torquePctRef.current)} Nm`, dialCx, dialCy + 52);

          // Bolt completion pips
          for (let b = 0; b < boltTotalCount; b++) {
            const pipW = 34;
            const totalW = boltTotalCount * pipW + (boltTotalCount - 1) * 8;
            const px = (CANVAS_W - totalW) * 0.5 + b * (pipW + 8);
            const done = b < boltIdx;
            const active = b === boltIdx;
            ctx.fillStyle = done ? '#10b981' : active ? '#f97316' : '#18181b';
            ctx.fillRect(px, 256, pipW, 18);
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.strokeRect(px, 256, pipW, 18);
            ctx.fillStyle = done || active ? '#09090b' : '#71717a';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.fillText(`B${b + 1}`, px + pipW * 0.5, 265);
          }

          if (torqueFlashRef.current && now < torqueFlashRef.current.until) {
            ctx.fillStyle =
              torqueFlashRef.current.kind === 'gold'
                ? '#fbbf24'
                : torqueFlashRef.current.kind === 'bad'
                ? '#fb7185'
                : '#34d399';
            ctx.font = 'bold 12px ui-monospace, monospace';
            ctx.fillText(torqueFlashRef.current.text, dialCx, 62);
          }
        }
      }

      raf = requestAnimationFrame(renderFrame);
    };

    raf = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(raf);
  }, [
    gameState,
    activeStage,
    pistonCount,
    tdcTarget,
    tdcHalfGood,
    tdcHalfGold,
    camTimeLimit,
    job.difficulty,
    boostZoneMin,
    boostZoneMax,
    boostGoldMin,
    boostGoldMax,
    boostKnockCeiling,
    boostHoldGoalSec,
    boostTotalTimeLimit,
    totalGears,
    shiftZoneMin,
    shiftZoneMax,
    shiftGoldCenter,
    shiftGoldHalf,
    shiftTimeLimit,
    alignHalfGood,
    alignHalfGold,
    alignHoldGoalSec,
    alignTimeLimit,
    boltTotalCount,
    torqueTimeLimit,
    completeStage,
    registerStrike,
    playTone,
  ]);

  // Canvas Pointer Handlers
  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    if (activeStage === 'dyno_sweep') {
      e.preventDefault();
      pointerDownActiveRef.current = true;
      throttleHeldRef.current = true;
      setIsThrottleHeld(true);
      return;
    }
    if (activeStage === 'shift_rhythm') {
      e.preventDefault();
      handleShiftGear();
      return;
    }
    if (activeStage === 'impact_torque') {
      e.preventDefault();
      pointerDownActiveRef.current = true;
      torqueHeldRef.current = true;
      setIsTorqueHeld(true);
      return;
    }
    const { x, y } = getCanvasCoords(e);
    if (activeStage === 'alignment_balance') {
      e.preventDefault();
      pointerDownActiveRef.current = true;
      const dir: -1 | 1 = x < CANVAS_W * 0.5 ? -1 : 1;
      alignInputDirRef.current = dir;
      setAlignDirUi(dir);
      return;
    }
    if (activeStage === 'cam_timing') {
      const colAreaW = CANVAS_W - 60;
      const colGap = 24;
      const boreW = Math.min(130, (colAreaW - colGap * (pistonCount - 1)) / pistonCount);
      const totalGroupW = boreW * pistonCount + colGap * (pistonCount - 1);
      const startX = (CANVAS_W - totalGroupW) * 0.5;
      for (let i = 0; i < pistonCount; i++) {
        const bx = startX + i * (boreW + colGap);
        if (x >= bx - 8 && x <= bx + boreW + 8 && y >= 48) {
          handleLockPiston(i);
          break;
        }
      }
    }
  };

  const handleCanvasPointerUp = () => {
    if (!pointerDownActiveRef.current) return;
    pointerDownActiveRef.current = false;
    if (activeStage === 'dyno_sweep') {
      throttleHeldRef.current = false;
      setIsThrottleHeld(false);
    } else if (activeStage === 'alignment_balance') {
      alignInputDirRef.current = 0;
      setAlignDirUi(0);
    } else if (activeStage === 'impact_torque') {
      handleReleaseTorque();
    }
  };

  const averageAccuracy = useMemo(() => {
    if (stageScores.length === 0) return 0;
    return Math.round(stageScores.reduce((sum, s) => sum + s, 0) / stageScores.length);
  }, [stageScores]);

  const earnedGrade: 'MASTER' | 'GOOD' | 'PASS' =
    averageAccuracy >= 93 ? 'MASTER' : averageAccuracy >= 82 ? 'GOOD' : 'PASS';

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
        return;
      }
      if (gameState === 'VICTORY' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        onSuccess({ accuracyPct: averageAccuracy, grade: earnedGrade });
        return;
      }
      if (gameState === 'FAILED' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        resetAttempt();
        return;
      }
      if (gameState !== 'PLAYING') return;

      if (activeStage === 'cam_timing') {
        if (e.code >= 'Digit1' && e.code <= 'Digit3') {
          const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
          if (idx >= 0 && idx < pistonCount) {
            e.preventDefault();
            e.stopPropagation();
            handleLockPiston(idx);
          }
        } else if (e.code === 'Space') {
          e.preventDefault();
          e.stopPropagation();
          const firstUnlocked = [0, 1, 2].find((i) => i < pistonCount && !lockedPistonsRef.current[i]);
          if (firstUnlocked !== undefined) handleLockPiston(firstUnlocked);
        }
      } else if (activeStage === 'dyno_sweep' && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        throttleHeldRef.current = true;
        setIsThrottleHeld(true);
      } else if (activeStage === 'shift_rhythm' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) handleShiftGear();
      } else if (activeStage === 'alignment_balance') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          e.stopPropagation();
          alignInputDirRef.current = -1;
          setAlignDirUi(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          e.stopPropagation();
          alignInputDirRef.current = 1;
          setAlignDirUi(1);
        }
      } else if (activeStage === 'impact_torque' && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (!torqueHeldRef.current) {
          torqueHeldRef.current = true;
          setIsTorqueHeld(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (activeStage === 'dyno_sweep' && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        throttleHeldRef.current = false;
        setIsThrottleHeld(false);
      } else if (
        activeStage === 'alignment_balance' &&
        (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD')
      ) {
        e.preventDefault();
        e.stopPropagation();
        alignInputDirRef.current = 0;
        setAlignDirUi(0);
      } else if (activeStage === 'impact_torque' && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        handleReleaseTorque();
      }
    };

    const onBlur = () => {
      throttleHeldRef.current = false;
      setIsThrottleHeld(false);
      alignInputDirRef.current = 0;
      setAlignDirUi(0);
      torqueHeldRef.current = false;
      setIsTorqueHeld(false);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    gameState,
    activeStage,
    pistonCount,
    handleLockPiston,
    handleShiftGear,
    handleReleaseTorque,
    onCancel,
    onSuccess,
    averageAccuracy,
    earnedGrade,
    resetAttempt,
  ]);

  const discountedPrice = job.isOwned ? 0 : Math.round(job.price * 0.9);
  const stageTitle = getStationLabel(activeStage);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Garage Skill Challenge: ${job.partLabel}`}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-zinc-950 pointer-events-auto"
    >
      <div className="w-full max-w-xl rounded-2xl bg-zinc-950 border border-orange-500/45 shadow-2xl p-5 flex flex-col gap-3.5 text-zinc-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="text-orange-300 font-semibold">
                {job.mode === 'dyno' ? 'Pro Dyno Calibration' : 'Garage Build Station'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{job.carName}</span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5 truncate">{job.partLabel}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            Cancel [ESC]
          </button>
        </div>

        {/* Station & Integrity Readout */}
        <div className="flex items-center justify-between gap-3 text-xs font-mono tabular-nums bg-zinc-900 border border-white/10 rounded-xl px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {stages.length > 1 && (
              <>
                <span className="font-bold text-white shrink-0">
                  {Math.min(stageIdx + 1, stages.length)}/{stages.length}
                </span>
                <span aria-hidden="true" className="text-zinc-600 shrink-0">·</span>
              </>
            )}
            <span className="text-orange-300 font-sans font-semibold truncate">{stageTitle}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-sans text-zinc-400">
              {job.difficulty === 3 ? 'Pro Tolerance' : 'Integrity'}
            </span>
            <span
              className={`font-bold ${
                strikesLeft === maxStrikes ? 'text-emerald-400' : strikesLeft > 1 ? 'text-amber-300' : 'text-rose-400'
              }`}
            >
              {strikesLeft}/{maxStrikes}
            </span>
          </div>
        </div>

        {/* Interactive 60FPS Canvas Stage */}
        {gameState === 'PLAYING' && (
          <div className="flex flex-col gap-2.5">
            <canvas
              ref={canvasRef}
              onPointerLeave={handleCanvasPointerUp}
              onPointerDown={handleCanvasPointerDown}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className="w-full aspect-[540/290] rounded-xl border border-white/15 bg-zinc-950 cursor-pointer touch-none select-none"
            />

            {/* Part-Specific Tactile Controls */}
            {activeStage === 'cam_timing' && (
              <div className={`grid gap-2 ${pistonCount === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {Array.from({ length: pistonCount }, (_, idx) => {
                  const locked = lockedPistons[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={locked}
                      onClick={() => handleLockPiston(idx)}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs cursor-pointer whitespace-nowrap ${
                        locked
                          ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300 cursor-default'
                          : 'bg-orange-500 hover:bg-orange-400 text-black'
                      }`}
                    >
                      {locked ? `Cam ${idx + 1} Synced ✓` : `Lock Cam ${idx + 1} [${idx + 1} / SPACE]`}
                    </button>
                  );
                })}
              </div>
            )}

            {activeStage === 'dyno_sweep' && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  pointerDownActiveRef.current = true;
                  throttleHeldRef.current = true;
                  setIsThrottleHeld(true);
                }}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                className={`w-full py-3 px-4 rounded-xl font-bold text-sm cursor-pointer select-none whitespace-nowrap transition-colors ${
                  isThrottleHeld
                    ? 'bg-emerald-500 text-black'
                    : 'bg-orange-500 hover:bg-orange-400 text-black'
                }`}
              >
                {isThrottleHeld ? 'Throttle Open — Feather to Stay in Band!' : 'Hold & Feather Throttle [SPACE]'}
              </button>
            )}

            {activeStage === 'shift_rhythm' && (
              <button
                type="button"
                onClick={handleShiftGear}
                className="w-full py-3 px-4 rounded-xl font-bold text-sm bg-orange-500 hover:bg-orange-400 active:scale-[0.99] text-black cursor-pointer select-none whitespace-nowrap"
              >
                {`Upshift Gear ${currentGearUi} → ${Math.min(totalGears, currentGearUi + 1)} [SPACE]`}
              </button>
            )}

            {activeStage === 'alignment_balance' && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pointerDownActiveRef.current = true;
                    alignInputDirRef.current = -1;
                    setAlignDirUi(-1);
                  }}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className={`py-3 px-4 rounded-xl font-bold text-xs cursor-pointer select-none whitespace-nowrap ${
                    alignDirUi === -1
                      ? 'bg-emerald-500 text-black'
                      : 'bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-white'
                  }`}
                >
                  ← Pull Negative Camber [A / ←]
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pointerDownActiveRef.current = true;
                    alignInputDirRef.current = 1;
                    setAlignDirUi(1);
                  }}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={handleCanvasPointerUp}
                  onPointerCancel={handleCanvasPointerUp}
                  className={`py-3 px-4 rounded-xl font-bold text-xs cursor-pointer select-none whitespace-nowrap ${
                    alignDirUi === 1
                      ? 'bg-emerald-500 text-black'
                      : 'bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-white'
                  }`}
                >
                  Pull Positive Camber [D / →] →
                </button>
              </div>
            )}

            {activeStage === 'impact_torque' && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  pointerDownActiveRef.current = true;
                  torqueHeldRef.current = true;
                  setIsTorqueHeld(true);
                }}
                onPointerUp={() => {
                  pointerDownActiveRef.current = false;
                  handleReleaseTorque();
                }}
                onPointerLeave={() => {
                  if (!pointerDownActiveRef.current) return;
                  pointerDownActiveRef.current = false;
                  handleReleaseTorque();
                }}
                onPointerCancel={() => {
                  pointerDownActiveRef.current = false;
                  handleReleaseTorque();
                }}
                className={`w-full py-3 px-4 rounded-xl font-bold text-sm cursor-pointer select-none whitespace-nowrap transition-colors ${
                  isTorqueHeld
                    ? 'bg-amber-400 text-black'
                    : 'bg-orange-500 hover:bg-orange-400 text-black'
                }`}
              >
                {isTorqueHeld
                  ? `Tightening Bolt #${currentBoltUi + 1} — Release Inside Green Arc!`
                  : `Hold & Release Torque Wrench (Bolt ${currentBoltUi + 1}/${boltTotalCount}) [SPACE]`}
              </button>
            )}
          </div>
        )}

        {/* Feedback Strip */}
        {gameState === 'PLAYING' && feedback && (
          <div
            className={`text-xs font-semibold px-3 py-2 rounded-lg border text-center ${
              feedback.kind === 'gold'
                ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                : feedback.kind === 'warn'
                ? 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* VICTORY SUMMARY */}
        {gameState === 'VICTORY' && (
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-emerald-300">
                  {earnedGrade === 'MASTER'
                    ? 'Master Blueprint Spec Achieved'
                    : earnedGrade === 'GOOD'
                    ? 'Pro Garage Install Complete'
                    : 'Install Spec Passed'}
                </div>
                <div className="text-lg font-bold text-white mt-0.5 font-mono tabular-nums">
                  {averageAccuracy}% Precision Score
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-lg text-xs font-bold font-mono ${
                  earnedGrade === 'MASTER'
                    ? 'bg-amber-400 text-black'
                    : earnedGrade === 'GOOD'
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-700 text-white'
                }`}
              >
                {earnedGrade}
              </span>
            </div>

            <div className="text-xs text-zinc-300 leading-relaxed">
              {job.mode === 'dyno' ? (
                <>
                  Calibration locked +{earnedGrade === 'MASTER' ? '5.0%' : earnedGrade === 'GOOD' ? '3.0%' : '1.5%'} Blueprint power efficiency onto your installed build.
                </>
              ) : earnedGrade === 'MASTER' ? (
                <>
                  Earned <strong className="text-amber-300">+5% Blueprint Efficiency</strong>
                  {!job.isOwned && job.price > 0 && (
                    <>
                      {' '}and a <strong className="text-emerald-300">10% Skill Discount</strong> ($
                      {discountedPrice.toLocaleString()} instead of ${job.price.toLocaleString()})
                    </>
                  )}
                  .
                </>
              ) : (
                <>
                  {job.isOwned || job.price <= 0
                    ? 'Ready to bolt onto your vehicle at zero cash cost.'
                    : `Final install cost: $${job.price.toLocaleString()}. Reach 93%+ precision for a 10% skill discount.`}
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSuccess({ accuracyPct: averageAccuracy, grade: earnedGrade })}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              {job.mode === 'dyno' ? 'Apply Dyno Calibration [SPACE]' : 'Finish & Bolt Part On [SPACE]'}
            </button>
          </div>
        )}

        {/* FAILED SUMMARY */}
        {gameState === 'FAILED' && (
          <div className="bg-zinc-900 border border-rose-500/40 rounded-xl p-4 flex flex-col gap-3">
            <div className="text-sm font-bold text-rose-300">Install Failed — Damage Control</div>
            <p className="text-xs text-zinc-300">
              {feedback?.text || `Ran out of integrity while building ${job.partLabel}. Paid $${mishapFee} for blown gaskets & hardware; the part itself was not charged.`}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetAttempt}
                className="flex-1 py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-black font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                Retry Challenge [SPACE]
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                Back to Garage [ESC]
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
