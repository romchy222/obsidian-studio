export type AttributeId = 'health' | 'intellect' | 'spirit' | 'social' | 'career' | 'finance';

export type AccentId = 'violet' | 'blue' | 'cyan' | 'emerald' | 'amber' | 'rose';

export type KairosSectionId =
  | 'hq'
  | 'map'
  | 'lab'
  | 'graph'
  | 'goals'
  | 'habits'
  | 'journals'
  | 'body'
  | 'health'
  | 'training'
  | 'nutrition'
  | 'finance'
  | 'people'
  | 'knowledge'
  | 'dictionaries'
  | 'profile';

export interface ProfileData {
  name: string;
  sex: 'male' | 'female';
  birth: string; // YYYY-MM-DD
  height: number; // cm
  endHour: number; // 0..6
  mission: string;
  accent: AccentId;
  theme: 'dark' | 'light';
  /** Horizon in years to reach Level 100 at ~80% consistency (default 30, customizable e.g. 1..50) */
  targetYears: number;
  lastBackup: string; // YYYY-MM-DD
  customQuestions: string[];
  activityFactor: number; // 1.2 | 1.375 | 1.55 | 1.725 | 1.9
  nutritionGoal: 'maintain' | 'cut' | 'bulk';
}

export interface HabitItem {
  id: string;
  attr: AttributeId;
  title: string;
  kind: 'binary' | 'numeric';
  norm: number; // 1 for binary
  unit: string;
  temporaryDays?: number;
  created: string;
  archived: boolean;
}

/** marks[date][habitId] = numeric value (0/1 for binary, or count for numeric) */
export type HabitMarksMap = Record<string, Record<string, number>>;

export interface GoalTask {
  id: string;
  title: string;
  dueDate?: string; // YYYY-MM-DD
  done: boolean;
}

export interface GoalProject {
  id: string;
  title: string;
  tasks: GoalTask[];
}

export interface GoalKpi {
  id: string;
  title: string;
  current: number;
  target: number;
  unit: string;
}

export interface YearlyGoal {
  id: string;
  year: number;
  attr: AttributeId;
  title: string;
  status: 'draft' | 'active';
  created: string;
  recordG: number; // max progress 0..1 ever reached
  projects: GoalProject[];
  kpis: GoalKpi[];
}

/** Requirement #2: Start + Weekly body measurements with L/R limbs */
export interface BodyMeasurement {
  id: string;
  date: string;
  isStart?: boolean;
  weight?: number; // kg
  neck?: number; // cm
  chest?: number; // cm
  waist?: number; // cm
  hip?: number; // cm (for US Navy female / WHR)
  bicepLeft?: number;
  bicepRight?: number;
  forearmLeft?: number;
  forearmRight?: number;
  thighLeft?: number;
  thighRight?: number;
  calfLeft?: number;
  calfRight?: number;
  note?: string;
}

/** Requirement #5 & #6: Health Tracker */
export interface MedicationCourse {
  id: string;
  name: string;
  category: 'medication' | 'supplement' | 'vitamin';
  dosage: string;
  schedule: string; // e.g. "2 раза в день после еды"
  startDate: string;
  endDate?: string;
  active: boolean;
  /** dates checked off YYYY-MM-DD[] */
  takenDates: string[];
  notes?: string;
}

export interface LabTestResult {
  id: string;
  date: string;
  kind: 'analysis' | 'instrumental';
  name: string;
  value: string;
  unit: string;
  reference: string;
  status: 'normal' | 'borderline' | 'abnormal';
  notes?: string;
}

export interface IllnessRecord {
  id: string;
  startDate: string;
  endDate?: string;
  title: string;
  symptoms: string;
  treatment: string;
  severity: 'mild' | 'moderate' | 'severe';
}

export interface VitalsLog {
  id: string;
  date: string;
  sleepHours?: number;
  sleepQuality?: number; // 1..5
  pulse?: number; // bpm
  systolic?: number; // mmHg
  diastolic?: number; // mmHg
  note?: string;
}

export interface HealthData {
  courses: MedicationCourse[];
  labs: LabTestResult[];
  illnesses: IllnessRecord[];
  vitals: VitalsLog[];
}

/** Training */
export type MuscleGroup = 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core' | 'full';

export interface ExerciseDef {
  code: string; // 'b01'..'b46' or 'u:...'
  name: string;
  group: MuscleGroup;
  kind: 'w' | 'b' | 't'; // weighted, bodyweight, time
  custom?: boolean;
  archived?: boolean;
}

export interface TrainingSet {
  id: string;
  date: string;
  ex: string;
  reps: number;
  load: number; // kg
  secs: number;
}

