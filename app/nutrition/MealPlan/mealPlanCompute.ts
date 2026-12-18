import { PATTERN_LEVELS, portionsForLevel, type GroupId } from "./mealPlanData";

export type Sex = "female" | "male";
export type Activity = "low" | "moderate" | "high";
export type Stage = "none" | "preg1" | "preg2" | "preg3" | "lact1" | "lact2";
export type WeightGoal = "maintain" | "healthy";

export type PlanInput = {
  age: string;
  sex: Sex;
  weight: string;
  height: string;
  activity: Activity;
  stage: Stage;
  goal: WeightGoal;
};

export type PlanResult =
  | { ok: false; reason: "incomplete" | "tooYoung" | "outOfRange" }
  | {
      ok: true;
      bmi: number;
      bmr: number;
      kcal: number; // rounded daily energy estimate
      level: number; // portion pattern used (1200-3200)
      usedHealthyWeight: boolean;
      healthyWeight: number | null;
      portions: Record<GroupId, number>;
      sugarMaxG: number;
      waterLiters: number;
    };

// Physical activity level multipliers (moderate activity per day)
const ACTIVITY_FACTOR: Record<Activity, number> = {
  low: 1.4, // under 30 min
  moderate: 1.6, // 30-60 min
  high: 1.8, // over 60 min
};

// Extra energy for pregnancy and breastfeeding (IOM DRI for energy, 2005)
const STAGE_EXTRA: Record<Stage, number> = {
  none: 0,
  preg1: 0,
  preg2: 340,
  preg3: 452,
  lact1: 330, // first 6 months
  lact2: 400, // 7-12 months
};

const num = (value: string) => {
  const parsed = Number(String(value ?? "").replace(",", ".").trim());
  return Number.isFinite(parsed) ? parsed : NaN;
};

// Basal metabolic rate, kcal/day.
// Adults: Mifflin-St Jeor. Ages 10-17: WHO/Schofield (weight only).
export function basalMetabolicRate(age: number, sex: Sex, weight: number, height: number) {
  if (age < 18) {
    return sex === "male" ? 17.5 * weight + 651 : 12.2 * weight + 746;
  }
  const base = 10 * weight + 6.25 * height - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

export function computePlan(input: PlanInput): PlanResult {
  const age = num(input.age);
  const weight = num(input.weight);
  const height = num(input.height);

  if (![age, weight, height].every((value) => Number.isFinite(value) && value > 0)) {
    return { ok: false, reason: "incomplete" };
  }
  if (age < 10) return { ok: false, reason: "tooYoung" };
  if (age > 110 || weight < 25 || weight > 300 || height < 100 || height > 250) {
    return { ok: false, reason: "outOfRange" };
  }

  const heightM = height / 100;
  const bmi = weight / (heightM * heightM);
  const pregnantOrNursing = input.sex === "female" && input.stage !== "none";

  // "Healthy weight" goal: plan for the weight at BMI 24.9 (adults only,
  // not during pregnancy or breastfeeding).
  const healthyWeight = 24.9 * heightM * heightM;
  const usedHealthyWeight =
    input.goal === "healthy" && age >= 18 && !pregnantOrNursing && bmi >= 25;
  const planWeight = usedHealthyWeight ? healthyWeight : weight;

  const bmr = basalMetabolicRate(age, input.sex, planWeight, height);
  let kcal = bmr * ACTIVITY_FACTOR[input.activity];
  if (pregnantOrNursing) kcal += STAGE_EXTRA[input.stage];

  // Never plan below current-weight maintenance minus 600 kcal, or 1200 kcal
  if (usedHealthyWeight) {
    const maintenance = basalMetabolicRate(age, input.sex, weight, height) * ACTIVITY_FACTOR[input.activity];
    kcal = Math.max(kcal, maintenance - 600);
  }
  kcal = Math.max(1200, kcal);

  const rounded = Math.round(kcal / 100) * 100;
  const level = PATTERN_LEVELS.reduce((best, current) =>
    Math.abs(current - kcal) < Math.abs(best - kcal) ? current : best,
  );

  return {
    ok: true,
    bmi,
    bmr,
    kcal: rounded,
    level,
    usedHealthyWeight,
    healthyWeight: bmi >= 25 && age >= 18 ? healthyWeight : null,
    portions: portionsForLevel(level),
    sugarMaxG: Math.round((rounded * 0.1) / 4), // WHO: free sugars < 10% of energy
    waterLiters: input.sex === "male" ? 2.5 : 2.0, // EFSA adequate intake
  };
}

// Suggested daily targets for the Nutrition Diary, derived from the plan.
export function diaryTargetsFromPlan(kcal: number) {
  return {
    calories: kcal,
    carbs: Math.round((kcal * 0.5) / 4),
    protein: Math.round((kcal * 0.2) / 4),
    fat: Math.round((kcal * 0.3) / 9),
    sugar: Math.round((kcal * 0.1) / 4),
    sodium: 2000,
  };
}
