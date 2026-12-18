"use client";

/*
 * My Meal Plan - a simple 4-step guide:
 *   1. About you          -> age, sex, weight, height, activity, goal
 *   2. Your daily needs   -> calories and portions per food group
 *   3. Plan your week     -> pick foods for each day and meal
 *   4. Shopping list      -> weekly list, print, use as diary targets
 * Everything runs in the browser; the plan is kept in localStorage.
 */
import { useEffect, useMemo, useState } from "react";
import styles from "./MealPlan.module.css";
import { useLanguage } from "../../Context/LanguageContext";
import { GroupIcon, PLATE_COLORS, PlateIllustration } from "./FoodIcons";
import {
  DAY_NAMES,
  FOOD_BY_ID,
  FOOD_GROUPS,
  FOODS,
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

  const [step, setStep] = useState(0);
  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [name, setName] = useState("");
  const [week, setWeek] = useState<Week>(emptyWeek);
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7); // Monday = 0
  const [meal, setMeal] = useState<MealId>("breakfast");
  const [openGroup, setOpenGroup] = useState<GroupId>("veg");
  const [confirmReset, setConfirmReset] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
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

  const goTo = (next: number) => {
    if (next > 0 && !plan.ok) return;
    setStep(next);
    setConfirmReset(false);
    document.getElementById("meal-plan-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const dayEntries = week[day];
  const dayCounts = useMemo(() => {
    const counts: Record<GroupId, number> = { veg: 0, fruit: 0, grains: 0, protein: 0, dairy: 0, fats: 0 };
    dayEntries.forEach((entry) => {
      counts[FOOD_BY_ID[entry.foodId].group] += 1;
    });
    return counts;
  }, [dayEntries]);

  const addFood = (foodId: string) => {
    setLastAdded(`${t(FOOD_BY_ID[foodId].name)} → ${t(MEAL_NAMES[meal])}, ${t(DAY_NAMES[day])}`);
    setWeek((current) =>
      current.map((entries, index) =>
        index === day
          ? [...entries, { key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, foodId, meal }]
          : entries,
      ),
    );
  };
  const removeEntry = (key: string) =>
    setWeek((current) => current.map((entries, index) => (index === day ? entries.filter((e) => e.key !== key) : entries)));
  const clearDay = () => setWeek((current) => current.map((entries, index) => (index === day ? [] : entries)));
  const copyToWeek = () =>
    setWeek((current) =>
      current.map((_, index) => current[day].map((entry) => ({ ...entry, key: `${entry.key}-d${index}` }))),
    );
  const startOver = () => {
    setInput(DEFAULT_INPUT);
    setName("");
    setWeek(emptyWeek());
    setConfirmReset(false);
    goTo(0);
  };

  // Shopping list for the whole week, grouped by food group
  const shopping = useMemo(() => {
    const totals = new Map<string, number>();
    week.flat().forEach((entry) => {
      const food = FOOD_BY_ID[entry.foodId];
      totals.set(food.id, (totals.get(food.id) ?? 0) + food.amount);
    });
    return FOOD_GROUPS.map((group) => ({
      group,
      items: FOODS.filter((food) => food.group === group.id && totals.has(food.id)).map((food) => ({
        food,
        amount: totals.get(food.id)!,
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

  const STEPS = [
    { title: L("About you", "შენ შესახებ"), hint: L("Tell us a little about yourself.", "მოგვიყევი ცოტა შენ შესახებ.") },
    { title: L("Your daily needs", "შენი დღიური საჭიროება"), hint: L("How much to eat each day.", "რამდენი უნდა ჭამო დღეში.") },
    { title: L("Plan your week", "დაგეგმე კვირა"), hint: L("Pick foods for each meal.", "აირჩიე საკვები ყოველი კვებისთვის.") },
    { title: L("Shopping list", "საყიდლების სია"), hint: L("Print it and go shopping.", "ამობეჭდე და წადი საყიდლებზე.") },
  ];

  const missingReason = !plan.ok
    ? plan.reason === "tooYoung"
      ? L("This plan is for ages 10 and up. For younger children, please ask a pediatrician.", "გეგმა განკუთვნილია 10 წლიდან. პატარა ბავშვებისთვის მიმართეთ პედიატრს.")
      : plan.reason === "outOfRange"
        ? L("Please check the numbers you entered.", "გადაამოწმე შეყვანილი მონაცემები.")
        : L("Fill in your age, weight and height to continue.", "გასაგრძელებლად შეავსე ასაკი, წონა და სიმაღლე.")
    : null;

  return (
    <div className={styles.wrap} id="meal-plan-top">
      {/* ---------- Step indicator ---------- */}
      <ol className={styles.stepper}>
        {STEPS.map((item, index) => {
          const state = index === step ? styles.stepCurrent : index < step ? styles.stepDone : styles.stepTodo;
          const reachable = index === 0 || plan.ok;
          return (
            <li key={item.title} className={`${styles.stepItem} ${state}`}>
              <button type="button" onClick={() => goTo(index)} disabled={!reachable} className={styles.stepButton}>
                <span className={styles.stepNumber}>{index < step ? "✓" : index + 1}</span>
                <span className={styles.stepText}>
                  <span className={styles.stepTitle}>{item.title}</span>
                  <span className={styles.stepHint}>{item.hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <section className={styles.panel}>
        <p className={styles.eyebrow}>{L(`Step ${step + 1} of 4`, `ნაბიჯი ${step + 1} / 4`)}</p>

        {/* ---------- STEP 1: About you ---------- */}
        {step === 0 ? (
          <>
            <h2 className={styles.panelTitle}>{L("Tell us about yourself", "მოგვიყევი შენ შესახებ")}</h2>
            <p className={styles.lead}>
              {L(
                "We use this to work out how much food your body needs. Nothing is sent anywhere.",
                "ამით ვითვლით, რამდენი საკვები სჭირდება შენს ორგანიზმს. მონაცემები არსად იგზავნება.",
              )}
            </p>

            <div className={styles.question}>
              <span className={styles.questionLabel}>{L("I am", "მე ვარ")}</span>
              <div className={styles.choiceRow}>
                {(["female", "male"] as Sex[]).map((sex) => (
                  <button
                    key={sex}
                    type="button"
                    className={input.sex === sex ? styles.choiceActive : styles.choice}
                    onClick={() => setInput((current) => ({ ...current, sex, stage: sex === "male" ? "none" : current.stage }))}
                  >
                    {sex === "female" ? L("Female", "ქალი") : L("Male", "მამაკაცი")}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.inputGrid}>
              {(
                [
                  ["age", L("Age", "ასაკი"), L("years", "წელი"), "34"],
                  ["weight", L("Weight", "წონა"), L("kg", "კგ"), "70"],
                  ["height", L("Height", "სიმაღლე"), L("cm", "სმ"), "170"],
                ] as const
              ).map(([key, label, unit, example]) => (
                <label key={key} className={styles.question}>
                  <span className={styles.questionLabel}>{label}</span>
                  <span className={styles.unitInput}>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      placeholder={L(`e.g. ${example}`, `მაგ. ${example}`)}
                      className={styles.inputBare}
                      value={input[key]}
                      onChange={(event) => set(key, event.target.value)}
                    />
                    <span className={styles.unit}>{unit}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className={styles.question}>
              <span className={styles.questionLabel}>{L("How active are you on a normal day?", "რამდენად აქტიური ხარ ჩვეულებრივ დღეს?")}</span>
              <div className={styles.optionGrid}>
                {(
                  [
                    ["low", L("A little", "ცოტა"), L("Under 30 min of walking or exercise", "30 წთ-ზე ნაკლები სიარული ან ვარჯიში")],
                    ["moderate", L("Quite active", "საკმაოდ აქტიური"), L("30–60 min a day", "30–60 წთ დღეში")],
                    ["high", L("Very active", "ძალიან აქტიური"), L("Over 60 min a day", "60 წთ-ზე მეტი დღეში")],
                  ] as [Activity, string, string][]
                ).map(([value, title, desc]) => (
                  <button
                    key={value}
                    type="button"
                    className={input.activity === value ? styles.optionActive : styles.option}
                    onClick={() => set("activity", value)}
                  >
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.question}>
              <span className={styles.questionLabel}>{L("What is your goal?", "რა არის შენი მიზანი?")}</span>
              <div className={styles.optionGrid}>
                {(
                  [
                    ["maintain", L("Keep my weight", "წონის შენარჩუნება"), L("Eat well and stay as I am", "ჯანსაღად კვება და წონის შენარჩუნება")],
                    ["healthy", L("Reach a healthy weight", "ჯანსაღი წონის მიღწევა"), L("Lose weight slowly and safely", "წონის ნელი და უსაფრთხო კლება")],
                  ] as [WeightGoal, string, string][]
                ).map(([value, title, desc]) => (
                  <button
                    key={value}
                    type="button"
                    className={input.goal === value ? styles.optionActive : styles.option}
                    onClick={() => set("goal", value)}
                  >
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {input.sex === "female" ? (
              <label className={styles.question}>
                <span className={styles.questionLabel}>{L("Are you pregnant or breastfeeding?", "ხარ ორსულად ან აჭმევ ძუძუს?")}</span>
                <select className={styles.select} value={input.stage} onChange={(event) => set("stage", event.target.value as Stage)}>
                  <option value="none">{L("No", "არა")}</option>
                  <option value="preg1">{L("Pregnant – 1st trimester", "ორსული – I ტრიმესტრი")}</option>
                  <option value="preg2">{L("Pregnant – 2nd trimester", "ორსული – II ტრიმესტრი")}</option>
                  <option value="preg3">{L("Pregnant – 3rd trimester", "ორსული – III ტრიმესტრი")}</option>
                  <option value="lact1">{L("Breastfeeding – baby 0–6 months", "ძუძუთი კვება – ბავშვი 0–6 თვის")}</option>
                  <option value="lact2">{L("Breastfeeding – baby 7–12 months", "ძუძუთი კვება – ბავშვი 7–12 თვის")}</option>
                </select>
              </label>
            ) : null}

            {missingReason ? <p className={styles.hint}>{missingReason}</p> : null}
          </>
        ) : null}

        {/* ---------- STEP 2: Your daily needs ---------- */}
        {step === 1 && plan.ok ? (
          <>
            <h2 className={styles.panelTitle}>{L("Here is what you need each day", "ეს არის შენი დღიური საჭიროება")}</h2>
            <div className={styles.energyBox}>
              <div>
                <span className={styles.energyValue}>{plan.kcal.toLocaleString()}</span>
                <span className={styles.energyUnit}>{L("calories a day", "კალორია დღეში")}</span>
              </div>
              <p className={styles.lead}>
                {plan.usedHealthyWeight
                  ? L(
                      `Planned for a healthy weight of about ${Math.round(plan.healthyWeight ?? 0)} kg, so you lose weight slowly and safely.`,
                      `გეგმა გათვლილია დაახლოებით ${Math.round(plan.healthyWeight ?? 0)} კგ ჯანსაღ წონაზე — წონა ნელა და უსაფრთხოდ დაიკლებს.`,
                    )
                  : L("This keeps your weight about where it is now.", "ეს დაახლოებით შეგინარჩუნებს ამჟამინდელ წონას.")}
              </p>
            </div>

            {plan.healthyWeight && input.goal === "maintain" ? (
              <p className={styles.hint}>
                {L(
                  "Your BMI is above 25. Go back to step 1 and choose “Reach a healthy weight” for a plan that lowers weight gradually.",
                  "შენი BMI 25-ზე მეტია. დაბრუნდი 1-ელ ნაბიჯზე და აირჩიე „ჯანსაღი წონის მიღწევა“, რომ გეგმამ წონა თანდათან შეამციროს.",
                )}
              </p>
            ) : null}

            <h3 className={styles.subTitle}>{L("Eat this many portions every day", "ყოველდღე მიიღე ამდენი ულუფა")}</h3>
            <div className={styles.portionGrid}>
              {FOOD_GROUPS.map((group) => (
                <div key={group.id} className={styles.portion}>
                  <GroupIcon group={group.id} size={52} />
                  <span className={styles.portionCount}>{fmtPortions(plan.portions[group.id])}</span>
                  <strong>{t(group.name)}</strong>
                  <span className={styles.portionHint}>{t(group.portion)}</span>
                </div>
              ))}
            </div>

            <div className={styles.plateRow}>
              <div className={styles.plateArt}>
                <PlateIllustration />
              </div>
              <div className={styles.plateText}>
                <h3 className={styles.subTitle}>{L("How to fill your plate", "როგორ შეავსო თეფში")}</h3>
                <ul className={styles.legend}>
                  <li><span style={{ background: PLATE_COLORS.veg }} />{L("Vegetables — the biggest part", "ბოსტნეული — ყველაზე დიდი ნაწილი")}</li>
                  <li><span style={{ background: PLATE_COLORS.fruit }} />{L("Fruit — together with vegetables, half the plate", "ხილი — ბოსტნეულთან ერთად თეფშის ნახევარი")}</li>
                  <li><span style={{ background: PLATE_COLORS.grains }} />{L("A quarter: grains, ideally whole grain", "მეოთხედი: მარცვლეული, სასურველია მთლიანმარცვლოვანი")}</li>
                  <li><span style={{ background: PLATE_COLORS.protein }} />{L("A quarter: fish, beans, chicken or eggs", "მეოთხედი: თევზი, ლობიო, ქათამი ან კვერცხი")}</li>
                  <li><span className={styles.swatchOutline} />{L("Dairy on the side, water to drink", "რძის პროდუქტი გვერდზე, დასალევად — წყალი")}</li>
                </ul>
                <div className={styles.tips}>
                  <span>💧 {L(`About ${plan.waterLiters} L of water`, `დაახლოებით ${plan.waterLiters} ლ წყალი`)}</span>
                  <span>🍬 {L(`Under ${plan.sugarMaxG} g added sugar`, `${plan.sugarMaxG} გ-ზე ნაკლები დამატებული შაქარი`)}</span>
                  <span>🧂 {L("Under 5 g salt (1 teaspoon)", "5 გ-ზე ნაკლები მარილი (1 ჩაის კოვზი)")}</span>
                </div>
              </div>
            </div>
          </>
        ) : null}

        {/* ---------- STEP 3: Plan your week ---------- */}
        {step === 2 && plan.ok ? (
          <>
            <h2 className={styles.panelTitle}>{L("Plan your week", "დაგეგმე კვირა")}</h2>
            <p className={styles.lead}>
              {L(
                "Choose a day and a meal, then tap foods to add them. Each tap adds one portion.",
                "აირჩიე დღე და კვება, შემდეგ დააჭირე საკვებს. ყოველი დაჭერა ამატებს ერთ ულუფას.",
              )}
            </p>

            <div className={styles.question}>
              <span className={styles.questionLabel}>1. {L("Day", "დღე")}</span>
              <div className={styles.choiceRow}>
                {DAY_NAMES.map((dayName, index) => (
                  <button
                    key={dayName.en}
                    type="button"
                    className={index === day ? styles.choiceActive : styles.choice}
                    onClick={() => setDay(index)}
                  >
                    {t(dayName)}
                    {week[index].length > 0 ? <span className={styles.dot} /> : null}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.question}>
              <span className={styles.questionLabel}>2. {L("Meal", "კვება")}</span>
              <div className={styles.choiceRow}>
                {MEALS.map((id) => (
                  <button key={id} type="button" className={meal === id ? styles.choiceActive : styles.choice} onClick={() => setMeal(id)}>
                    {t(MEAL_NAMES[id])}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.planner}>
              <div className={styles.question}>
                <span className={styles.questionLabel}>3. {L("Food", "საკვები")}</span>
                <div className={styles.groupTabs}>
                  {FOOD_GROUPS.map((group) => {
                    const done = dayCounts[group.id] >= plan.portions[group.id];
                    return (
                      <button
                        key={group.id}
                        type="button"
                        className={openGroup === group.id ? styles.groupTabActive : styles.groupTab}
                        onClick={() => setOpenGroup(group.id)}
                      >
                        <GroupIcon group={group.id} size={32} />
                        <span>{t(group.name)}</span>
                        <span className={done ? styles.groupCountDone : styles.groupCount}>
                          {dayCounts[group.id]}/{fmtPortions(plan.portions[group.id])}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className={styles.foodList}>
                  {FOODS.filter((food) => food.group === openGroup).map((food) => (
                    <button key={food.id} type="button" className={styles.food} onClick={() => addFood(food.id)}>
                      <span className={styles.foodName}>{t(food.name)}</span>
                      <span className={styles.foodPortion}>{t(food.portion)}</span>
                      <span className={styles.plus}>+</span>
                    </button>
                  ))}
                </div>
                <p className={styles.added} aria-live="polite">
                  {lastAdded ? `✓ ${L("Added", "დაემატა")}: ${lastAdded}` : "\u00a0"}
                </p>
              </div>

              <div className={styles.dayPlan}>
                <h3 className={styles.subTitle}>
                  {L("Your menu for", "შენი მენიუ —")} {t(DAY_NAMES[day])}
                </h3>
                {MEALS.map((id) => {
                  const items = dayEntries.filter((entry) => entry.meal === id);
                  return (
                    <div key={id} className={id === meal ? styles.mealGroupActive : styles.mealGroup}>
                      <span className={styles.mealType}>{t(MEAL_NAMES[id])}</span>
                      {items.length === 0 ? (
                        <span className={styles.emptyMeal}>{L("Nothing yet", "ჯერ ცარიელია")}</span>
                      ) : (
                        <div className={styles.tags}>
                          {items.map((entry) => (
                            <span key={entry.key} className={styles.tag}>
                              {t(FOOD_BY_ID[entry.foodId].name)}
                              <button
                                type="button"
                                className={styles.tagRemove}
                                aria-label={L("Remove", "წაშლა")}
                                onClick={() => removeEntry(entry.key)}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className={styles.actions}>
                  <button type="button" className={styles.secondary} onClick={copyToWeek} disabled={dayEntries.length === 0}>
                    {L("Use this day for the whole week", "ეს დღე მთელ კვირაზე")}
                  </button>
                  <button type="button" className={styles.textButton} onClick={clearDay} disabled={dayEntries.length === 0}>
                    {L("Clear day", "დღის გასუფთავება")}
                  </button>
                </div>
                <p className={styles.small}>
                  {L(`${daysPlanned} of 7 days planned`, `დაგეგმილია ${daysPlanned} დღე 7-დან`)}
                </p>
              </div>
            </div>
          </>
        ) : null}

        {/* ---------- STEP 4: Shopping list ---------- */}
        {step === 3 && plan.ok ? (
          <>
            <h2 className={styles.panelTitle}>{L("Your shopping list for the week", "შენი კვირის საყიდლების სია")}</h2>
            {shopping.length === 0 ? (
              <p className={styles.hint}>
                {L("Your list is empty. Go back to step 3 and add foods to your week.", "სია ცარიელია. დაბრუნდი მე-3 ნაბიჯზე და დაამატე საკვები.")}
              </p>
            ) : (
              <div className={styles.shopGrid}>
                {shopping.map(({ group, items }) => (
                  <div key={group.id} className={styles.shopGroup}>
                    <div className={styles.shopHead}>
                      <GroupIcon group={group.id} size={30} />
                      <span>{t(group.name)}</span>
                    </div>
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
            <p className={styles.small}>
              {L("Grains, beans and lentils are dry weight; meat and fish are raw weight.", "მარცვლეული, ლობიო და ოსპი — მშრალი წონით; ხორცი და თევზი — უმი წონით.")}
            </p>

            <div className={styles.finishBox}>
              <label className={styles.question}>
                <span className={styles.questionLabel}>{L("Name on the printout (optional)", "სახელი ამობეჭდვისთვის (არასავალდებულო)")}</span>
                <input className={styles.select} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
              </label>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => window.print()}>
                  {L("Print my plan", "გეგმის ამობეჭდვა")}
                </button>
                {onUseTargets ? (
                  <button type="button" className={styles.secondary} onClick={() => onUseTargets(diaryTargetsFromPlan(plan.kcal))}>
                    {L("Use in my Nutrition Diary", "კვების დღიურში გამოყენება")}
                  </button>
                ) : null}
                {confirmReset ? (
                  <>
                    <span className={styles.small}>{L("Delete the whole plan?", "წავშალო მთელი გეგმა?")}</span>
                    <button type="button" className={styles.textButton} onClick={startOver}>
                      {L("Yes, start over", "დიახ, თავიდან")}
                    </button>
                    <button type="button" className={styles.textButton} onClick={() => setConfirmReset(false)}>
                      {L("Cancel", "გაუქმება")}
                    </button>
                  </>
                ) : (
                  <button type="button" className={styles.textButton} onClick={() => setConfirmReset(true)}>
                    {L("Start over", "თავიდან დაწყება")}
                  </button>
                )}
              </div>
            </div>

            <details className={styles.details}>
              <summary>{L("How is this calculated?", "როგორ ითვლება?")}</summary>
              <p>
                {L(
                  "Energy uses the Mifflin–St Jeor equation for adults (WHO/Schofield for ages 10–17), multiplied by 1.4, 1.6 or 1.8 for activity, plus extra energy in the 2nd and 3rd trimester (+340 / +452 kcal) and while breastfeeding (+330 / +400 kcal). “Reach a healthy weight” plans for the weight at BMI 24.9, never more than 600 kcal below your current needs and never under 1200 kcal. Portions follow the USDA Healthy Dietary Pattern; sugar and salt limits follow WHO; water follows EFSA.",
                  "ენერგია ითვლება Mifflin–St Jeor-ის ფორმულით მოზრდილებისთვის (WHO/Schofield — 10–17 წლისთვის), მრავლდება 1.4, 1.6 ან 1.8-ზე აქტივობის მიხედვით, ემატება II და III ტრიმესტრში (+340 / +452 კკალ) და ძუძუთი კვებისას (+330 / +400 კკალ). „ჯანსაღი წონის მიღწევა“ ითვლება BMI 24.9-ის წონაზე, არასდროს 600 კკალ-ზე მეტით ნაკლები ამჟამინდელზე და არასდროს 1200 კკალ-ზე ნაკლები. ულუფები — USDA-ს ჯანსაღი კვების მოდელი; შაქარი და მარილი — WHO; წყალი — EFSA.",
                )}
              </p>
              <p>
                {L(
                  "This is an estimate, not a medical prescription. With diabetes, kidney disease, an eating disorder or another condition, plan your diet with your doctor or a dietitian.",
                  "ეს მიახლოებითი შეფასებაა და არა სამედიცინო დანიშნულება. დიაბეტის, თირკმლის დაავადების, კვებითი აშლილობის ან სხვა მდგომარეობისას კვება დაგეგმე ექიმთან ან დიეტოლოგთან ერთად.",
                )}
              </p>
            </details>
          </>
        ) : null}

        {/* ---------- Back / Next ---------- */}
        <div className={styles.navRow}>
          {step > 0 ? (
            <button type="button" className={styles.secondary} onClick={() => goTo(step - 1)}>
              ← {L("Back", "უკან")}
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button type="button" className={styles.primary} onClick={() => goTo(step + 1)} disabled={!plan.ok}>
              {step === 2 ? L("See shopping list", "საყიდლების სიის ნახვა") : L("Next", "შემდეგი")} →
            </button>
          ) : null}
        </div>
      </section>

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
