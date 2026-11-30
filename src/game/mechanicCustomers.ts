import {
  CITY_STREET_CARS,
  type CityHouseSpec,
  type StreetCarSpec,
} from './cityTrafficBuilder';
import {
  createDefaultCarModConfig,
  getCarModCapabilities,
  getCategoryOptionsForCar,
  isDirectDriveStreetCar,
  isElectricStreetCar,
  MOD_PART_CATEGORIES,
  type CarModAppearance,
  type CarModConfig,
  type CarModTuning,
  type PartCategoryKey,
} from './carMods';

export type CustomerJobType = 'diagnose_repair' | 'known_repair' | 'custom_mod';
export type DiagnosticClueTool = 'obd' | 'audio' | 'lift';

export interface CustomerDiagnosticOption {
  id: string;
  label: string;
  summary: string;
  partCategory: PartCategoryKey;
}

export interface CustomerDiagnosticProfile {
  symptomQuote: string;
  clues: Record<DiagnosticClueTool, string>;
  options: CustomerDiagnosticOption[];
  correctOptionId: string;
}

export interface CustomerRequestedTask {
  id: string;
  kind: 'part' | 'appearance' | 'tuning';
  label: string;
  category?: PartCategoryKey;
  tier?: string;
  partLabel?: string;
  appearancePatch?: Partial<CarModAppearance> & { bodyColorHex?: string };
  tuningPatch?: Partial<CarModTuning>;
  difficulty: 1 | 2 | 3;
  completed: boolean;
  accuracyPct?: number;
}

export interface CustomerJobTicket {
  id: string;
  customerName: string;
  customerAvatar: string;
  carId: string;
  carName: string;
  paintHex: string;
  modConfig: CarModConfig;
  jobType: CustomerJobType;
  headline: string;
  customerQuote: string;
  requiresDiagnosis: boolean;
  diagnosedCorrectly: boolean | null;
  misdiagnoseCount: number;
  revealedClues: DiagnosticClueTool[];
  diagnostic?: CustomerDiagnosticProfile;
  tasks: CustomerRequestedTask[];
  basePayoutCash: number;
  diagnosisBonusCash: number;
  maxSkillBonusCash: number;
  xpReward: number;
  houseId: string;
  houseName: string;
}

interface DiagnosticTemplate {
  id: string;
  category: PartCategoryKey;
  headlines: string[];
  symptomQuotes: string[];
  obdClues: string[];
  audioClues: string[];
  liftClues: string[];
  correctLabel: string;
  correctSummary: string;
  fixTaskLabel: string;
  basePay: number;
  diagBonus: number;
  difficulty: 1 | 2 | 3;
  combustionOnly?: boolean;
  gearedOnly?: boolean;
  evOnly?: boolean;
}

const CUSTOMER_ROSTER = [
  { name: 'Marcus V.', avatar: '🧑🏽‍🔧' },
  { name: 'Elena R.', avatar: '👩🏻‍🚀' },
  { name: 'Devon K.', avatar: '🧑🏾‍💼' },
  { name: 'Sora T.', avatar: '👩🏻' },
  { name: 'Toby M.', avatar: '🧔🏼' },
  { name: 'Nadia B.', avatar: '👩🏾‍🎤' },
  { name: 'Lucas G.', avatar: '🧑🏼' },
  { name: 'Camila D.', avatar: '👩🏽' },
  { name: 'Andre P.', avatar: '🧑🏾' },
  { name: 'Chloe W.', avatar: '👩🏼‍💻' },
  { name: 'Tariq H.', avatar: '🧔🏽' },
  { name: 'Maya S.', avatar: '👩🏽‍🔧' },
  { name: 'Kieran O.', avatar: '🧑🏻‍🎨' },
  { name: 'Zoe L.', avatar: '👩🏻‍🏫' },
];

