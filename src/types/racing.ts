export type TireCompound = 'SOFT' | 'MEDIUM' | 'HARD';

export interface Driver {
  id: string;
  name: string;
  shortName: string; // e.g., 'VER', 'HAM', 'LEC', 'YOU'
  number: number;
  country: string;
  countryCode: string;
  teamId: string;
  rating: number; // Uncapped (can exceed 100)
  aggression: number; // 0.1 - 1.0
  color: string;
  contractExpiring?: boolean;
  willingToJoinCustomTeam?: boolean;
  salaryPerRaceDemand?: number;
  obedienceRating?: number; // 0 - 100: How faithfully the driver executes team orders (block / yield)
}

export interface TeamCarProfile {
  topSpeedRating: number; // Uncapped (can exceed 100)
  handlingRating: number; // Uncapped (can exceed 100)
  aeroDownforce: number; // Uncapped (can exceed 100)
  acceleration: number; // Uncapped (can exceed 100)
  brakesRating?: number; // Uncapped (can exceed 100)
  strengths: string[];
  weaknesses: string[];
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  engine: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  performanceTier: number; // 1 (Top) - 4 (Backmarker)
  drivers: [string, string]; // Driver IDs
  reputationRequired: number; // 0 - 100%
  baseSalary: number; // USD per race
  carProfile?: TeamCarProfile;
}

export interface EngineOption {
  id: string;
  name: string;
  supplier: string;
  purchaseCost: number; // USD
  costPerRace: number; // USD
  topSpeedKmh: number;
  powerRating: number; // Uncapped (can exceed 100)
  reliabilityRating: number;
  isWorksCustom?: boolean;
  description: string;
}

export interface AeroStaffOption {
  id: string;
  title: string;
  name: string;
  hiringFee: number;
  salaryPerRace: number;
  downforceBonus: number; // 0.05 to 0.28
  handlingBonus: number;
  dragReduction: number; // 0.05 to 0.20
  description: string;
}

export interface ChassisEngineerOption {
  id: string;
  title: string;
  name: string;
  hiringFee: number;
  salaryPerRace: number;
  handlingBonus: number; // 5 to 25
  mechanicalGripBonus: number;
  description: string;
}

export interface BrakeEngineerOption {
  id: string;
  title: string;
  name: string;
  hiringFee: number;
  salaryPerRace: number;
  brakesBonus: number; // 5 to 25
  heatResistance: number;
  description: string;
}

export interface EngineEngineerOption {
  id: string;
  title: string;
  name: string;
  hiringFee: number;
  salaryPerRace: number;
  successBonus: number; // % bonus to build success
  failureReduction: number; // % reduction in building worse engine
  powerGainBonus: number; // extra power rating when successful
  description: string;
}

export interface EngineScientistOption {
  id: string;
  title: string;
  name: string;
  hiringFee: number;
  salaryPerRace: number;
  successBonus: number; // % bonus to build success
  failureReduction: number; // % reduction in building worse engine
  powerCeilingBonus: number; // unlocks higher max power
  description: string;
}

export interface EngineDynoResult {
  outcome: 'breakthrough' | 'upgrade' | 'neutral' | 'downgrade';
  prevPower: number;
  newPower: number;
  powerDelta: number;
  message: string;
  timestamp: number;
}

export interface SponsorOption {
  id: string;
  name: string;
  tier: 'Major' | 'Premium' | 'Title';
  basePayPerRace: number;
  winBonus: number;
  podiumBonus: number;
  pointsBonus: number;
  requiredReputation: number;
  description: string;
}

export interface TrackPoint {
  x: number;
  y: number;
  z: number;
  width?: number;
  curbLeft?: boolean;
  curbRight?: boolean;
}

export interface CircuitInfo {
  id: string;
  name: string;
  location: string;
  country: string;
  countryCode: string;
  lengthKm: number;
  turns: number;
  lapRecord: string;
  recordHolder: string;
  description: string;
  skyColor: number;
  fogColor: number;
  ambientLight: number;
  timeOfDay: 'day' | 'sunset' | 'twilight';
  trackPoints: TrackPoint[];
}