/** Nutrition + Requirement #4 Recipes */
export interface FoodItem {
  code: string;
  name: string;
  kcal: number; // per 100g
  p: number;
  f: number;
  c: number;
  fiber?: number;
  sodium?: number; // mg
  potassium?: number; // mg
  calcium?: number; // mg
  iron?: number; // mg
  magnesium?: number; // mg
  vitC?: number; // mg
  vitD?: number; // mcg
  vitB12?: number; // mcg
  custom?: boolean;
  favorite?: boolean;
  archived?: boolean;
}

export interface RecipeIngredient {
  foodCode: string;
  grams: number;
}

export interface NutritionRecipe {
  id: string;
  name: string;
  servings: number;
  ingredients: RecipeIngredient[];
  instructions?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealLogEntry {
  id: string;
  date: string;
  meal: MealType;
  foodCode?: string;
  recipeId?: string;
  label: string;
  grams: number;
  kcal: number;
  p: number;
  f: number;
  c: number;
  fiber?: number;
}

export interface WaterLogEntry {
  id: string;
  date: string;
  ml: number;
  time: string;
}

/** Finance */
export interface FinanceAccount {
  id: string;
  name: string;
  start: number; // RUB
  opened: string;
  archived: boolean;
}

export interface FinanceCategory {
  id: string;
  name: string;
  type: 'e' | 'i';
  archived: boolean;
}

export interface FinanceOperation {
  id: string;
  date: string;
  kind: 'e' | 'i' | 't' | 'p' | 'm'; // expense, income, transfer, adj+, adj-
  acc: string;
  acc2?: string;
  cat?: string;
  amt: number; // RUB
  note: string;
}

/** Requirement #5 & #7: People CRM + Linked Reflections */
export interface PersonDossier {
  id: string;
  name: string;
  role: string; // Друг, Коллега, Семья, Ментор, Партнёр...
  phone?: string;
  email?: string;
  telegram?: string;
  socials?: string;
  birthday?: string;
  tags: string[];
  notes: string;
  created: string;
}

export interface JournalPersonLink {
  personId: string;
  impact: 'positive' | 'neutral' | 'challenging';
  note?: string;
}

export type ReflectionPeriod = 'day' | 'week' | 'year' | 'stage';

export interface JournalEntry {
  id: string;
  period: ReflectionPeriod;
  date: string; // YYYY-MM-DD (or week/year label)
  title: string;
  answers: Record<string, string>;
  boolAnswers?: Record<string, boolean>;
  who5?: number[]; // 5 items 0..5 -> *4 = 0..100
  swls?: number[]; // 5 items 1..7 -> 5..35
  people: JournalPersonLink[];
  createdAt: number;
}

/** Knowledge Resources & Quotes */
export type ResourceType = 'book' | 'video' | 'movie' | 'article';

export interface KnowledgeResource {
  id: string;
  type: ResourceType;
  subType?: 'nonfiction' | 'fiction' | 'series';
  title: string;
  author?: string;
  year?: string;
  url?: string;
  status: 'planned' | 'in_progress' | 'done' | 'dropped';
  dropReason?: string;
  /** Questionnaire answers: null means "Не применимо", else 1 | 3.25 | 5.5 | 7.75 | 10 */
  scores: Array<number | null>;
  seasons?: Array<{ season: number; episodes: number; watched: number }>;
  notes?: string;
  created: string;
}

export interface KnowledgeQuote {
  id: string;
  text: string;
  source: string;
  created: string;
}

/** Dictionaries & SM-2 */
export interface DictWord {
  id: string;
  lang: string; // 'Русский', 'Английский', ...
  word: string;
  translation: string;
  example?: string;
  created: string;
  // SM-2 fields (foreign languages)
  ef: number; // default 2.5
  interval: number; // days
  reps: number;
  nextReview: string; // YYYY-MM-DD
}

/** Requirement #8: Desktop PC Reminders */
export interface ReminderItem {
  id: string;
  title: string;
  category: 'habit' | 'health' | 'water' | 'body' | 'journal' | 'backup' | 'custom';
  time: string; // HH:MM
  repeat: 'daily' | 'weekly' | 'once';
  weekday?: number; // 0=Sun..6=Sat for weekly
  enabled: boolean;
  lastTriggeredDate?: string;
}

export interface KairosState {
  profile: ProfileData;
  habits: HabitItem[];
  marks: HabitMarksMap;
  goals: YearlyGoal[];
  pauseDays: string[]; // YYYY-MM-DD[]
  body: BodyMeasurement[];
  health: HealthData;
  customExercises: ExerciseDef[];
  trainingSets: TrainingSet[];
  customFoods: FoodItem[];
  favoriteFoodCodes: string[];
  recipes: NutritionRecipe[];
  mealLogs: MealLogEntry[];
  waterLogs: WaterLogEntry[];
  accounts: FinanceAccount[];
  categories: FinanceCategory[];
  operations: FinanceOperation[];
  people: PersonDossier[];
  journals: JournalEntry[];
  resources: KnowledgeResource[];
  quotes: KnowledgeQuote[];
  words: DictWord[];
  reminders: ReminderItem[];
}