const DIAGNOSTIC_TEMPLATES: DiagnosticTemplate[] = [
  {
    id: 'diag_boost_leak',
    category: 'forcedInduction',
    headlines: [
      'Loss of Power & Loud Hiss Under Throttle',
      'Sudden Boost Cut on Highway Pulls',
      'Whistling Engine Bay & Sluggish Acceleration',
    ],
    symptomQuotes: [
      'Feels super sluggish once I hit 3,500 RPM and there is a loud whistling hiss from the engine bay.',
      'Boost builds halfway on the gauge then dumps with a sharp whoosh and limp power.',
      'Merging onto I-270 feels gutless whenever the turbo tries to spool up.',
    ],
    obdClues: [
      'OBD-II: P0299 Underboost Condition (-13.4 PSI vs target) · Short-Term Fuel Trim +14%',
      'OBD-II: P0299 Turbo/Supercharger Underboost · MAF Airflow 28% below commanded load',
      'OBD-II: P2261 Bypass Valve Stuck Open · Peak manifold pressure capped at 4.1 PSI',
    ],
    audioClues: [
      'Audio Probe: Sharp pressurized air whoosh above 3,200 RPM; turbo spools late then drops off',
      'Audio Probe: High-pitched flutter & escaping boost hiss near lower charge piping under load',
      'Audio Probe: Compressor surge chirp followed by loud air leak near front core support',
    ],
    liftClues: [
      'Lift Check: Split lower intercooler silicone coupler & loose wastegate actuator clamp',
      'Lift Check: Cracked plastic charge pipe bead & oil mist spray around boost hose seam',
      'Lift Check: Blown diverter diaphragm & backed-out compressor outlet V-band clamp',
    ],
    correctLabel: 'Blown Charge Pipe / Boost Control Fault',
    correctSummary: 'Reseal & upgrade boost plumbing / forced induction hardware',
    fixTaskLabel: 'Rebuild & Upgrade Forced Induction Hardware',
    basePay: 1450,
    diagBonus: 420,
    difficulty: 3,
    combustionOnly: true,
  },
  {
    id: 'diag_turbo_bearing',
    category: 'forcedInduction',
    headlines: [
      'Siren Whine & Blue Smoke on Decel',
      'Slow Spool & Metallic Turbocharger Scream',
    ],
    symptomQuotes: [
      'Makes a loud dentist-drill whine under throttle and puffs bluish smoke after revving.',
      'Takes forever to make boost and sounds like sirens whining under the hood.',
    ],
    obdClues: [
      'OBD-II: P0299 Underboost + P0172 System Rich Bank 1 (oil mist skewing O2 sensor)',
      'OBD-II: P003A Turbocharger Boost Control Position Exceeded Learning Limit',
    ],
    audioClues: [
      'Audio Probe: High-frequency bearing shriek from turbine housing spinning down after throttle lift',
      'Audio Probe: Metallic blade-tip scrape inside compressor inlet during spool transition',
    ],
    liftClues: [
      'Lift Check: Heavy radial & axial play on compressor wheel shaft + oil pooling in downpipe',
      'Lift Check: Scored compressor housing wall & coked turbo oil feed line',
    ],
    correctLabel: 'Seized / Failing Turbo Journal Bearings',
    correctSummary: 'Replace forced induction unit and flush oil feed lines',
    fixTaskLabel: 'Replace Forced Induction Unit & Prime Oil Feed',
    basePay: 1580,
    diagBonus: 450,
    difficulty: 3,
    combustionOnly: true,
  },
  {
    id: 'diag_cam_tick',
    category: 'cams',
    headlines: [
      'Metallic Top-End Clatter & Rough Idle',
      'Valve Cover Ticking & Stalling at Stoplights',
      'Sluggish Top-End & Cam Timing Warning',
    ],
    symptomQuotes: [
      'Engine started ticking fast right from the valve cover and feels lumpy waiting at red lights.',
      'Idle lopes like crazy and the upper half of the motor clicks louder the faster I rev.',
      'Check engine light popped on after a cold start and the top end sounds dry and rattly.',
    ],
    obdClues: [
      'OBD-II: P0016 Crankshaft / Camshaft Position Correlation Bank 1 · Idle misfire counter +19',
      'OBD-II: P0011 Intake Camshaft Timing Over-Retarded · VVT Solenoid duty stuck at 92%',
      'OBD-II: P0018 Cam Correlation Bank 2 + P0302 Cylinder 2 Misfire Detected',
    ],
    audioClues: [
      'Audio Probe: Rhythmic metallic valvetrain clatter synced strictly to half engine speed',
      'Audio Probe: Rapid tappet knock concentrated directly under front cam gear cover',
      'Audio Probe: Dry lifter tick + intermittent timing chain slap at 1,800 RPM',
    ],
    liftClues: [
      'Lift Check: Scored intake cam lobes, fine aluminum shavings in oil filter & loose chain guide',
      'Lift Check: Stretched timing tensioner plunger at max travel & worn follower rollers',
      'Lift Check: Seized VVT cam phaser gear jumping 1 tooth off TDC alignment marks',
    ],
    correctLabel: 'Worn Camshaft & Jumped Valvetrain Timing',
    correctSummary: 'Replace camshaft profile and re-sync TDC cam timing',
    fixTaskLabel: 'Install Fresh Camshaft & Sync TDC Timing',
    basePay: 1280,
    diagBonus: 360,
    difficulty: 2,
    combustionOnly: true,
  },
  {
    id: 'diag_intake_leak',
    category: 'intake',
    headlines: [
      'Surging Idle & Hesitation Off the Line',
      'Whistling Air Box & Lean Stall',
    ],
    symptomQuotes: [
      'RPMs bounce up and down at idle and the throttle stumbles badly when pulling away from stops.',
      'Car hesitates for a second every time I stab the gas, then surges forward.',
    ],
    obdClues: [
      'OBD-II: P0171 System Too Lean + P0507 Idle Air Control System RPM Higher Than Expected',
      'OBD-II: P0101 Mass Air Flow Circuit Range/Performance · Long-Term Fuel Trim +21%',
    ],
    audioClues: [
      'Audio Probe: Vacuum suction hiss right behind throttle body butterfly at idle',
      'Audio Probe: Hollow intake gulping noise when snapping throttle open from idle',
    ],
    liftClues: [
      'Lift Check: Dry-rotted pleated intake boot cracked underneath & clogged PCV breather',
      'Lift Check: Warped intake plenum gasket sucking unmetered air past cylinder #3 runner',
    ],
    correctLabel: 'Cracked Intake Plenum / Unmetered Vacuum Leak',
    correctSummary: 'Install sealed high-flow intake & clean throttle body',
    fixTaskLabel: 'Replace Intake Assembly & Calibrate MAF',
    basePay: 1020,
    diagBonus: 290,
    difficulty: 1,
    combustionOnly: true,
  },
  {
    id: 'diag_head_gasket',
    category: 'engineBlock',
    headlines: [
      'Overheating in Traffic & Sweet White Steam',
      'Low Compression & Milky Oil Cap',
    ],
    symptomQuotes: [
      'Temperature gauge spikes sitting at lights and sweet-smelling white steam pours out the tailpipe.',
      'Engine shakes on cold starts, drinks coolant every week, and lacks punch up hills.',
    ],
    obdClues: [
      'OBD-II: P0303 Cylinder 3 Misfire + P0217 Engine Coolant Over-Temperature Condition',
      'OBD-II: P0300 Random/Multiple Misfire · Compression delta 42 PSI low on Cyl #2 & #3',
    ],
    audioClues: [
      'Audio Probe: Gurgling coolant air pockets in heater core + uneven starter cranking cadence',
      'Audio Probe: Heavy cranking compression loss on one stroke with combustion hiss into cooling jacket',
    ],
    liftClues: [
      'Lift Check: Hydrocarbon combustion gas bubbles in coolant reservoir & weeping head-to-block seam',
      'Lift Check: Milky emulsion under oil filler cap & wet fouled spark plug in cylinder #3',
    ],
    correctLabel: 'Blown Head Gasket / Low Block Compression',
    correctSummary: 'Rebuild engine block internals, resurface deck, and seal head gasket',
    fixTaskLabel: 'Rebuild Engine Block & Torque Head Studs',
    basePay: 1680,
    diagBonus: 480,
    difficulty: 3,
    combustionOnly: true,
  },
  {
    id: 'diag_warped_rotors',
    category: 'brakes',
    headlines: [
      'Steering Wheel Shudder When Braking',
      'Pulsing Brake Pedal & Long Stopping Distance',
      'Violent Shake Slowing Down Off Highway',
    ],
    symptomQuotes: [
      'Every time I slow down from highway speed, the steering wheel shakes hard and the pedal pulses.',
      'Brakes fade scary fast after two hard stops and the pedal feels spongy at the bottom.',
      'Wheel shimmies left and right whenever I touch the brake pedal above 45 mph.',
    ],
    obdClues: [
      'OBD-II: C0040 Front Wheel Speed Pulse Variance Under Decel (Powertrain modules clear)',
      'OBD-II: C0161 ABS Brake Pressure Sensor Fluctuation During Light Braking',
      'OBD-II: Engine & Trans Clear · ABS logs front-left vs front-right decel oscillation',
    ],
    audioClues: [
      'Audio Probe: Cyclical metallic pad rub once per front wheel revolution',
      'Audio Probe: High-pitched brake squeal & rhythmic rotor thump during coasting',
      'Audio Probe: Dry grinding scrape from inner rotor face as wheel rotates slowly',
    ],
    liftClues: [
      'Lift Check: Blued front rotors with 0.45mm lateral runout & dark boiled brake fluid',
      'Lift Check: Heat-checked hairline cracks across rotor hats & glazed front pads down to 2mm',
      'Lift Check: Seized caliper slide pin chewing inner pad diagonally across warped disc',
    ],
    correctLabel: 'Warped Brake Rotors & Boiled Fluid',
    correctSummary: 'Swap to slotted performance rotors and bleed hydraulic lines',
    fixTaskLabel: 'Install Slotted Rotors & Calibrate Brake Bias',
    basePay: 990,
    diagBonus: 280,
    difficulty: 1,
  },
  {
    id: 'diag_caliper_drag',
    category: 'brakes',
    headlines: [
      'Burning Brake Smell & Car Pulls Under Coasting',
      'Hot Wheel Hub & Squealing Corner',
    ],
    symptomQuotes: [
      'Right front wheel feels scorching hot after a short drive and smells like burning clutch or pads.',
      'Car feels like someone left the parking brake half-on and drags to one side.',
    ],
    obdClues: [
      'OBD-II: C0035 Wheel Speed Drag Anomaly · Hill-Hold Pressure Stuck 180 PSI',
      'OBD-II: Engine Clear · Thermal brake pad wear sensor tripped on front axle',
    ],
    audioClues: [
      'Audio Probe: Continuous pad-on-rotor hiss even with foot completely off brake pedal',
      'Audio Probe: Sharp metallic groan when rolling vehicle forward in neutral',
    ],
    liftClues: [
      'Lift Check: Front-right wheel nearly locked by seized caliper piston; rotor glowing blue',
      'Lift Check: Swollen braided brake hose trapping hydraulic pressure inside caliper',
    ],
    correctLabel: 'Seized Brake Caliper & Locked Slide Assembly',
    correctSummary: 'Replace brake caliper/rotor hardware and flush fluid lines',
    fixTaskLabel: 'Upgrade Brake Caliper Set & Bleed System',
    basePay: 1060,
    diagBonus: 300,
    difficulty: 1,
  },
  {
    id: 'diag_bad_synchro',
    category: 'transmission',
    headlines: [
      'Grinding 3rd Gear & Pop-Outs',
      'Locked Out of Downshifts & Shifter Crunch',
      'Violent Gear Crunch Under Hard Shifts',
    ],
    symptomQuotes: [
      'Shifting hard from 2nd into 3rd crunches violently and sometimes kicks the shifter back to neutral.',
      'Upshifts above 5,000 RPM grind horribly and it refuses to drop into 2nd before corners.',
      'Transmission whines loudly in 4th and pops out of gear whenever I lift off the gas.',
    ],
    obdClues: [
      'OBD-II: P0733 Gear 3 Ratio Error / Input vs Output Shaft Speed Mismatch',
      'OBD-II: P0732 Gear 2 Incorrect Ratio · Transmission fluid temp 132°C',
      'OBD-II: P0741 Torque Converter / Clutch Slippage Detected Under Load',
    ],
    audioClues: [
      'Audio Probe: Brass-on-steel gear tooth grind when engaging 3rd above 4,500 RPM',
      'Audio Probe: Whirring input-shaft bearing howl that vanishes only when clutch is depressed',
      'Audio Probe: Metallic clunk & rattle inside bellhousing when shifting quickly',
    ],
    liftClues: [
      'Lift Check: Fine bronze synchro glitter on magnetic gearbox drain plug & burnt gear oil',
      'Lift Check: Sloppy shift linkage bushings & chipped engagement teeth on 3rd gear sleeve',
      'Lift Check: Weeping rear output tailshaft seal & overheated dark transmission fluid',
    ],
    correctLabel: 'Worn Gear Dog Rings & Synchro Assembly',
    correctSummary: 'Rebuild gearbox assembly & verify sequential shift timing',
    fixTaskLabel: 'Rebuild Gearbox & Verify Shift Engagement',
    basePay: 1390,
    diagBonus: 390,
    difficulty: 2,
    gearedOnly: true,
  },
  {
    id: 'diag_bent_arm',
    category: 'suspension',
    headlines: [
      'Crooked Steering Wheel & Pulling Right',
      'Clunk Over Speed Bumps & Wandering Lane Tracking',
      'Bouncy Ride & Bottoming Out Front End',
    ],
    symptomQuotes: [
      'Clipped a deep pothole last night—now the steering wheel sits crooked and the car darts over bumps.',
      'Front end bangs loudly over manhole covers and floats weirdly through highway sweepers.',
      'Had to hold the wheel 15 degrees left just to drive straight down Rockville Pike.',
    ],
    obdClues: [
      'OBD-II: C1288 Steering Angle Sensor Offset +5.8° (Powertrain clean)',
      'OBD-II: C0710 Steering Position Plausibility Fault · Yaw rate bias -2.4 deg/s',
      'OBD-II: All Engine & Brake Modules Clear · Electronic damper current fault FL',
    ],
    audioClues: [
      'Audio Probe: Sharp metallic clunk from front-right wheel well on bump rebound',
      'Audio Probe: Squeaking dry rubber bushing & shock top-mount rattle over rough asphalt',
      'Audio Probe: Hollow spring twang when turning lock-to-lock in parking lot',
    ],
    liftClues: [
      'Lift Check: Bent lower control arm bushing & -3.6° out-of-spec toe angle',
      'Lift Check: Blown coilover damper leaking hydraulic oil down shock body',
      'Lift Check: Cracked swaybar endlink & torn upper strut pillowball mount',
    ],
    correctLabel: 'Bent Control Arm / Blown Coilover & Alignment Fault',
    correctSummary: 'Install fresh suspension hardware and zero laser alignment rack',
    fixTaskLabel: 'Replace Damper & Zero Laser Alignment',
    basePay: 1140,
    diagBonus: 320,
    difficulty: 2,
  },
  {
    id: 'diag_corded_tires',
    category: 'tires',
    headlines: [
      'Zero Traction Even at Half Throttle',
      'Rhythmic Thump & Sidewall Bulge Vibration',
      'Hydroplaning & Wheelspin at Every Light',
    ],
    symptomQuotes: [
      'Car spins the tires wildly pulling out of intersections even in dry weather and vibrates at 65 mph.',
      'Feels like driving on ice cubes in light rain and one corner thumps faster as I speed up.',
      'Steering shakes around 55 mph and traction control light blinks constantly.',
    ],
    obdClues: [
      'OBD-II: C0265 Frequent Traction Intervention · Rear wheel slip >18% under light load',
      'OBD-II: C0755 TPMS Pressure Fluctuation & Circumference Mismatch Alert',
      'OBD-II: Engine Clear · Stability Control active 14 times in last 5 miles',
    ],
    audioClues: [
      'Audio Probe: Constant rubber hop & cyclic hum from rear axle under light load',
      'Audio Probe: Wub-wub-wub tread-separation thump matching wheel rotation speed',
      'Audio Probe: High-pitched scrubbed rubber chirp on low-speed turns',
    ],
    liftClues: [
      'Lift Check: Rear inner tread worn down to exposed steel cords (1/32")',
      'Lift Check: Egg-shaped bubble on inside front sidewall & cupped outer shoulder blocks',
      'Lift Check: Heat-cycled rock-hard tire compound with 28g missing wheel balance weights',
    ],
    correctLabel: 'Corded / Separated Tires & Bad Compound',
    correctSummary: 'Mount & balance fresh high-grip tire compound',
    fixTaskLabel: 'Mount Fresh Tire Compound & Balance',
    basePay: 960,
    diagBonus: 260,
    difficulty: 1,
  },
  {
    id: 'diag_exhaust_crack',
    category: 'exhaust',
    headlines: [
      'Loud Exhaust Tick & Cabin Fumes',
      'Rattling Muffler & Choked Top-End Power',
      'Tractor-Like Cold Start & Loud Pops',
    ],
    symptomQuotes: [
      'Sounds like a tractor cold-starting and pops loudly off-throttle with a faint fume smell inside.',
      'Something metallic rattles under the floorpan and the car feels stuffed up above 5,000 RPM.',
      'Exhaust got twice as loud overnight after scraping a steep driveway apron.',
    ],
    obdClues: [
      'OBD-II: P0171 Bank 1 System Too Lean (O2 sensor reading false air upstream)',
      'OBD-II: P0420 Catalyst Efficiency Below Threshold · Exhaust gas temp +140°C high',
      'OBD-II: P0133 Slow O2 Response Bank 1 Sensor 1 (upstream exhaust leak)',
    ],
    audioClues: [
      'Audio Probe: Sharp exhaust pulse tick right behind engine firewall on throttle blip',
      'Audio Probe: Loose honeycomb rattle inside midpipe resonator when tapping undercarriage',
      'Audio Probe: Harsh raspy exhaust blowby escaping around v-band collector',
    ],
    liftClues: [
      'Lift Check: Black soot streak around cracked header collector flange & blown gasket',
      'Lift Check: Dented crushed midpipe & broken rubber exhaust hanger bracket',
      'Lift Check: Melted catalytic substrate restricting flow & cracked flex-bellows',
    ],
    correctLabel: 'Cracked Exhaust Collector / Restricted Midpipe',
    correctSummary: 'Replace header/exhaust system and seal collector flange',
    fixTaskLabel: 'Replace Exhaust Assembly & Seal Flanges',
    basePay: 1080,
    diagBonus: 295,
    difficulty: 1,
    combustionOnly: true,
  },
  {
    id: 'diag_loose_aero',
    category: 'frontAero',
    headlines: [
      'Violent Front Vibration Over 70 MPH',
      'Scraping Chin Lip & Wandering Front Grip',
    ],
    symptomQuotes: [
      'Car drives smooth in town, but once I pass 70 mph on I-95 the front end buzzes and rattles.',
      'Clipped a curb parking and now the nose feels floaty and loud at highway speed.',
    ],
    obdClues: [
      'OBD-II: All Engine, Transmission & ABS Modules Clear (0 Active DTCs)',
      'OBD-II: Powertrain & Chassis Telemetry Clean · Active Aero Flap Calibration Timeout',
    ],
    audioClues: [
      'Audio Probe: High-frequency plastic/carbon flutter under front bumper above 65 mph',
      'Audio Probe: Hollow wind howl & rapid tapping against front radiator shroud',
    ],
    liftClues: [
      'Lift Check: 3 sheared front lip bracket bolts & cracked splitter tie-rod',
      'Lift Check: Torn front undertray diving downward at trailing edge mounts',
    ],
    correctLabel: 'Sheared Front Aero Splitter Brackets',
    correctSummary: 'Re-mount front aero hardware and torque fasteners to spec',
    fixTaskLabel: 'Secure Front Aero & Torque Mounts to Spec',
    basePay: 970,
    diagBonus: 270,
    difficulty: 2,
  },
  {
    id: 'diag_rear_aero',
    category: 'rearAero',
    headlines: [
      'Tail-Happy Instability at High Speed',
      'Rattling Trunk Lid & Wing Whistle',
    ],
    symptomQuotes: [
      'Rear end feels loose and nervous through fast highway curves and the trunk buzzes nonstop.',
      'Someone backed into my wing in a garage—now it whistles loudly above 60 mph.',
    ],
    obdClues: [
      'OBD-II: Powertrain & ABS Clear · Yaw Stability intervened during high-speed lane change',
      'OBD-II: Zero Engine Codes · Trunk Latch / Active Rear Spoiler Position Switch Fault',
    ],
    audioClues: [
      'Audio Probe: Aerodynamic buffeting & aluminum upright resonance above 55 mph',
      'Audio Probe: Metallic wing endplate buzz radiating through rear decklid',
    ],
    liftClues: [
      'Lift Check: Hairline crack in rear wing upright & stripped M8 trunk mount inserts',
      'Lift Check: Rear diffuser strake hanging loose by single fastener',
    ],
    correctLabel: 'Cracked Rear Wing Upright / Loose Diffuser',
    correctSummary: 'Replace rear aero element and torque chassis anchors',
    fixTaskLabel: 'Mount Rear Aero & Torque Trunk Anchors',
    basePay: 1040,
    diagBonus: 285,
    difficulty: 2,
  },
  {
    id: 'diag_ev_inverter',
    category: 'forcedInduction',
    headlines: [
      'Thermal Power Derate After One Pull',
      'Turtle Mode Warning & High-Voltage Fan Scream',
    ],
    symptomQuotes: [
      'Full torque on the first launch, then the dash limits power to 40% until it cools down.',
      'Regen braking drops out mid-drive and the front cooling fans run at 100% non-stop.',
    ],
    obdClues: [
      'OBD-II: P0A7A Drive Motor Inverter Over-Temperature Derate Active (114°C IGBT)',
      'OBD-II: P0C78 Hybrid/EV Battery Thermal Coolant Flow Low · Inverter Derate Stage 2',
    ],
    audioClues: [
      'Audio Probe: High-pitched cavitation whine from front inverter coolant pump',
      'Audio Probe: Buzzing IGBT coil whine & cooling fan hunting under acceleration',
    ],
    liftClues: [
      'Lift Check: Coolant airlock & oxidized high-voltage inverter busbar terminal',
      'Lift Check: Pinched thermal loop hose starving rear drive unit heat exchanger',
    ],
    correctLabel: 'Inverter Thermal Throttle / Cooling Fault',
    correctSummary: 'Service high-voltage inverter cooling & recalibrate output curve',
    fixTaskLabel: 'Service & Recalibrate EV Inverter Stage',
    basePay: 1540,
    diagBonus: 430,
    difficulty: 3,
    evOnly: true,
  },
  {
    id: 'diag_ecu_knock',
    category: 'ecuTune',
    headlines: [
      'Timing Pull & Knock Retard Under Acceleration',
      'Lean Fuel Cut & Hesitation Above 4,500 RPM',
    ],
    symptomQuotes: [
      'Feels strong on cold mornings, then pulls massive timing and stumbles hard under wide-open throttle.',
      'Boost or load spikes and the ECU cuts spark halfway down the on-ramp.',
    ],
    obdClues: [
      'OBD-II: P0325 Knock Sensor Activity + -7.5° Ignition Timing Retard at 5,200 RPM',
      'OBD-II: P0171 Fuel Injector Duty Cycle Saturated (102%) · AFR 13.8 under WOT',
    ],
    audioClues: [
      'Audio Probe: Sharp metallic pre-ignition ping/detonation rattle on full-throttle pull',
      'Audio Probe: Brief misfire stumble & soft spark-cut pop near peak torque',
    ],
    liftClues: [
      'Lift Check: Maxed-out OEM fuel injector pulsewidth & heat-soaked spark plugs',
      'Lift Check: Corroded fuel pump voltage resistor & outdated stock ECU calibration',
    ],
    correctLabel: 'Fuel Starvation / Bad Ignition Timing Map',
    correctSummary: 'Reflash ECU calibration & upgrade fuel/map hardware',
    fixTaskLabel: 'Flash ECU Calibration & Fuel Trim Map',
    basePay: 1180,
    diagBonus: 330,
    difficulty: 2,
    combustionOnly: true,
  },
  {
    id: 'diag_cooling_overheat',
    category: 'cooling',
    headlines: [
      'Rapid Oil Temp Climb & Heat-Soaked Power Loss',
      'Coolant Weep & Rising Temp Gauge in Traffic',
    ],
    symptomQuotes: [
      'After two hard pulls on I-270 the oil temp hits 275°F and the car feels sluggish and hot.',
      'Smell warm coolant every time I park and the electric fan stays roaring for 5 minutes.',
    ],
    obdClues: [
      'OBD-II: P0118 Engine Coolant Temp 118°C · Intake Air Temp 74°C Heat Soak',
      'OBD-II: P0524 Engine Oil Pressure Low When Hot (thinning 135°C oil)',
    ],
    audioClues: [
      'Audio Probe: Cooling fan roaring at 100% PWM duty + pressurized coolant cap hiss',
      'Audio Probe: Boiling coolant percolation near upper radiator neck after shutdown',
    ],
    liftClues: [
      'Lift Check: Cracked plastic OEM radiator end-tank & crushed intercooler fins',
      'Lift Check: Crusty dried coolant residue along thermostat housing & cooler lines',
    ],
    correctLabel: 'Cracked Radiator End-Tank / Heat-Soaked Cooling System',
    correctSummary: 'Upgrade radiator & oil cooling capacity and pressure-bleed loop',
    fixTaskLabel: 'Upgrade Cooling Hardware & Bleed System',
    basePay: 1120,
    diagBonus: 310,
    difficulty: 2,
  },
  {
    id: 'diag_diff_chatter',
    category: 'differential',
    headlines: [
      'Rear Axle Clunk & One-Wheel Burnout Spin',
      'Grinding Turn-In Chatter From Differential',
    ],
    symptomQuotes: [
      'Turning out of driveways makes a loud groaning bang from the rear axle and one tire just roasts on launches.',
      'Heavy clunk whenever I get back on throttle mid-corner.',
    ],
    obdClues: [
      'OBD-II: C0405 Rear Axle Speed Delta >22% Under Launch (Engine codes clear)',
      'OBD-II: Powertrain & Trans Clear · Traction intervention triggered on left-turn exits',
    ],
    audioClues: [
      'Audio Probe: Rhythmic gear whine & metallic spider-gear clunk inside differential housing',
      'Audio Probe: Harsh clutch-plate bind & chatter during tight parking-lot turns',
    ],
    liftClues: [
      'Lift Check: Chipped differential ring/pinion teeth & twisted axle spline play',
      'Lift Check: Burnt metallic diff fluid weeping out axle half-shaft seal',
    ],
    correctLabel: 'Worn Differential / Chipped Axle Ring Gears',
    correctSummary: 'Install fresh LSD differential unit and upgrade axles',
    fixTaskLabel: 'Install Upgraded LSD & Inspect Axles',
    basePay: 1240,
    diagBonus: 340,
    difficulty: 2,
  },
];