export interface CustomTeamConfig {
  id: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  engine: string;
  engineId?: string;
  enginePower?: number;
  engineTopSpeed?: number;
  isWorksEngine?: boolean;
  engineCostPerRace?: number;
  teammateDriverId: string;
  teammateSalaryPerRace?: number;
  teammateBaselineSalaryPerRace?: number;
  teammateContractYearsRemaining?: number;
  teammateContractTotalYears?: number;
  teammateContractTypeLabel?: string;
  teammateCustomName?: string;
  teammateCustomRating?: number;
  teammateWins?: number;
  teammatePodiums?: number;
  isAcademyRookieTeammate?: boolean;
  cutFreeAgentDrivers?: {
    id: string;
    name: string;
    rating: number;
    number: number;
    color: string;
    previousSalary: number;
    isAcademyRookie?: boolean;
    cutRound: number;
    joinedTeamId?: string;
    joinedTeamName?: string;
  }[];
  driverTeamOverrides?: Record<string, string>;
  factoryLevel: number; // 1 - 5
  aeroStaffId?: string;
  aeroDownforceBonus?: number;
  handlingBonus?: number;
  aeroStaffSalary?: number;
  chassisEngineerId?: string;
  chassisEngineerSalary?: number;
  brakesEngineerId?: string;
  brakesEngineerSalary?: number;
  brakesBonus?: number;
  engineEngineerId?: string;
  engineEngineerSalary?: number;
  engineScientistId?: string;
  engineScientistSalary?: number;
  engineDevelopmentAttempts?: number;
  lastDynoResult?: EngineDynoResult;
  sponsorId?: string;
  sponsorBasePerRace?: number;
  sponsorWinBonus?: number;
  sponsorPodiumBonus?: number;
  sponsorPointsBonus?: number;
  logisticsCostPerRace?: number;
  hospitalityCostPerRace?: number;
  maintenanceCostPerRace?: number;
  baseSponsorPerRace?: number;
  customerTeamsSupplied?: string[]; // IDs of customer grid teams using player's engine
  customerSupplyRevenuePerRace?: number; // Total lease revenue received per race from customer teams
  customerContractSeasons?: Record<string, number>; // Maps teamId -> seasonNumber when signed (1 season commitment)
  engineReliability?: number; // 75 - 100% component reliability to withstand light taps without engine stall
}

export interface CustomerTeamPUOffer {
  teamId: string;
  teamName: string;
  minPowerRequired: number;
  feePerRace: number;
  signingBonus: number; // Upfront manufacturer fee paid immediately to constructor bank
  description: string;
}

export interface SeasonHistoryEntry {
  seasonNumber: number;
  year: number;
  teamId?: string;
  teamName: string;
  finalDriverRank: number;
  driverPoints: number;
  constructorRank: number;
  constructorPoints: number;
  wins: number;
  podiums: number;
  fastestLaps?: number;
  avgFinishPosition?: number;
  driverRatingEnd?: number;
  isWorldChampion: boolean;
  isConstructorsChampion: boolean;
  totalEarnings: number;
  driverPointsSnapshot?: Record<string, number>;
  constructorPointsSnapshot?: Record<string, number>;
  completedRoundsSnapshot?: RaceResult[];
}

export interface NewsWriterStaff {
  id: string;
  name: string;
  role: string;
  specialty: 'race_result' | 'championship' | 'transfer' | 'technical' | 'prediction';
  hiringFee: number;
  salaryPerReport: number;
  accuracyRating: number; // 45 - 96
  writingRating: number; // 50 - 96
  bio: string;
}

export interface NewsPricingManager {
  id: string;
  name: string;
  role: string;
  hiringFee: number;
  salaryPerReport: number;
  elasticityProtection: number; // 0.15 to 0.55 — reduces subscriber churn at high prices
  conversionBonus: number; // 0.10 to 0.35 — boosts subscriber growth
  bio: string;
}

export interface PublishedNewsReport {
  id: string;
  title: string;
  content: string;
  category: 'race_result' | 'championship' | 'transfer' | 'technical' | 'prediction';
  roundPublished: number;
  timestamp: number;
  authorName?: string;
  wasEditedByPlayer?: boolean;
  accuracyScore: number; // 0 - 100
  qualityScore: number; // 0 - 100
  reasoningScore?: number; // 0 - 100
  overallScore: number; // 0 - 100
  verdict: 'verified_scoop' | 'solid_report' | 'mediocre' | 'inaccurate_flop';
  verdictLabel: string;
  factCheckNotes: string[];
  readerReaction: string;
  views: number;
  subscriptionPriceUsed?: number;
  revenueEarned: number; // Can be negative when operating costs/retractions/refunds exceed reader income!
  operatingCost?: number;
  subscriberDelta: number;
  credibilityDelta: number;
  isPrediction?: boolean;
  predictedDriverId?: string;
  predictedDriverName?: string;
  predictionType?: 'win' | 'podium' | 'top5';
  predictionTargetRound?: number;
  predictionTargetCircuitName?: string;
  predictionStatus?: 'pending' | 'correct' | 'incorrect';
  predictionSubscriberShift?: number;
  isViralRumor?: boolean;
  customRumorType?:
    | 'driver_transfer'
    | 'new_f1_team'
    | 'secret_tech'
    | 'contract_drama'
    | 'anything_custom'
    | 'race_outcome';
  customRumorClaim?: string;
  viralRumorStatus?: 'pending' | 'true' | 'false';
  viralRumorPayoutDelta?: number;
  viralRumorSubscriberDelta?: number;
  viralRumorResolutionNote?: string;
}

