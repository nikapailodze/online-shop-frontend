"use client";

/*
 * My Meal Plan - estimates daily energy, turns it into portions per food
 * group, lets the user build a weekly menu from local foods, and makes a
 * shopping list. Everything runs in the browser; the plan is kept in
 * localStorage so it survives a page reload.
 */
import { useEffect, useMemo, useState } from "react";
import styles from "./MealPlan.module.css";
import { useLanguage } from "../../Context/LanguageContext";
import { GroupIcon, PlateIllustration } from "./FoodIcons";
import {
  DAY_NAMES,
  FOOD_BY_ID,
  FOOD_GROUPS,
  FOODS,
  GROUP_BY_ID,
  MEALS,
  MEAL_NAMES,
  type GroupId,
  type MealId,
  type Text,
  type Unit,
} from "./mealPlanData";
import {
  computePlan,
  diaryTargetsFromPlan,
  type Activity,
  type PlanInput,
  type Sex,
  type Stage,
  type WeightGoal,
} from "./mealPlanCompute";

type Entry = { key: string; foodId: string; meal: MealId };
type Week = Entry[][]; // 7 days

const STORAGE_KEY = "endopai-meal-plan-v1";
const emptyWeek = (): Week => Array.from({ length: 7 }, () => []);

const DEFAULT_INPUT: PlanInput = {
  age: "",
  sex: "female",
  weight: "",
  height: "",
  activity: "low",
  stage: "none",
  goal: "maintain",
};

type Props = {
  /* Called with diary targets when the user wants to use the plan in the diary */
  onUseTargets?: (targets: ReturnType<typeof diaryTargetsFromPlan>) => void;
};