const DISTRACTOR_POOL: CustomerDiagnosticOption[] = [
  {
    id: 'dist_cam',
    label: 'Worn Camshaft & Jumped Valvetrain Timing',
    summary: 'Inspect valve cover & cam timing',
    partCategory: 'cams',
  },
  {
    id: 'dist_intake',
    label: 'Cracked Intake Plenum / Unmetered Vacuum Leak',
    summary: 'Smoke-test intake boot & MAF ducting',
    partCategory: 'intake',
  },
  {
    id: 'dist_block',
    label: 'Blown Head Gasket / Low Block Compression',
    summary: 'Leak-down test engine cylinders & cooling jacket',
    partCategory: 'engineBlock',
  },
  {
    id: 'dist_boost',
    label: 'Blown Charge Pipe / Boost Control Fault',
    summary: 'Pressure-test turbo plumbing & wastegate',
    partCategory: 'forcedInduction',
  },
  {
    id: 'dist_exhaust',
    label: 'Cracked Exhaust Collector / Restricted Midpipe',
    summary: 'Inspect header flanges & exhaust backpressure',
    partCategory: 'exhaust',
  },
  {
    id: 'dist_brakes',
    label: 'Warped Brake Rotors & Boiled Fluid',
    summary: 'Measure rotor runout & bleed brake lines',
    partCategory: 'brakes',
  },
  {
    id: 'dist_trans',
    label: 'Worn Gear Dog Rings & Synchro Assembly',
    summary: 'Teardown gearbox synchros & shift forks',
    partCategory: 'transmission',
  },
  {
    id: 'dist_susp',
    label: 'Bent Control Arm / Blown Coilover & Alignment Fault',
    summary: 'Inspect bushings, dampers & laser alignment',
    partCategory: 'suspension',
  },
  {
    id: 'dist_tires',
    label: 'Corded / Separated Tires & Bad Compound',
    summary: 'Inspect tire carcass & road-force balance',
    partCategory: 'tires',
  },
  {
    id: 'dist_front_aero',
    label: 'Sheared Front Aero Splitter Brackets',
    summary: 'Re-torque front splitter & undertray mounts',
    partCategory: 'frontAero',
  },
  {
    id: 'dist_rear_aero',
    label: 'Cracked Rear Wing Upright / Loose Diffuser',
    summary: 'Inspect rear aero stays & diffuser anchors',
    partCategory: 'rearAero',
  },
  {
    id: 'dist_ecu',
    label: 'Fuel Starvation / Bad Ignition Timing Map',
    summary: 'Datalog AFR, knock sensor & ECU ignition trim',
    partCategory: 'ecuTune',
  },
  {
    id: 'dist_cooling',
    label: 'Cracked Radiator End-Tank / Heat-Soaked Cooling System',
    summary: 'Pressure-test cooling loop & check oil cooler temps',
    partCategory: 'cooling',
  },
  {
    id: 'dist_diff',
    label: 'Worn Differential / Chipped Axle Ring Gears',
    summary: 'Drain diff fluid & measure axle backlash',
    partCategory: 'differential',
  },
];