export interface NewsCompanyConfig {
  id: string;
  name: string;
  badgeCode: string;
  editorialFocus: 'investigative' | 'technical' | 'insider';
  foundedRound: number;
  credibility: number; // 0 - 100%
  subscribers: number;
  subscriptionPrice?: number; // $1 to $50 per subscriber
  pricingManager?: NewsPricingManager | null;
  autoOptimizePrice?: boolean;
  totalRevenue: number; // Net profit/loss across all reports
  hiredWriters?: NewsWriterStaff[];
  publishedReports: PublishedNewsReport[];
}

export interface IncomingTeamOffer {
  id: string;
  teamId: string;
  teamName: string;
  offerTier: 'super_max' | 'regular_poach' | 'rookie_prove_it' | 'underdog_warchest' | 'backmarker_lowball';
  offerTitle: string;
  annualSalary: number; // Cash per year (10-race season)
  salaryPerRace: number; // Cash per race
  signingBonus: number;
  buyoutCovered: boolean;
  waivesRequirements: boolean;
  pitchMessage: string;
  roundOffered: number;
  teamTier?: number;
  isDesperateOverpay?: boolean;
  contractYears?: number; // e.g., 1, 2, or 3 years/seasons
  isProveItDeal?: boolean;
}

export interface ReactionTimeRecord {
  id: string;
  circuitId: string;
  circuitName: string;
  reactionTimeMs: number;
  falseStart: boolean;
  jumpedEarlyByMs?: number;
  round: number;
  seasonNumber: number;
  timestamp: number;
}

export interface CareerProfile {
  driverName: string;
  driverNumber: number;
  country: string;
  countryCode: string;
  driverRating: number; // Uncapped (can exceed 100)
  reputation: number; // 0 - 100%
  careerEarnings: number; // Bank balance in USD $
  currentSalary: number; // per race salary
  wins: number;
  podiums: number;
  fastestLaps: number;
  racesDriven: number;
  championships: number;
  constructorsChampionships?: number;
  customTeam: CustomTeamConfig | null;
  newsCompany?: NewsCompanyConfig | null;
  seasonTransfersCount: number; // count of mid-season seat changes
  seasonNumber: number; // Season 1, Season 2, etc.
  seasonHistory: SeasonHistoryEntry[];
  difficultyLocked?: 'rookie' | 'pro' | 'legend';
  offSeasonActionsUsed?: string[];
  lastOffSeasonInterviewQuote?: string;
  lastOffSeasonInterviewSummary?: string;
  incomingOffers?: IncomingTeamOffer[];
  isLookingForTeam?: boolean;
  lookingForTeamAnnouncedRound?: number;
  cpuDriversLookingForTeam?: string[];
  bestReactionTimeMs?: number;
  reactionTimeRecords?: ReactionTimeRecord[];
  falseStartsCount?: number;
  contractYearsRemaining?: number; // e.g. 1, 2, 3 seasons remaining
  contractTotalYears?: number; // e.g. 1, 2, 3 seasons total
  contractTypeLabel?: string; // e.g. '1-Season Prove-It Deal', '1-Year Contract ($3.0M)', '2-Year Extension'
  contractSignedAtCups?: number;
  contractSignedAtWins?: number;
  contractSignedAtRating?: number;
  isOnProveItContract?: boolean;
  isUnsignedFreeAgent?: boolean;
  proveItCutCount?: number;
  lastCutByTeamId?: string;
  lastCutByTeamName?: string;
  cutFromTeamsHistory?: string[];
  lastProveItCutNotice?: {
    teamId: string;
    teamName: string;
    round: number;
    finishPosition: number;
    requiredPosition: number;
    cutCount: number;
    outcome: 'low_offers_only' | 'nobody_signed';
    message: string;
    timestamp: number;
  } | null;
}

export interface TeamContractOffer {
  teamId: string;
  minRating: number;
  minPoints: number;
  minWins: number;
  minPodiums: number;
  salaryPerRace: number; // USD
  signingBonus: number; // USD
  midSeasonBuyoutFee: number; // Fee deducted from bank to break contract mid-season
  prestigeTier: 'Rookie' | 'Midfield' | 'Contender' | 'Championship';
  teamExpectation: string;
}