export default function MealPlan({ onUseTargets }: Props) {
  const { language } = useLanguage();
  const t = (text: Text) => text[language];
  const L = (en: string, ka: string) => (language === "ka" ? ka : en);

  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [name, setName] = useState("");
  const [week, setWeek] = useState<Week>(emptyWeek);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7); // Monday = 0
  const [meal, setMeal] = useState<MealId>("breakfast");
  const [openGroup, setOpenGroup] = useState<GroupId>("veg");
  const [loaded, setLoaded] = useState(false);

  // Restore a saved plan
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.input) setInput({ ...DEFAULT_INPUT, ...saved.input });
      if (typeof saved?.name === "string") setName(saved.name);
      if (Array.isArray(saved?.week) && saved.week.length === 7) {
        setWeek(
          saved.week.map((entries: Entry[]) =>
            Array.isArray(entries) ? entries.filter((entry) => FOOD_BY_ID[entry?.foodId]) : [],
          ),
        );
      }
    } catch {
      // ignore broken or blocked storage
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ input, name, week }));
    } catch {
      // storage may be full or blocked; the plan still works for this visit
    }
  }, [input, name, week, loaded]);

  const plan = useMemo(() => computePlan(input), [input]);
  const set = <K extends keyof PlanInput>(key: K, value: PlanInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const dayEntries = week[day];
  const countsFor = (entries: Entry[]) => {
    const counts: Record<GroupId, number> = { veg: 0, fruit: 0, grains: 0, protein: 0, dairy: 0, fats: 0 };
    entries.forEach((entry) => {
      counts[FOOD_BY_ID[entry.foodId].group] += 1;
    });
    return counts;
  };
  const dayCounts = countsFor(dayEntries);

  const addFood = (foodId: string) =>
    setWeek((current) =>
      current.map((entries, index) =>
        index === day
          ? [...entries, { key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, foodId, meal }]
          : entries,
      ),
    );
  const removeEntry = (key: string) =>
    setWeek((current) => current.map((entries, index) => (index === day ? entries.filter((e) => e.key !== key) : entries)));
  const clearDay = () => setWeek((current) => current.map((entries, index) => (index === day ? [] : entries)));
  const copyToWeek = () =>
    setWeek((current) =>
      current.map((_, index) =>
        current[day].map((entry) => ({ ...entry, key: `${entry.key}-d${index}` })),
      ),
    );

  // Shopping list for the whole week, grouped by food group
  const shopping = useMemo(() => {
    const totals = new Map<string, { count: number; amount: number }>();
    week.flat().forEach((entry) => {
      const food = FOOD_BY_ID[entry.foodId];
      const current = totals.get(food.id) ?? { count: 0, amount: 0 };
      totals.set(food.id, { count: current.count + 1, amount: current.amount + food.amount });
    });
    return FOOD_GROUPS.map((group) => ({
      group,
      items: FOODS.filter((food) => food.group === group.id && totals.has(food.id)).map((food) => ({
        food,
        ...totals.get(food.id)!,
      })),
    })).filter((section) => section.items.length > 0);
  }, [week]);

  const formatAmount = (amount: number, unit: Unit) => {
    if (unit === "pcs") return L(`${amount} pcs`, `${amount} ც`);
    if (amount >= 1000) {
      const big = (amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1);
      return unit === "g" ? L(`${big} kg`, `${big} კგ`) : L(`${big} L`, `${big} ლ`);
    }
    return unit === "g" ? L(`${amount} g`, `${amount} გ`) : L(`${amount} ml`, `${amount} მლ`);
  };

  const fmtPortions = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

  const daysPlanned = week.filter((entries) => entries.length > 0).length;

  return (
    <div className={styles.wrap}>
      <div className={styles.layout}>
        {/* ---------- Your data ---------- */}
        <form className={styles.card} onSubmit={(event) => event.preventDefault()}>
          <h2 className={styles.cardTitle}>{L("Your details", "შენი მონაცემები")}</h2>

          <div className={styles.chipRow}>
            {(["female", "male"] as Sex[]).map((sex) => (
              <button
                key={sex}
                type="button"
                className={input.sex === sex ? styles.chipActive : styles.chip}
                onClick={() => setInput((current) => ({ ...current, sex, stage: sex === "male" ? "none" : current.stage }))}
              >
                {sex === "female" ? L("Female", "ქალი") : L("Male", "მამაკაცი")}
              </button>
            ))}
          </div>

          <div className={styles.inputGrid}>
            {(
              [
                ["age", L("Age", "ასაკი"), L("years", "წელი")],
                ["weight", L("Weight", "წონა"), L("kg", "კგ")],
                ["height", L("Height", "სიმაღლე"), L("cm", "სმ")],
              ] as const
            ).map(([key, label, unit]) => (
              <label key={key} className={styles.field}>
                {label}
                <span className={styles.unitInput}>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    className={styles.inputBare}
                    value={input[key]}
                    onChange={(event) => set(key, event.target.value)}
                  />
                  <span className={styles.unit}>{unit}</span>
                </span>
              </label>
            ))}
          </div>

          <div className={styles.field}>
            {L("Moderate physical activity per day", "ზომიერი ფიზიკური აქტივობა დღეში")}
            <div className={styles.chipRow}>
              {(
                [
                  ["low", L("Under 30 min", "30 წთ-ზე ნაკლები")],
                  ["moderate", L("30–60 min", "30–60 წთ")],
                  ["high", L("Over 60 min", "60 წთ-ზე მეტი")],
                ] as [Activity, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={input.activity === value ? styles.chipActive : styles.chip}
                  onClick={() => set("activity", value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {input.sex === "female" ? (
            <label className={styles.field}>
              {L("Pregnancy or breastfeeding", "ორსულობა ან ძუძუთი კვება")}
              <select
                className={styles.input}
                value={input.stage}
                onChange={(event) => set("stage", event.target.value as Stage)}
              >
                <option value="none">{L("No", "არა")}</option>
                <option value="preg1">{L("Pregnant – 1st trimester", "ორსული – I ტრიმესტრი")}</option>
                <option value="preg2">{L("Pregnant – 2nd trimester", "ორსული – II ტრიმესტრი")}</option>
                <option value="preg3">{L("Pregnant – 3rd trimester", "ორსული – III ტრიმესტრი")}</option>
                <option value="lact1">{L("Breastfeeding – baby 0–6 months", "ძუძუთი კვება – ბავშვი 0–6 თვის")}</option>
                <option value="lact2">{L("Breastfeeding – baby 7–12 months", "ძუძუთი კვება – ბავშვი 7–12 თვის")}</option>
              </select>
            </label>
          ) : null}

          <div className={styles.field}>
            {L("Goal", "მიზანი")}
            <div className={styles.chipRow}>
              {(
                [
                  ["maintain", L("Keep my weight", "წონის შენარჩუნება")],
                  ["healthy", L("Reach a healthy weight", "ჯანსაღი წონის მიღწევა")],
                ] as [WeightGoal, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={input.goal === value ? styles.chipActive : styles.chip}
                  onClick={() => set("goal", value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className={styles.field}>
            {L("Name on the printout (optional)", "სახელი ამობეჭდვისთვის (არასავალდებულო)")}
            <input className={styles.input} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
          </label>
        </form>

        {/* ---------- Energy and portions ---------- */}
        <div className={styles.column}>
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{L("Your daily energy", "შენი დღიური ენერგია")}</h2>
            {plan.ok ? (
              <>
                <div className={styles.energy}>
                  <span className={styles.energyValue}>{plan.kcal.toLocaleString()}</span>
                  <span className={styles.energyUnit}>{L("kcal / day", "კკალ / დღე")}</span>
                </div>
                <div className={styles.statRow}>
                  <span className={styles.stat}>BMI {plan.bmi.toFixed(1)}</span>
                  <span className={styles.stat}>
                    {L("Water", "წყალი")} ≈ {plan.waterLiters} {L("L", "ლ")}
                  </span>
                  <span className={styles.stat}>
                    {L("Added sugar", "დამატებული შაქარი")} &lt; {plan.sugarMaxG} {L("g", "გ")}
                  </span>
                  <span className={styles.stat}>{L("Salt < 5 g", "მარილი < 5 გ")}</span>
                </div>
                {plan.usedHealthyWeight ? (
                  <p className={styles.note}>
                    {L(
                      `Planned for a healthy weight of about ${Math.round(plan.healthyWeight ?? 0)} kg, losing weight slowly and safely.`,
                      `გეგმა გათვლილია დაახლოებით ${Math.round(plan.healthyWeight ?? 0)} კგ ჯანსაღ წონაზე — წონის ნელი და უსაფრთხო კლებით.`,
                    )}
                  </p>
                ) : plan.healthyWeight && input.goal === "maintain" ? (
                  <p className={styles.note}>
                    {L(
                      "Your BMI is above 25. Choose “Reach a healthy weight” for a plan that lowers weight gradually.",
                      "შენი BMI 25-ზე მეტია. აირჩიე „ჯანსაღი წონის მიღწევა“, რომ გეგმამ წონა თანდათან შეამციროს.",
                    )}
                  </p>
                ) : null}
                {onUseTargets ? (
                  <button type="button" className={styles.secondary} onClick={() => onUseTargets(diaryTargetsFromPlan(plan.kcal))}>
                    {L("Use as my diary targets", "დღიურის მიზნებად გამოყენება")}
                  </button>
                ) : null}
              </>
            ) : (
              <p className={styles.muted}>
                {plan.reason === "tooYoung"
                  ? L(
                      "This plan is for ages 10 and up. For younger children, please ask a pediatrician.",
                      "გეგმა განკუთვნილია 10 წლიდან. პატარა ბავშვებისთვის მიმართეთ პედიატრს.",
                    )
                  : plan.reason === "outOfRange"
                    ? L("Please check the numbers you entered.", "გადაამოწმე შეყვანილი მონაცემები.")
                    : L("Enter your age, weight and height to see your plan.", "შეიყვანე ასაკი, წონა და სიმაღლე, რომ ნახო შენი გეგმა.")}
              </p>
            )}
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>{L("Portions per day", "ულუფები დღეში")}</h2>
            <div className={styles.portionGrid}>
              {FOOD_GROUPS.map((group) => {
                const target = plan.ok ? plan.portions[group.id] : null;
                const have = dayCounts[group.id];
                const pct = target ? Math.min(100, (have / target) * 100) : 0;
                return (
                  <div key={group.id} className={styles.portion} style={{ background: group.tint }}>
                    <GroupIcon group={group.id} />
                    <div className={styles.portionText}>
                      <strong>{t(group.name)}</strong>
                      <span className={styles.portionCount} style={{ color: group.color }}>
                        {target === null ? "—" : `${have} / ${fmtPortions(target)}`}
                      </span>
                      <span className={styles.portionHint}>{t(group.portion)}</span>
                      <span className={styles.miniTrack}>
                        <span style={{ width: `${pct}%`, background: group.color }} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className={styles.muted}>
              {L(
                `Counts show what you picked for ${t(DAY_NAMES[day])}.`,
                `მაჩვენებლები ეხება არჩეულ დღეს — ${t(DAY_NAMES[day])}.`,
              )}
            </p>
          </section>
        </div>
      </div>

      {/* ---------- Weekly planner ---------- */}
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>{L("Build your week", "შეადგინე კვირის მენიუ")}</h2>
          <span className={styles.muted}>
            {L(`${daysPlanned} of 7 days planned`, `დაგეგმილია ${daysPlanned} დღე 7-დან`)}
          </span>
        </div>

        <div className={styles.chipRow}>
          {DAY_NAMES.map((name, index) => (
            <button
              key={name.en}
              type="button"
              className={index === day ? styles.chipActive : styles.chip}
              onClick={() => setDay(index)}
            >
              {t(name)}
              {week[index].length > 0 ? <span className={styles.dot} /> : null}
            </button>
          ))}
        </div>

        <div className={styles.planner}>
          <div className={styles.picker}>
            <div className={styles.field}>
              {L("Add to", "დაამატე")}
              <div className={styles.chipRow}>
                {MEALS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={meal === id ? styles.chipActive : styles.chip}
                    onClick={() => setMeal(id)}
                  >
                    {t(MEAL_NAMES[id])}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.groupTabs}>
              {FOOD_GROUPS.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={openGroup === group.id ? styles.groupTabActive : styles.groupTab}
                  style={openGroup === group.id ? { borderColor: group.color, background: group.tint } : undefined}
                  onClick={() => setOpenGroup(group.id)}
                >
                  <GroupIcon group={group.id} size={30} />
                  <span>{t(group.name)}</span>
                </button>
              ))}
            </div>

            <div className={styles.foodList}>
              {FOODS.filter((food) => food.group === openGroup).map((food) => (
                <button key={food.id} type="button" className={styles.food} onClick={() => addFood(food.id)}>
                  <span className={styles.foodName}>{t(food.name)}</span>
                  <span className={styles.foodPortion}>{t(food.portion)}</span>
                  <span className={styles.plus} style={{ background: GROUP_BY_ID[food.group].color }}>
                    +
                  </span>
                </button>
              ))}
            </div>
            <p className={styles.muted}>
              {L("Each click adds one portion.", "ყოველი დაჭერა ამატებს ერთ ულუფას.")}
            </p>
          </div>

          <div className={styles.dayPlan}>
            {MEALS.map((id) => {
              const items = dayEntries.filter((entry) => entry.meal === id);
              return (
                <div key={id} className={styles.mealGroup}>
                  <h3 className={styles.mealType}>{t(MEAL_NAMES[id])}</h3>
                  {items.length === 0 ? (
                    <p className={styles.emptyMeal}>{L("Nothing yet", "ჯერ ცარიელია")}</p>
                  ) : (
                    <div className={styles.tags}>
                      {items.map((entry) => {
                        const food = FOOD_BY_ID[entry.foodId];
                        const group = GROUP_BY_ID[food.group];
                        return (
                          <span key={entry.key} className={styles.tag} style={{ background: group.tint }}>
                            <span className={styles.tagDot} style={{ background: group.color }} />
                            {t(food.name)}
                            <button
                              type="button"
                              className={styles.tagRemove}
                              aria-label={L("Remove", "წაშლა")}
                              onClick={() => removeEntry(entry.key)}
                            >
                              ×
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={copyToWeek} disabled={dayEntries.length === 0}>
                {L("Copy this day to the whole week", "ამ დღის მთელ კვირაზე გადატანა")}
              </button>
              <button type="button" className={styles.remove} onClick={clearDay} disabled={dayEntries.length === 0}>
                {L("Clear day", "დღის გასუფთავება")}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className={styles.layout}>
        {/* ---------- Shopping list ---------- */}
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>{L("Shopping list for the week", "კვირის საყიდლების სია")}</h2>
            <button type="button" className={styles.primary} onClick={() => window.print()}>
              {L("Print plan", "გეგმის ამობეჭდვა")}
            </button>
          </div>
          {shopping.length === 0 ? (
            <p className={styles.muted}>
              {L("Add foods to your week and the list fills in here.", "დაამატე საკვები კვირის მენიუში და სია აქ შეივსება.")}
            </p>
          ) : (
            <div className={styles.shopGrid}>
              {shopping.map(({ group, items }) => (
                <div key={group.id} className={styles.shopGroup}>
                  <h3 className={styles.mealType} style={{ color: group.color }}>
                    {t(group.name)}
                  </h3>
                  <ul className={styles.shopList}>
                    {items.map(({ food, amount }) => (
                      <li key={food.id}>
                        <span>{t(food.name)}</span>
                        <strong>{formatAmount(amount, food.unit)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <p className={styles.muted}>
            {L("Grains, beans and lentils are dry weight; meat and fish are raw weight.", "მარცვლეული, ლობიო და ოსპი — მშრალი წონით; ხორცი და თევზი — უმი წონით.")}
          </p>
        </section>

        {/* ---------- Healthy plate ---------- */}
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{L("How to fill your plate", "როგორ შეავსო თეფში")}</h2>
          <PlateIllustration />
          <ul className={styles.legend}>
            <li><span style={{ background: GROUP_BY_ID.veg.color }} />{L("½ vegetables and fruit — mostly vegetables", "½ ბოსტნეული და ხილი — უმეტესად ბოსტნეული")}</li>
            <li><span style={{ background: GROUP_BY_ID.grains.color }} />{L("¼ grains — at least half whole grain", "¼ მარცვლეული — ნახევარი მაინც მთლიანმარცვლოვანი")}</li>
            <li><span style={{ background: GROUP_BY_ID.protein.color }} />{L("¼ protein — fish, beans, poultry, eggs", "¼ ცილა — თევზი, ლობიო, ფრინველი, კვერცხი")}</li>
            <li><span style={{ background: GROUP_BY_ID.dairy.color }} />{L("Dairy on the side, water to drink", "რძის პროდუქტი გვერდზე, დასალევად — წყალი")}</li>
            <li><span style={{ background: GROUP_BY_ID.fats.color }} />{L("A little vegetable oil for cooking", "ცოტა მცენარეული ზეთი მოსამზადებლად")}</li>
          </ul>
        </section>
      </div>

      <details className={styles.card}>
        <summary className={styles.summary}>{L("How this plan is calculated", "როგორ ითვლება გეგმა")}</summary>
        <div className={styles.small}>
          <p>
            {L(
              "Basal metabolic rate uses the Mifflin–St Jeor equation for adults and the WHO/Schofield equation for ages 10–17. It is multiplied by 1.4, 1.6 or 1.8 for activity. Extra energy is added in the 2nd trimester (+340 kcal), 3rd trimester (+452 kcal) and while breastfeeding (+330 / +400 kcal).",
              "ბაზალური მეტაბოლიზმი ითვლება Mifflin–St Jeor-ის ფორმულით მოზრდილებისთვის და WHO/Schofield-ის ფორმულით 10–17 წლისთვის, და მრავლდება 1.4, 1.6 ან 1.8-ზე აქტივობის მიხედვით. ემატება ენერგია II ტრიმესტრში (+340 კკალ), III ტრიმესტრში (+452 კკალ) და ძუძუთი კვებისას (+330 / +400 კკალ).",
            )}
          </p>
          <p>
            {L(
              "For “Reach a healthy weight”, energy is calculated for the weight at BMI 24.9, but never more than 600 kcal below your current needs and never under 1200 kcal. Portions per food group follow the USDA Healthy Dietary Pattern for the nearest energy level. Sugar and salt limits follow WHO; water follows EFSA.",
              "„ჯანსაღი წონის მიღწევისას“ ენერგია ითვლება BMI 24.9-ის შესაბამის წონაზე, მაგრამ არასდროს 600 კკალ-ზე მეტით ნაკლები ამჟამინდელ მოთხოვნილებაზე და არასდროს 1200 კკალ-ზე ნაკლები. ულუფები ეფუძნება USDA-ს ჯანსაღი კვების მოდელს უახლოესი ენერგიის დონისთვის. შაქრისა და მარილის ზღვრები — WHO, წყალი — EFSA.",
            )}
          </p>
          <p>
            {L(
              "This is an estimate, not a medical prescription. If you have diabetes, kidney disease, an eating disorder or another condition, plan your diet with your doctor or a dietitian.",
              "ეს არის მიახლოებითი შეფასება და არა სამედიცინო დანიშნულება. დიაბეტის, თირკმლის დაავადების, კვებითი აშლილობის ან სხვა მდგომარეობის დროს კვება დაგეგმე ექიმთან ან დიეტოლოგთან ერთად.",
            )}
          </p>
        </div>
      </details>

      {/* ---------- Printable version (only visible when printing) ---------- */}
      <style>{`@media print { body * { visibility: hidden; } .${styles.printSheet}, .${styles.printSheet} * { visibility: visible; } }`}</style>
      <div className={styles.printSheet}>
        <h1>{L("My meal plan", "ჩემი კვების გეგმა")}{name ? ` — ${name}` : ""}</h1>
        {plan.ok ? (
          <p>
            {plan.kcal} {L("kcal / day", "კკალ / დღე")} ·{" "}
            {FOOD_GROUPS.map((group) => `${t(group.name)}: ${fmtPortions(plan.portions[group.id])}`).join(" · ")}
          </p>
        ) : null}
        <table>
          <thead>
            <tr>
              <th />
              {MEALS.map((id) => (
                <th key={id}>{t(MEAL_NAMES[id])}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAY_NAMES.map((dayName, index) => (
              <tr key={dayName.en}>
                <th>{t(dayName)}</th>
                {MEALS.map((id) => (
                  <td key={id}>
                    {week[index]
                      .filter((entry) => entry.meal === id)
                      .map((entry) => t(FOOD_BY_ID[entry.foodId].name))
                      .join(", ")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shopping.length > 0 ? (
          <>
            <h2>{L("Shopping list", "საყიდლების სია")}</h2>
            <p>
              {shopping
                .flatMap(({ items }) => items.map(({ food, amount }) => `${t(food.name)} ${formatAmount(amount, food.unit)}`))
                .join(" · ")}
            </p>
          </>
        ) : null}
        <p className={styles.printNote}>
          {L("Estimate only — not a substitute for advice from your doctor or dietitian.", "მიახლოებითი შეფასება — არ ცვლის ექიმის ან დიეტოლოგის რჩევას.")}
        </p>
      </div>
    </div>
  );
}