const CUSTOM_PAINT_COMMISSIONS: { label: string; hex: string }[] = [
  { label: 'Bayside Metallic Blue', hex: '#1d4ed8' },
  { label: 'Championship White', hex: '#f8fafc' },
  { label: 'Signal Crimson Red', hex: '#dc2626' },
  { label: 'Acid Lime Green', hex: '#65a30d' },
  { label: 'Midnight Purple', hex: '#6d28d9' },
  { label: 'Solar Amber Orange', hex: '#ea580c' },
  { label: 'Nardo Slate Grey', hex: '#64748b' },
  { label: 'British Racing Green', hex: '#14532d' },
  { label: 'Sunburst Yellow', hex: '#eab308' },
  { label: 'Pearl Glacier Cyan', hex: '#06b6d4' },
];

const CUSTOM_RIM_COMMISSIONS: { style: CarModAppearance['rimStyle']; label: string }[] = [
  { style: 'te37_6spoke', label: '6-Spoke Forged Wheels' },
  { style: 'bbs_mesh', label: 'Multi-Spoke Mesh Wheels' },
  { style: 'deep_dish_5spoke', label: 'Deep-Dish 5-Spoke Wheels' },
  { style: 'turbofan_aero', label: 'Turbofan Aero Wheels' },
];

const STANCE_PRESETS: { rideHeightOffsetIn: number; camberDeg: number; label: string }[] = [
  { rideHeightOffsetIn: -1.5, camberDeg: -3.0, label: 'Street Drop (-1.5" Ride Height, -3.0° Camber)' },
  { rideHeightOffsetIn: -2.0, camberDeg: -4.0, label: 'Track Stance (-2.0" Ride Height, -4.0° Camber)' },
  { rideHeightOffsetIn: -1.0, camberDeg: -2.0, label: 'Sport Alignment (-1.0" Ride Height, -2.0° Camber)' },
  { rideHeightOffsetIn: 1.0, camberDeg: -0.5, label: 'Rally Clearance (+1.0" Ride Height, -0.5° Camber)' },
];

