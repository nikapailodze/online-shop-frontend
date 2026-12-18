export type GroupId = "veg" | "fruit" | "grains" | "protein" | "dairy" | "fats";
export type MealId = "breakfast" | "lunch" | "dinner" | "snack";
export type Unit = "g" | "ml" | "pcs";
export type Text = { en: string; ka: string };

export type FoodGroup = { id: GroupId; name: Text; portion: Text; emoji: string };

export type FoodItem = {
  id: string;
  group: GroupId;
  name: Text;
  portion: Text;
  amount: number;
  unit: Unit;
  emoji: string | null;
};

export type MealInfo = { id: MealId; name: Text; emoji: string };
export type MealIdea = { id: string; meal: MealId; name: Text; foods: string[] };

export type Catalog = {
  groups: FoodGroup[];
  foods: FoodItem[];
  meals: MealInfo[];
  ideas: MealIdea[];
  days: Text[];
};

export type PlanInput = {
  age: string;
  sex: "female" | "male";
  weight: string;
  height: string;
  activity: "low" | "moderate" | "high";
  stage: "none" | "preg1" | "preg2" | "preg3" | "lact1" | "lact2";
  goal: "maintain" | "healthy";
};

export type DiaryTargets = {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  sugar: number;
  sodium: number;
};

export type PlanResult =
  | { ok: false; reason: "incomplete" | "tooYoung" | "outOfRange" }
  | {
      ok: true;
      bmi: number;
      kcal: number;
      level: number;
      usedHealthyWeight: boolean;
      healthyWeight: number | null;
      portions: Record<GroupId, number>;
      sugarMaxG: number;
      waterLiters: number;
      diaryTargets: DiaryTargets;
    };

export type Entry = { key: string; foodId: string; meal: MealId };
export type Week = Entry[][];

export type ShoppingSection = {
  group: GroupId;
  items: Array<{ foodId: string; amount: number; unit: Unit }>;
};

export type SavedPlan = {
  input: PlanInput;
  name: string;
  week: Week;
  checked: string[];
  result: PlanResult;
  shopping: ShoppingSection[];
  updatedAtUtc: string | null;
};