export interface RaceResult {
  round: number;
  circuitId: string;
  circuitName: string;
  winnerDriverId: string;
  podiumDriverIds: string[];
  podiumGaps?: { id: string; name: string; position: number; gapSeconds: number; gapToPlayer: number }[];
  p1LeadSeconds?: number;
  playerGapToLeaderSeconds?: number;
  playerFinishedPosition: number;
  startingGridPosition?: number;
  positionsGained?: number;
  teammateFinishedPosition?: number;
  teammateOwnerBonus?: number;
  teammateOwnerBonusDesc?: string;
  teammatePayCutSavings?: number;
  fastestLapDriverId: string;
  fastestLapTime: number;
  driverPointsAwarded: Record<string, number>;
  constructorPointsSnapshot?: Record<string, number>;
  prizeMoneyAwarded: number;
  lapsCompleted: number;
  startReactionTimeMs?: number;
  wasFalseStart?: boolean;
  falseStartEarlyMs?: number;
  wasCutFromProveIt?: boolean;
  proveItCutMessage?: string;
  proveItCutOutcome?: 'low_offers_only' | 'nobody_signed';
  didQuitMidRace?: boolean;
  highlights?: {
    overtakes: string[];
    fastestLaps: string[];
    incidents: string[];
    narrative: string;
  };
}

export interface SeasonState {
  currentRound: number; // 0 to circuits.length - 1
  selectedTeamId: string;
  selectedDriverId: string;
  lapCount: number; // 3 to 10 laps
  difficulty: 'rookie' | 'pro' | 'legend';
  driverPoints: Record<string, number>; // driverId -> points
  constructorPoints: Record<string, number>; // teamId -> points
  completedRounds: RaceResult[];
  seasonFinished: boolean;
  career: CareerProfile;
}

export const TIRE_COMPOUND_SPECS: Record<
  TireCompound,
  {
    id: TireCompound;
    name: string;
    label: string;
    code: string;
    shortCode: string;
    colorHex: string;
    ringHex: number;
    baseGripMultiplier: number;
    wearRateMultiplier: number;
    topSpeedDeltaKmh: number;
    optimalTempRange: [number, number];
    stintLapsGuide: string;
    idealStintLaps: string;
    summary: string;
  }
> = {
  SOFT: {
    id: 'SOFT',
    name: 'Pirelli P-Zero Red Soft (C5)',
    label: 'PIRELLI SOFT C5',
    code: 'S',
    shortCode: 'S',
    colorHex: '#ef4444',
    ringHex: 0xe10600,
    baseGripMultiplier: 1.08,
    wearRateMultiplier: 1.62,
    topSpeedDeltaKmh: 3.5,
    optimalTempRange: [86, 108],
    stintLapsGuide: '2–4 Laps Peak',
    idealStintLaps: '2–4 Laps',
    summary: '+8% Cornering & Launch Grip · +3.5 km/h Speed · 1.62x Faster Wear',
  },
  MEDIUM: {
    id: 'MEDIUM',
    name: 'Pirelli P-Zero Yellow Medium (C3)',
    label: 'PIRELLI MEDIUM C3',
    code: 'M',
    shortCode: 'M',
    colorHex: '#facc15',
    ringHex: 0xfacc15,
    baseGripMultiplier: 1.0,
    wearRateMultiplier: 1.0,
    topSpeedDeltaKmh: 0,
    optimalTempRange: [82, 112],
    stintLapsGuide: '4–7 Laps Balanced',
    idealStintLaps: '4–7 Laps',
    summary: '100% Balanced Grip & Thermal Window · 1.0x Standard Wear',
  },
  HARD: {
    id: 'HARD',
    name: 'Pirelli P-Zero White Hard (C1)',
    label: 'PIRELLI HARD C1',
    code: 'H',
    shortCode: 'H',
    colorHex: '#f8fafc',
    ringHex: 0xf8fafc,
    baseGripMultiplier: 0.94,
    wearRateMultiplier: 0.52,
    topSpeedDeltaKmh: -2.5,
    optimalTempRange: [78, 118],
    stintLapsGuide: '6–10+ Laps Endurance',
    idealStintLaps: '6–10+ Laps',
    summary: '-6% Cold Grip · 0.52x Ultra-Low Wear (Full Race No-Stop Capable)',
  },
};

const STARTING_TIRE_KEY = 'apex26_starting_tire_compound_v1';