const CUSTOM_MOD_QUOTES: ((carName: string, partSummary: string, visualText: string) => string)[] = [
  (carName, partSummary, visualText) =>
    `Want my ${carName} prepped for Friday meets — bolt on ${partSummary} and ${visualText}!`,
  (carName, partSummary, visualText) =>
    `Building a clean weekend cruiser out of this ${carName}. Can you install ${partSummary} plus ${visualText}?`,
  (carName, partSummary, visualText) =>
    `Got a canyon run with the crew Saturday morning — throw ${partSummary} on the ${carName} and ${visualText}.`,
  (carName, partSummary, visualText) =>
    `Ready to wake up my ${carName}! Hook me up with ${partSummary} and finish it with ${visualText}.`,
];

const KNOWN_REPAIR_QUOTES: ((carName: string, partLabel: string) => string)[] = [
  (carName, partLabel) =>
    `Track day chewed up my old setup — already ordered ${partLabel}, just need you to bolt and calibrate it!`,
  (carName, partLabel) =>
    `Picked up ${partLabel} for my ${carName} this morning. Put it on the lift and torque everything to spec.`,
  (carName, partLabel) =>
    `My buddy diagnosed the ${carName} already — swap in ${partLabel} and double-check calibration before I hit I-270.`,
  (carName, partLabel) =>
    `Doing preventative maintenance before a long road trip. Install ${partLabel} and sign off on the bay inspection.`,
];

