import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CITY_STREET_CARS,
  StreetCarSpec,
  getEffectiveStreetCarSpec,
} from '../game/cityTrafficBuilder';
import {
  COSMETIC_PRICES,
  CarModAppearance,
  CarModConfig,
  CarModTuning,
  DEFAULT_CAR_MOD_TUNING,
  ExhaustTipType,
  MOD_CALIPER_COLORS,
  MOD_PAINT_PALETTE,
  MOD_PART_CATEGORIES,
  MOD_RIM_COLORS,
  MOD_UNDERGLOW_COLORS,
  PaintFinishType,
  PartCategoryKey,
  RimStyleType,
  WindowTintType,
  createDefaultCarModConfig,
  evaluateAppearancePatchCost,
  getCarModCapabilities,
  getCategoryOptionsForCar,
  getPiClassBadgeStyle,
  isDirectDriveStreetCar,
  isElectricStreetCar,
  normalizeCarModConfig,
} from '../game/carMods';
import { soundEngine } from '../services/soundEngine';
import {
  MechanicInstallMinigame,
  MechanicSkillJob,
  MechanicSkillOutcome,
} from './MechanicInstallMinigame';
import type { CustomerJobTicket, DiagnosticClueTool } from '../game/mechanicCustomers';

export type MechanicCamAngle = 'front34' | 'front' | 'side' | 'rear' | 'wheel' | 'orbit';

interface MechanicShopOverlayProps {
  isOpen: boolean;
  shopName?: string;
  shopBrand?: string;
  shopLocation?: string;
  streetCash: number;
  ownedCarIds: string[];
  currentCar: StreetCarSpec;
  activeTrimId?: string;
  customPaintByCar: Record<string, string>;
  carModsByCar: Record<string, CarModConfig>;
  camAngle: MechanicCamAngle;
  onChangeCamAngle: (angle: MechanicCamAngle) => void;
  onSelectCar: (carId: string) => void;
  onBuyOrInstallPart: (
    carId: string,
    category: PartCategoryKey,
    tier: string,
    skillOutcome?: MechanicSkillOutcome
  ) => { success: boolean; message: string };
  onApplyCalibration?: (carId: string, accuracyPct: number) => { success: boolean; message: string };
  onChargeMishap?: (amount: number) => void;
  onUpdateAppearance: (
    carId: string,
    patch: Partial<CarModAppearance> & { bodyColorHex?: string }
  ) => { success: boolean; message: string } | void;
  onUpdateTuning: (
    carId: string,
    tuningPatch: Partial<CarModTuning>,
    skipVisualRebuild?: boolean
  ) => void;
  onResetToStock: (carId: string) => void;
  onMinigameActiveChange?: (active: boolean) => void;
  isMechanicOnDuty?: boolean;
  activeCustomer?: CustomerJobTicket | null;
  nextCustomerCooldownSec?: number;
  mechanicJobsCompleted?: number;
  onToggleMechanicShift?: () => { success: boolean; message: string };
  onCallNextCustomer?: () => { success: boolean; message: string };
  onRevealDiagnosticClue?: (tool: DiagnosticClueTool) => void;
  onSubmitDiagnosis?: (optionId: string) => { correct: boolean; message: string };
  onCompleteCustomerPartTask?: (
    taskId: string,
    outcome?: MechanicSkillOutcome
  ) => { success: boolean; message: string };
  onApplyCustomerModVisualOrTuning?: (opts: {
    appearancePatch?: Partial<CarModAppearance> & { bodyColorHex?: string };
    tuningPatch?: Partial<CarModTuning>;
  }) => { success: boolean; message: string };
  onFinishCustomerJob?: () => { success: boolean; message: string; payout?: number };
  onInspectCustomerChange?: (inspecting: boolean) => void;
  onClose: () => void;
}

type MechanicTab = 'parts' | 'tuning' | 'wheels' | 'paint' | 'customers';
type PartGroupFilter = 'engine' | 'drivetrain' | 'platform' | 'aero';

const PART_GROUP_LABELS: { id: PartGroupFilter; label: string }[] = [
  { id: 'engine', label: 'Engine & Power' },
  { id: 'drivetrain', label: 'Drivetrain & Tires' },
  { id: 'platform', label: 'Suspension & Brakes' },
  { id: 'aero', label: 'Aero & Bodykit' },
];

const RIM_STYLE_OPTIONS: { id: RimStyleType; label: string; desc: string }[] = [
  { id: 'stock', label: 'Factory OEM', desc: 'Original wheel design' },
  { id: 'te37_6spoke', label: '6-Spoke Forged', desc: 'Lightweight JDM concave' },
  { id: 'bbs_mesh', label: 'Multi-Spoke Mesh', desc: 'Motorsport Y-mesh lattice' },
  { id: 'deep_dish_5spoke', label: 'Deep-Dish 5-Spoke', desc: 'Stepped lip street star' },
  { id: 'turbofan_aero', label: 'Turbofan Aero', desc: 'Closed carbon brake vane' },
];

const PAINT_FINISH_OPTIONS: { id: PaintFinishType; label: string }[] = [
  { id: 'gloss', label: 'Gloss' },
  { id: 'metallic', label: 'Metallic' },
  { id: 'matte', label: 'Matte' },
  { id: 'chrome', label: 'Chrome' },
  { id: 'carbon', label: 'Carbon' },
];

const WINDOW_TINT_OPTIONS: { id: WindowTintType; label: string }[] = [
  { id: 'clear', label: 'Factory Clear' },
  { id: 'smoke', label: '35% Smoke' },
  { id: 'limo', label: '5% Limo Dark' },
];

const EXHAUST_TIP_OPTIONS: { id: ExhaustTipType; label: string }[] = [
  { id: 'stock', label: 'Factory OEM' },
  { id: 'chrome', label: 'Polished Chrome' },
  { id: 'titanium_burnt', label: 'Burnt Titanium' },
  { id: 'black_carbon', label: 'Matte Carbon' },
];