export function getStoredStartingTireCompound(): TireCompound {
  if (typeof window === 'undefined') return 'SOFT';
  try {
    const raw = localStorage.getItem(STARTING_TIRE_KEY);
    if (raw === 'SOFT' || raw === 'MEDIUM' || raw === 'HARD') return raw;
  } catch {
    // ignore
  }
  return 'SOFT';
}

export function setStoredStartingTireCompound(compound: TireCompound): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STARTING_TIRE_KEY, compound);
  } catch {
    // ignore
  }
}

export interface CarRadarPoint {
  progress: number;
  lateralOffset: number;
  color: string;
  isPlayer: boolean;
  shortName: string;
  position: number;
  isTeammate?: boolean;
  driverName?: string;
  driverId?: string;
  gapToLeaderSeconds?: number;
  gapToAheadSeconds?: number;
  gapToPlayerSeconds?: number;
  leadOverP2Seconds?: number;
  tireCompound?: TireCompound;
  tireLife?: number;
  pitStopsCount?: number;
  inPit?: boolean;
}

export interface TelemetryData {
  speedKmh: number;
  gear: number;
  rpm: number;
  maxRpm: number;
  throttle: number; // 0 - 1
  brake: number; // 0 - 1
  handbrakeActive?: boolean;
  steer: number; // -1 to 1
  ersBattery: number; // 0 - 100%
  drsActive: boolean;
  drsAvailable: boolean;
  tireWear: number; // 0 (fresh) - 100% (worn)
  tireLife?: number; // 100% (fresh) - 0% (dead/punctured)
  tireGripMultiplier?: number; // 0.50 to 1.08
  tireStatusLabel?: 'OPTIMAL' | 'GRAINING' | 'BLISTERING' | 'CRITICAL' | 'PUNCTURE';
  tireThermalState?: 'COLD' | 'OPTIMAL_WINDOW' | 'OVERHEATING';
  tireCorners?: { fl: number; fr: number; rl: number; rr: number };
  pitStopActive?: boolean;
  pitStopTimer?: number;
  pitStopsCount?: number;
  tireTemp: number; // degrees Celsius (70 - 130)
  tireCompound: TireCompound;
  currentLap: number;
  totalLaps: number;
  lapTimeCurrent: number;
  lapTimeBest: number | null;
  lastLapTime: number | null;
  deltaToLeader: number; // seconds
  position: number;
  trackProgress: number; // 0 - 1
  offTrack: boolean;
  onCurb: boolean;
  carsRadar: CarRadarPoint[];
  crashWaitTimer?: number;
  crashWaitMax?: number;
  crashWaitMode?: 'rookie' | 'pro' | 'legend';
  engineReliability?: number;
  lapCurrent?: number;
  lateralOffset?: number;
  protectionShieldTimer?: number;
  slipstreamActive?: boolean;
  slipstreamFactor?: number;
  wrongWayWarning?: boolean;
  wrongWayTimer?: number;
  falseStartTriggered?: boolean;
  falseStartPenaltyTimer?: number;
  startReactionTimeMs?: number | null;
  falseStartEarlyMs?: number | null;
  launchBannerTimer?: number;
  p1LeadSeconds?: number;
  teammateShortName?: string;
  teammateDriverName?: string;
  teammatePosition?: number;
  teammateGapSeconds?: number;
  teammateObedience?: number;
  teammateCurrentOrder?: 'neutral' | 'block' | 'yield' | 'push';
  teammateRadioMessage?: string;
  teammateRadioSpeaker?: string;
  teammateRadioStatus?: 'accepted' | 'refused' | 'idle';
  teammateDistanceMeters?: number;
  leaderShortName?: string;
  leaderDriverName?: string;
  carAheadShortName?: string;
  carAheadGapSeconds?: number;
  carBehindShortName?: string;
  carBehindGapSeconds?: number;
  top3Drivers?: { position: number; shortName: string; teamColor: string; gapSeconds: number }[];
  manualGearMode?: boolean;
  manualGearHoldTimer?: number;
  isSingleSpeed?: boolean;
  transmissionType?: 'EV' | 'DIRECT_DRIVE';
  raceEngineerRadio?: {
    message: string;
    category: 'gap' | 'tires' | 'incident' | 'strategy' | 'start';
    priority: 'normal' | 'warning' | 'critical';
    speaker: string;
    timestamp: number;
  };
}

export interface ControllerState {
  connected: boolean;
  id: string;
  throttle: number; // 0 - 1
  brake: number; // 0 - 1
  steer: number; // -1 to 1
  boost: boolean;
  switchCamera: boolean;
  reset: boolean;
  pause: boolean;
  shiftUp?: boolean;
  shiftDown?: boolean;
}

export type CameraView = 'chase' | 'close' | 'cockpit' | 'nose' | 'tv';