// Keep lightweight recent history so back-to-back customers feel genuinely random and never repeat consecutively
const recentDiagnosticIds: string[] = [];
const recentCarIds: string[] = [];
const recentCustomerNames: string[] = [];

function pushRecent(arr: string[], value: string, maxLen: number) {
  arr.push(value);
  if (arr.length > maxLen) arr.shift();
}

function randPick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randPickAvoiding<T>(arr: readonly T[], getKey: (item: T) => string, recent: string[]): T {
  const fresh = arr.filter((item) => !recent.includes(getKey(item)));
  const pool = fresh.length > 0 ? fresh : arr;
  return randPick(pool);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randJitter(minMult: number, maxMult: number): number {
  return minMult + Math.random() * (maxMult - minMult);
}

function pickRandomValidPartOption(
  spec: StreetCarSpec,
  category: PartCategoryKey,
  minTierIdx = 0
): { tier: string; label: string; price: number } | null {
  const trim = spec.trims[0];
  const catMeta = MOD_PART_CATEGORIES.find((c) => c.key === category);
  if (!catMeta) return null;
  const valid = getCategoryOptionsForCar(catMeta, spec, trim).filter((o) => o.tier !== 'stock');
  if (valid.length === 0) return null;
  const start = Math.min(minTierIdx, valid.length - 1);
  const pool = valid.slice(start);
  const opt = randPick(pool.length > 0 ? pool : valid);
  return { tier: opt.tier, label: opt.label, price: opt.price };
}

export function generateCustomerJobTicket(
  house: CityHouseSpec,
  jobSkillLevel: number,
  seedInput: number
): CustomerJobTicket {
  const uid = `${Date.now()}_${Math.floor(Math.random() * 1e6)}_${Math.abs(Math.round(seedInput))}`;
  const customer = randPickAvoiding(CUSTOMER_ROSTER, (c) => c.name, recentCustomerNames);
  pushRecent(recentCustomerNames, customer.name, 4);

  const candidateCars = CITY_STREET_CARS.filter((c) => c.id !== 'f1_demo_car');
  const spec = randPickAvoiding(
    candidateCars.length > 0 ? candidateCars : CITY_STREET_CARS,
    (c) => c.id,
    recentCarIds
  );
  pushRecent(recentCarIds, spec.id, 4);

  const isEv = isElectricStreetCar(spec.id);
  const isDirect = isDirectDriveStreetCar(spec.id);
  const trim = spec.trims[0];
  const caps = getCarModCapabilities(spec, trim);

  const initialModCfg = createDefaultCarModConfig();
  // Randomize existing customer car paint & wheel/stance subtly so cars vary
  const basePaintHex =
    Math.random() < 0.55 ? spec.defaultColor : randPick(CUSTOM_PAINT_COMMISSIONS).hex;
  if (Math.random() < 0.35) {
    initialModCfg.appearance.rimStyle = randPick(CUSTOM_RIM_COMMISSIONS).style;
  }

  // Choose Job Type randomly: 50% diagnose_repair, 28% custom_mod, 22% known_repair
  const roll = Math.random();
  const jobType: CustomerJobType =
    roll < 0.5 ? 'diagnose_repair' : roll < 0.78 ? 'custom_mod' : 'known_repair';

  const rankMult = 1 + Math.min(0.6, Math.max(0, jobSkillLevel - 1) * 0.08);
  const payJitter = randJitter(0.92, 1.14);

  if (jobType === 'diagnose_repair') {
    const eligibleTemplates = DIAGNOSTIC_TEMPLATES.filter((t) => {
      if (t.evOnly && !isEv) return false;
      if (t.combustionOnly && isEv) return false;
      if (t.gearedOnly && isDirect) return false;
      if (
        !caps.allowedByCategory[t.category]?.some((tier) => tier !== 'stock') ||
        caps.lockReasonByCategory[t.category]
      ) {
        return false;
      }
      return pickRandomValidPartOption(spec, t.category) !== null;
    });

    const template =
      eligibleTemplates.length > 0
        ? randPickAvoiding(eligibleTemplates, (t) => t.id, recentDiagnosticIds)
        : DIAGNOSTIC_TEMPLATES.find((t) => t.id === 'diag_warped_rotors')!;
    pushRecent(recentDiagnosticIds, template.id, 4);

    const chosenPart =
      pickRandomValidPartOption(spec, template.category) ||
      pickRandomValidPartOption(spec, 'brakes') || {
        tier: 'slotted_sport',
        label: 'Slotted Sport Rotors',
        price: 1200,
      };

    const headline = randPick(template.headlines);
    const symptomQuote = randPick(template.symptomQuotes);
    const obdClue = randPick(template.obdClues);
    const audioClue = randPick(template.audioClues);
    const liftClue = randPick(template.liftClues);

    const correctOpt: CustomerDiagnosticOption = {
      id: `correct_${template.id}`,
      label: template.correctLabel,
      summary: template.correctSummary,
      partCategory: template.category,
    };

    const compatibleDistractors = DISTRACTOR_POOL.filter(
      (d) =>
        d.partCategory !== template.category &&
        (!isDirect || d.partCategory !== 'transmission') &&
        (!isEv ||
          (d.partCategory !== 'cams' &&
            d.partCategory !== 'intake' &&
            d.partCategory !== 'exhaust' &&
            d.partCategory !== 'engineBlock'))
    );
    const pickedDistractors = shuffleArray(compatibleDistractors).slice(0, 3);
    while (pickedDistractors.length < 3) {
      const fallback = DISTRACTOR_POOL.find(
        (d) => d.partCategory !== template.category && !pickedDistractors.includes(d)
      );
      if (!fallback) break;
      pickedDistractors.push(fallback);
    }

    const options = shuffleArray([correctOpt, ...pickedDistractors]);

    const tasks: CustomerRequestedTask[] = [
      {
        id: `task_${uid}_fix`,
        kind: 'part',
        label: `${template.fixTaskLabel} (${chosenPart.label})`,
        category: template.category,
        tier: chosenPart.tier,
        partLabel: chosenPart.label,
        difficulty: template.difficulty,
        completed: false,
      },
    ];

    // ~30% chance customer adds a secondary follow-up request once fault is fixed
    let extraPay = 0;
    if (Math.random() < 0.3) {
      const bonusCandidates: PartCategoryKey[] = ['tires', 'brakes', 'suspension'];
      const bonusCats: PartCategoryKey[] = bonusCandidates.filter(
        (c) =>
          c !== template.category &&
          Boolean(caps.allowedByCategory[c]?.some((t) => t !== 'stock')) &&
          !caps.lockReasonByCategory[c]
      );
      if (bonusCats.length > 0 && Math.random() < 0.6) {
        const extraCat = randPick(bonusCats);
        const extraOpt = pickRandomValidPartOption(spec, extraCat);
        if (extraOpt) {
          tasks.push({
            id: `task_${uid}_extra`,
            kind: 'part',
            label: `Also Install ${extraOpt.label}`,
            category: extraCat,
            tier: extraOpt.tier,
            partLabel: extraOpt.label,
            difficulty: extraCat === 'suspension' ? 2 : 1,
            completed: false,
          });
          extraPay = 320;
        }
      } else {
        const rim = randPick(CUSTOM_RIM_COMMISSIONS);
        tasks.push({
          id: `task_${uid}_extra_rim`,
          kind: 'appearance',
          label: `Bonus Request: Mount ${rim.label}`,
          appearancePatch: { rimStyle: rim.style },
          difficulty: 1,
          completed: false,
        });
        extraPay = 220;
      }
    }

    return {
      id: `cust_${uid}`,
      customerName: customer.name,
      customerAvatar: customer.avatar,
      carId: spec.id,
      carName: spec.name,
      paintHex: basePaintHex,
      modConfig: initialModCfg,
      jobType: 'diagnose_repair',
      headline: `🔍 Mystery Fault: ${headline}`,
      customerQuote: symptomQuote,
      requiresDiagnosis: true,
      diagnosedCorrectly: null,
      misdiagnoseCount: 0,
      revealedClues: [],
      diagnostic: {
        symptomQuote,
        clues: {
          obd: obdClue,
          audio: audioClue,
          lift: liftClue,
        },
        options,
        correctOptionId: correctOpt.id,
      },
      tasks,
      basePayoutCash: Math.round((template.basePay + extraPay) * payJitter * rankMult),
      diagnosisBonusCash: Math.round(template.diagBonus * payJitter * rankMult),
      maxSkillBonusCash: Math.round(280 * payJitter * rankMult),
      xpReward: 55 + (extraPay > 0 ? 15 : 0),
      houseId: house.id,
      houseName: house.name,
    };
  }

  if (jobType === 'custom_mod') {
    const modCategories: PartCategoryKey[] = isEv
      ? ['brakes', 'suspension', 'tires', 'frontAero', 'rearAero', 'forcedInduction', 'ecuTune', 'cooling', 'differential', 'weight']
      : [
          'forcedInduction',
          'ecuTune',
          'cooling',
          'intake',
          'exhaust',
          'cams',
          'engineBlock',
          'suspension',
          'transmission',
          'differential',
          'brakes',
          'tires',
          'frontAero',
          'rearAero',
          'bodyKit',
        ];

    const eligibleCats = shuffleArray(
      modCategories.filter(
        (cat) =>
          caps.allowedByCategory[cat]?.some((tier) => tier !== 'stock') &&
          !caps.lockReasonByCategory[cat] &&
          pickRandomValidPartOption(spec, cat) !== null
      )
    );
    const primaryCat = eligibleCats.length > 0 ? eligibleCats[0] : 'brakes';
    const primaryOpt = pickRandomValidPartOption(spec, primaryCat) ||
      pickRandomValidPartOption(spec, 'brakes') || {
        tier: 'slotted_sport',
        label: 'Slotted Sport Rotors',
        price: 1200,
      };

    const partDiff: 1 | 2 | 3 =
      primaryCat === 'forcedInduction' || primaryCat === 'engineBlock' || primaryOpt.price >= 4500
        ? 3
        : primaryOpt.price >= 1900
        ? 2
        : 1;

    const tasks: CustomerRequestedTask[] = [
      {
        id: `task_${uid}_mod1`,
        kind: 'part',
        label: `Install ${primaryOpt.label}`,
        category: primaryCat,
        tier: primaryOpt.tier,
        partLabel: primaryOpt.label,
        difficulty: partDiff,
        completed: false,
      },
    ];

    let partSummary = primaryOpt.label;
    let extraPartPay = 0;

    // ~35% chance for a 2-part performance build
    if (eligibleCats.length > 1 && Math.random() < 0.35) {
      const secCat = eligibleCats[1];
      const secOpt = pickRandomValidPartOption(spec, secCat);
      if (secOpt) {
        const secDiff: 1 | 2 | 3 =
          secCat === 'forcedInduction' || secCat === 'engineBlock' || secOpt.price >= 4500
            ? 3
            : secOpt.price >= 1900
            ? 2
            : 1;
        tasks.push({
          id: `task_${uid}_mod2`,
          kind: 'part',
          label: `Install ${secOpt.label}`,
          category: secCat,
          tier: secOpt.tier,
          partLabel: secOpt.label,
          difficulty: secDiff,
          completed: false,
        });
        partSummary = `${primaryOpt.label} + ${secOpt.label}`;
        extraPartPay = 360 + secDiff * 90;
      }
    }

    // Random visual/stance commission
    const visualKind = Math.floor(Math.random() * 3);
    let visualText = '';
    if (visualKind === 0) {
      const availPaints = CUSTOM_PAINT_COMMISSIONS.filter(
        (p) => p.hex.toLowerCase() !== basePaintHex.toLowerCase()
      );
      const paint = randPick(availPaints.length > 0 ? availPaints : CUSTOM_PAINT_COMMISSIONS);
      visualText = `respray in ${paint.label}`;
      tasks.push({
        id: `task_${uid}_vis`,
        kind: 'appearance',
        label: `Respray Body: ${paint.label}`,
        appearancePatch: { bodyColorHex: paint.hex, paintFinish: 'metallic' },
        difficulty: 1,
        completed: false,
      });
    } else if (visualKind === 1) {
      const availRims = CUSTOM_RIM_COMMISSIONS.filter(
        (r) => r.style !== initialModCfg.appearance.rimStyle
      );
      const rim = randPick(availRims.length > 0 ? availRims : CUSTOM_RIM_COMMISSIONS);
      visualText = `swap onto ${rim.label}`;
      tasks.push({
        id: `task_${uid}_vis`,
        kind: 'appearance',
        label: `Mount ${rim.label}`,
        appearancePatch: { rimStyle: rim.style },
        difficulty: 1,
        completed: false,
      });
    } else {
      const stance = randPick(STANCE_PRESETS);
      visualText = `dial in ${stance.label.toLowerCase()}`;
      tasks.push({
        id: `task_${uid}_tune`,
        kind: 'tuning',
        label: stance.label,
        tuningPatch: {
          rideHeightOffsetIn: stance.rideHeightOffsetIn,
          camberDeg: stance.camberDeg,
        },
        difficulty: 1,
        completed: false,
      });
    }

    const quoteFn = randPick(CUSTOM_MOD_QUOTES);

    return {
      id: `cust_${uid}`,
      customerName: customer.name,
      customerAvatar: customer.avatar,
      carId: spec.id,
      carName: spec.name,
      paintHex: basePaintHex,
      modConfig: initialModCfg,
      jobType: 'custom_mod',
      headline: `🎨 Custom Build: ${partSummary}`,
      customerQuote: quoteFn(spec.name, partSummary, visualText),
      requiresDiagnosis: false,
      diagnosedCorrectly: null,
      misdiagnoseCount: 0,
      revealedClues: [],
      tasks,
      basePayoutCash: Math.round((1150 + partDiff * 240 + extraPartPay) * payJitter * rankMult),
      diagnosisBonusCash: 0,
      maxSkillBonusCash: Math.round(320 * payJitter * rankMult),
      xpReward: 50 + (extraPartPay > 0 ? 15 : 0),
      houseId: house.id,
      houseName: house.name,
    };
  }

  // Known Direct Repair (~22%)
  const repairCats: PartCategoryKey[] = isEv
    ? ['brakes', 'tires', 'suspension', 'frontAero', 'rearAero', 'cooling', 'ecuTune', 'differential']
    : isDirect
    ? ['brakes', 'tires', 'exhaust', 'suspension', 'frontAero', 'cooling', 'ecuTune', 'differential']
    : ['brakes', 'exhaust', 'transmission', 'differential', 'tires', 'suspension', 'intake', 'cams', 'cooling', 'ecuTune'];
  const validRepairs = repairCats.filter(
    (c) =>
      caps.allowedByCategory[c]?.some((tier) => tier !== 'stock') &&
      !caps.lockReasonByCategory[c] &&
      pickRandomValidPartOption(spec, c) !== null
  );
  const chosenCat = validRepairs.length > 0 ? randPick(validRepairs) : 'brakes';
  const chosenOpt = pickRandomValidPartOption(spec, chosenCat) || {
    tier: 'slotted_sport',
    label: 'Slotted Sport Rotors',
    price: 1200,
  };
  const repairDiff: 1 | 2 | 3 =
    chosenCat === 'transmission' || chosenCat === 'suspension' || chosenCat === 'cams' ? 2 : 1;
  const repairQuoteFn = randPick(KNOWN_REPAIR_QUOTES);

  return {
    id: `cust_${uid}`,
    customerName: customer.name,
    customerAvatar: customer.avatar,
    carId: spec.id,
    carName: spec.name,
    paintHex: basePaintHex,
    modConfig: initialModCfg,
    jobType: 'known_repair',
    headline: `🔧 Direct Repair: ${chosenOpt.label}`,
    customerQuote: repairQuoteFn(spec.name, chosenOpt.label),
    requiresDiagnosis: false,
    diagnosedCorrectly: null,
    misdiagnoseCount: 0,
    revealedClues: [],
    tasks: [
      {
        id: `task_${uid}_rep`,
        kind: 'part',
        label: `Install & Calibrate ${chosenOpt.label}`,
        category: chosenCat,
        tier: chosenOpt.tier,
        partLabel: chosenOpt.label,
        difficulty: repairDiff,
        completed: false,
      },
    ],
    basePayoutCash: Math.round((880 + repairDiff * 180) * payJitter * rankMult),
    diagnosisBonusCash: 0,
    maxSkillBonusCash: Math.round(240 * payJitter * rankMult),
    xpReward: 40,
    houseId: house.id,
    houseName: house.name,
  };
}
