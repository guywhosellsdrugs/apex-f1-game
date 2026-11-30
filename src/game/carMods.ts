import type { StreetCarSpec, StreetCarTrimSpec } from './cityTrafficBuilder';

export type PaintFinishType = 'gloss' | 'metallic' | 'matte' | 'chrome' | 'carbon';
export type RimStyleType =
  | 'stock'
  | 'te37_6spoke'
  | 'bbs_mesh'
  | 'deep_dish_5spoke'
  | 'turbofan_aero';
export type WindowTintType = 'clear' | 'smoke' | 'limo';
export type ExhaustTipType = 'stock' | 'chrome' | 'titanium_burnt' | 'black_carbon';

export type IntakeTier = 'stock' | 'sport_cold_air' | 'race_carbon_plenum';
export type ExhaustTier =
  | 'stock'
  | 'valved_sport_exhaust'
  | 'sport_titanium'
  | 'race_straight_pipe';
export type CamTier = 'stock' | 'street_cam' | 'race_high_rev_cam';
export type EngineBlockTier = 'stock' | 'forged_internals' | 'stroker_race_block';
export type ForcedInductionTier =
  | 'stock'
  | 'single_turbo'
  | 'centrifugal_sc'
  | 'twin_turbo'
  | 'roots_supercharger'
  | 'dual_inverter_tune'
  | 'tri_motor_race_pack';
export type EcuTuneTier =
  | 'stock'
  | 'stage1_93oct'
  | 'e85_flex_fuel'
  | 'standalone_ecu'
  | 'ev_track_map'
  | 'ev_silicon_carbide';
export type CoolingTier = 'stock' | 'aluminum_radiator' | 'dry_sump_intercooler';
export type BrakesTier =
  | 'stock'
  | 'track_pads_lines'
  | 'slotted_sport'
  | 'carbon_ceramic_race';
export type SuspensionTier =
  | 'stock'
  | 'lowering_springs'
  | 'race_coilovers'
  | 'baja_offroad_lift';
export type ChassisTier = 'stock' | 'street_swaybars' | 'race_rollcage_chassis';
export type WeightTier = 'stock' | 'street_strip' | 'full_carbon_race';
export type TransmissionTier =
  | 'stock'
  | 'sport_6speed'
  | 'race_7speed_sequential'
  | 'dct_7speed'
  | 'dct_clutch_flash'
  | 'hd_auto_build';
export type DifferentialTier = 'stock' | 'helical_lsd' | 'carbon_2way_lsd';
export type DrivetrainSwapTier = 'stock' | 'rwd' | 'awd';
export type TireCompoundTier =
  | 'stock'
  | 'street_sport'
  | 'endurance_200tw'
  | 'semi_slick_track'
  | 'drag_radial'
  | 'mud_terrain_offroad';
export type FrontAeroTier = 'stock' | 'street_lip' | 'forza_race_splitter';
export type RearAeroTier =
  | 'stock'
  | 'ducktail_lip'
  | 'street_wing'
  | 'forza_gt_wing'
  | 'remove_wing';
export type BodyKitTier = 'stock' | 'fender_flares' | 'widebody_kit';

export interface CarModParts {
  intake: IntakeTier;
  exhaust: ExhaustTier;
  cams: CamTier;
  engineBlock: EngineBlockTier;
  forcedInduction: ForcedInductionTier;
  ecuTune: EcuTuneTier;
  cooling: CoolingTier;
  brakes: BrakesTier;
  suspension: SuspensionTier;
  chassis: ChassisTier;
  weight: WeightTier;
  transmission: TransmissionTier;
  differential: DifferentialTier;
  drivetrainSwap: DrivetrainSwapTier;
  tires: TireCompoundTier;
  frontAero: FrontAeroTier;
  rearAero: RearAeroTier;
  bodyKit: BodyKitTier;
}

export interface CarModAppearance {
  paintFinish: PaintFinishType;
  rimStyle: RimStyleType;
  rimColorHex: string;
  caliperHex: string;
  windowTint: WindowTintType;
  exhaustTip: ExhaustTipType;
  underglowHex: string | null;
}

export interface CarModTuning {
  rideHeightOffsetIn: number; // -2.5 to +3.5 inches
  camberDeg: number; // -8.0 to 0.0 degrees
  trackSpacerMm: number; // 0 to 45 mm
  finalDriveRatio: number; // 2.80 (top speed) to 4.60 (accel)
  aeroDownforcePct: number; // 0 (low drag) to 100 (high corner downforce)
  brakePressurePct: number; // 70 to 145 %
  diffLockPct: number; // 25 to 100 % (100 = welded drift lock)
}

export interface CarModConfig {
  parts: CarModParts;
  appearance: CarModAppearance;
  tuning: CarModTuning;
  ownedPartIds: string[]; // encoded as `${category}:${tier}`
  ownedCosmeticIds: string[]; // encoded as `paintFinish:matte`, `rimStyle:te37_6spoke`, `bodyColor:#ef4444`, etc.
  installBonusPct?: number; // 0 to 5% craftsmanship blueprint bonus earned via install/dyno skill checks
}

export type PartCategoryKey = keyof CarModParts;

export interface PartTierSpec {
  tier: string;
  label: string;
  summary: string;
  price: number;
  hpMult?: number;
  hpFlat?: number;
  weightDeltaLbs?: number;
  redlineBonusRpm?: number;
  handlingDelta?: number;
  brakesDelta?: number;
  downforceDelta?: number;
  offRoadDelta?: number;
  gripDelta?: number;
  clearanceDeltaIn?: number;
}

export interface PartCategoryMeta {
  key: PartCategoryKey;
  group: 'engine' | 'platform' | 'drivetrain' | 'aero';
  title: string;
  evTitle?: string;
  options: PartTierSpec[];
}

export type ForzaPiClass = 'D' | 'C' | 'B' | 'A' | 'S1' | 'S2' | 'X';

export interface ModAudioOverrides {
  turboGainOverride?: number;
  superchargerGainOverride?: number;
  electricWhineBoost: number;
  distortionBoost: number;
  cutoffRedlineBoost: number;
  screamGainBoost: number;
  subHarmonicBoost: number;
  redlineBonusRpm: number;
  inductionLabel: string;
}

export interface BuildAuditNote {
  level: 'warn' | 'good';
  text: string;
}

export interface ModdedCarTelemetry {
  baseHp: number;
  modHp: number;
  baseWeightLbs: number;
  modWeightLbs: number;
  baseZeroToSixty: number;
  modZeroToSixty: number;
  baseTopSpeedKmh: number;
  modTopSpeedKmh: number;
  baseHandling: number;
  modHandling: number;
  baseBrakes: number;
  modBrakes: number;
  baseDownforce: number;
  modDownforce: number;
  baseAccelScore: number;
  modAccelScore: number;
  baseOffRoadScore: number;
  modOffRoadScore: number;
  baseClearanceIn: number;
  modClearanceIn: number;
  drivetrain: 'RWD' | 'FWD' | 'AWD';
  pi: number;
  piClass: ForzaPiClass;
  basePi: number;
  basePiClass: ForzaPiClass;
  tireCompoundGripMult: number;
  diffLockPct: number;
  aeroDownforcePct: number;
  finalDriveRatio: number;
  brakePressurePct: number;
  camberDeg: number;
  trackSpacerMm: number;
  installBonusPct: number;
  buildSynergyPct: number;
  buildAuditNotes: BuildAuditNote[];
  audio: ModAudioOverrides;
}

const EV_CAR_IDS = new Set<string>([
  'rimac_nevera',
  'rivian_r1t_quad',
  'rivian_r1s_quad',
  'gmc_hummer_ev_pickup',
  'mcmurtry_speirling',
]);

const SINGLE_SPEED_CAR_IDS = new Set<string>([
  'rimac_nevera',
  'rivian_r1t_quad',
  'rivian_r1s_quad',
  'gmc_hummer_ev_pickup',
  'mcmurtry_speirling',
  'koenigsegg_regera',
]);

export function isElectricStreetCar(carId?: string): boolean {
  return Boolean(carId && EV_CAR_IDS.has(carId));
}

export function isDirectDriveStreetCar(carId?: string): boolean {
  return Boolean(carId && SINGLE_SPEED_CAR_IDS.has(carId));
}

export const DEFAULT_CAR_MOD_PARTS: CarModParts = {
  intake: 'stock',
  exhaust: 'stock',
  cams: 'stock',
  engineBlock: 'stock',
  forcedInduction: 'stock',
  ecuTune: 'stock',
  cooling: 'stock',
  brakes: 'stock',
  suspension: 'stock',
  chassis: 'stock',
  weight: 'stock',
  transmission: 'stock',
  differential: 'stock',
  drivetrainSwap: 'stock',
  tires: 'stock',
  frontAero: 'stock',
  rearAero: 'stock',
  bodyKit: 'stock',
};

export const DEFAULT_CAR_MOD_APPEARANCE: CarModAppearance = {
  paintFinish: 'gloss',
  rimStyle: 'stock',
  rimColorHex: '',
  caliperHex: '',
  windowTint: 'clear',
  exhaustTip: 'stock',
  underglowHex: null,
};

export const DEFAULT_CAR_MOD_TUNING: CarModTuning = {
  rideHeightOffsetIn: 0,
  camberDeg: -0.5,
  trackSpacerMm: 0,
  finalDriveRatio: 3.55,
  aeroDownforcePct: 50,
  brakePressurePct: 100,
  diffLockPct: 45,
};