export const MechanicShopOverlay: React.FC<MechanicShopOverlayProps> = ({
  isOpen,
  shopName,
  shopBrand,
  shopLocation,
  streetCash,
  ownedCarIds,
  currentCar,
  activeTrimId,
  customPaintByCar,
  carModsByCar,
  camAngle,
  onChangeCamAngle,
  onSelectCar,
  onBuyOrInstallPart,
  onApplyCalibration,
  onChargeMishap,
  onUpdateAppearance,
  onUpdateTuning,
  onResetToStock,
  onMinigameActiveChange,
  isMechanicOnDuty = false,
  activeCustomer = null,
  nextCustomerCooldownSec = 0,
  mechanicJobsCompleted = 0,
  onToggleMechanicShift,
  onCallNextCustomer,
  onRevealDiagnosticClue,
  onSubmitDiagnosis,
  onCompleteCustomerPartTask,
  onApplyCustomerModVisualOrTuning,
  onFinishCustomerJob,
  onInspectCustomerChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<MechanicTab>(activeCustomer ? 'customers' : 'parts');
  const [partGroup, setPartGroup] = useState<PartGroupFilter>('engine');
  const [statusFeedback, setStatusFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [isRevving, setIsRevving] = useState<boolean>(false);
  const [pendingSkillJob, setPendingSkillJob] = useState<MechanicSkillJob | null>(null);
  const [pendingCustomerTaskId, setPendingCustomerTaskId] = useState<string | null>(null);
  const prevIsOpenRef = useRef<boolean>(false);

  const ownedCars = useMemo(() => {
    return CITY_STREET_CARS.filter((c) => ownedCarIds.includes(c.id)).sort((a, b) => a.price - b.price);
  }, [ownedCarIds]);

  const activeModConfig = useMemo(() => {
    const raw = carModsByCar?.[currentCar.id];
    return raw ? normalizeCarModConfig(raw) : createDefaultCarModConfig();
  }, [carModsByCar, currentCar.id]);

  const effectiveSpec = useMemo(() => {
    return getEffectiveStreetCarSpec(currentCar, activeTrimId, activeModConfig);
  }, [currentCar, activeTrimId, activeModConfig]);

  const capabilities = useMemo(() => {
    return getCarModCapabilities(currentCar, effectiveSpec.activeTrim, activeModConfig.parts);
  }, [currentCar, effectiveSpec.activeTrim, activeModConfig.parts]);

  const telemetry = effectiveSpec.modTelemetry;
  const isEv = isElectricStreetCar(currentCar.id);
  const isDirectDrive = isDirectDriveStreetCar(currentCar.id);
  const currentBodyColor = customPaintByCar?.[currentCar.id] || currentCar.defaultColor;
  const [customHexDraft, setCustomHexDraft] = useState<string>(currentBodyColor);
  const piStyle = telemetry ? getPiClassBadgeStyle(telemetry.piClass) : { bg: 'bg-amber-400', text: 'text-black' };

  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      if (activeCustomer) {
        setActiveTab('customers');
      } else if (activeTab === 'customers' && !isMechanicOnDuty) {
        setActiveTab('parts');
      }
      setStatusFeedback(null);
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen, activeCustomer, activeTab, isMechanicOnDuty]);

  useEffect(() => {
    setPendingCustomerTaskId(null);
    setPendingSkillJob(null);
  }, [activeCustomer?.id]);

  useEffect(() => {
    setCustomHexDraft(currentBodyColor);
    setPendingSkillJob(null);
  }, [currentCar.id, currentBodyColor]);

  useEffect(() => {
    onMinigameActiveChange?.(Boolean(isOpen && pendingSkillJob));
    return () => {
      onMinigameActiveChange?.(false);
    };
  }, [isOpen, pendingSkillJob, onMinigameActiveChange]);

  useEffect(() => {
    onInspectCustomerChange?.(Boolean(isOpen && activeTab === 'customers' && activeCustomer));
    return () => {
      onInspectCustomerChange?.(false);
    };
  }, [isOpen, activeTab, activeCustomer, onInspectCustomerChange]);

  if (!isOpen) return null;

  const handleDynoRev = () => {
    if (isRevving) return;
    setIsRevving(true);
    const baseMaxRpm = isEv ? 18000 : currentCar.id === 'mcmurtry_speirling' ? 23000 : 7600;
    const peakRpm = baseMaxRpm + (isEv ? 0 : telemetry?.audio?.redlineBonusRpm || 0);
    soundEngine.previewStreetCarRev(
      currentCar.id,
      activeTrimId,
      telemetry?.audio,
      peakRpm,
      isDirectDrive,
      () => setIsRevving(false)
    );
  };

  const handlePartClick = (
    category: PartCategoryKey,
    tier: string,
    partLabel: string,
    price: number,
    isOwned: boolean
  ) => {
    if (tier === 'stock') {
      const res = onBuyOrInstallPart(currentCar.id, category, tier);
      setStatusFeedback({ text: res.message, ok: res.success });
      return;
    }
    const difficulty: 1 | 2 | 3 =
      category === 'forcedInduction' ||
      category === 'engineBlock' ||
      category === 'drivetrainSwap' ||
      tier === 'standalone_ecu' ||
      tier === 'ev_silicon_carbide' ||
      tier === 'dct_7speed' ||
      tier === 'race_7speed_sequential' ||
      tier === 'race_coilovers' ||
      tier === 'carbon_ceramic_race' ||
      tier === 'carbon_2way_lsd' ||
      tier === 'race_high_rev_cam' ||
      tier === 'dry_sump_intercooler' ||
      tier === 'widebody_kit' ||
      price >= 3300
        ? 3
        : category === 'ecuTune' ||
          category === 'differential' ||
          category === 'cams' ||
          category === 'suspension' ||
          category === 'brakes' ||
          category === 'transmission' ||
          category === 'cooling' ||
          price >= 1400
        ? 2
        : 1;
    setPendingSkillJob({
      mode: 'part',
      carId: currentCar.id,
      carName: currentCar.name,
      category,
      tier,
      partLabel,
      price,
      isOwned,
      difficulty,
    });
  };

  const handleAppearanceClick = (patch: Partial<CarModAppearance> & { bodyColorHex?: string }) => {
    const res = onUpdateAppearance(currentCar.id, patch);
    if (res && typeof res.message === 'string') {
      setStatusFeedback({ text: res.message, ok: res.success });
    }
  };

  const formatDelta = (after: number, before: number, unit = '', lowerIsBetter = false, decimals = 0) => {
    const diff = Number((after - before).toFixed(decimals));
    if (Math.abs(diff) < (decimals > 0 ? 0.05 : 1)) {
      return <span className="text-zinc-500">Stock</span>;
    }
    const improved = lowerIsBetter ? diff < 0 : diff > 0;
    const sign = diff > 0 ? '+' : '';
    return (
      <span className={improved ? 'text-emerald-400' : 'text-amber-300'}>
        {sign}
        {decimals > 0 ? diff.toFixed(decimals) : Math.round(diff)}
        {unit}
      </span>
    );
  };

  if (pendingSkillJob) {
    return (
      <MechanicInstallMinigame
        job={pendingSkillJob}
        onSuccess={(outcome) => {
          if (pendingCustomerTaskId) {
            const res = onCompleteCustomerPartTask?.(pendingCustomerTaskId, outcome);
            if (res) setStatusFeedback({ text: res.message, ok: res.success });
            setPendingCustomerTaskId(null);
          } else if (pendingSkillJob.mode === 'dyno') {
            const res = onApplyCalibration?.(pendingSkillJob.carId, outcome.accuracyPct);
            if (res) setStatusFeedback({ text: res.message, ok: res.success });
          } else if (pendingSkillJob.category && pendingSkillJob.tier) {
            const res = onBuyOrInstallPart(
              pendingSkillJob.carId,
              pendingSkillJob.category,
              pendingSkillJob.tier,
              outcome
            );
            setStatusFeedback({ text: res.message, ok: res.success });
          }
          setPendingSkillJob(null);
        }}
        onFailedMishap={(fee) => {
          onChargeMishap?.(fee);
          setStatusFeedback({
            text: `Install aborted — paid $${fee} shop gasket fee`,
            ok: false,
          });
        }}
        onCancel={() => {
          setPendingSkillJob(null);
          setPendingCustomerTaskId(null);
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-center items-center p-2 sm:p-4 pointer-events-auto bg-zinc-950">
      {/* Enclosed Opaque Mechanic & Tuning Workbench (no cars visible while modding/repairing) */}
      <div className="bg-zinc-950 border border-orange-500/40 max-w-6xl w-full rounded-2xl shadow-2xl flex flex-col gap-2.5 overflow-hidden max-h-[92vh] p-4 sm:p-5">
        {/* Workbench Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {/* Forza PI Class Block */}
            {telemetry && (
              <div className="flex items-stretch rounded-lg overflow-hidden border border-white/20 shrink-0 font-mono tabular-nums">
                <span className={`px-2.5 py-1 text-sm font-black flex items-center ${piStyle.bg} ${piStyle.text}`}>
                  {telemetry.piClass}
                </span>
                <span className="px-2.5 py-1 text-sm font-bold bg-zinc-900 text-white flex items-center">
                  {telemetry.pi}
                </span>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span className="text-orange-300 font-semibold truncate">
                  {shopName || 'Apex Customs Tuning Bay'}
                </span>
                {shopBrand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="hidden md:inline truncate">{shopBrand}</span>
                  </>
                )}
                {shopLocation && (
                  <>
                    <span aria-hidden="true" className="hidden lg:inline">·</span>
                    <span className="hidden lg:inline truncate">{shopLocation}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <select
                  aria-label="Select owned vehicle to modify"
                  value={currentCar.id}
                  onChange={(e) => {
                    setStatusFeedback(null);
                    onSelectCar(e.target.value);
                  }}
                  className="bg-zinc-900 border border-white/15 text-white text-sm font-bold rounded-lg px-2.5 py-1 focus:outline-none focus:border-orange-400 cursor-pointer"
                >
                  {ownedCars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-zinc-400 whitespace-nowrap">
                  {effectiveSpec.activeTrim.name}
                </span>
                <span className="text-[11px] font-semibold text-sky-300 bg-sky-950/60 border border-sky-400/25 px-2 py-0.5 rounded whitespace-nowrap">
                  {capabilities.inductionBadge}
                </span>
                <span className="text-[11px] font-semibold text-amber-300 bg-amber-950/50 border border-amber-400/25 px-2 py-0.5 rounded whitespace-nowrap">
                  {capabilities.transmissionBadge}
                </span>
                {telemetry && telemetry.installBonusPct > 0 && (
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-amber-300">
                    · Blueprint +{telemetry.installBonusPct.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <div className="text-xs font-mono tabular-nums px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/10 text-emerald-300 font-bold whitespace-nowrap">
              Cash: ${streetCash.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={handleDynoRev}
              disabled={isRevving}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isRevving
                  ? 'bg-rose-500 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black'
              }`}
            >
              {isRevving ? 'Revving...' : 'Dyno Rev'}
            </button>
            <button
              type="button"
              onClick={() => {
                onResetToStock(currentCar.id);
                setStatusFeedback({ text: 'Restored vehicle setup to factory stock', ok: true });
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset Stock
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingSkillJob(null);
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-black font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              Exit Garage [ESC]
            </button>
          </div>
        </div>

        {/* Before -> After Live Telemetry Strip */}
        {telemetry && (
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5 font-mono tabular-nums text-[11px]">
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Power</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modHp} hp</span>
                <span className="text-[10px]">{formatDelta(telemetry.modHp, telemetry.baseHp)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Weight</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modWeightLbs} lb</span>
                <span className="text-[10px]">{formatDelta(telemetry.modWeightLbs, telemetry.baseWeightLbs, '', true)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">0-60 mph</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modZeroToSixty.toFixed(2)}s</span>
                <span className="text-[10px]">{formatDelta(telemetry.modZeroToSixty, telemetry.baseZeroToSixty, 's', true, 2)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Top Speed</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{Math.round(telemetry.modTopSpeedKmh * 0.621371)} mph</span>
                <span className="text-[10px]">{formatDelta(telemetry.modTopSpeedKmh, telemetry.baseTopSpeedKmh, ' km/h')}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Handling</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modHandling}</span>
                <span className="text-[10px]">{formatDelta(telemetry.modHandling, telemetry.baseHandling)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Braking</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modBrakes}</span>
                <span className="text-[10px]">{formatDelta(telemetry.modBrakes, telemetry.baseBrakes)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Off-Road</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modOffRoadScore}</span>
                <span className="text-[10px]">{formatDelta(telemetry.modOffRoadScore, telemetry.baseOffRoadScore)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Clearance</div>
              <div className="font-bold text-white flex items-baseline justify-between gap-1">
                <span>{telemetry.modClearanceIn.toFixed(1)}"</span>
                <span className="text-[10px]">{formatDelta(telemetry.modClearanceIn, telemetry.baseClearanceIn, '"', false, 1)}</span>
              </div>
            </div>
            <div className="bg-zinc-900/90 border border-white/10 rounded-lg px-2 py-1">
              <div className="text-[10px] text-zinc-400">Drivetrain</div>
              <div className="font-bold text-sky-300 flex items-baseline justify-between gap-1">
                <span>{telemetry.drivetrain}</span>
                <span className="text-[10px] text-zinc-400 truncate max-w-[60px]">{telemetry.audio.inductionLabel.split(' ')[0]}</span>
              </div>
            </div>
          </div>
        )}

        {/* Live Mechanical Build Audit (Knock / Heat-Soak / Traction / Synergy) */}
        {telemetry && telemetry.buildAuditNotes.length > 0 && (
          <div className="bg-zinc-900/80 border border-white/10 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-mono tabular-nums font-bold shrink-0 ${
                  telemetry.buildSynergyPct >= 95
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                    : telemetry.buildSynergyPct >= 75
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                }`}
              >
                Build Synergy {telemetry.buildSynergyPct}%
              </span>
              {telemetry.buildAuditNotes.slice(0, 2).map((note, idx) => (
                <span
                  key={idx}
                  className={`text-[11px] font-medium ${
                    note.level === 'good' ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {note.level === 'good' ? '✓ ' : '⚠ '}
                  {note.text}
                </span>
              ))}
            </div>
            {telemetry.buildAuditNotes.length > 2 && (
              <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                +{telemetry.buildAuditNotes.length - 2} more warning{telemetry.buildAuditNotes.length - 2 > 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}

        {/* Primary Mechanic Tabs + Status Message */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-white/10">
            {(
              [
                ['parts', 'Upgrade Parts'],
                ['tuning', 'Tuning Bench'],
                ['wheels', 'Wheels & Exhaust'],
                ['paint', 'Paint & Glass'],
                [
                  'customers',
                  activeCustomer
                    ? activeCustomer.requiresDiagnosis && activeCustomer.diagnosedCorrectly !== true
                      ? 'Customer Bay (Diagnose!)'
                      : 'Customer Bay (1 Ready)'
                    : isMechanicOnDuty
                    ? 'Customer Bay (On Duty)'
                    : 'Mechanic Job',
                ],
              ] as const
            ).map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setActiveTab(tabId);
                  if (tabId === 'wheels') onChangeCamAngle('wheel');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tabId
                    ? tabId === 'customers'
                      ? 'bg-emerald-400 text-black font-bold'
                      : 'bg-orange-500 text-black font-bold'
                    : tabId === 'customers' && activeCustomer
                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-900/60'
                    : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {statusFeedback && (
            <div
              className={`text-xs font-semibold px-3 py-1 rounded-lg border ${
                statusFeedback.ok
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
              }`}
            >
              {statusFeedback.text}
            </div>
          )}
        </div>

        {/* Scrollable Workspace Content */}
        <div className="overflow-y-auto pr-1 flex-1 min-h-0">
          {/* TAB 1: MECHANICAL PARTS */}
          {activeTab === 'parts' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {PART_GROUP_LABELS.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setPartGroup(grp.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors whitespace-nowrap shrink-0 ${
                      partGroup === grp.id
                        ? 'bg-white text-black border-white font-bold'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {MOD_PART_CATEGORIES.filter((cat) => cat.group === partGroup).map((cat) => {
                  // Hide purely EV categories on ICE cars and purely ICE categories on EVs
                  if (isEv && (cat.key === 'intake' || cat.key === 'exhaust' || cat.key === 'cams' || cat.key === 'engineBlock')) {
                    return null;
                  }
                  if (isDirectDrive && cat.key === 'transmission') {
                    return (
                      <div
                        key={cat.key}
                        className="bg-zinc-900/70 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-300">{cat.title}</span>
                          <span className="text-[11px] text-zinc-400 font-medium">Locked</span>
                        </div>
                        <div className="text-xs text-amber-300/90 bg-zinc-950/70 border border-white/10 rounded-lg px-3 py-2">
                          {capabilities.lockReasonByCategory[cat.key] || 'Single-Speed Direct Drive'}
                        </div>
                      </div>
                    );
                  }

                  const allowedOptions = getCategoryOptionsForCar(cat, currentCar, effectiveSpec.activeTrim);
                  const categoryLockReason = capabilities.lockReasonByCategory[cat.key];
                  const visibleOptions = cat.options.filter((opt) => {
                    if (cat.key === 'forcedInduction') {
                      if (isEv) {
                        return opt.tier === 'stock' || opt.tier === 'dual_inverter_tune' || opt.tier === 'tri_motor_race_pack';
                      }
                      return (
                        opt.tier === 'stock' ||
                        opt.tier === 'single_turbo' ||
                        opt.tier === 'centrifugal_sc' ||
                        opt.tier === 'roots_supercharger' ||
                        opt.tier === 'twin_turbo'
                      );
                    }
                    if (cat.key === 'ecuTune') {
                      if (isEv) {
                        return opt.tier === 'stock' || opt.tier === 'ev_track_map' || opt.tier === 'ev_silicon_carbide';
                      }
                      return (
                        opt.tier === 'stock' ||
                        opt.tier === 'stage1_93oct' ||
                        opt.tier === 'e85_flex_fuel' ||
                        opt.tier === 'standalone_ecu'
                      );
                    }
                    if (cat.key === 'cooling' && isEv) {
                      return opt.tier !== 'dry_sump_intercooler';
                    }
                    if (cat.key === 'transmission') {
                      if (opt.tier === 'dct_clutch_flash') {
                        return capabilities.factoryTransmissionType === 'factory_dct';
                      }
                      if (opt.tier === 'hd_auto_build') {
                        return capabilities.factoryTransmissionType === 'heavy_4x4_auto';
                      }
                      if (capabilities.factoryTransmissionType === 'factory_dct' && opt.tier === 'dct_7speed') {
                        return false;
                      }
                      if (capabilities.factoryTransmissionType === 'heavy_4x4_auto') {
                        return opt.tier === 'stock' || opt.tier === 'hd_auto_build' || opt.tier === 'race_7speed_sequential' || opt.tier === 'dct_7speed';
                      }
                    }
                    return true;
                  });

                  const installedTier = allowedOptions.some((o) => o.tier === activeModConfig.parts[cat.key])
                    ? activeModConfig.parts[cat.key]
                    : 'stock';
                  const heading = isEv && cat.evTitle ? cat.evTitle : cat.title;

                  return (
                    <div
                      key={cat.key}
                      className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{heading}</span>
                        <span className="text-[11px] text-orange-300 font-medium">
                          {visibleOptions.find((o) => o.tier === installedTier)?.label || 'Factory Stock'}
                        </span>
                      </div>

                      {categoryLockReason && allowedOptions.length <= 1 ? (
                        <div className="text-xs text-amber-300/95 bg-zinc-950/80 border border-amber-400/20 rounded-lg px-3 py-2">
                          {categoryLockReason}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {visibleOptions.map((opt) => {
                            const isAllowed = allowedOptions.some((o) => o.tier === opt.tier);
                            const lockReason =
                              capabilities.optionLockReasons[`${cat.key}:${opt.tier}`] ||
                              (!isAllowed ? categoryLockReason || 'Incompatible w/ Chassis or Trim' : undefined);
                            const isInstalled = installedTier === opt.tier;
                            const partId = `${cat.key}:${opt.tier}`;
                            const isOwned =
                              opt.tier === 'stock' ||
                              opt.price <= 0 ||
                              activeModConfig.ownedPartIds.includes(partId);
                            const canAfford = isOwned || streetCash >= opt.price;

                            return (
                              <button
                                key={opt.tier}
                                type="button"
                                disabled={!isAllowed || isInstalled || !canAfford}
                                onClick={() =>
                                  handlePartClick(cat.key, opt.tier, opt.label, opt.price, isOwned)
                                }
                                className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                                  !isAllowed
                                    ? 'bg-zinc-950/35 border-white/5 text-zinc-500 cursor-not-allowed'
                                    : isInstalled
                                    ? 'bg-orange-500/15 border-orange-400 text-white cursor-default'
                                    : canAfford
                                    ? 'bg-zinc-950/70 hover:bg-zinc-800 border-white/10 text-zinc-200 cursor-pointer'
                                    : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">{opt.label}</div>
                                  <div className={`text-[11px] truncate ${!isAllowed ? 'text-amber-400/80' : 'text-zinc-400'}`}>
                                    {!isAllowed ? lockReason : opt.summary}
                                  </div>
                                </div>
                                <span
                                  className={`text-xs font-mono tabular-nums font-bold whitespace-nowrap shrink-0 ${
                                    !isAllowed
                                      ? 'text-zinc-500'
                                      : isInstalled
                                      ? 'text-orange-300'
                                      : isOwned
                                      ? 'text-emerald-400'
                                      : canAfford
                                      ? 'text-amber-300'
                                      : 'text-rose-400'
                                  }`}
                                >
                                  {!isAllowed
                                    ? 'Locked'
                                    : isInstalled
                                    ? 'Installed'
                                    : isOwned
                                    ? 'Install (Skill)'
                                    : `$${opt.price.toLocaleString()} · Skill`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: FORZA TUNING BENCH */}
          {activeTab === 'tuning' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-300">
                  Adjust suspension geometry, gearing, aero angle, brake pressure, and differential lock live.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {onApplyCalibration && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingSkillJob({
                          mode: 'dyno',
                          carId: currentCar.id,
                          carName: currentCar.name,
                          partLabel: 'Dyno Blueprint Calibration',
                          price: 0,
                          isOwned: true,
                          difficulty: 3,
                        })
                      }
                      className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Dyno Skill Tune
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTuning(currentCar.id, { ...DEFAULT_CAR_MOD_TUNING }, false);
                      setStatusFeedback({ text: 'Tuning sliders reset to baseline', ok: true });
                    }}
                    className="px-3 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reset Sliders
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 font-mono tabular-nums">
                {/* 1. Ride Height */}
                {(() => {
                  const [rhMin, rhMax] = capabilities.rideHeightRange;
                  const rhVal = Math.max(rhMin, Math.min(rhMax, activeModConfig.tuning.rideHeightOffsetIn));
                  return (
                    <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-sans font-bold text-white">Ride Height Offset</span>
                        <span className="text-orange-300 font-bold">
                          {rhVal >= 0 ? '+' : ''}
                          {rhVal.toFixed(1)} in
                        </span>
                      </div>
                      <input
                        type="range"
                        min={rhMin}
                        max={rhMax}
                        step={0.1}
                        value={rhVal}
                        onChange={(e) =>
                          onUpdateTuning(currentCar.id, { rideHeightOffsetIn: parseFloat(e.target.value) }, false)
                        }
                        className="w-full accent-orange-500 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                        <span>{rhMin.toFixed(1)}" Min</span>
                        <span>{rhMax >= 0 ? '+' : ''}{rhMax.toFixed(1)}" Max</span>
                      </div>
                      <div className="text-[10px] font-sans text-amber-300/85 truncate" title={capabilities.tuningLockNotes.rideHeight}>
                        {capabilities.tuningLockNotes.rideHeight}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Wheel Camber */}
                {(() => {
                  const [camMin, camMax] = capabilities.camberRange;
                  const camVal = Math.max(camMin, Math.min(camMax, activeModConfig.tuning.camberDeg));
                  return (
                    <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-sans font-bold text-white">Wheel Camber</span>
                        <span className="text-orange-300 font-bold">
                          {camVal.toFixed(1)}°
                        </span>
                      </div>
                      <input
                        type="range"
                        min={camMin}
                        max={camMax}
                        step={0.1}
                        value={camVal}
                        onChange={(e) =>
                          onUpdateTuning(currentCar.id, { camberDeg: parseFloat(e.target.value) }, false)
                        }
                        className="w-full accent-orange-500 cursor-pointer"
                      />
                      <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                        <span>{camMin.toFixed(1)}° Max Neg</span>
                        <span>0.0° Flat Drag</span>
                      </div>
                      <div className="text-[10px] font-sans text-amber-300/85 truncate" title={capabilities.tuningLockNotes.camber}>
                        {capabilities.tuningLockNotes.camber}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Track Spacers */}
                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-sans font-bold text-white">Track Width Spacers</span>
                    <span className="text-orange-300 font-bold">
                      +{activeModConfig.tuning.trackSpacerMm} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    step={1}
                    value={activeModConfig.tuning.trackSpacerMm}
                    onChange={(e) =>
                      onUpdateTuning(currentCar.id, { trackSpacerMm: parseInt(e.target.value, 10) }, false)
                    }
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                    <span>0 mm Flush</span>
                    <span>+45 mm Wide Offset</span>
                  </div>
                </div>

                {/* 4. Final Drive Gear Ratio */}
                <div
                  className={`bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5 ${
                    isDirectDrive ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-sans font-bold text-white">Final Drive Ratio</span>
                    <span className="text-orange-300 font-bold">
                      {isDirectDrive ? 'Direct Drive' : `${activeModConfig.tuning.finalDriveRatio.toFixed(2)}:1`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={2.8}
                    max={4.6}
                    step={0.05}
                    disabled={isDirectDrive}
                    value={activeModConfig.tuning.finalDriveRatio}
                    onChange={(e) =>
                      onUpdateTuning(currentCar.id, { finalDriveRatio: parseFloat(e.target.value) }, true)
                    }
                    className="w-full accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                    <span>2.80 Top Speed</span>
                    <span>4.60 Short Accel</span>
                  </div>
                </div>

                {/* 5. Aero Downforce Bias */}
                <div
                  className={`bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5 ${
                    !capabilities.allowAeroTuning ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-sans font-bold text-white">Aero Downforce</span>
                    <span className="text-orange-300 font-bold">
                      {!capabilities.allowAeroTuning ? 'Fixed OEM' : `${activeModConfig.tuning.aeroDownforcePct}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    disabled={!capabilities.allowAeroTuning}
                    value={activeModConfig.tuning.aeroDownforcePct}
                    onChange={(e) =>
                      onUpdateTuning(currentCar.id, { aeroDownforcePct: parseInt(e.target.value, 10) }, true)
                    }
                    className="w-full accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                    <span>Low Drag Speed</span>
                    <span>Max Corner Grip</span>
                  </div>
                  <div className="text-[10px] font-sans text-amber-300/85 truncate" title={capabilities.tuningLockNotes.aero}>
                    {capabilities.tuningLockNotes.aero}
                  </div>
                </div>

                {/* 6. Brake Pressure */}
                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-sans font-bold text-white">Brake Line Pressure</span>
                    <span className="text-orange-300 font-bold">
                      {activeModConfig.tuning.brakePressurePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={145}
                    step={1}
                    value={activeModConfig.tuning.brakePressurePct}
                    onChange={(e) =>
                      onUpdateTuning(currentCar.id, { brakePressurePct: parseInt(e.target.value, 10) }, true)
                    }
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                    <span>70% Progressive</span>
                    <span>145% Hard Bite</span>
                  </div>
                </div>

                {/* 7. Differential Lock */}
                {(() => {
                  const [dlMin, dlMax] = capabilities.diffLockRange;
                  const dlVal = capabilities.allowDiffLockTuning
                    ? Math.max(dlMin, Math.min(dlMax, activeModConfig.tuning.diffLockPct))
                    : Math.round((dlMin + dlMax) * 0.5);
                  return (
                    <div
                      className={`bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-1.5 ${
                        !capabilities.allowDiffLockTuning ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-sans font-bold text-white">Differential Lock</span>
                        <span className="text-orange-300 font-bold">
                          {!capabilities.allowDiffLockTuning ? 'Open / OEM' : `${dlVal}%`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={dlMin}
                        max={dlMax}
                        step={1}
                        disabled={!capabilities.allowDiffLockTuning}
                        value={dlVal}
                        onChange={(e) =>
                          onUpdateTuning(currentCar.id, { diffLockPct: parseInt(e.target.value, 10) }, true)
                        }
                        className="w-full accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <div className="flex justify-between text-[10px] font-sans text-zinc-400">
                        <span>{dlMin}% Grip Bias</span>
                        <span>{dlMax}% Max Lock</span>
                      </div>
                      <div className="text-[10px] font-sans text-amber-300/85 truncate" title={capabilities.tuningLockNotes.diffLock}>
                        {capabilities.tuningLockNotes.diffLock}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB 3: WHEELS, CALIPERS & EXHAUST TIPS */}
          {activeTab === 'wheels' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Rim Geometry Style */}
              <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                <div className="text-xs font-bold text-white">Aftermarket Wheel Style</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {RIM_STYLE_OPTIONS.map((rim) => {
                    const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                      rimStyle: rim.id,
                    });
                    const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                    return (
                      <button
                        key={rim.id}
                        type="button"
                        disabled={cost.isAlreadyEquipped || !canAfford}
                        onClick={() => handleAppearanceClick({ rimStyle: rim.id })}
                        className={`px-3 py-2 rounded-lg border text-left transition-colors flex flex-col justify-between gap-1 ${
                          cost.isAlreadyEquipped
                            ? 'bg-orange-500/20 border-orange-400 text-white cursor-default'
                            : canAfford
                            ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                            : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{rim.label}</span>
                          <span
                            className={`text-[11px] font-mono tabular-nums font-bold ${
                              cost.isAlreadyEquipped
                                ? 'text-orange-300'
                                : cost.isOwnedOrFree
                                ? 'text-emerald-400'
                                : canAfford
                                ? 'text-amber-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {cost.isAlreadyEquipped
                              ? 'Equipped'
                              : cost.isOwnedOrFree
                              ? rim.id === 'stock'
                                ? 'Stock'
                                : 'Owned'
                              : `$${cost.price.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-400">{rim.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-3">
                {/* Rim Finish Color */}
                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Wheel Rim Finish</span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      ${COSMETIC_PRICES.rimColor} per finish
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOD_RIM_COLORS.map((rc) => {
                      const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                        rimColorHex: rc.hex,
                      });
                      const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                      return (
                        <button
                          key={rc.label}
                          type="button"
                          disabled={cost.isAlreadyEquipped || !canAfford}
                          onClick={() => handleAppearanceClick({ rimColorHex: rc.hex })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 ${
                            cost.isAlreadyEquipped
                              ? 'bg-orange-500/20 border-orange-400 text-white cursor-default'
                              : canAfford
                              ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                              : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: rc.hex || '#94a3b8' }}
                          />
                          <span>{rc.label}</span>
                          {!cost.isAlreadyEquipped && !cost.isOwnedOrFree && (
                            <span className="text-[10px] font-mono tabular-nums text-amber-300">
                              ${cost.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Caliper Color */}
                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Brake Caliper Color</span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      ${COSMETIC_PRICES.caliperColor} per color
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOD_CALIPER_COLORS.map((cc) => {
                      const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                        caliperHex: cc.hex,
                      });
                      const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                      return (
                        <button
                          key={cc.label}
                          type="button"
                          disabled={cost.isAlreadyEquipped || !canAfford}
                          onClick={() => handleAppearanceClick({ caliperHex: cc.hex })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 ${
                            cost.isAlreadyEquipped
                              ? 'bg-orange-500/20 border-orange-400 text-white cursor-default'
                              : canAfford
                              ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                              : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: cc.hex || '#64748b' }}
                          />
                          <span>{cc.label}</span>
                          {!cost.isAlreadyEquipped && !cost.isOwnedOrFree && (
                            <span className="text-[10px] font-mono tabular-nums text-amber-300">
                              ${cost.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exhaust Tip Finish (hidden on EVs) */}
                {!isEv && (
                  <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                    <div className="text-xs font-bold text-white">Exhaust Tip Finish</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {EXHAUST_TIP_OPTIONS.map((tip) => {
                        const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                          exhaustTip: tip.id,
                        });
                        const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                        return (
                          <button
                            key={tip.id}
                            type="button"
                            disabled={cost.isAlreadyEquipped || !canAfford}
                            onClick={() => handleAppearanceClick({ exhaustTip: tip.id })}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex flex-col items-center gap-0.5 ${
                              cost.isAlreadyEquipped
                                ? 'bg-orange-500/20 border-orange-400 text-white cursor-default'
                                : canAfford
                                ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                                : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            <span>{tip.label}</span>
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                cost.isAlreadyEquipped
                                  ? 'text-orange-300'
                                  : cost.isOwnedOrFree
                                  ? 'text-emerald-400'
                                  : canAfford
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                              }`}
                            >
                              {cost.isAlreadyEquipped
                                ? 'Equipped'
                                : cost.isOwnedOrFree
                                ? tip.id === 'stock'
                                  ? 'Stock'
                                  : 'Owned'
                                : `$${cost.price}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PAINT, FINISH, WINDOW TINT & UNDERGLOW */}
          {activeTab === 'paint' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white">Body Paint Color</span>
                    <span className="ml-2 text-[11px] font-mono tabular-nums text-amber-300">
                      ${COSMETIC_PRICES.paintSwatch} respray
                    </span>
                  </div>
                  {(() => {
                    const customEval = evaluateAppearancePatchCost(
                      currentCar,
                      activeModConfig,
                      currentBodyColor,
                      { bodyColorHex: customHexDraft }
                    );
                    const canAffordCustom = customEval.isOwnedOrFree || streetCash >= customEval.price;
                    return (
                      <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                        <input
                          type="color"
                          aria-label="Pick custom paint hex"
                          value={customHexDraft}
                          onChange={(e) => setCustomHexDraft(e.target.value)}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border border-white/20"
                        />
                        <button
                          type="button"
                          disabled={customEval.isAlreadyEquipped || !canAffordCustom}
                          onClick={() => handleAppearanceClick({ bodyColorHex: customHexDraft })}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap ${
                            customEval.isAlreadyEquipped
                              ? 'bg-orange-500/20 border-orange-400 text-orange-200 cursor-default'
                              : canAffordCustom
                              ? 'bg-zinc-800 hover:bg-zinc-700 border-white/15 text-white cursor-pointer'
                              : 'bg-zinc-950 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          {customEval.isAlreadyEquipped
                            ? 'Applied'
                            : customEval.isOwnedOrFree
                            ? 'Equip Custom'
                            : `Apply ($${customEval.price})`}
                        </button>
                      </div>
                    );
                  })()}
                </div>
                <div className="flex flex-wrap gap-2">
                  {MOD_PAINT_PALETTE.map((hex) => {
                    const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                      bodyColorHex: hex,
                    });
                    const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Paint ${hex}`}
                        disabled={cost.isAlreadyEquipped || !canAfford}
                        onClick={() => {
                          setCustomHexDraft(hex);
                          handleAppearanceClick({ bodyColorHex: hex });
                        }}
                        title={
                          cost.isAlreadyEquipped
                            ? 'Currently Equipped'
                            : cost.isOwnedOrFree
                            ? 'Owned / Factory Paint (Free)'
                            : `Respray ($${cost.price})`
                        }
                        className={`w-8 h-8 rounded-full border-2 transition-transform relative ${
                          cost.isAlreadyEquipped
                            ? 'border-white scale-110 cursor-default'
                            : canAfford
                            ? 'border-white/30 hover:scale-105 cursor-pointer'
                            : 'border-white/10 opacity-45 cursor-not-allowed'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>

                <div className="pt-1 border-t border-white/10">
                  <div className="text-xs font-bold text-white mb-1.5">Paint Finish</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {PAINT_FINISH_OPTIONS.map((fin) => {
                      const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                        paintFinish: fin.id,
                      });
                      const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                      return (
                        <button
                          key={fin.id}
                          type="button"
                          disabled={cost.isAlreadyEquipped || !canAfford}
                          onClick={() => handleAppearanceClick({ paintFinish: fin.id })}
                          className={`py-1.5 px-1.5 rounded-lg border text-xs font-semibold flex flex-col items-center gap-0.5 ${
                            cost.isAlreadyEquipped
                              ? 'bg-orange-500 text-black border-orange-300 font-bold cursor-default'
                              : canAfford
                              ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                              : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span>{fin.label}</span>
                          <span className="text-[10px] font-mono tabular-nums opacity-85">
                            {cost.isAlreadyEquipped
                              ? 'Active'
                              : cost.isOwnedOrFree
                              ? fin.id === 'gloss'
                                ? 'Stock'
                                : 'Owned'
                              : `$${cost.price.toLocaleString()}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                  <div className="text-xs font-bold text-white">Window Tint</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {WINDOW_TINT_OPTIONS.map((wt) => {
                      const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                        windowTint: wt.id,
                      });
                      const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                      return (
                        <button
                          key={wt.id}
                          type="button"
                          disabled={cost.isAlreadyEquipped || !canAfford}
                          onClick={() => handleAppearanceClick({ windowTint: wt.id })}
                          className={`py-2 px-2 rounded-lg border text-xs font-semibold flex flex-col items-center gap-0.5 ${
                            cost.isAlreadyEquipped
                              ? 'bg-orange-500 text-black border-orange-300 font-bold cursor-default'
                              : canAfford
                              ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                              : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span>{wt.label}</span>
                          <span className="text-[10px] font-mono tabular-nums opacity-85">
                            {cost.isAlreadyEquipped
                              ? 'Active'
                              : cost.isOwnedOrFree
                              ? wt.id === 'clear'
                                ? 'Stock'
                                : 'Owned'
                              : `$${cost.price}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-zinc-900/90 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Underbody Neon Underglow</span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-400">
                      ${COSMETIC_PRICES.underglow.toLocaleString()} per kit
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOD_UNDERGLOW_COLORS.map((ug) => {
                      const cost = evaluateAppearancePatchCost(currentCar, activeModConfig, currentBodyColor, {
                        underglowHex: ug.hex,
                      });
                      const canAfford = cost.isOwnedOrFree || streetCash >= cost.price;
                      return (
                        <button
                          key={ug.label}
                          type="button"
                          disabled={cost.isAlreadyEquipped || !canAfford}
                          onClick={() => handleAppearanceClick({ underglowHex: ug.hex })}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 ${
                            cost.isAlreadyEquipped
                              ? 'bg-orange-500/20 border-orange-400 text-white cursor-default'
                              : canAfford
                              ? 'bg-zinc-950/60 border-white/10 text-zinc-300 hover:bg-zinc-800 cursor-pointer'
                              : 'bg-zinc-950/40 border-white/5 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                            style={{ backgroundColor: ug.hex || 'transparent' }}
                          />
                          <span>{ug.label}</span>
                          {!cost.isAlreadyEquipped && !cost.isOwnedOrFree && (
                            <span className="text-[10px] font-mono tabular-nums text-amber-300">
                              ${cost.price.toLocaleString()}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* TAB 5: HOME GARAGE MECHANIC CAREER & CUSTOMER DIAGNOSTICS/MODS */}
          {activeTab === 'customers' && (
            <div className="flex flex-col gap-3">
              {/* Career Status & Shift Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-900 border border-white/10 rounded-xl p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        isMechanicOnDuty
                          ? 'bg-emerald-500 text-black'
                          : 'bg-zinc-800 text-zinc-300 border border-white/10'
                      }`}
                    >
                      {isMechanicOnDuty ? 'Shop Open · Customers Active' : 'Shop Closed'}
                    </span>
                    <span className="text-xs font-bold text-white">
                      Home Garage Customer Service Bay
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-amber-300">
                      Completed: {mechanicJobsCompleted}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">
                    Clock in to have local drivers bring their cars to your driveway for mystery diagnostics, repairs, and custom builds.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isMechanicOnDuty && !activeCustomer && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onCallNextCustomer?.();
                        if (res) setStatusFeedback({ text: res.message, ok: res.success });
                      }}
                      className="px-3 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-black font-bold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Call Next Customer Now
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const res = onToggleMechanicShift?.();
                      if (res) setStatusFeedback({ text: res.message, ok: res.success });
                    }}
                    className={`px-3.5 py-2 rounded-xl font-bold text-xs cursor-pointer whitespace-nowrap ${
                      isMechanicOnDuty
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-black'
                    }`}
                  >
                    {isMechanicOnDuty ? 'Clock Out' : 'Clock In as Mechanic'}
                  </button>
                </div>
              </div>

              {!isMechanicOnDuty && !activeCustomer && (
                <div className="bg-zinc-900/70 border border-white/10 rounded-xl p-5 text-center flex flex-col items-center gap-2">
                  <div className="text-sm font-bold text-white">Ready to Take Customer Jobs?</div>
                  <p className="text-xs text-zinc-400 max-w-md">
                    Clock in above and drivers from around Maryland will roll right up to your garage driveway needing fault diagnostics, repairs, and custom tuning.
                  </p>
                </div>
              )}

              {isMechanicOnDuty && !activeCustomer && (
                <div className="bg-zinc-900/80 border border-sky-500/30 rounded-xl p-5 text-center flex flex-col items-center gap-2">
                  <div className="text-sm font-bold text-sky-300">
                    Waiting for Next Customer ({Math.ceil(nextCustomerCooldownSec)}s)...
                  </div>
                  <p className="text-xs text-zinc-400">
                    Next customer ticket incoming, or click &quot;Call Next Customer Now&quot; to start the next order right away.
                  </p>
                </div>
              )}

              {activeCustomer && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  {/* Left: Customer Card & Diagnosis / Symptom */}
                  <div className="lg:col-span-5 bg-zinc-900 border border-white/10 rounded-xl p-3.5 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl shrink-0">{activeCustomer.customerAvatar}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white truncate">
                              {activeCustomer.customerName}
                            </span>
                            <span
                              className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: activeCustomer.paintHex }}
                              title="Customer Car Paint"
                            />
                          </div>
                          <div className="text-xs text-orange-300 font-semibold truncate">
                            {activeCustomer.carName} ·{' '}
                            <span className="text-emerald-400">Ready for Service</span>
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-mono tabular-nums text-[11px] font-bold whitespace-nowrap shrink-0">
                        +${activeCustomer.basePayoutCash.toLocaleString()}+
                      </span>
                    </div>

                    <div className="bg-zinc-950/80 border border-white/10 rounded-lg p-2.5">
                      <div className="text-[11px] font-bold text-amber-300">
                        {activeCustomer.headline}
                      </div>
                      <p className="text-xs text-zinc-300 italic mt-1 leading-relaxed">
                        &ldquo;{activeCustomer.customerQuote}&rdquo;
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-zinc-400">
                      <span>Base: ${activeCustomer.basePayoutCash.toLocaleString()}</span>
                      {activeCustomer.diagnosisBonusCash > 0 && (
                        <span className="text-sky-300">
                          · Diag Bonus: +$
                          {activeCustomer.misdiagnoseCount === 0
                            ? activeCustomer.diagnosisBonusCash.toLocaleString()
                            : Math.round(activeCustomer.diagnosisBonusCash * 0.45).toLocaleString()}
                        </span>
                      )}
                      <span className="text-emerald-300">
                        · Skill Tip: up to +${activeCustomer.maxSkillBonusCash.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Right: Step 1 Diagnostic Bench OR Step 2 Work-Order Checklist */}
                  <div className="lg:col-span-7 bg-zinc-900 border border-white/10 rounded-xl p-3.5 flex flex-col gap-3">
                    {activeCustomer.requiresDiagnosis && activeCustomer.diagnosedCorrectly !== true && activeCustomer.diagnostic ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-amber-300 uppercase">
                              Step 1: Run Inspections &amp; Diagnose the Problem
                            </div>
                            <p className="text-[11px] text-zinc-400">
                              Scan the car with shop diagnostic tools below, then select the true root cause. (Wrong guesses cost $75!)
                            </p>
                          </div>
                        </div>

                        {/* 3 Shop Diagnostic Scanners */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(
                            [
                              { tool: 'obd', label: '💻 OBD-II Scanner', title: 'Read ECU Fault Codes' },
                              { tool: 'audio', label: '🎧 Audio Probe', title: 'Listen Under Load' },
                              { tool: 'lift', label: '🔦 Lift Check', title: 'Physical Inspection' },
                            ] as const
                          ).map((item) => {
                            const scanned = activeCustomer.revealedClues.includes(item.tool);
                            return (
                              <button
                                key={item.tool}
                                type="button"
                                onClick={() => onRevealDiagnosticClue?.(item.tool)}
                                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                                  scanned
                                    ? 'bg-sky-950/60 border-sky-400/60 text-white'
                                    : 'bg-zinc-950 hover:bg-zinc-800 border-white/15 text-zinc-200'
                                }`}
                              >
                                <div className="text-[11px] font-bold">{item.label}</div>
                                <div className="text-[10px] text-zinc-400 mt-0.5">
                                  {scanned ? 'Scanned ✓' : item.title}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Revealed Clues Log */}
                        {activeCustomer.revealedClues.length > 0 && (
                          <div className="bg-zinc-950 border border-sky-500/30 rounded-lg p-2.5 flex flex-col gap-1.5 text-xs">
                            {activeCustomer.revealedClues.map((toolKey) => (
                              <div key={toolKey} className="text-sky-200 font-mono text-[11px]">
                                • {activeCustomer.diagnostic?.clues[toolKey]}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* 4 Plausible Root-Cause Picks */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activeCustomer.diagnostic.options.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                const res = onSubmitDiagnosis?.(opt.id);
                                if (res) setStatusFeedback({ text: res.message, ok: res.correct });
                              }}
                              className="p-2.5 rounded-lg bg-zinc-950 hover:bg-orange-500/15 border border-white/15 hover:border-orange-400 text-left cursor-pointer transition-colors"
                            >
                              <div className="text-xs font-bold text-white">{opt.label}</div>
                              <div className="text-[10px] text-zinc-400 mt-0.5">{opt.summary}</div>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-emerald-300 uppercase">
                              {activeCustomer.requiresDiagnosis
                                ? 'Diagnosis Confirmed ✓ — Step 2: Complete Repair'
                                : 'Customer Work Order Checklist'}
                            </div>
                            <p className="text-[11px] text-zinc-400">
                              Parts &amp; visuals are billed to the customer ($0 out of your pocket).
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {activeCustomer.tasks.map((task) => (
                            <div
                              key={task.id}
                              className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 ${
                                task.completed
                                  ? 'bg-emerald-950/35 border-emerald-500/40'
                                  : 'bg-zinc-950/80 border-white/15'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {task.completed ? '✓ ' : ''}
                                  {task.label}
                                </div>
                                <div className="text-[10px] text-zinc-400 mt-0.5">
                                  {task.completed
                                    ? `Completed (${task.accuracyPct ?? 100}% precision)`
                                    : task.kind === 'part'
                                    ? 'Requires hands-on garage install skill check'
                                    : 'Apply customer appearance / stance spec'}
                                </div>
                              </div>

                              {!task.completed && task.kind === 'part' && task.category && task.tier && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingCustomerTaskId(task.id);
                                    setPendingSkillJob({
                                      mode: 'part',
                                      carId: activeCustomer.carId,
                                      carName: `${activeCustomer.customerName}'s ${activeCustomer.carName}`,
                                      category: task.category,
                                      tier: task.tier,
                                      partLabel: task.partLabel || task.label,
                                      price: 0,
                                      isOwned: true,
                                      difficulty: task.difficulty,
                                    });
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-black font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Repair / Install
                                </button>
                              )}

                              {!task.completed && task.kind !== 'part' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = onApplyCustomerModVisualOrTuning?.({
                                      appearancePatch: task.appearancePatch,
                                      tuningPatch: task.tuningPatch,
                                    });
                                    if (res) setStatusFeedback({ text: res.message, ok: res.success });
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-black font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Apply Customer Spec
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        {activeCustomer.tasks.every((t) => t.completed) && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = onFinishCustomerJob?.();
                              if (res) setStatusFeedback({ text: res.message, ok: res.success });
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm cursor-pointer whitespace-nowrap"
                          >
                            Complete Job &amp; Collect Payout
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
