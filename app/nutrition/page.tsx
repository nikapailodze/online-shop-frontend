"use client";

/*
 * Nutrition Diary - AI-assisted nutrition tracking for Endopail patients.
 * The user sets a goal (General, Weight loss, Diabetes, PCOS) with daily
 * targets, logs meals, and gets:
 *   - live daily totals          (Oracle trigger TRG_MEALLOGS_DAILY)
 *   - over-target alerts         (Oracle trigger TRG_MEALLOGS_DAILY)
 *   - smart food suggestions     (Oracle function FN_FOOD_SCORE + rules)
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";
import { API_BASE_URL } from "../lib/api";
import { getStoredToken, getStoredUser, getUserFromToken } from "../lib/auth";
import MealPlan from "./MealPlan/MealPlan";
import { useLanguage } from "../Context/LanguageContext";

type Goal = "General" | "Weight loss" | "Diabetes" | "PCOS";
type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";

type Food = {
  id: number;
  name: string;
  category: string;
  servingSize: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  glycemicIndex: number;
};

type Target = {
  goal: Goal;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  sugar: number;
  sodium: number;
};

type DayData = {
  date: string;
  target: Target | null;
  totals: {
    calories: number;
    carbs: number;
    protein: number;
    fat: number;
    fiber: number;
    sugar: number;
    sodium: number;
    mealCount: number;
  };
  meals: Array<{
    id: number;
    mealType: MealType;
    servings: number;
    foodId: number;
    foodName: string;
    servingSize: string;
    calories: number;
    carbs: number;
    protein: number;
    sugar: number;
  }>;
  alerts: Array<{ id: number; nutrient: string; message: string }>;
  insights: string[];
  suggestions: Array<{ food: Food; score: number; reasons: string[] }>;
};

const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];
const GOALS: Goal[] = ["General", "Weight loss", "Diabetes", "PCOS"];
const TARGET_FIELDS: Array<{ key: keyof Omit<Target, "goal">; label: string; unit: string }> = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "sugar", label: "Sugar", unit: "g" },
  { key: "sodium", label: "Sodium", unit: "mg" },
];

// Today's date in the user's local time zone (YYYY-MM-DD)
const today = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

export default function NutritionPage() {
  const router = useRouter();
  const { language } = useLanguage();
  const [tab, setTab] = useState<"diary" | "plan">("diary");
  const [date, setDate] = useState(today);
  const [foods, setFoods] = useState<Food[]>([]);
  const [goalDefaults, setGoalDefaults] = useState<Record<Goal, Omit<Target, "goal">> | null>(null);
  const [day, setDay] = useState<DayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showTargets, setShowTargets] = useState(false);
  const [targetForm, setTargetForm] = useState<Target | null>(null);
  const [mealForm, setMealForm] = useState({
    foodId: "",
    servings: "1",
    mealType: "Breakfast" as MealType,
  });

  // Small fetch helper that adds the login token and reads API errors
  const api = useCallback(async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    const token = getStoredToken();
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.headers ?? {}),
        },
      });
    } catch {
      // Network error: the browser shows only "Failed to fetch"
      throw new Error("Can't connect to the server right now. Please try again in a moment.");
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const message = Array.isArray(body?.message) ? body.message.join(", ") : body?.message;
      throw new Error(message ?? "Something went wrong.");
    }
    return body as T;
  }, []);

  // Redirect to login when there is no signed-in user
  useEffect(() => {
    if (!(getStoredUser() ?? getUserFromToken()) || !getStoredToken()) {
      router.push("/login");
    }
  }, [router]);

  // Load the food list and goal presets once
  useEffect(() => {
    Promise.all([
      api<Food[]>("/api/Nutrition/foods"),
      api<Record<Goal, Omit<Target, "goal">>>("/api/Nutrition/goals"),
    ])
      .then(([foodList, defaults]) => {
        setFoods(foodList);
        setGoalDefaults(defaults);
        setMealForm((current) => ({
          ...current,
          foodId: current.foodId || String(foodList[0]?.id ?? ""),
        }));
      })
      .catch((loadError) => setError(loadError.message));
  }, [api]);

  // Load the diary whenever the date changes
  const loadDay = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<DayData>(`/api/Nutrition/day?date=${date}`);
      setDay(data);
      if (!data.target) setShowTargets(true);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load diary.");
    } finally {
      setLoading(false);
    }
  }, [api, date]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  // Pre-fill the targets form from saved targets or the goal presets
  useEffect(() => {
    if (day?.target) {
      setTargetForm(day.target);
    } else if (goalDefaults && !targetForm) {
      setTargetForm({ goal: "General", ...goalDefaults.General });
    }
  }, [day?.target, goalDefaults, targetForm]);

  const selectedFood = useMemo(
    () => foods.find((food) => String(food.id) === mealForm.foodId),
    [foods, mealForm.foodId],
  );

  const foodsByCategory = useMemo(() => {
    const groups = new Map<string, Food[]>();
    foods.forEach((food) => {
      groups.set(food.category, [...(groups.get(food.category) ?? []), food]);
    });
    return [...groups.entries()];
  }, [foods]);

  const addMeal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const data = await api<DayData>("/api/Nutrition/meals", {
        method: "POST",
        body: JSON.stringify({
          foodId: Number(mealForm.foodId),
          servings: Number(mealForm.servings),
          mealType: mealForm.mealType,
          date,
        }),
      });
      setDay(data);
      setMealForm((current) => ({ ...current, servings: "1" }));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to add meal.");
    } finally {
      setSaving(false);
    }
  };

  const quickAdd = (foodId: number) => {
    setMealForm((current) => ({ ...current, foodId: String(foodId), servings: "1" }));
    document.getElementById("add-meal")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const removeMeal = async (mealId: number) => {
    setError(null);
    try {
      setDay(await api<DayData>(`/api/Nutrition/meals/${mealId}`, { method: "DELETE" }));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Unable to remove meal.");
    }
  };

  const saveTargets = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!targetForm) return;
    setSaving(true);
    setError(null);
    try {
      await api<Target>("/api/Nutrition/target", {
        method: "PUT",
        body: JSON.stringify(targetForm),
      });
      setShowTargets(false);
      await loadDay();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save targets.");
    } finally {
      setSaving(false);
    }
  };

  const changeGoal = (goal: Goal) => {
    if (!goalDefaults) return;
    setTargetForm({ goal, ...goalDefaults[goal] });
  };

  // "Use as my diary targets" from the meal plan: pre-fill the targets form
  const applyPlanTargets = (targets: Omit<Target, "goal">) => {
    setTargetForm((current) => ({ goal: current?.goal ?? "General", ...targets }));
    setShowTargets(true);
    setTab("diary");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const target = day?.target;
  const totals = day?.totals;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Endopail · AI-assisted nutrition</p>
          <h1 className={styles.title}>
            {tab === "diary"
              ? language === "ka" ? "კვების დღიური" : "Nutrition Diary"
              : language === "ka" ? "ჩემი კვების გეგმა" : "My Meal Plan"}
          </h1>
          {tab === "diary" && target ? (
            <p className={styles.goal}>
              Goal: <strong>{target.goal}</strong> ·{" "}
              <button type="button" className={styles.linkButton} onClick={() => setShowTargets((open) => !open)}>
                {showTargets ? "Hide targets" : "Edit targets"}
              </button>
            </p>
          ) : null}
        </div>
        {tab === "diary" ? (
        <label className={styles.dateLabel}>
          Day
          <input
            type="date"
            className={styles.input}
            value={date}
            max={today()}
            onChange={(event) => event.target.value && setDate(event.target.value)}
          />
        </label>
        ) : null}
      </header>

      <div className={styles.goalRow} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "diary"}
          className={tab === "diary" ? styles.chipActive : styles.chip}
          onClick={() => setTab("diary")}
        >
          {language === "ka" ? "დღიური" : "Diary"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "plan"}
          className={tab === "plan" ? styles.chipActive : styles.chip}
          onClick={() => setTab("plan")}
        >
          {language === "ka" ? "ჩემი გეგმა" : "My plan"}
        </button>
      </div>

      {tab === "plan" ? <MealPlan onUseTargets={applyPlanTargets} /> : null}

      {tab === "diary" ? (
      <>
      {error ? <p className={styles.error}>{error}</p> : null}

      {/* Goal and daily targets */}
      {showTargets && targetForm ? (
        <form className={styles.card} onSubmit={saveTargets}>
          <h2 className={styles.cardTitle}>Your goal and daily targets</h2>
          <div className={styles.goalRow}>
            {GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                className={targetForm.goal === goal ? styles.chipActive : styles.chip}
                onClick={() => changeGoal(goal)}
              >
                {goal}
              </button>
            ))}
          </div>
          <div className={styles.targetGrid}>
            {TARGET_FIELDS.map((field) => (
              <label key={field.key} className={styles.field}>
                {field.label} ({field.unit})
                <input
                  type="number"
                  min={1}
                  className={styles.input}
                  value={targetForm[field.key]}
                  onChange={(event) =>
                    setTargetForm({ ...targetForm, [field.key]: Number(event.target.value) })
                  }
                />
              </label>
            ))}
          </div>
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={saving}>
              {saving ? "Saving..." : "Save targets"}
            </button>
          </div>
        </form>
      ) : null}

      {loading && !day ? <p className={styles.muted}>Loading diary...</p> : null}

      {day && totals ? (
        <div className={styles.layout}>
          <div className={styles.column}>
            {/* Progress against targets */}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Today&apos;s totals</h2>
              <div className={styles.bars}>
                {TARGET_FIELDS.map((field) => {
                  const value = totals[field.key];
                  const goal = target?.[field.key];
                  const pct = goal ? Math.min((value / goal) * 100, 100) : 0;
                  const over = goal !== undefined && value > goal;
                  return (
                    <div key={field.key} className={styles.barRow}>
                      <div className={styles.barLabel}>
                        <span>{field.label}</span>
                        <span className={over ? styles.over : undefined}>
                          {Math.round(value)}
                          {goal ? ` / ${goal}` : ""} {field.unit}
                        </span>
                      </div>
                      <div className={styles.barTrack}>
                        <div
                          className={over ? styles.barFillOver : pct >= 80 ? styles.barFillWarn : styles.barFill}
                          style={{ width: `${goal ? pct : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Alerts raised by the database trigger */}
            {day.alerts.length > 0 ? (
              <section className={styles.alertCard}>
                <h2 className={styles.cardTitle}>Alerts</h2>
                <ul className={styles.alertList}>
                  {day.alerts.map((alert) => (
                    <li key={alert.id}>{alert.message}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Add a meal */}
            <form id="add-meal" className={styles.card} onSubmit={addMeal}>
              <h2 className={styles.cardTitle}>Log a meal</h2>
              <div className={styles.mealGrid}>
                <label className={styles.field}>
                  Meal
                  <select
                    className={styles.input}
                    value={mealForm.mealType}
                    onChange={(event) =>
                      setMealForm({ ...mealForm, mealType: event.target.value as MealType })
                    }
                  >
                    {MEAL_TYPES.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
                <label className={`${styles.field} ${styles.wide}`}>
                  Food
                  <select
                    className={styles.input}
                    value={mealForm.foodId}
                    onChange={(event) => setMealForm({ ...mealForm, foodId: event.target.value })}
                  >
                    {foodsByCategory.map(([category, items]) => (
                      <optgroup key={category} label={category}>
                        {items.map((food) => (
                          <option key={food.id} value={food.id}>
                            {food.name} - {food.servingSize}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label className={styles.field}>
                  Servings
                  <input
                    type="number"
                    min={0.25}
                    max={10}
                    step={0.25}
                    className={styles.input}
                    value={mealForm.servings}
                    onChange={(event) => setMealForm({ ...mealForm, servings: event.target.value })}
                  />
                </label>
              </div>
              {selectedFood ? (
                <p className={styles.muted}>
                  Per serving: {selectedFood.calories} kcal · {selectedFood.carbs} g carbs ·{" "}
                  {selectedFood.protein} g protein · {selectedFood.sugar} g sugar · GI{" "}
                  {selectedFood.glycemicIndex}
                </p>
              ) : null}
              <div className={styles.actions}>
                <button type="submit" className={styles.primary} disabled={saving || !mealForm.foodId}>
                  {saving ? "Adding..." : "Add to diary"}
                </button>
              </div>
            </form>

            {/* Meals grouped by meal type */}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Meals</h2>
              {day.meals.length === 0 ? <p className={styles.muted}>No meals logged for this day.</p> : null}
              {MEAL_TYPES.map((type) => {
                const meals = day.meals.filter((meal) => meal.mealType === type);
                if (meals.length === 0) return null;
                return (
                  <div key={type} className={styles.mealGroup}>
                    <h3 className={styles.mealType}>{type}</h3>
                    {meals.map((meal) => (
                      <div key={meal.id} className={styles.mealRow}>
                        <div>
                          <strong>{meal.foodName}</strong>
                          <span className={styles.muted}>
                            {" "}
                            × {meal.servings} ({meal.servingSize})
                          </span>
                          <div className={styles.muted}>
                            {Math.round(meal.calories)} kcal · {meal.carbs} g carbs · {meal.protein} g protein ·{" "}
                            {meal.sugar} g sugar
                          </div>
                        </div>
                        <button type="button" className={styles.remove} onClick={() => removeMeal(meal.id)}>
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </section>
          </div>

          <aside className={styles.column}>
            {/* Rule-based insights */}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Insights</h2>
              <ul className={styles.insights}>
                {day.insights.map((insight) => (
                  <li key={insight}>{insight}</li>
                ))}
              </ul>
            </section>

            {/* Smart suggestions ranked by FN_FOOD_SCORE */}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>Smart suggestions</h2>
              <p className={styles.muted}>
                Foods that fit what is left of today&apos;s budget, ranked for your goal.
              </p>
              {day.suggestions.length === 0 ? (
                <p className={styles.muted}>Set your targets to get suggestions.</p>
              ) : (
                <div className={styles.suggestions}>
                  {day.suggestions.map((suggestion) => (
                    <div key={suggestion.food.id} className={styles.suggestion}>
                      <div className={styles.suggestionHead}>
                        <strong>{suggestion.food.name}</strong>
                        <span className={styles.score}>score {suggestion.score}</span>
                      </div>
                      <span className={styles.muted}>
                        {suggestion.food.servingSize} · {suggestion.food.calories} kcal ·{" "}
                        {suggestion.food.carbs} g carbs
                      </span>
                      <ul className={styles.reasons}>
                        {suggestion.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        className={styles.secondary}
                        onClick={() => quickAdd(suggestion.food.id)}
                      >
                        Use this
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      ) : null}
      </>
      ) : null}
    </div>
  );
}