export function createDefaultCarModConfig(): CarModConfig {
  return {
    parts: { ...DEFAULT_CAR_MOD_PARTS },
    appearance: { ...DEFAULT_CAR_MOD_APPEARANCE },
    tuning: { ...DEFAULT_CAR_MOD_TUNING },
    ownedPartIds: [],
    ownedCosmeticIds: [],
    installBonusPct: 0,
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function normalizeCarModConfig(raw: unknown): CarModConfig {
  const def = createDefaultCarModConfig();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Record<string, any>;
  const rp = r.parts && typeof r.parts === 'object' ? r.parts : {};
  const ra = r.appearance && typeof r.appearance === 'object' ? r.appearance : {};
  const rt = r.tuning && typeof r.tuning === 'object' ? r.tuning : {};

  const pickEnum = <T extends string>(val: unknown, valid: readonly T[], fb: T): T =>
    typeof val === 'string' && (valid as readonly string[]).includes(val) ? (val as T) : fb;

  const ownedPartIds: string[] = Array.isArray(r.ownedPartIds)
    ? Array.from(
        new Set(
          r.ownedPartIds
            .filter((x: unknown): x is string => typeof x === 'string' && x.includes(':'))
            .map((x: string) => x.slice(0, 48))
        )
      ).slice(0, 64)
    : [];

  const ownedCosmeticIds: string[] = Array.isArray(r.ownedCosmeticIds)
    ? Array.from(
        new Set(
          r.ownedCosmeticIds
            .filter((x: unknown): x is string => typeof x === 'string' && x.includes(':'))
            .map((x: string) => x.slice(0, 48))
        )
      ).slice(0, 96)
    : [];

  return {
    parts: {
      intake: pickEnum(rp.intake, ['stock', 'sport_cold_air', 'race_carbon_plenum'] as const, 'stock'),
      exhaust: pickEnum(
        rp.exhaust,
        ['stock', 'valved_sport_exhaust', 'sport_titanium', 'race_straight_pipe'] as const,
        'stock'
      ),
      cams: pickEnum(rp.cams, ['stock', 'street_cam', 'race_high_rev_cam'] as const, 'stock'),
      engineBlock: pickEnum(rp.engineBlock, ['stock', 'forged_internals', 'stroker_race_block'] as const, 'stock'),
      forcedInduction: pickEnum(
        rp.forcedInduction,
        [
          'stock',
          'single_turbo',
          'centrifugal_sc',
          'twin_turbo',
          'roots_supercharger',
          'dual_inverter_tune',
          'tri_motor_race_pack',
        ] as const,
        'stock'
      ),
      ecuTune: pickEnum(
        rp.ecuTune,
        ['stock', 'stage1_93oct', 'e85_flex_fuel', 'standalone_ecu', 'ev_track_map', 'ev_silicon_carbide'] as const,
        'stock'
      ),
      cooling: pickEnum(rp.cooling, ['stock', 'aluminum_radiator', 'dry_sump_intercooler'] as const, 'stock'),
      brakes: pickEnum(
        rp.brakes,
        ['stock', 'track_pads_lines', 'slotted_sport', 'carbon_ceramic_race'] as const,
        'stock'
      ),
      suspension: pickEnum(
        rp.suspension,
        ['stock', 'lowering_springs', 'race_coilovers', 'baja_offroad_lift'] as const,
        'stock'
      ),
      chassis: pickEnum(rp.chassis, ['stock', 'street_swaybars', 'race_rollcage_chassis'] as const, 'stock'),
      weight: pickEnum(rp.weight, ['stock', 'street_strip', 'full_carbon_race'] as const, 'stock'),
      transmission: pickEnum(
        rp.transmission,
        ['stock', 'sport_6speed', 'race_7speed_sequential', 'dct_7speed', 'dct_clutch_flash', 'hd_auto_build'] as const,
        'stock'
      ),
      differential: pickEnum(rp.differential, ['stock', 'helical_lsd', 'carbon_2way_lsd'] as const, 'stock'),
      drivetrainSwap: pickEnum(rp.drivetrainSwap, ['stock', 'rwd', 'awd'] as const, 'stock'),
      tires: pickEnum(
        rp.tires,
        ['stock', 'street_sport', 'endurance_200tw', 'semi_slick_track', 'drag_radial', 'mud_terrain_offroad'] as const,
        'stock'
      ),
      frontAero: pickEnum(rp.frontAero, ['stock', 'street_lip', 'forza_race_splitter'] as const, 'stock'),
      rearAero: pickEnum(
        rp.rearAero,
        ['stock', 'ducktail_lip', 'street_wing', 'forza_gt_wing', 'remove_wing'] as const,
        'stock'
      ),
      bodyKit: pickEnum(rp.bodyKit, ['stock', 'fender_flares', 'widebody_kit'] as const, 'stock'),
    },
    appearance: {
      paintFinish: pickEnum(ra.paintFinish, ['gloss', 'metallic', 'matte', 'chrome', 'carbon'] as const, 'gloss'),
      rimStyle: pickEnum(
        ra.rimStyle,
        ['stock', 'te37_6spoke', 'bbs_mesh', 'deep_dish_5spoke', 'turbofan_aero'] as const,
        'stock'
      ),
      rimColorHex: typeof ra.rimColorHex === 'string' ? ra.rimColorHex.slice(0, 16) : '',
      caliperHex: typeof ra.caliperHex === 'string' ? ra.caliperHex.slice(0, 16) : '',
      windowTint: pickEnum(ra.windowTint, ['clear', 'smoke', 'limo'] as const, 'clear'),
      exhaustTip: pickEnum(ra.exhaustTip, ['stock', 'chrome', 'titanium_burnt', 'black_carbon'] as const, 'stock'),
      underglowHex: typeof ra.underglowHex === 'string' && ra.underglowHex ? ra.underglowHex.slice(0, 16) : null,
    },
    tuning: {
      rideHeightOffsetIn: Number(clampNum(rt.rideHeightOffsetIn, -2.5, 3.5, 0).toFixed(2)),
      camberDeg: Number(clampNum(rt.camberDeg, -8, 0, -0.5).toFixed(1)),
      trackSpacerMm: Math.round(clampNum(rt.trackSpacerMm, 0, 45, 0)),
      finalDriveRatio: Number(clampNum(rt.finalDriveRatio, 2.8, 4.6, 3.55).toFixed(2)),
      aeroDownforcePct: Math.round(clampNum(rt.aeroDownforcePct, 0, 100, 50)),
      brakePressurePct: Math.round(clampNum(rt.brakePressurePct, 70, 145, 100)),
      diffLockPct: Math.round(clampNum(rt.diffLockPct, 25, 100, 45)),
    },
    ownedPartIds,
    ownedCosmeticIds,
    installBonusPct: Number(clampNum(r.installBonusPct, 0, 5, 0).toFixed(1)),
  };
}

export const MOD_PART_CATEGORIES: PartCategoryMeta[] = [
  {
    key: 'forcedInduction',
    group: 'engine',
    title: 'Forced Induction Conversion',
    evTitle: 'Inverter & Motor Discharge Pack',
    options: [
      { tier: 'stock', label: 'Factory Induction / Motor', summary: 'OEM boost & factory calibration', price: 0 },
      {
        tier: 'single_turbo',
        label: 'Single Ball-Bearing Turbo Kit',
        summary: 'Clean mid-to-top-end boost + turbo flutter (+18% HP)',
        price: 4400,
        hpMult: 1.18,
        hpFlat: 22,
        weightDeltaLbs: 28,
      },
      {
        tier: 'centrifugal_sc',
        label: 'Centrifugal Supercharger Kit',
        summary: 'Linear belt-driven boost & compact packaging (+20% HP)',
        price: 5600,
        hpMult: 1.2,
        hpFlat: 24,
        weightDeltaLbs: 32,
      },
      {
        tier: 'roots_supercharger',
        label: 'Twin-Screw Roots Blower',
        summary: 'Instant low-end torque & blower whine (+23% HP, +52 lbs nose weight)',
        price: 7400,
        hpMult: 1.23,
        hpFlat: 32,
        weightDeltaLbs: 52,
        handlingDelta: -1,
      },
      {
        tier: 'twin_turbo',
        label: 'Twin-Turbo Race Manifold',
        summary: 'Fast-spool twin snails for high-output builds (+26% HP)',
        price: 8800,
        hpMult: 1.26,
        hpFlat: 35,
        weightDeltaLbs: 44,
      },
      {
        tier: 'dual_inverter_tune',
        label: '800V SiC Inverter Flash',
        summary: 'Uncapped current map + sharper inverter whine (+12% HP)',
        price: 5500,
        hpMult: 1.12,
        hpFlat: 30,
      },
      {
        tier: 'tri_motor_race_pack',
        label: 'High-Discharge Busbar & Motor Pack',
        summary: 'Low-resistance cell busbar + peak kW output (+22% HP)',
        price: 11500,
        hpMult: 1.22,
        hpFlat: 55,
        weightDeltaLbs: -35,
      },
    ],
  },
  {
    key: 'ecuTune',
    group: 'engine',
    title: 'ECU Calibration & Fueling',
    evTitle: 'BMS & Torque Vectoring Map',
    options: [
      { tier: 'stock', label: 'Factory OEM Calibration', summary: 'Stock emissions-safe fuel & timing map', price: 0 },
      {
        tier: 'stage1_93oct',
        label: 'Stage 1 93-Octane ECU Flash',
        summary: 'Sharper ignition timing & throttle response (+6% HP, +200 RPM)',
        price: 750,
        hpMult: 1.06,
        hpFlat: 10,
        redlineBonusRpm: 200,
      },
      {
        tier: 'e85_flex_fuel',
        label: 'E85 Flex-Fuel + 1050cc Injectors',
        summary: 'High-octane ethanol cooling & boost headroom (+11% HP, +350 RPM)',
        price: 1850,
        hpMult: 1.11,
        hpFlat: 18,
        redlineBonusRpm: 350,
      },
      {
        tier: 'standalone_ecu',
        label: 'Motorsport Standalone ECU + Anti-Lag',
        summary: 'Closed-loop wideband traction & shift cut (+15% HP, +550 RPM)',
        price: 3900,
        hpMult: 1.15,
        hpFlat: 25,
        redlineBonusRpm: 550,
      },
      {
        tier: 'ev_track_map',
        label: 'Track Discharge & Regen Flash',
        summary: 'Lifts thermal peak limit & sharpens pedal curve (+9% HP)',
        price: 1900,
        hpMult: 1.09,
        hpFlat: 20,
      },
      {
        tier: 'ev_silicon_carbide',
        label: 'Motorsport Torque-Vectoring BMS',
        summary: 'Full-discharge track software calibration (+15% HP)',
        price: 4600,
        hpMult: 1.15,
        hpFlat: 38,
      },
    ],
  },
  {
    key: 'intake',
    group: 'engine',
    title: 'Air Intake & Manifold',
    options: [
      { tier: 'stock', label: 'OEM Airbox', summary: 'Factory baffled airbox', price: 0 },
      {
        tier: 'sport_cold_air',
        label: 'Cold Air Intake Cone',
        summary: 'High-flow mandrel tube & dry filter (+3% HP)',
        price: 650,
        hpMult: 1.03,
        hpFlat: 5,
        weightDeltaLbs: -5,
      },
      {
        tier: 'race_carbon_plenum',
        label: 'Carbon Race Plenum & ITBs',
        summary: 'Individual throttle bodies / carbon surge tank (+7% HP)',
        price: 2300,
        hpMult: 1.07,
        hpFlat: 12,
        weightDeltaLbs: -12,
      },
    ],
  },
  {
    key: 'exhaust',
    group: 'engine',
    title: 'Exhaust System',
    options: [
      { tier: 'stock', label: 'OEM Muffler', summary: 'Factory catalytic & muffled tone', price: 0 },
      {
        tier: 'valved_sport_exhaust',
        label: 'Valved Stainless Axle-Back',
        summary: 'Deeper street tone with quiet cruise valves (+2% HP, -8 lbs)',
        price: 800,
        hpMult: 1.02,
        hpFlat: 4,
        weightDeltaLbs: -8,
      },
      {
        tier: 'sport_titanium',
        label: 'Sport Titanium Cat-Back',
        summary: 'Crisper exhaust bark + lightweight piping (+4% HP, -18 lbs)',
        price: 1550,
        hpMult: 1.04,
        hpFlat: 8,
        weightDeltaLbs: -18,
      },
      {
        tier: 'race_straight_pipe',
        label: 'Long-Tube Headers & Straight Pipe',
        summary: 'Uncorked headers, loud exhaust crackles & pops (+7% HP, -32 lbs)',
        price: 3200,
        hpMult: 1.07,
        hpFlat: 16,
        weightDeltaLbs: -32,
      },
    ],
  },
  {
    key: 'cams',
    group: 'engine',
    title: 'Camshafts & Valvetrain',
    options: [
      { tier: 'stock', label: 'OEM Cam Profile', summary: 'Stock lift & factory redline', price: 0 },
      {
        tier: 'street_cam',
        label: 'Stage 2 Street Cams',
        summary: 'Aggressive cam lobe +350 RPM rev ceiling (+5% HP)',
        price: 1950,
        hpMult: 1.05,
        hpFlat: 10,
        redlineBonusRpm: 350,
      },
      {
        tier: 'race_high_rev_cam',
        label: 'Titanium Race Valvetrain',
        summary: 'High-rev screamer +750 RPM redline (+10% HP)',
        price: 4400,
        hpMult: 1.1,
        hpFlat: 20,
        redlineBonusRpm: 750,
      },
    ],
  },
  {
    key: 'engineBlock',
    group: 'engine',
    title: 'Engine Internals & Displacement',
    options: [
      { tier: 'stock', label: 'Factory Shortblock', summary: 'Stock pistons, rods & crank', price: 0 },
      {
        tier: 'forged_internals',
        label: 'Forged Pistons & H-Beam Rods',
        summary: 'Blueprinted high-boost internals (+7% HP)',
        price: 4400,
        hpMult: 1.07,
        hpFlat: 14,
      },
      {
        tier: 'stroker_race_block',
        label: 'Billet Stroker Race Block',
        summary: 'Increased displacement & balanced crank (+14% HP)',
        price: 8900,
        hpMult: 1.14,
        hpFlat: 28,
        weightDeltaLbs: -18,
      },
    ],
  },
  {
    key: 'cooling',
    group: 'engine',
    title: 'Cooling & Oil System',
    evTitle: 'Battery & Inverter Chiller Loop',
    options: [
      { tier: 'stock', label: 'OEM Radiator & Cooler', summary: 'Factory street cooling capacity', price: 0 },
      {
        tier: 'aluminum_radiator',
        label: 'Aluminum Track Radiator + Oil Cooler',
        summary: 'Prevents heat-soak power pull on hard pulls (+2% HP)',
        price: 1150,
        hpMult: 1.02,
        hpFlat: 4,
        weightDeltaLbs: 12,
      },
      {
        tier: 'dry_sump_intercooler',
        label: 'Dry-Sump Oiling & Dual Intercooler',
        summary: 'Consistent sustained boost & high-G oil pressure (+5% HP, +200 RPM)',
        price: 3400,
        hpMult: 1.05,
        hpFlat: 12,
        redlineBonusRpm: 200,
        weightDeltaLbs: 8,
      },
    ],
  },
  {
    key: 'tires',
    group: 'drivetrain',
    title: 'Tire Compound',
    options: [
      { tier: 'stock', label: 'Factory OEM Tires', summary: 'Original road/all-season rubber', price: 0 },
      {
        tier: 'street_sport',
        label: 'Ultra-High Performance Street',
        summary: 'Sharper turn-in & dry hook (+3 Handling, +0.08 Grip)',
        price: 1100,
        handlingDelta: 3,
        gripDelta: 0.08,
        offRoadDelta: -2,
      },
      {
        tier: 'endurance_200tw',
        label: '200TW Endurance Track Tires',
        summary: 'Fast heat-up canyon & track-day grip (+6 Handling, +0.14 Grip)',
        price: 2100,
        handlingDelta: 6,
        brakesDelta: 2,
        gripDelta: 0.14,
        offRoadDelta: -6,
      },
      {
        tier: 'semi_slick_track',
        label: 'R-Compound Semi-Slicks',
        summary: 'Maximum dry cornering & braking bite (+9 Handling, +0.19 Grip)',
        price: 3400,
        handlingDelta: 9,
        brakesDelta: 4,
        gripDelta: 0.19,
        offRoadDelta: -10,
      },
      {
        tier: 'drag_radial',
        label: 'Street-Legal Drag Radials',
        summary: 'Soft sidewall hooks straight-line launches (+0.22 Grip, -1 Handling)',
        price: 2700,
        handlingDelta: -1,
        gripDelta: 0.22,
        offRoadDelta: -14,
      },
      {
        tier: 'mud_terrain_offroad',
        label: 'Baja Mud-Terrain Knobbies',
        summary: 'Tears across grass, dirt & gravel (+24 Off-Road, -2 Handling)',
        price: 2400,
        handlingDelta: -2,
        offRoadDelta: 24,
        clearanceDeltaIn: 0.9,
        gripDelta: 0.04,
        weightDeltaLbs: 38,
      },
    ],
  },
  {
    key: 'transmission',
    group: 'drivetrain',
    title: 'Transmission & Clutch',
    options: [
      { tier: 'stock', label: 'OEM Gearbox', summary: 'Factory transmission & shift logic', price: 0 },
      {
        tier: 'sport_6speed',
        label: 'Close-Ratio 6-Speed + Twin-Disc Clutch',
        summary: 'Tighter ratios for older manuals/autos (slower than factory DCT)',
        price: 2100,
        weightDeltaLbs: -12,
      },
      {
        tier: 'race_7speed_sequential',
        label: 'Sequential Dogbox (-35 lbs)',
        summary: 'Lightweight stripped track dogbox; harsher & slower shifts than a DCT',
        price: 5200,
        weightDeltaLbs: -35,
      },
      {
        tier: 'dct_7speed',
        label: '7-Speed Billet Dual-Clutch (DCT) Swap',
        summary: 'Zero-lift dual-clutch shifts — faster & smoother than a dogbox (+18 lbs)',
        price: 6900,
        weightDeltaLbs: 18,
      },
      {
        tier: 'dct_clutch_flash',
        label: 'Billet DCT Clutches & TCU Launch Map',
        summary: 'Upgrades factory DCT clamp force & lightning shift speed',
        price: 3600,
        weightDeltaLbs: 4,
      },
      {
        tier: 'hd_auto_build',
        label: 'Billet Torque Converter & Shift Kit',
        summary: 'Reinforces heavy 4x4 automatic transmission for high boost & launches',
        price: 3100,
        weightDeltaLbs: 10,
      },
    ],
  },
  {
    key: 'differential',
    group: 'drivetrain',
    title: 'Differential & Axles',
    options: [
      { tier: 'stock', label: 'Factory Differential', summary: 'OEM open or factory-spec diff', price: 0 },
      {
        tier: 'helical_lsd',
        label: '1.5-Way Helical Torsen LSD',
        summary: 'Clean corner-exit traction without chatter (+3 Handling, +0.05 Grip)',
        price: 1650,
        handlingDelta: 3,
        gripDelta: 0.05,
        offRoadDelta: 3,
      },
      {
        tier: 'carbon_2way_lsd',
        label: '2-Way Carbon Clutch LSD + Chromoly Axles',
        summary: 'Aggressive lockup & unbreakable launch axles (+5 Handling, +0.09 Grip)',
        price: 3300,
        handlingDelta: 5,
        gripDelta: 0.09,
        offRoadDelta: 6,
        weightDeltaLbs: 10,
      },
    ],
  },
  {
    key: 'drivetrainSwap',
    group: 'drivetrain',
    title: 'Drivetrain Conversion',
    options: [
      { tier: 'stock', label: 'Stock Drivetrain', summary: 'Factory FWD / RWD / AWD layout', price: 0 },
      {
        tier: 'rwd',
        label: 'RWD Drift / Drag Conversion',
        summary: 'Removes front axle & transfer hardware for pure RWD (-40 lbs)',
        price: 3900,
        weightDeltaLbs: -40,
        handlingDelta: 2,
      },
      {
        tier: 'awd',
        label: 'AWD Center-Diff Conversion',
        summary: 'Four-wheel launch traction & all-weather grip (+95 lbs, +10 Off-Road)',
        price: 7200,
        weightDeltaLbs: 95,
        handlingDelta: 4,
        offRoadDelta: 10,
        gripDelta: 0.1,
      },
    ],
  },
  {
    key: 'suspension',
    group: 'platform',
    title: 'Suspension & Springs',
    options: [
      { tier: 'stock', label: 'OEM Dampers', summary: 'Factory ride height & spring rates', price: 0 },
      {
        tier: 'lowering_springs',
        label: 'Sport Lowering Springs',
        summary: 'Drops ride height -1.2" for cleaner stance (+3 Handling)',
        price: 1050,
        handlingDelta: 3,
        clearanceDeltaIn: -1.2,
        offRoadDelta: -5,
      },
      {
        tier: 'race_coilovers',
        label: 'Adjustable Race Coilovers',
        summary: 'Track damping + unlocks full -2.5" slam & camber tuning (+7 Handling)',
        price: 3100,
        handlingDelta: 7,
        clearanceDeltaIn: -1.7,
        offRoadDelta: -7,
      },
      {
        tier: 'baja_offroad_lift',
        label: 'Baja Long-Travel Lift Kit',
        summary: 'Lifts chassis +3.0" above tires (+22 Off-Road, -1 Handling)',
        price: 3500,
        handlingDelta: -1,
        clearanceDeltaIn: 3.0,
        offRoadDelta: 22,
        weightDeltaLbs: 45,
      },
    ],
  },
  {
    key: 'brakes',
    group: 'platform',
    title: 'Brake Rotors & Calipers',
    options: [
      { tier: 'stock', label: 'OEM Calipers', summary: 'Factory braking system', price: 0 },
      {
        tier: 'track_pads_lines',
        label: 'Carbon-Metallic Pads & Steel Lines',
        summary: 'Firmer pedal bite & higher fade threshold (+3 Brakes)',
        price: 550,
        brakesDelta: 3,
      },
      {
        tier: 'slotted_sport',
        label: 'Slotted Sport Rotors + 4-Piston Calipers',
        summary: 'Fade-resistant street braking (+6 Brakes, -8 lbs)',
        price: 1550,
        brakesDelta: 6,
        weightDeltaLbs: -8,
      },
      {
        tier: 'carbon_ceramic_race',
        label: 'Carbon-Ceramic 6-Piston Race',
        summary: 'Massive rotors & zero-fade stopping power (+11 Brakes, -24 lbs)',
        price: 4200,
        brakesDelta: 11,
        weightDeltaLbs: -24,
      },
    ],
  },
  {
    key: 'chassis',
    group: 'platform',
    title: 'Chassis & Roll Cage',
    options: [
      { tier: 'stock', label: 'OEM Unibody', summary: 'Factory anti-roll bars', price: 0 },
      {
        tier: 'street_swaybars',
        label: 'Adjustable Anti-Roll Bars',
        summary: 'Flatter cornering attitude (+4 Handling)',
        price: 950,
        handlingDelta: 4,
      },
      {
        tier: 'race_rollcage_chassis',
        label: 'FIA Welded Roll Cage',
        summary: 'Visible cabin cage + rigid motorsport chassis (+7 Handling, +55 lbs)',
        price: 3300,
        handlingDelta: 7,
        offRoadDelta: 4,
        weightDeltaLbs: 55,
      },
    ],
  },
  {
    key: 'weight',
    group: 'platform',
    title: 'Weight Reduction',
    options: [
      { tier: 'stock', label: 'Full Interior Trim', summary: 'Factory curb weight', price: 0 },
      {
        tier: 'street_strip',
        label: 'Street Weight Strip (-6%)',
        summary: 'Lightweight battery, seats & sound deadening (+2 Handling)',
        price: 1800,
        handlingDelta: 2,
        brakesDelta: 2,
      },
      {
        tier: 'full_carbon_race',
        label: 'Carbon Panels & Race Tub (-12%)',
        summary: 'Dry carbon doors, hood & stripped cabin (+5 Handling, +3 Brakes)',
        price: 5600,
        handlingDelta: 5,
        brakesDelta: 3,
      },
    ],
  },
  {
    key: 'frontAero',
    group: 'aero',
    title: 'Front Bumper & Splitter',
    options: [
      { tier: 'stock', label: 'Factory Front Fascia', summary: 'Stock front bumper', price: 0 },
      {
        tier: 'street_lip',
        label: 'Carbon Front Chin Lip',
        summary: 'Subtle street front aero lip (+3 Downforce)',
        price: 750,
        downforceDelta: 3,
        handlingDelta: 1,
      },
      {
        tier: 'forza_race_splitter',
        label: 'Forza Splitter + Dive Canards',
        summary: 'Track splitter with struts & corner canards (+8 Downforce)',
        price: 2100,
        downforceDelta: 8,
        handlingDelta: 4,
      },
    ],
  },
  {
    key: 'rearAero',
    group: 'aero',
    title: 'Rear Wing & Spoiler',
    options: [
      { tier: 'stock', label: 'Factory Trim Wing', summary: 'Stock rear spoiler/wing setup', price: 0 },
      {
        tier: 'remove_wing',
        label: 'Wing Delete (Clean Deck)',
        summary: 'Removes rear wing for slick top-speed drag reduction',
        price: 250,
        downforceDelta: -5,
        handlingDelta: -2,
        weightDeltaLbs: -14,
      },
      {
        tier: 'ducktail_lip',
        label: 'Carbon Ducktail Spoiler',
        summary: 'Flush molded rear deck spoiler (+3 Downforce)',
        price: 850,
        downforceDelta: 3,
        handlingDelta: 1,
      },
      {
        tier: 'street_wing',
        label: 'Street Motorsport Wing',
        summary: 'Mid-rise pedestal wing (+5 Downforce)',
        price: 1450,
        downforceDelta: 5,
        handlingDelta: 3,
      },
      {
        tier: 'forza_gt_wing',
        label: 'Forza Carbon GT Wing',
        summary: 'High-downforce swan-neck airfoil + endplates (+11 Downforce)',
        price: 2900,
        downforceDelta: 11,
        handlingDelta: 5,
      },
    ],
  },
  {
    key: 'bodyKit',
    group: 'aero',
    title: 'Body Kit & Fenders',
    options: [
      { tier: 'stock', label: 'Factory Fenders', summary: 'Standard bodywork width', price: 0 },
      {
        tier: 'fender_flares',
        label: 'Riveted Over-Fender Flares',
        summary: 'Muscular fender arches + stance width (+2 Handling)',
        price: 1650,
        handlingDelta: 2,
        offRoadDelta: 3,
        weightDeltaLbs: 14,
      },
      {
        tier: 'widebody_kit',
        label: 'Full GT Widebody Kit',
        summary: 'Boxed wide fenders + deep side aero skirts (+4 Handling, +5 Downforce)',
        price: 4400,
        handlingDelta: 4,
        downforceDelta: 5,
        weightDeltaLbs: 28,
      },
    ],
  },
];

export type FactoryInductionType =
  | 'ev'
  | 'quad_turbo'
  | 'twin_turbo'
  | 'single_turbo'
  | 'supercharged'
  | 'na';

export type FactoryTransmissionType =
  | 'direct_drive'
  | 'hybrid_integrated'
  | 'hypercar_bespoke'
  | 'factory_dct'
  | 'heavy_4x4_auto'
  | 'classic_incompatible'
  | 'manual_or_classic_auto';

export interface CarModCapabilities {
  inductionType: FactoryInductionType;
  inductionBadge: string;
  factoryTransmissionType: FactoryTransmissionType;
  transmissionBadge: string;
  isCarbonHypercar: boolean;
  isRotary: boolean;
  isReliant: boolean;
  isHeavyOffroad: boolean;
  isRallyPlatform: boolean;
  allowedByCategory: Record<PartCategoryKey, string[]>;
  lockReasonByCategory: Partial<Record<PartCategoryKey, string>>;
  optionLockReasons: Record<string, string>; // key: `${category}:${tier}`
  rideHeightRange: [number, number];
  camberRange: [number, number];
  diffLockRange: [number, number];
  allowDiffLockTuning: boolean;
  allowFinalDriveTuning: boolean;
  allowAeroTuning: boolean;
  tuningLockNotes: {
    rideHeight: string;
    camber: string;
    diffLock: string;
    aero: string;
  };
}

const CARBON_HYPERCAR_IDS = new Set<string>([
  'mcmurtry_speirling',
  'rimac_nevera',
  'koenigsegg_regera',
  'koenigsegg_agera_rs',
  'koenigsegg_jesko',
  'bugatti_chiron_pur_sport',
  'bugatti_chiron_super_sport',
  'mclaren_p1',
  'ferrari_laferrari',
  'pagani_huayra',
]);

const EXTREME_PORTAL_4X4_IDS = new Set<string>([
  'gmc_hummer_ev_pickup',
  'mercedes_g63_4x4',
  'ford_f150_raptor_r',
  'ram_1500_trx',
  'ford_bronco_raptor',
  'ford_ranger_raptor',
  'rivian_r1t_quad',
  'rivian_r1s_quad',
]);

const RALLY_CAPABLE_IDS = new Set<string>([
  'subaru_wrx',
  'mitsubishi_evo_ix',
]);

const SINGLE_TURBO_CAR_IDS = new Set<string>([
  'ford_maverick_tremor',
  'toyota_tacoma_trd_pro',
  'toyota_land_cruiser',
  'fiat_500_abarth',
  'mini_cooper',
  'vw_golf',
  'subaru_wrx',
  'mitsubishi_evo_ix',
]);

export function detectFactoryInduction(
  car: StreetCarSpec,
  trim?: StreetCarTrimSpec
): { type: FactoryInductionType; badge: string } {
  if (isElectricStreetCar(car.id)) {
    return { type: 'ev', badge: 'Factory EV Drive' };
  }
  const activeTrim = trim || car.trims[0];
  const trimId = (activeTrim?.id || '').toLowerCase();
  const trimName = (activeTrim?.name || '').toLowerCase();
  const layout = (activeTrim?.engineLayout || car.engineLayout || '').toLowerCase();

  if (layout.includes('quad-turbo') || car.id.startsWith('bugatti_chiron')) {
    return { type: 'quad_turbo', badge: 'Factory Quad-Turbo W16' };
  }

  if (trimId === 'huayra_r' || trimId === 'porsche_911_gt3_rs' || trimId === 'silvia_spec_s') {
    return { type: 'na', badge: 'Factory Naturally Aspirated' };
  }
  if (trimId === 'supra_mk4_szr' || trimId === 'civic_lx' || trimId === 'miata_nd_club') {
    return { type: 'na', badge: 'Factory Naturally Aspirated' };
  }
  if (trimId === 'beetle_classic_1600i' || trimId === 'beetle_rsi_vr6') {
    return { type: 'na', badge: 'Factory Naturally Aspirated' };
  }
  if (
    trimId === 'raptor_r_v8' ||
    trimId === 'miata_track_sc' ||
    trimId === 'wrangler_392_final' ||
    trimId === 'silverado_zr2_bison_sc' ||
    trimId === 'cuda_hellephant_restomod' ||
    trimId === 'defender_110_v8' ||
    layout.includes('supercharged') ||
    layout.includes('blower') ||
    trimName.includes('hellcat') ||
    trimName.includes('demon') ||
    trimName.includes('zl1') ||
    trimName.includes('gt500')
  ) {
    return { type: 'supercharged', badge: 'Factory Supercharged' };
  }

  if (
    layout.includes('twin-turbo') ||
    layout.includes('twin turbo') ||
    layout.includes('biturbo') ||
    trimId === 'raptor_35_v6' ||
    trimId === 'defender_octa' ||
    trimId === 'nsx_nc1_type_s' ||
    trimId === 'corvette_zr1' ||
    trimId === 'corvette_zr1x' ||
    trimId === 'supra_mk5_grmn' ||
    trimId === 'supra_mk4_rz'
  ) {
    return { type: 'twin_turbo', badge: 'Factory Twin-Turbo' };
  }

  if (
    layout.includes('turbo') ||
    SINGLE_TURBO_CAR_IDS.has(car.id) ||
    trimId === 'robin_turbo_shuttle' ||
    trimId === 'miata_mazdaspeed_turbo' ||
    trimId === 'supra_mk4_trd_3000gt' ||
    trimId === 'civic_si' ||
    trimId === 'civic_type_r' ||
    trimId === 'beetle_turbo_rline'
  ) {
    return { type: 'single_turbo', badge: 'Factory Turbocharged' };
  }

  return { type: 'na', badge: 'Factory Naturally Aspirated' };
}

export function detectFactoryTransmission(
  car: StreetCarSpec,
  trim?: StreetCarTrimSpec
): { type: FactoryTransmissionType; badge: string } {
  if (isDirectDriveStreetCar(car.id)) {
    return {
      type: 'direct_drive',
      badge: car.id === 'koenigsegg_regera' ? 'Koenigsegg Direct Drive' : 'EV Single-Speed Drive',
    };
  }
  const activeTrim = trim || car.trims[0];
  const trimId = (activeTrim?.id || '').toLowerCase();
  const layout = (activeTrim?.engineLayout || car.engineLayout || '').toLowerCase();

  // Hybrid transaxles where electric motors live inside/coupled to the gearbox — swaps cannot function
  const isHybridTransaxle =
    car.id === 'mclaren_p1' ||
    car.id === 'ferrari_laferrari' ||
    trimId === 'corvette_zr1x' ||
    trimId === 'nsx_nc1_type_s' ||
    trimId === 'urus_se_hybrid' ||
    trimId === 'cayenne_turbo_ehyb' ||
    trimId === 'tacoma_trd_pro_trim' ||
    car.id === 'toyota_land_cruiser' ||
    layout.includes('hy-kers') ||
    layout.includes('sh-awd') ||
    layout.includes('e-awd') ||
    layout.includes('i-force max');
  if (isHybridTransaxle) {
    return {
      type: 'hybrid_integrated',
      badge: 'Integrated Hybrid e-Motor Transaxle',
    };
  }

  // Bespoke hypercar gearboxes (Bugatti 7-spd Ricardo DCT, Jesko 9-spd LST, Agera 7-spd CIMA, Huayra Xtrac)
  if (CARBON_HYPERCAR_IDS.has(car.id)) {
    return {
      type: 'hypercar_bespoke',
      badge:
        car.id === 'koenigsegg_jesko'
          ? '9-Speed Light Speed Transmission (LST)'
          : 'Bespoke Hypercar Motorsport DCT/Xtrac',
    };
  }

  // Vintage / Microcar layouts physically incompatible with modern DCT or Sequential Dogbox
  if (
    car.id === 'reliant_robin' ||
    trimId === 'beetle_classic_1600i' ||
    trimId === 'cuda_340' ||
    trimId === 'cuda_426_hemi'
  ) {
    return {
      type: 'classic_incompatible',
      badge:
        car.id === 'reliant_robin'
          ? '4-Speed Microcar Gearbox'
          : trimId === 'beetle_classic_1600i'
          ? '4-Speed Air-Cooled Transaxle'
          : '4-Speed Vintage Mechanical Gearbox',
    };
  }

  // Heavy body-on-frame 4x4 trucks & SUVs (transfer case + high torque rating)
  const isTruckOrSuv =
    car.bodyStyle === 'pickup_truck' ||
    car.bodyStyle === 'offroad_suv' ||
    car.bodyStyle === 'armored_suv';
  if (isTruckOrSuv) {
    return {
      type: 'heavy_4x4_auto',
      badge: 'Heavy-Duty 8/10-Speed 4x4 Auto',
    };
  }

  // Cars equipped from factory with fast Dual-Clutch (PDK / Tremec DCT / LDF / DSG / ZF8 quick-shift)
  const isFactoryDct =
    car.id === 'chevy_corvette' ||
    car.id === 'porsche_911' ||
    car.id === 'nissan_gtr_r35' ||
    car.id === 'lamborghini_huracan' ||
    trimId === 'mustang_shelby_gt500' ||
    trimId === 'bmw_m3_comp_xdrive' ||
    trimId === 'bmw_m4_csl' ||
    trimId === 'supra_mk5_30' ||
    trimId === 'supra_mk5_a91cf' ||
    trimId === 'supra_mk5_grmn' ||
    car.id === 'vw_golf' ||
    trimId === 'mini_jcw_gp' ||
    trimId === 'beetle_turbo_rline' ||
    layout.includes('dct');
  if (isFactoryDct) {
    return {
      type: 'factory_dct',
      badge:
        car.id === 'porsche_911'
          ? 'Factory Porsche PDK Dual-Clutch'
          : car.id === 'chevy_corvette'
          ? 'Factory Tremec 8-Speed DCT'
          : car.id === 'nissan_gtr_r35'
          ? 'Factory BorgWarner 6-Speed DCT'
          : 'Factory Dual-Clutch / Quick-Shift Auto',
    };
  }

  return {
    type: 'manual_or_classic_auto',
    badge:
      car.id === 'lamborghini_aventador'
        ? 'Factory 7-Speed ISR Single-Clutch'
        : 'Factory Manual / Traditional Auto',
  };
}

export function getCarModCapabilities(
  car: StreetCarSpec,
  trim?: StreetCarTrimSpec,
  installedParts?: Partial<CarModParts>
): CarModCapabilities {
  const activeTrim = trim || car.trims[0];
  const isEv = isElectricStreetCar(car.id);
  const isDirectDrive = isDirectDriveStreetCar(car.id);
  const isCarbonHypercar = CARBON_HYPERCAR_IDS.has(car.id);
  const isRotary = car.id === 'mazda_rx7_fd';
  const isReliant = car.modelArchetype === 'reliant_robin';
  const isTruckOrSuv =
    car.bodyStyle === 'pickup_truck' ||
    car.bodyStyle === 'offroad_suv' ||
    car.bodyStyle === 'armored_suv';
  const isExtremeOffroad = EXTREME_PORTAL_4X4_IDS.has(car.id);
  const isRallyPlatform = RALLY_CAPABLE_IDS.has(car.id) || (car.id === 'vw_golf' && activeTrim?.id !== 'golf_gti');
  const isSportSuv =
    car.id === 'lamborghini_urus_performante' ||
    car.id === 'porsche_cayenne_turbo_gt' ||
    car.id === 'cadillac_escalade' ||
    car.id === 'cadillac_escalade_v';
  const { type: inductionType, badge: inductionBadge } = detectFactoryInduction(car, activeTrim);
  const { type: factoryTransmissionType, badge: transmissionBadge } = detectFactoryTransmission(car, activeTrim);

  const allowedByCategory = {} as Record<PartCategoryKey, string[]>;
  const lockReasonByCategory: Partial<Record<PartCategoryKey, string>> = {};
  const optionLockReasons: Record<string, string> = {};

  const lockOpt = (cat: PartCategoryKey, tier: string, reason: string) => {
    optionLockReasons[`${cat}:${tier}`] = reason;
  };

  // 1. Forced Induction
  if (isEv) {
    if (car.id === 'mcmurtry_speirling') {
      allowedByCategory.forcedInduction = ['stock', 'dual_inverter_tune'];
      lockOpt('forcedInduction', 'tri_motor_race_pack', 'Bespoke Dual-Motor Fan Prototype');
    } else {
      allowedByCategory.forcedInduction = ['stock', 'dual_inverter_tune', 'tri_motor_race_pack'];
    }
  } else if (isCarbonHypercar) {
    allowedByCategory.forcedInduction = ['stock'];
    lockReasonByCategory.forcedInduction =
      inductionType === 'quad_turbo'
        ? 'Factory Quad-Turbo W16 — Induction Locked'
        : inductionType === 'twin_turbo'
        ? 'Factory Twin-Turbo Hypercar — Induction Locked'
        : 'Bespoke Hypercar Powertrain — Induction Locked';
    lockOpt('forcedInduction', 'single_turbo', lockReasonByCategory.forcedInduction);
    lockOpt('forcedInduction', 'centrifugal_sc', lockReasonByCategory.forcedInduction);
    lockOpt('forcedInduction', 'twin_turbo', lockReasonByCategory.forcedInduction);
    lockOpt('forcedInduction', 'roots_supercharger', lockReasonByCategory.forcedInduction);
  } else if (inductionType === 'quad_turbo') {
    allowedByCategory.forcedInduction = ['stock'];
    lockReasonByCategory.forcedInduction = 'Factory Quad-Turbo Equipped';
  } else if (inductionType === 'twin_turbo') {
    const classicJdmTt =
      car.id === 'toyota_supra_mk4' ||
      car.id === 'nissan_gtr_r34' ||
      car.id === 'nissan_gtr_r34_ztune' ||
      car.id === 'mazda_rx7_fd';
    if (classicJdmTt) {
      allowedByCategory.forcedInduction = ['stock', 'single_turbo'];
      lockOpt('forcedInduction', 'twin_turbo', 'Already Factory Twin-Turbo');
      lockOpt('forcedInduction', 'centrifugal_sc', 'Incompatible w/ Twin-Turbo I6/Rotary');
      lockOpt('forcedInduction', 'roots_supercharger', 'Incompatible w/ Twin-Turbo I6/Rotary');
    } else {
      allowedByCategory.forcedInduction = ['stock'];
      lockReasonByCategory.forcedInduction = 'Factory Twin-Turbo Equipped — Already Boosted';
      lockOpt('forcedInduction', 'single_turbo', 'Factory Twin-Turbo Equipped');
      lockOpt('forcedInduction', 'centrifugal_sc', 'Factory Twin-Turbo Equipped');
      lockOpt('forcedInduction', 'twin_turbo', 'Already Factory Twin-Turbo');
      lockOpt('forcedInduction', 'roots_supercharger', 'Factory Twin-Turbo Equipped');
    }
  } else if (inductionType === 'supercharged') {
    allowedByCategory.forcedInduction = ['stock'];
    lockReasonByCategory.forcedInduction = 'Factory Supercharged — Blower Equipped';
    lockOpt('forcedInduction', 'single_turbo', 'Factory Supercharged Equipped');
    lockOpt('forcedInduction', 'centrifugal_sc', 'Already Factory Supercharged');
    lockOpt('forcedInduction', 'twin_turbo', 'Factory Supercharged Equipped');
    lockOpt('forcedInduction', 'roots_supercharger', 'Already Factory Supercharged');
  } else if (inductionType === 'single_turbo') {
    const canUpgradeToTwins =
      car.id === 'toyota_supra_mk5' ||
      car.id === 'toyota_supra_mk4' ||
      car.id === 'nissan_silvia_s15';
    if (canUpgradeToTwins) {
      allowedByCategory.forcedInduction = ['stock', 'twin_turbo'];
      lockOpt('forcedInduction', 'single_turbo', 'Already Factory Turbocharged');
      lockOpt('forcedInduction', 'centrifugal_sc', 'Already Factory Turbocharged');
      lockOpt('forcedInduction', 'roots_supercharger', 'Turbo Inline Layout — No Roots Blower');
    } else {
      allowedByCategory.forcedInduction = ['stock'];
      lockReasonByCategory.forcedInduction = 'Factory Turbocharged Engine — Induction Locked';
      lockOpt('forcedInduction', 'single_turbo', 'Already Factory Turbocharged');
      lockOpt('forcedInduction', 'centrifugal_sc', 'Already Factory Turbocharged');
      lockOpt('forcedInduction', 'twin_turbo', 'Compact Turbo Engine — No Twin Conversion');
      lockOpt('forcedInduction', 'roots_supercharger', 'Compact Turbo Engine — No V8 Blower');
    }
  } else if (isReliant) {
    allowedByCategory.forcedInduction = ['stock', 'single_turbo'];
    lockOpt('forcedInduction', 'centrifugal_sc', '848cc Microcar — Single Turbo Only');
    lockOpt('forcedInduction', 'twin_turbo', '848cc Microcar — Too Small for Twin-Turbo');
    lockOpt('forcedInduction', 'roots_supercharger', '848cc Microcar — No Supercharger Fitment');
  } else {
    const small4CylNa =
      car.id === 'mazda_miata' ||
      car.id === 'honda_civic' ||
      car.id === 'vw_beetle' ||
      car.id === 'nissan_silvia_s15' ||
      car.id === 'toyota_camry';
    if (small4CylNa && activeTrim?.id !== 'camry_xse_v6' && activeTrim?.id !== 'camry_trd_v6') {
      allowedByCategory.forcedInduction = ['stock', 'single_turbo', 'centrifugal_sc'];
      lockOpt('forcedInduction', 'twin_turbo', 'Inline-4 Block — Single Turbo / Centrifugal SC Only');
      lockOpt('forcedInduction', 'roots_supercharger', 'Compact I4 Bay — No Heavy Roots Blower');
    } else if (
      car.id === 'honda_nsx' ||
      car.id === 'porsche_911' ||
      car.id === 'lamborghini_huracan' ||
      car.id === 'lamborghini_aventador'
    ) {
      allowedByCategory.forcedInduction = ['stock', 'twin_turbo', 'centrifugal_sc'];
      lockOpt('forcedInduction', 'single_turbo', 'Exotic V6/V10/V12/F6 — Twin-Turbo or Centrifugal SC');
      lockOpt('forcedInduction', 'roots_supercharger', 'Mid/Rear Exotic Packaging — No Roots Blower');
    } else {
      allowedByCategory.forcedInduction = ['stock', 'single_turbo', 'centrifugal_sc', 'roots_supercharger', 'twin_turbo'];
    }
  }

  // 2. ECU Tune & Cooling
  if (isEv) {
    allowedByCategory.ecuTune = isCarbonHypercar
      ? ['stock', 'ev_track_map']
      : ['stock', 'ev_track_map', 'ev_silicon_carbide'];
    if (isCarbonHypercar) {
      lockOpt('ecuTune', 'ev_silicon_carbide', 'Factory Sealed Hypercar BMS');
    }
    allowedByCategory.cooling = ['stock', 'aluminum_radiator'];
    lockOpt('cooling', 'dry_sump_intercooler', 'EV Drive — No Engine Oil Dry-Sump');
  } else {
    allowedByCategory.ecuTune = isCarbonHypercar
      ? ['stock', 'stage1_93oct']
      : isReliant
      ? ['stock', 'stage1_93oct']
      : ['stock', 'stage1_93oct', 'e85_flex_fuel', 'standalone_ecu'];
    if (isCarbonHypercar || isReliant) {
      lockOpt('ecuTune', 'e85_flex_fuel', 'Factory Fuel Rail / Calibration Locked');
      lockOpt('ecuTune', 'standalone_ecu', 'Factory OEM Harness Retained');
    }
    allowedByCategory.cooling = isReliant
      ? ['stock', 'aluminum_radiator']
      : ['stock', 'aluminum_radiator', 'dry_sump_intercooler'];
    if (isReliant) {
      lockOpt('cooling', 'dry_sump_intercooler', '848cc Microcar — No Dry-Sump Fitment');
    }
  }

  // 3. Engine Internals / Intake / Exhaust / Cams
  if (isEv) {
    allowedByCategory.intake = [];
    allowedByCategory.exhaust = [];
    allowedByCategory.cams = [];
    allowedByCategory.engineBlock = [];
    lockReasonByCategory.intake = 'Electric Vehicle (No Intake)';
    lockReasonByCategory.exhaust = 'Electric Vehicle (Zero Emissions)';
    lockReasonByCategory.cams = 'Electric Vehicle (No Valvetrain)';
    lockReasonByCategory.engineBlock = 'Electric Vehicle (Motor Drive)';
  } else {
    allowedByCategory.intake = ['stock', 'sport_cold_air', 'race_carbon_plenum'];
    allowedByCategory.exhaust = isReliant
      ? ['stock', 'valved_sport_exhaust', 'sport_titanium']
      : ['stock', 'valved_sport_exhaust', 'sport_titanium', 'race_straight_pipe'];
    if (isReliant) {
      lockOpt('exhaust', 'race_straight_pipe', '848cc Microcar — No Race Header Kit');
    }

    if (isRotary) {
      allowedByCategory.cams = [];
      lockReasonByCategory.cams = 'Wankel Rotary Engine — No Camshafts or Valves';
    } else if (isCarbonHypercar) {
      allowedByCategory.cams = ['stock'];
      lockReasonByCategory.cams = 'Bespoke Factory Valvetrain — Locked';
      lockOpt('cams', 'street_cam', 'Sealed Hypercar Valvetrain');
      lockOpt('cams', 'race_high_rev_cam', 'Sealed Hypercar Valvetrain');
    } else {
      allowedByCategory.cams = ['stock', 'street_cam', 'race_high_rev_cam'];
    }

    if (isCarbonHypercar) {
      allowedByCategory.engineBlock = ['stock'];
      lockReasonByCategory.engineBlock = 'Bespoke Hypercar Shortblock — Sealed Factory Spec';
      lockOpt('engineBlock', 'forged_internals', 'Sealed Carbon Hypercar Engine');
      lockOpt('engineBlock', 'stroker_race_block', 'Sealed Carbon Hypercar Engine');
    } else if (isReliant) {
      allowedByCategory.engineBlock = ['stock', 'forged_internals'];
      lockOpt('engineBlock', 'stroker_race_block', '848cc Alloy Micro-Block Limit');
    } else {
      allowedByCategory.engineBlock = ['stock', 'forged_internals', 'stroker_race_block'];
    }
  }

  // 4. Transmission (Realistic Compatibility & Stock-vs-Swap Truth)
  const factoryDt = activeTrim?.drivetrain || car.drivetrain;
  if (factoryTransmissionType === 'direct_drive') {
    allowedByCategory.transmission = [];
    lockReasonByCategory.transmission =
      car.id === 'koenigsegg_regera'
        ? 'Koenigsegg Direct Drive (Single Gear — Cannot Swap)'
        : 'Electric Single-Speed Direct Drive';
  } else if (factoryTransmissionType === 'hybrid_integrated') {
    allowedByCategory.transmission = ['stock'];
    lockReasonByCategory.transmission = 'Integrated Hybrid e-Motor Transaxle — Car Cannot Function w/ Transmission Swap';
    lockOpt('transmission', 'sport_6speed', 'Breaks Hybrid Drive Integration');
    lockOpt('transmission', 'race_7speed_sequential', 'Breaks Hybrid Drive Integration');
    lockOpt('transmission', 'dct_7speed', 'Breaks Hybrid Drive Integration');
    lockOpt('transmission', 'dct_clutch_flash', 'Integrated Hybrid Transaxle');
    lockOpt('transmission', 'hd_auto_build', 'Integrated Hybrid Transaxle');
  } else if (factoryTransmissionType === 'hypercar_bespoke') {
    allowedByCategory.transmission = ['stock'];
    lockReasonByCategory.transmission = `${transmissionBadge} — Already Faster & Stronger Than Aftermarket Swaps`;
    lockOpt('transmission', 'sport_6speed', 'Downgrade vs Factory Hypercar Gearbox');
    lockOpt('transmission', 'race_7speed_sequential', 'Downgrade vs Factory Hypercar Gearbox');
    lockOpt('transmission', 'dct_7speed', 'Already Equipped w/ Peak Motorsport DCT/LST');
  } else if (factoryTransmissionType === 'heavy_4x4_auto') {
    allowedByCategory.transmission = ['stock', 'hd_auto_build'];
    lockOpt('transmission', 'sport_6speed', 'Incompatible w/ 4x4 Transfer Case & Curb Weight');
    lockOpt('transmission', 'race_7speed_sequential', 'Cannot Function w/ 4x4 Transfer Case & Towing Torque');
    lockOpt('transmission', 'dct_7speed', 'Incompatible w/ 4x4 Transfer Case & Low-Range Gearbox');
    lockOpt('transmission', 'dct_clutch_flash', 'Torque-Converter 4x4 Transmission (Not DCT)');
  } else if (factoryTransmissionType === 'classic_incompatible') {
    allowedByCategory.transmission = ['stock', 'sport_6speed'];
    lockOpt('transmission', 'race_7speed_sequential', 'Classic/Microcar Bellhousing Cannot Support Sequential');
    lockOpt('transmission', 'dct_7speed', 'No TCU / CAN-Bus — Car Cannot Function w/ DCT Swap');
    lockOpt('transmission', 'dct_clutch_flash', 'Not a Factory DCT');
    lockOpt('transmission', 'hd_auto_build', 'Manual / Transaxle Vehicle');
  } else if (factoryTransmissionType === 'factory_dct') {
    // Factory DCT is already faster than a manual (sport_6speed locked!) and faster shifting than a dogbox!
    const isAwdFactoryDct = factoryDt === 'AWD';
    allowedByCategory.transmission = isAwdFactoryDct
      ? ['stock', 'dct_clutch_flash']
      : ['stock', 'dct_clutch_flash', 'race_7speed_sequential'];
    lockOpt('transmission', 'sport_6speed', 'Downgrade vs Factory DCT (Slower Shift Speed)');
    lockOpt('transmission', 'dct_7speed', 'Already Equipped w/ Factory Dual-Clutch');
    lockOpt('transmission', 'hd_auto_build', 'Dual-Clutch Vehicle (Not Torque Converter)');
    if (isAwdFactoryDct) {
      lockOpt('transmission', 'race_7speed_sequential', 'AWD DCT Transaxle — Sequential Swap Cannot Function');
    }
  } else {
    // Manual or classic automatic / ISR single-clutch
    const isTransverseFwd = factoryDt === 'FWD';
    const isAwdManual = factoryDt === 'AWD';
    if (isTransverseFwd) {
      allowedByCategory.transmission = ['stock', 'sport_6speed', 'race_7speed_sequential'];
      lockOpt('transmission', 'dct_7speed', 'Transverse FWD Packaging — Longitudinal DCT Incompatible');
    } else if (isAwdManual && (car.id === 'subaru_wrx' || car.id === 'mitsubishi_evo_ix' || car.id === 'nissan_gtr_r34' || car.id === 'nissan_gtr_r34_ztune' || car.id === 'vw_beetle')) {
      allowedByCategory.transmission = ['stock', 'sport_6speed', 'race_7speed_sequential'];
      lockOpt('transmission', 'dct_7speed', 'Classic AWD Transfer Housing — No Aftermarket DCT Fitment');
    } else {
      allowedByCategory.transmission = ['stock', 'sport_6speed', 'race_7speed_sequential', 'dct_7speed'];
    }
    lockOpt('transmission', 'dct_clutch_flash', 'Requires Factory DCT');
    lockOpt('transmission', 'hd_auto_build', 'Passenger Car Gearbox');
  }

  // 5. Differential & Axles
  if (isReliant) {
    allowedByCategory.differential = ['stock'];
    lockReasonByCategory.differential = '3-Wheeler Narrow Rear Axle — Locked';
  } else if (isCarbonHypercar) {
    allowedByCategory.differential = ['stock', 'carbon_2way_lsd'];
    lockOpt('differential', 'helical_lsd', 'Already Exceeds Street Helical Diff');
  } else {
    allowedByCategory.differential = ['stock', 'helical_lsd', 'carbon_2way_lsd'];
  }

  // 6. Drivetrain Swap
  const isMidHybridOrExoticFixed =
    isCarbonHypercar ||
    car.id === 'honda_nsx' ||
    trimIdCheck(activeTrim?.id, ['corvette_zr1x', 'porsche_911_turbo_s', 'porsche_911_gt3_rs']);
  if (isReliant) {
    allowedByCategory.drivetrainSwap = ['stock'];
    lockReasonByCategory.drivetrainSwap = '3-Wheel Rear-Axle Layout — Cannot Swap';
  } else if (isMidHybridOrExoticFixed) {
    allowedByCategory.drivetrainSwap = ['stock'];
    lockReasonByCategory.drivetrainSwap = 'Bespoke Exotic / Hybrid Transaxle — Drivetrain Locked';
  } else if (factoryDt === 'RWD') {
    allowedByCategory.drivetrainSwap = ['stock', 'awd'];
    lockOpt('drivetrainSwap', 'rwd', 'Already Rear-Wheel Drive');
  } else if (factoryDt === 'AWD') {
    if (
      car.id === 'rivian_r1t_quad' ||
      car.id === 'rivian_r1s_quad' ||
      car.id === 'gmc_hummer_ev_pickup' ||
      isTruckOrSuv
    ) {
      allowedByCategory.drivetrainSwap = ['stock'];
      lockReasonByCategory.drivetrainSwap = 'Dedicated 4x4 / Multi-Motor AWD — Locked';
    } else {
      allowedByCategory.drivetrainSwap = ['stock', 'rwd'];
      lockOpt('drivetrainSwap', 'awd', 'Already All-Wheel Drive');
    }
  } else {
    // FWD
    allowedByCategory.drivetrainSwap = ['stock', 'rwd', 'awd'];
  }

  // 7. Tires
  if (isReliant) {
    allowedByCategory.tires = ['stock', 'street_sport'];
    lockOpt('tires', 'endurance_200tw', '3-Wheeler Micro Tire Width Limit');
    lockOpt('tires', 'semi_slick_track', '3-Wheeler Micro Tire Width Limit');
    lockOpt('tires', 'drag_radial', '3-Wheeler Micro Tire Width Limit');
    lockOpt('tires', 'mud_terrain_offroad', 'Not Available for Microcar');
  } else if (isCarbonHypercar) {
    allowedByCategory.tires = ['stock', 'street_sport', 'endurance_200tw', 'semi_slick_track'];
    lockOpt('tires', 'drag_radial', 'Carbon Hypercar — Track Compound Only');
    lockOpt('tires', 'mud_terrain_offroad', 'Carbon Hypercar — No Off-Road Knobbies');
  } else if (isTruckOrSuv) {
    allowedByCategory.tires = isSportSuv
      ? ['stock', 'street_sport', 'endurance_200tw', 'semi_slick_track', 'drag_radial', 'mud_terrain_offroad']
      : ['stock', 'street_sport', 'drag_radial', 'mud_terrain_offroad'];
    if (!isSportSuv) {
      lockOpt('tires', 'endurance_200tw', 'Heavy 4x4 Truck Tire Sidewall Spec');
      lockOpt('tires', 'semi_slick_track', 'Heavy 4x4 Truck Tire Sidewall Spec');
    }
  } else if (isRallyPlatform) {
    allowedByCategory.tires = [
      'stock',
      'street_sport',
      'endurance_200tw',
      'semi_slick_track',
      'drag_radial',
      'mud_terrain_offroad',
    ];
  } else {
    allowedByCategory.tires = ['stock', 'street_sport', 'endurance_200tw', 'semi_slick_track', 'drag_radial'];
    lockOpt('tires', 'mud_terrain_offroad', 'Low-Clearance Street Chassis — No Mud Knobbies');
  }

  // 8. Suspension
  if (isCarbonHypercar) {
    allowedByCategory.suspension = ['stock'];
    lockReasonByCategory.suspension = 'Active Carbon Pushrod Suspension — Locked';
    lockOpt('suspension', 'lowering_springs', 'Active Factory Pushrod Suspension');
    lockOpt('suspension', 'race_coilovers', 'Active Factory Pushrod Suspension');
    lockOpt('suspension', 'baja_offroad_lift', 'Carbon Hypercar — No Lift Kit');
  } else if (isReliant) {
    allowedByCategory.suspension = ['stock', 'lowering_springs'];
    lockOpt('suspension', 'race_coilovers', '3-Wheeler Leaf/Beam Limit');
    lockOpt('suspension', 'baja_offroad_lift', 'Cannot Lift 3-Wheeler');
  } else if (isExtremeOffroad) {
    allowedByCategory.suspension = ['stock', 'baja_offroad_lift'];
    lockOpt('suspension', 'lowering_springs', 'Portal/Baja 4x4 Chassis — Cannot Slam');
    lockOpt('suspension', 'race_coilovers', 'Portal/Baja 4x4 Chassis — Long-Travel Only');
  } else if (isTruckOrSuv) {
    allowedByCategory.suspension = isSportSuv
      ? ['stock', 'lowering_springs', 'race_coilovers', 'baja_offroad_lift']
      : ['stock', 'lowering_springs', 'baja_offroad_lift'];
    if (!isSportSuv) {
      lockOpt('suspension', 'race_coilovers', 'Body-on-Frame Truck — Lowering/Baja Only');
    }
  } else if (isRallyPlatform) {
    allowedByCategory.suspension = ['stock', 'lowering_springs', 'race_coilovers', 'baja_offroad_lift'];
  } else {
    allowedByCategory.suspension = ['stock', 'lowering_springs', 'race_coilovers'];
    lockOpt('suspension', 'baja_offroad_lift', 'Street Chassis — No Baja Lift');
  }

  // 9. Brakes, Chassis, Weight
  if (isReliant) {
    allowedByCategory.brakes = ['stock', 'track_pads_lines', 'slotted_sport'];
    lockOpt('brakes', 'carbon_ceramic_race', 'Too Large for 10"/12" Wheels');
    allowedByCategory.chassis = ['stock', 'street_swaybars'];
    lockOpt('chassis', 'race_rollcage_chassis', 'Fiberglass 3-Wheeler Shell');
    allowedByCategory.weight = ['stock', 'street_strip'];
    lockOpt('weight', 'full_carbon_race', 'Already 990 lbs Curb Weight');
  } else if (isCarbonHypercar) {
    allowedByCategory.brakes = ['stock', 'carbon_ceramic_race'];
    lockOpt('brakes', 'track_pads_lines', 'Already Exceeds Street Pads');
    lockOpt('brakes', 'slotted_sport', 'Already Exceeds Sport Rotors');
    allowedByCategory.chassis = ['stock'];
    lockReasonByCategory.chassis = 'Factory Carbon Monocoque Tub';
    allowedByCategory.weight = ['stock'];
    lockReasonByCategory.weight = 'Dry-Carbon Hypercar Construction';
  } else {
    allowedByCategory.brakes = ['stock', 'track_pads_lines', 'slotted_sport', 'carbon_ceramic_race'];
    allowedByCategory.chassis = ['stock', 'street_swaybars', 'race_rollcage_chassis'];
    allowedByCategory.weight = ['stock', 'street_strip', 'full_carbon_race'];
  }

  // 10. Aero & Bodykit
  if (isReliant || isCarbonHypercar) {
    const reason = isReliant ? 'Reliant Robin Classic Shell' : 'Factory Carbon Active Aero — Locked';
    allowedByCategory.frontAero = ['stock'];
    allowedByCategory.rearAero = ['stock'];
    allowedByCategory.bodyKit = ['stock'];
    lockReasonByCategory.frontAero = reason;
    lockReasonByCategory.rearAero = reason;
    lockReasonByCategory.bodyKit = reason;
  } else if (isTruckOrSuv) {
    allowedByCategory.frontAero = isSportSuv
      ? ['stock', 'street_lip', 'forza_race_splitter']
      : ['stock', 'street_lip'];
    if (!isSportSuv) {
      lockOpt('frontAero', 'forza_race_splitter', 'Off-Road Approach Angle Clearance');
    }
    allowedByCategory.rearAero = isSportSuv
      ? ['stock', 'remove_wing', 'ducktail_lip', 'street_wing']
      : ['stock', 'remove_wing'];
    if (!isSportSuv) {
      lockOpt('rearAero', 'ducktail_lip', 'Truck Bed / SUV Tailgate Incompatible');
      lockOpt('rearAero', 'street_wing', 'Truck Bed / SUV Tailgate Incompatible');
      lockOpt('rearAero', 'forza_gt_wing', 'No GT Track Wing on 4x4 Truck');
    } else {
      lockOpt('rearAero', 'forza_gt_wing', 'SUV Roofline Spoiler Limit');
    }
    allowedByCategory.bodyKit = ['stock', 'fender_flares', 'widebody_kit'];
  } else {
    allowedByCategory.frontAero = ['stock', 'street_lip', 'forza_race_splitter'];
    allowedByCategory.rearAero = ['stock', 'remove_wing', 'ducktail_lip', 'street_wing', 'forza_gt_wing'];
    allowedByCategory.bodyKit = ['stock', 'fender_flares', 'widebody_kit'];
  }

  const suspTier = installedParts?.suspension || 'stock';
  const chassisTier = installedParts?.chassis || 'stock';
  const diffTier = installedParts?.differential || 'stock';
  const hasAftermarketAero =
    (installedParts?.frontAero !== undefined && installedParts.frontAero !== 'stock') ||
    (installedParts?.rearAero !== undefined &&
      installedParts.rearAero !== 'stock' &&
      installedParts.rearAero !== 'remove_wing') ||
    installedParts?.bodyKit === 'widebody_kit';

  let rideHeightRange: [number, number];
  let rideHeightNote: string;
  if (isCarbonHypercar) {
    rideHeightRange = [-0.6, 0.3];
    rideHeightNote = 'Active pushrod hydraulic range (-0.6" to +0.3")';
  } else if (isReliant) {
    rideHeightRange = suspTier === 'lowering_springs' ? [-1.0, 0.4] : [-0.3, 0.3];
    rideHeightNote = suspTier === 'stock' ? 'Install Lowering Springs to drop ride height' : 'Spring perch limits';
  } else if (isExtremeOffroad) {
    rideHeightRange = suspTier === 'baja_offroad_lift' ? [0.2, 3.5] : [-0.4, 1.0];
    rideHeightNote =
      suspTier === 'baja_offroad_lift'
        ? 'Baja long-travel coil lift (+0.2" to +3.5")'
        : 'Install Baja Lift Kit for +3.5" travel';
  } else if (isTruckOrSuv) {
    if (suspTier === 'baja_offroad_lift') {
      rideHeightRange = [0.2, 3.5];
      rideHeightNote = 'Long-travel lift active';
    } else if (suspTier === 'race_coilovers') {
      rideHeightRange = [-2.0, 0.8];
      rideHeightNote = 'Sport SUV coilover range';
    } else if (suspTier === 'lowering_springs') {
      rideHeightRange = [-1.4, 0.2];
      rideHeightNote = 'Lowering springs installed';
    } else {
      rideHeightRange = [-0.4, 0.5];
      rideHeightNote = 'OEM shocks: install Springs or Baja Lift for full range';
    }
  } else if (isRallyPlatform) {
    if (suspTier === 'baja_offroad_lift') {
      rideHeightRange = [0.0, 2.8];
      rideHeightNote = 'Gravel rally lift active';
    } else if (suspTier === 'race_coilovers') {
      rideHeightRange = [-2.3, 1.0];
      rideHeightNote = 'Full rally tarmac/gravel coilover range';
    } else if (suspTier === 'lowering_springs') {
      rideHeightRange = [-1.4, 0.2];
      rideHeightNote = 'Install Coilovers or Lift for wider adjustment';
    } else {
      rideHeightRange = [-0.4, 0.4];
      rideHeightNote = 'OEM struts: install Coilovers or Lift Kit';
    }
  } else {
    if (suspTier === 'race_coilovers') {
      rideHeightRange = [-2.5, 1.0];
      rideHeightNote = 'Threaded coilover perches unlocked (-2.5" to +1.0")';
    } else if (suspTier === 'lowering_springs') {
      rideHeightRange = [-1.4, 0.2];
      rideHeightNote = 'Lowering springs (-1.4" max — Coilovers unlock -2.5")';
    } else {
      rideHeightRange = [-0.3, 0.3];
      rideHeightNote = 'OEM dampers locked to ±0.3" — install Springs or Coilovers';
    }
  }

  let camberRange: [number, number];
  let camberNote: string;
  if (suspTier === 'race_coilovers' || chassisTier === 'race_rollcage_chassis' || isCarbonHypercar) {
    camberRange = [-8.0, 0.0];
    camberNote = 'Camber plates unlocked (-8.0° stance to 0.0° drag)';
  } else if (suspTier === 'lowering_springs' || chassisTier === 'street_swaybars') {
    camberRange = [-3.2, 0.0];
    camberNote = 'Street slot limit (-3.2° max — Coilovers unlock -8.0°)';
  } else {
    camberRange = [-1.5, 0.0];
    camberNote = 'OEM strut mounts (-1.5° max — Coilovers unlock full camber)';
  }

  let diffLockRange: [number, number];
  let allowDiffLockTuning = true;
  let diffLockNote: string;
  if (diffTier === 'carbon_2way_lsd') {
    diffLockRange = [25, 100];
    diffLockNote = '2-Way clutch ramp unlocked (25% grip to 100% drift lock)';
  } else if (diffTier === 'helical_lsd') {
    diffLockRange = [30, 75];
    diffLockNote = '1.5-Way Helical LSD bias (30%–75% — 2-Way unlocks 100%)';
  } else if (isCarbonHypercar) {
    diffLockRange = [35, 70];
    diffLockNote = 'Factory e-Diff map (35%–70%)';
  } else {
    diffLockRange = [40, 50];
    allowDiffLockTuning = false;
    diffLockNote = 'Factory open/OEM diff — install LSD to tune lockup %';
  }

  const hasFactoryTrackAero =
    isCarbonHypercar ||
    trimIdCheck(activeTrim?.id, [
      'porsche_911_gt3_rs',
      'corvette_zr1',
      'corvette_zr1x',
      'mustang_gtd',
      'viper_acr',
      'civic_type_r',
      'bmw_m4_csl',
      'supra_mk5_grmn',
    ]);
  const allowAeroTuning = !isReliant && (hasAftermarketAero || hasFactoryTrackAero);
  const aeroNote = allowAeroTuning
    ? 'Adjustable splitter / wing angle active'
    : 'Fixed OEM aero — install Front Lip, Wing, or Widebody';

  return {
    inductionType,
    inductionBadge,
    factoryTransmissionType,
    transmissionBadge,
    isCarbonHypercar,
    isRotary,
    isReliant,
    isHeavyOffroad: isTruckOrSuv,
    isRallyPlatform,
    allowedByCategory,
    lockReasonByCategory,
    optionLockReasons,
    rideHeightRange,
    camberRange,
    diffLockRange,
    allowDiffLockTuning,
    allowFinalDriveTuning: !isDirectDrive,
    allowAeroTuning,
    tuningLockNotes: {
      rideHeight: rideHeightNote,
      camber: camberNote,
      diffLock: diffLockNote,
      aero: aeroNote,
    },
  };
}

function trimIdCheck(trimId: string | undefined, targets: string[]): boolean {
  return Boolean(trimId && targets.includes(trimId));
}

export function getCategoryOptionsForCar(
  meta: PartCategoryMeta,
  car: StreetCarSpec,
  trim?: StreetCarTrimSpec
): PartTierSpec[] {
  const caps = getCarModCapabilities(car, trim);
  const allowed = caps.allowedByCategory[meta.key];
  if (!allowed || allowed.length === 0) return [];
  return meta.options.filter((o) => allowed.includes(o.tier));
}

export const COSMETIC_PRICES = {
  paintSwatch: 650,
  rimColor: 500,
  caliperColor: 400,
  underglow: 1100,
  rimStyle: {
    stock: 0,
    te37_6spoke: 2400,
    bbs_mesh: 2600,
    deep_dish_5spoke: 2200,
    turbofan_aero: 3200,
  } as Record<RimStyleType, number>,
  paintFinish: {
    gloss: 0,
    metallic: 850,
    matte: 1100,
    chrome: 2400,
    carbon: 3200,
  } as Record<PaintFinishType, number>,
  windowTint: {
    clear: 0,
    smoke: 450,
    limo: 750,
  } as Record<WindowTintType, number>,
  exhaustTip: {
    stock: 0,
    chrome: 350,
    titanium_burnt: 750,
    black_carbon: 850,
  } as Record<ExhaustTipType, number>,
};

export interface CosmeticCostEval {
  cosmeticKey: string | null;
  price: number;
  label: string;
  isOwnedOrFree: boolean;
  isAlreadyEquipped: boolean;
}

export function evaluateAppearancePatchCost(
  car: StreetCarSpec,
  modCfg: CarModConfig,
  currentBodyColorHex: string,
  patch: Partial<CarModAppearance> & { bodyColorHex?: string }
): CosmeticCostEval {
  const owned = modCfg.ownedCosmeticIds || [];

  if (typeof patch.bodyColorHex === 'string' && patch.bodyColorHex) {
    const normHex = patch.bodyColorHex.toLowerCase();
    const isFactory = normHex === car.defaultColor.toLowerCase();
    const isAlreadyEquipped = currentBodyColorHex.toLowerCase() === normHex;
    const key = `bodyColor:${normHex}`;
    const isOwnedOrFree = isFactory || owned.includes(key);
    return {
      cosmeticKey: isFactory ? null : key,
      price: isOwnedOrFree ? 0 : COSMETIC_PRICES.paintSwatch,
      label: isFactory ? 'Factory Paint' : `Custom Respray (${patch.bodyColorHex.toUpperCase()})`,
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.paintFinish !== undefined) {
    const val = patch.paintFinish;
    const isAlreadyEquipped = modCfg.appearance.paintFinish === val;
    const key = `paintFinish:${val}`;
    const basePrice = COSMETIC_PRICES.paintFinish[val] ?? 0;
    const isOwnedOrFree = basePrice <= 0 || owned.includes(key);
    return {
      cosmeticKey: basePrice <= 0 ? null : key,
      price: isOwnedOrFree ? 0 : basePrice,
      label: `${val.charAt(0).toUpperCase() + val.slice(1)} Finish`,
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.rimStyle !== undefined) {
    const val = patch.rimStyle;
    const isAlreadyEquipped = modCfg.appearance.rimStyle === val;
    const key = `rimStyle:${val}`;
    const basePrice = COSMETIC_PRICES.rimStyle[val] ?? 0;
    const isOwnedOrFree = basePrice <= 0 || owned.includes(key);
    return {
      cosmeticKey: basePrice <= 0 ? null : key,
      price: isOwnedOrFree ? 0 : basePrice,
      label: val === 'stock' ? 'Factory Wheels' : `${val.replace(/_/g, ' ')} Wheels`,
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.rimColorHex !== undefined) {
    const val = patch.rimColorHex.toLowerCase();
    const isAlreadyEquipped = (modCfg.appearance.rimColorHex || '').toLowerCase() === val;
    const isFree = !val;
    const key = `rimColor:${val}`;
    const isOwnedOrFree = isFree || owned.includes(key);
    return {
      cosmeticKey: isFree ? null : key,
      price: isOwnedOrFree ? 0 : COSMETIC_PRICES.rimColor,
      label: isFree ? 'OEM Alloy Rim Finish' : 'Custom Rim Finish',
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.caliperHex !== undefined) {
    const val = patch.caliperHex.toLowerCase();
    const isAlreadyEquipped = (modCfg.appearance.caliperHex || '').toLowerCase() === val;
    const isFree = !val;
    const key = `caliper:${val}`;
    const isOwnedOrFree = isFree || owned.includes(key);
    return {
      cosmeticKey: isFree ? null : key,
      price: isOwnedOrFree ? 0 : COSMETIC_PRICES.caliperColor,
      label: isFree ? 'OEM Brake Calipers' : 'Painted Brake Calipers',
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.windowTint !== undefined) {
    const val = patch.windowTint;
    const isAlreadyEquipped = modCfg.appearance.windowTint === val;
    const key = `windowTint:${val}`;
    const basePrice = COSMETIC_PRICES.windowTint[val] ?? 0;
    const isOwnedOrFree = basePrice <= 0 || owned.includes(key);
    return {
      cosmeticKey: basePrice <= 0 ? null : key,
      price: isOwnedOrFree ? 0 : basePrice,
      label: `${val.charAt(0).toUpperCase() + val.slice(1)} Window Tint`,
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.exhaustTip !== undefined) {
    const val = patch.exhaustTip;
    const isAlreadyEquipped = modCfg.appearance.exhaustTip === val;
    const key = `exhaustTip:${val}`;
    const basePrice = COSMETIC_PRICES.exhaustTip[val] ?? 0;
    const isOwnedOrFree = basePrice <= 0 || owned.includes(key);
    return {
      cosmeticKey: basePrice <= 0 ? null : key,
      price: isOwnedOrFree ? 0 : basePrice,
      label: val === 'stock' ? 'Factory Exhaust Tips' : `${val.replace(/_/g, ' ')} Tips`,
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  if (patch.underglowHex !== undefined) {
    const val = patch.underglowHex ? patch.underglowHex.toLowerCase() : null;
    const cur = modCfg.appearance.underglowHex ? modCfg.appearance.underglowHex.toLowerCase() : null;
    const isAlreadyEquipped = cur === val;
    const isFree = !val;
    const key = val ? `underglow:${val}` : '';
    const isOwnedOrFree = isFree || owned.includes(key);
    return {
      cosmeticKey: isFree ? null : key,
      price: isOwnedOrFree ? 0 : COSMETIC_PRICES.underglow,
      label: isFree ? 'Remove Underglow' : 'Neon Underglow Kit',
      isOwnedOrFree,
      isAlreadyEquipped,
    };
  }
  return {
    cosmeticKey: null,
    price: 0,
    label: 'Appearance Update',
    isOwnedOrFree: true,
    isAlreadyEquipped: true,
  };
}

export function getEstimatedCurbWeightLbs(car: StreetCarSpec): number {
  switch (car.id) {
    case 'reliant_robin':
      return 990;
    case 'mazda_miata':
      return 2345;
    case 'mcmurtry_speirling':
      return 2200;
    case 'lotus_emira':
    case 'mazda_rx7_fd':
      return 2840;
    case 'nissan_silvia_s15':
    case 'mini_cooper':
    case 'fiat_500_abarth':
    case 'vw_beetle':
      return 2760;
    case 'honda_civic':
    case 'vw_golf':
    case 'subaru_wrx':
    case 'mitsubishi_evo_ix':
      return 3180;
    case 'koenigsegg_jesko':
    case 'koenigsegg_agera_rs':
    case 'pagani_huayra':
    case 'mclaren_p1':
    case 'ferrari_laferrari':
      return 3120;
    case 'koenigsegg_regera':
    case 'lamborghini_huracan':
    case 'lamborghini_aventador':
    case 'porsche_911':
    case 'chevy_corvette':
    case 'dodge_viper':
      return 3380;
    case 'rimac_nevera':
    case 'bugatti_chiron_pur_sport':
    case 'bugatti_chiron_super_sport':
      return 4420;
    case 'gmc_hummer_ev_pickup':
      return 9063;
    case 'rivian_r1t_quad':
    case 'rivian_r1s_quad':
      return 6850;
    default:
      if (car.bodyStyle === 'pickup_truck') return 5650;
      if (car.bodyStyle === 'armored_suv') return 6050;
      if (car.bodyStyle === 'offroad_suv') return 4950;
      if (car.bodyStyle === 'muscle_v8') return 4180;
      if (car.bodyStyle === 'tuner_coupe') return 3360;
      return 3550;
  }
}

export function classifyForzaPi(pi: number): ForzaPiClass {
  if (pi >= 999) return 'X';
  if (pi >= 901) return 'S2';
  if (pi >= 801) return 'S1';
  if (pi >= 701) return 'A';
  if (pi >= 601) return 'B';
  if (pi >= 501) return 'C';
  return 'D';
}

export function getPiClassBadgeStyle(piClass: ForzaPiClass): { bg: string; text: string } {
  switch (piClass) {
    case 'X':
      return { bg: 'bg-emerald-400', text: 'text-black' };
    case 'S2':
      return { bg: 'bg-sky-500', text: 'text-white' };
    case 'S1':
      return { bg: 'bg-purple-500', text: 'text-white' };
    case 'A':
      return { bg: 'bg-rose-500', text: 'text-white' };
    case 'B':
      return { bg: 'bg-orange-500', text: 'text-black' };
    case 'C':
      return { bg: 'bg-amber-400', text: 'text-black' };
    default:
      return { bg: 'bg-zinc-300', text: 'text-black' };
  }
}

function calcPiScore(hp: number, weightLbs: number, zeroToSixty: number, topSpeedKmh: number, handling: number, brakes: number): number {
  const pwr = hp / Math.max(0.9, weightLbs / 2204);
  const speedPart = (topSpeedKmh - 140) * 0.85;
  const accelPart = (7.8 - Math.min(7.8, zeroToSixty)) * 44;
  const pwrPart = Math.pow(Math.max(40, pwr), 0.52) * 8.2;
  const chassisPart = (handling - 60) * 3.1 + (brakes - 60) * 1.6;
  return Math.max(180, Math.min(999, Math.round(180 + speedPart + accelPart + pwrPart + chassisPart)));
}

export function computeModdedCarStats(
  car: StreetCarSpec,
  trim: StreetCarTrimSpec,
  baseClearanceIn: number,
  baseOffRoadScore: number,
  mod?: CarModConfig | null
): ModdedCarTelemetry {
  const safeMod = mod ? normalizeCarModConfig(mod) : createDefaultCarModConfig();
  const parts = safeMod.parts;
  const tuning = safeMod.tuning;
  const isSingleSpeed = isDirectDriveStreetCar(car.id);

  const baseHp = trim.horsepower;
  const baseWeightLbs = getEstimatedCurbWeightLbs(car);
  const baseZeroToSixty = trim.zeroToSixtySec;
  const baseTopSpeedKmh = trim.topSpeedKmh;
  const baseHandling = trim.handlingScore;
  const baseBrakes = trim.brakesScore;
  const baseAccelScore = trim.accelerationScore;
  const baseDownforce = car.id === 'mcmurtry_speirling' ? 128 : Math.max(76, baseHandling);
  const basePi = calcPiScore(baseHp, baseWeightLbs, baseZeroToSixty, baseTopSpeedKmh, baseHandling, baseBrakes);
  const basePiClass = classifyForzaPi(basePi);

  const findOpt = (catKey: PartCategoryKey, tier: string): PartTierSpec | undefined => {
    const cat = MOD_PART_CATEGORIES.find((c) => c.key === catKey);
    return cat?.options.find((o) => o.tier === tier);
  };

  const caps = getCarModCapabilities(car, trim, parts);
  const effectiveParts: CarModParts = { ...parts };
  for (const k of Object.keys(effectiveParts) as PartCategoryKey[]) {
    const allowed = caps.allowedByCategory[k] || [];
    if (!allowed.includes(effectiveParts[k])) {
      (effectiveParts as unknown as Record<string, string>)[k] = 'stock';
    }
  }
  const clampedRideHeight = Math.max(
    caps.rideHeightRange[0],
    Math.min(caps.rideHeightRange[1], tuning.rideHeightOffsetIn)
  );
  const clampedCamber = Math.max(
    caps.camberRange[0],
    Math.min(caps.camberRange[1], tuning.camberDeg)
  );
  const clampedDiffLock = caps.allowDiffLockTuning
    ? Math.max(caps.diffLockRange[0], Math.min(caps.diffLockRange[1], tuning.diffLockPct))
    : Math.round((caps.diffLockRange[0] + caps.diffLockRange[1]) * 0.5);
  const effectiveTuning: CarModTuning = {
    ...tuning,
    rideHeightOffsetIn: clampedRideHeight,
    camberDeg: clampedCamber,
    diffLockPct: clampedDiffLock,
  };

  let rawHpMult = 1.0;
  let hpFlat = 0;
  let weightDelta = 0;
  let redlineBonusRpm = 0;
  let handlingDelta = 0;
  let brakesDelta = 0;
  let downforceDelta = 0;
  let offRoadDelta = 0;
  let gripDelta = 0;
  let clearanceDeltaIn = 0;

  const activeKeys = Object.keys(effectiveParts) as PartCategoryKey[];
  const alreadyHighBoost =
    caps.inductionType === 'twin_turbo' ||
    caps.inductionType === 'single_turbo' ||
    caps.inductionType === 'supercharged' ||
    caps.inductionType === 'quad_turbo';
  const isEvCar = caps.inductionType === 'ev';

  for (const k of activeKeys) {
    if (isSingleSpeed && k === 'transmission') continue;
    const tierVal = effectiveParts[k];
    const spec = findOpt(k, tierVal);
    if (!spec || spec.tier === 'stock') continue;

    if (k === 'forcedInduction') {
      const multGain = (spec.hpMult ?? 1) - 1;
      rawHpMult *= 1 + multGain * (alreadyHighBoost ? 0.52 : 1.0);
      hpFlat += Math.round((spec.hpFlat ?? 0) * (alreadyHighBoost ? 0.55 : 1.0));
    } else if (k === 'ecuTune' || k === 'intake' || k === 'exhaust' || k === 'cams' || k === 'engineBlock' || k === 'cooling') {
      const multGain = (spec.hpMult ?? 1) - 1;
      const scale = alreadyHighBoost ? 0.8 : 1.0;
      rawHpMult *= 1 + multGain * scale;
      hpFlat += Math.round((spec.hpFlat ?? 0) * scale);
    } else {
      if (spec.hpMult) rawHpMult *= spec.hpMult;
      if (spec.hpFlat) hpFlat += spec.hpFlat;
    }

    weightDelta += spec.weightDeltaLbs ?? 0;
    redlineBonusRpm += spec.redlineBonusRpm ?? 0;
    handlingDelta += spec.handlingDelta ?? 0;
    brakesDelta += spec.brakesDelta ?? 0;
    downforceDelta += spec.downforceDelta ?? 0;
    offRoadDelta += spec.offRoadDelta ?? 0;
    gripDelta += spec.gripDelta ?? 0;
    clearanceDeltaIn += spec.clearanceDeltaIn ?? 0;
  }

  // Realistic diminishing-returns compression so stacked parts don't double/triple HP unrealistically
  const compressedHpMult =
    rawHpMult > 1.5
      ? 1 + (rawHpMult - 1) / (1 + (rawHpMult - 1.5) * 0.52)
      : rawHpMult;

  let weightMult = 1.0;
  if (effectiveParts.weight === 'street_strip') weightMult = 0.94;
  else if (effectiveParts.weight === 'full_carbon_race') weightMult = 0.88;

  const hasAnyNonStockPart = activeKeys.some((k) => effectiveParts[k] !== 'stock');
  const effectiveCraftBonusPct = hasAnyNonStockPart ? Math.max(0, Math.min(5, safeMod.installBonusPct ?? 0)) : 0;
  const craftHpMult = 1 + effectiveCraftBonusPct * 0.008; // up to +4% realistic blueprint balance

  const modWeightLbs = Math.max(820, Math.round(baseWeightLbs * weightMult + weightDelta));
  const preSynergyHp = Math.max(baseHp, Math.round(baseHp * compressedHpMult + hpFlat));
  const rawAftermarketGainHp = Math.max(0, preSynergyHp - baseHp);

  // Mechanical Build Synergy & Supporting-Mod Realism
  const buildAuditNotes: BuildAuditNote[] = [];
  let gainEfficiencyMult = 1.0;
  let uncalibratedAfrPenalty = 1.0;
  let warningCount = 0;

  const hasAftermarketFi = effectiveParts.forcedInduction !== 'stock';
  const hasHighBoostFi =
    effectiveParts.forcedInduction === 'twin_turbo' ||
    effectiveParts.forcedInduction === 'roots_supercharger' ||
    effectiveParts.forcedInduction === 'tri_motor_race_pack';
  const hasStroker = effectiveParts.engineBlock === 'stroker_race_block';
  const hasHeavyPowerAdders = hasAftermarketFi || hasStroker || rawAftermarketGainHp >= Math.max(45, baseHp * 0.22);

  if (hasAftermarketFi || hasStroker) {
    if (effectiveParts.ecuTune === 'stock') {
      gainEfficiencyMult *= 0.64;
      warningCount++;
      buildAuditNotes.push({
        level: 'warn',
        text: isEvCar
          ? 'BMS Current Clamp: Inverter/motor upgrade throttled without Track BMS calibration (-36% gain).'
          : 'Knock & Timing Pull: Forced induction/stroker on OEM ECU — add an ECU Tune (-36% gain).',
      });
    }
    if (effectiveParts.cooling === 'stock') {
      gainEfficiencyMult *= 0.82;
      warningCount++;
      buildAuditNotes.push({
        level: 'warn',
        text: isEvCar
          ? 'Battery Thermal Derate: High discharge heating cells — upgrade Chiller Radiator (-18% gain).'
          : 'Heat Soak Cut: High IAT/oil temps pulling ignition timing — upgrade Cooling (-18% gain).',
      });
    }
  } else if (rawAftermarketGainHp >= Math.max(40, baseHp * 0.18) && effectiveParts.cooling === 'stock') {
    gainEfficiencyMult *= 0.9;
    warningCount++;
    buildAuditNotes.push({
      level: 'warn',
      text: 'Warm Engine Bay: Consider upgrading Cooling to prevent heat-soak on long pulls.',
    });
  }

  if (
    !isEvCar &&
    caps.inductionType === 'na' &&
    (effectiveParts.forcedInduction === 'twin_turbo' || effectiveParts.forcedInduction === 'roots_supercharger') &&
    effectiveParts.engineBlock === 'stock'
  ) {
    gainEfficiencyMult *= 0.85;
    warningCount++;
    buildAuditNotes.push({
      level: 'warn',
      text: 'OEM Shortblock Boost Ceiling: High boost limited on stock rods — install Forged Internals.',
    });
  }

  if (!isEvCar && effectiveParts.ecuTune === 'stock') {
    const breathingCount =
      (effectiveParts.cams === 'race_high_rev_cam' ? 1 : 0) +
      (effectiveParts.exhaust === 'race_straight_pipe' ? 1 : 0) +
      (effectiveParts.intake === 'race_carbon_plenum' ? 1 : 0);
    if (breathingCount >= 2 || effectiveParts.cams === 'race_high_rev_cam') {
      uncalibratedAfrPenalty = 0.965;
      warningCount++;
      buildAuditNotes.push({
        level: 'warn',
        text: 'Uncalibrated Airflow: Aggressive cam/intake/headers need an ECU Flash for clean fuel trims.',
      });
    }
  }

  const adjustedHpAfterSynergy = Math.round(
    (baseHp + rawAftermarketGainHp * gainEfficiencyMult) * uncalibratedAfrPenalty
  );

  const effectiveDrivetrain: 'RWD' | 'FWD' | 'AWD' =
    car.modelArchetype === 'reliant_robin'
      ? trim.drivetrain
      : effectiveParts.drivetrainSwap === 'rwd'
      ? 'RWD'
      : effectiveParts.drivetrainSwap === 'awd'
      ? 'AWD'
      : trim.drivetrain;

  // Check traction mismatch (big power on stock rubber / open diff)
  const powerJumpRatio = adjustedHpAfterSynergy / Math.max(1, baseHp);
  const needsTractionSupport =
    (powerJumpRatio >= 1.24 || (adjustedHpAfterSynergy >= 470 && effectiveDrivetrain !== 'AWD')) &&
    (effectiveParts.tires === 'stock' || (effectiveParts.differential === 'stock' && effectiveDrivetrain !== 'AWD'));
  let wheelspinLaunchPenaltySec = 0;
  if (needsTractionSupport && !caps.isCarbonHypercar) {
    const tireMissing = effectiveParts.tires === 'stock' ? 0.22 : 0;
    const diffMissing = effectiveParts.differential === 'stock' && effectiveDrivetrain !== 'AWD' ? 0.14 : 0;
    wheelspinLaunchPenaltySec = Number((tireMissing + diffMissing + Math.min(0.12, (powerJumpRatio - 1.2) * 0.25)).toFixed(2));
    warningCount++;
    buildAuditNotes.push({
      level: 'warn',
      text: `Launch Wheelspin (+${wheelspinLaunchPenaltySec.toFixed(2)}s 0–60): Power exceeds OEM tires/open diff.`,
    });
  }

  // Check chassis roll scrub with R-compounds on stock suspension/sways
  let chassisRollHandlingPenalty = 0;
  if (
    effectiveParts.tires === 'semi_slick_track' &&
    effectiveParts.suspension === 'stock' &&
    effectiveParts.chassis === 'stock' &&
    !caps.isCarbonHypercar
  ) {
    chassisRollHandlingPenalty = -2;
    warningCount++;
    buildAuditNotes.push({
      level: 'warn',
      text: 'Body Roll Scrub: R-Compound tires flexing on soft stock springs & swaybars (-2 Handling).',
    });
  }

  // Check brake capacity vs power/speed
  let brakeFadePenalty = 0;
  if (
    (powerJumpRatio >= 1.28 || adjustedHpAfterSynergy >= baseHp + 90) &&
    effectiveParts.brakes === 'stock' &&
    !caps.isCarbonHypercar
  ) {
    brakeFadePenalty = -3;
    warningCount++;
    buildAuditNotes.push({
      level: 'warn',
      text: 'Brake Fade Risk: Power outruns OEM calipers & pads — upgrade Brakes (-3 Braking).',
    });
  }

  // Balanced build synergy bonus when heavy power adders are fully supported
  const isFullySupportedPowerBuild =
    hasHeavyPowerAdders &&
    warningCount === 0 &&
    effectiveParts.ecuTune !== 'stock' &&
    effectiveParts.cooling !== 'stock' &&
    effectiveParts.tires !== 'stock' &&
    effectiveParts.brakes !== 'stock';

  if (isFullySupportedPowerBuild) {
    buildAuditNotes.push({
      level: 'good',
      text: 'Matched Blueprint Build: Fueling, cooling, traction & brakes dialed (+2.5% Synergy HP).',
    });
  } else if (hasAnyNonStockPart && warningCount === 0) {
    buildAuditNotes.push({
      level: 'good',
      text: 'Clean Mechanical Balance: No mismatched systems detected.',
    });
  }

  const synergyBonusMult = isFullySupportedPowerBuild ? 1.025 : 1.0;
  const modHp = hasAnyNonStockPart
    ? Math.max(baseHp, Math.round(adjustedHpAfterSynergy * craftHpMult * synergyBonusMult))
    : baseHp;
  const buildSynergyPct = Math.max(25, 100 - warningCount * 16);

  // Compute Tuning slider influences
  const finalDriveDelta = effectiveTuning.finalDriveRatio - 3.55;
  const aeroBiasNorm = caps.allowAeroTuning ? (effectiveTuning.aeroDownforcePct - 50) / 50 : 0;
  const camberAbs = Math.abs(effectiveTuning.camberDeg);
  const camberCornerBonus = camberAbs <= 3.5 ? camberAbs * 0.55 : 1.9 - (camberAbs - 3.5) * 0.35;
  const spacerCornerBonus = (effectiveTuning.trackSpacerMm / 45) * 1.6;
  const brakePressureFactor = effectiveTuning.brakePressurePct / 100;

  // Realistic Transmission Shift & Launch Modeling (DCT > Dogbox > Sport 6-Speed > Stock Manual)
  let transLaunchMult = 1.0;
  let transAccelBonus = 0;
  if (!isSingleSpeed) {
    switch (effectiveParts.transmission) {
      case 'dct_7speed':
        transLaunchMult = 0.935;
        transAccelBonus = 6;
        break;
      case 'dct_clutch_flash':
        transLaunchMult = 0.955;
        transAccelBonus = 4;
        break;
      case 'race_7speed_sequential':
        // On a car that ALREADY had a factory DCT, swapping to a sequential dogbox actually shifts slightly SLOWER!
        if (caps.factoryTransmissionType === 'factory_dct') {
          transLaunchMult = 1.02;
          transAccelBonus = -1;
        } else {
          transLaunchMult = 0.96;
          transAccelBonus = 3;
        }
        break;
      case 'sport_6speed':
        transLaunchMult = 0.975;
        transAccelBonus = 2;
        break;
      case 'hd_auto_build':
        transLaunchMult = 0.95;
        transAccelBonus = 4;
        break;
      default:
        break;
    }
  }

  const pwrRatioImprove = (modHp / modWeightLbs) / (baseHp / baseWeightLbs);
  const awdLaunchMult =
    effectiveDrivetrain === 'AWD' && trim.drivetrain !== 'AWD'
      ? 0.91
      : effectiveDrivetrain === 'RWD' && trim.drivetrain === 'AWD'
      ? 1.08
      : 1.0;
  const tireLaunchMult = Math.max(0.86, 1.0 - gripDelta * 0.42);
  const gearLaunchMult = isSingleSpeed ? 1.0 : 1.0 - finalDriveDelta * 0.055;

  const rawZeroToSixty =
    (baseZeroToSixty / Math.pow(Math.max(0.75, pwrRatioImprove), 0.7)) *
      awdLaunchMult *
      tireLaunchMult *
      gearLaunchMult *
      transLaunchMult +
    wheelspinLaunchPenaltySec;

  const drivetrainTractionFloor =
    effectiveDrivetrain === 'FWD'
      ? 3.3
      : caps.isHeavyOffroad
      ? 2.25
      : effectiveDrivetrain === 'RWD'
      ? 1.85
      : 1.48;
  const tractionFloor = Math.min(baseZeroToSixty, drivetrainTractionFloor);
  const modZeroToSixty = Number(Math.max(tractionFloor, Math.min(18.0, rawZeroToSixty)).toFixed(2));

  // Top Speed scales realistically with cube-root of HP ratio & drag
  const powerVmaxScale = Math.pow(modHp / Math.max(1, baseHp), 0.29);
  const aeroDragSpeedMult =
    1.0 -
    aeroBiasNorm * 0.04 -
    (effectiveParts.rearAero === 'forza_gt_wing'
      ? 0.02
      : effectiveParts.rearAero === 'remove_wing'
      ? -0.022
      : 0);
  const finalDriveVmaxMult = isSingleSpeed ? 1.0 : 1.0 - finalDriveDelta * 0.05;
  const modTopSpeedKmh = Math.max(
    90,
    Math.min(525, Math.round(baseTopSpeedKmh * powerVmaxScale * aeroDragSpeedMult * finalDriveVmaxMult))
  );

  // Realistic Handling Ceiling per Vehicle Class
  const rideLowBonus =
    effectiveTuning.rideHeightOffsetIn < 0
      ? Math.min(2.8, Math.abs(effectiveTuning.rideHeightOffsetIn) * 1.1)
      : -Math.min(4.5, effectiveTuning.rideHeightOffsetIn * 1.25);

  const handlingClassMax = caps.isReliant
    ? 78
    : caps.isHeavyOffroad
    ? 96
    : car.bodyStyle === 'muscle_v8'
    ? 109
    : caps.isCarbonHypercar
    ? 126
    : 117;

  const modHandling = Math.max(
    50,
    Math.min(
      handlingClassMax,
      Math.round(
        baseHandling +
          handlingDelta +
          chassisRollHandlingPenalty +
          (hasAnyNonStockPart && effectiveCraftBonusPct >= 3 ? 1 : 0) +
          aeroBiasNorm * 3.5 +
          camberCornerBonus +
          spacerCornerBonus +
          rideLowBonus +
          (effectiveTuning.diffLockPct > 78 ? -(effectiveTuning.diffLockPct - 78) * 0.08 : 0)
      )
    )
  );

  const brakesClassMax = caps.isHeavyOffroad ? 105 : caps.isCarbonHypercar ? 124 : 118;
  const modBrakes = Math.max(
    55,
    Math.min(brakesClassMax, Math.round(baseBrakes + brakesDelta + brakeFadePenalty + (brakePressureFactor - 1.0) * 10))
  );

  const modDownforce = Math.max(
    64,
    Math.min(134, Math.round(baseDownforce + downforceDelta + aeroBiasNorm * 8))
  );

  const modAccelScore = Math.max(
    55,
    Math.min(
      130,
      Math.round(
        baseAccelScore +
          (baseZeroToSixty - modZeroToSixty) * 11.5 +
          transAccelBonus
      )
    )
  );

  const modClearanceIn = Number(
    Math.max(2.2, Math.min(16.5, baseClearanceIn + clearanceDeltaIn + effectiveTuning.rideHeightOffsetIn)).toFixed(1)
  );

  const clearanceOffRoadAdj = Math.round((modClearanceIn - baseClearanceIn) * 3.0);
  const modOffRoadScore = Math.max(
    10,
    Math.min(100, Math.round(baseOffRoadScore + offRoadDelta + clearanceOffRoadAdj))
  );

  const pi = calcPiScore(modHp, modWeightLbs, modZeroToSixty, modTopSpeedKmh, modHandling, modBrakes);
  const piClass = classifyForzaPi(pi);

  // Sound / Audio modifiers based on installed mods
  let turboGainOverride: number | undefined;
  let superchargerGainOverride: number | undefined;
  let electricWhineBoost = 0;
  let inductionLabel = caps.inductionBadge;

  if (effectiveParts.forcedInduction === 'single_turbo') {
    turboGainOverride = 0.28;
    superchargerGainOverride = 0.0;
    inductionLabel = 'Single Ball-Bearing Turbo';
  } else if (effectiveParts.forcedInduction === 'twin_turbo') {
    turboGainOverride = 0.36;
    superchargerGainOverride = 0.0;
    inductionLabel = 'Twin-Turbo Sequential';
  } else if (effectiveParts.forcedInduction === 'centrifugal_sc') {
    superchargerGainOverride = 0.22;
    turboGainOverride = 0.08;
    inductionLabel = 'Centrifugal Supercharger';
  } else if (effectiveParts.forcedInduction === 'roots_supercharger') {
    superchargerGainOverride = 0.30;
    turboGainOverride = 0.0;
    inductionLabel = 'Twin-Screw Supercharger';
  } else if (effectiveParts.forcedInduction === 'dual_inverter_tune') {
    electricWhineBoost = 0.09;
    inductionLabel = '800V SiC Inverter';
  } else if (effectiveParts.forcedInduction === 'tri_motor_race_pack') {
    electricWhineBoost = 0.16;
    inductionLabel = 'High-Discharge Tri-Motor Pack';
  }

  const distortionBoost =
    effectiveParts.exhaust === 'race_straight_pipe'
      ? 7
      : effectiveParts.exhaust === 'sport_titanium'
      ? 3.5
      : effectiveParts.exhaust === 'valved_sport_exhaust'
      ? 1.8
      : 0;
  const cutoffRedlineBoost =
    (effectiveParts.exhaust === 'race_straight_pipe'
      ? 1400
      : effectiveParts.exhaust === 'sport_titanium'
      ? 700
      : effectiveParts.exhaust === 'valved_sport_exhaust'
      ? 350
      : 0) +
    (effectiveParts.intake === 'race_carbon_plenum' ? 600 : effectiveParts.intake === 'sport_cold_air' ? 280 : 0);
  const screamGainBoost =
    (effectiveParts.exhaust === 'race_straight_pipe'
      ? 0.11
      : effectiveParts.exhaust === 'sport_titanium'
      ? 0.05
      : 0) +
    (effectiveParts.cams === 'race_high_rev_cam' ? 0.08 : effectiveParts.cams === 'street_cam' ? 0.04 : 0);
  const subHarmonicBoost =
    effectiveParts.engineBlock === 'stroker_race_block'
      ? 0.1
      : effectiveParts.engineBlock === 'forged_internals'
      ? 0.05
      : 0;

  return {
    baseHp,
    modHp,
    baseWeightLbs,
    modWeightLbs,
    baseZeroToSixty,
    modZeroToSixty,
    baseTopSpeedKmh,
    modTopSpeedKmh,
    baseHandling,
    modHandling,
    baseBrakes,
    modBrakes,
    baseDownforce,
    modDownforce,
    baseAccelScore,
    modAccelScore,
    baseOffRoadScore,
    modOffRoadScore,
    baseClearanceIn,
    modClearanceIn,
    drivetrain: effectiveDrivetrain,
    pi,
    piClass,
    basePi,
    basePiClass,
    tireCompoundGripMult: Math.max(0.88, 1.0 + gripDelta - (wheelspinLaunchPenaltySec > 0 ? 0.04 : 0)),
    diffLockPct: effectiveTuning.diffLockPct,
    aeroDownforcePct: effectiveTuning.aeroDownforcePct,
    finalDriveRatio: effectiveTuning.finalDriveRatio,
    brakePressurePct: effectiveTuning.brakePressurePct,
    camberDeg: effectiveTuning.camberDeg,
    trackSpacerMm: effectiveTuning.trackSpacerMm,
    installBonusPct: effectiveCraftBonusPct,
    buildSynergyPct,
    buildAuditNotes,
    audio: {
      turboGainOverride,
      superchargerGainOverride,
      electricWhineBoost,
      distortionBoost,
      cutoffRedlineBoost,
      screamGainBoost,
      subHarmonicBoost,
      redlineBonusRpm,
      inductionLabel,
    },
  };
}

export const MOD_PAINT_PALETTE = [
  '#ef4444',
  '#dc2626',
  '#f97316',
  '#facc15',
  '#84cc16',
  '#10b981',
  '#06b6d4',
  '#38bdf8',
  '#2563eb',
  '#6366f1',
  '#a855f7',
  '#ec4899',
  '#f8fafc',
  '#94a3b8',
  '#334155',
  '#0f172a',
] as const;

export const MOD_RIM_COLORS = [
  { label: 'OEM Alloy', hex: '' },
  { label: 'Chrome Silver', hex: '#e2e8f0' },
  { label: 'Satin Black', hex: '#18181b' },
  { label: 'Championship Gold', hex: '#fbbf24' },
  { label: 'Volk Bronze', hex: '#b45309' },
  { label: 'Gunmetal', hex: '#64748b' },
  { label: 'Pearl White', hex: '#f8fafc' },
  { label: 'Anodized Red', hex: '#ef4444' },
  { label: 'Hyper Blue', hex: '#38bdf8' },
] as const;

export const MOD_CALIPER_COLORS = [
  { label: 'OEM Spec', hex: '' },
  { label: 'Brembo Red', hex: '#ef4444' },
  { label: 'PCCB Yellow', hex: '#facc15' },
  { label: 'Acid Green', hex: '#84cc16' },
  { label: 'ZR1 Blue', hex: '#38bdf8' },
  { label: 'Orange', hex: '#f97316' },
  { label: 'Magenta', hex: '#ec4899' },
  { label: 'Silver', hex: '#e2e8f0' },
] as const;

export const MOD_UNDERGLOW_COLORS = [
  { label: 'None', hex: null },
  { label: 'Cyan Ice', hex: '#22d3ee' },
  { label: 'Electric Blue', hex: '#3b82f6' },
  { label: 'Neon Purple', hex: '#a855f7' },
  { label: 'Crimson Red', hex: '#ef4444' },
  { label: 'Lime Green', hex: '#22c55e' },
  { label: 'Gold Amber', hex: '#f59e0b' },
  { label: 'Hot Pink', hex: '#ec4899' },
] as const;
