"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./MealPlan.module.css";
import { useLanguage } from "../../Context/LanguageContext";
import { FoodPic, GroupIcon, PLATE_COLORS, PlateIllustration, Ring, type PlatePart } from "./FoodIcons";
import { calculatePlan, deletePlan, fetchCatalog, fetchPlan, savePlan } from "./mealPlanApi";
import type {
  Catalog,
  DiaryTargets,
  Entry,
  FoodItem,
  GroupId,
  MealId,
  PlanInput,
  PlanResult,
  ShoppingSection,
  Text,
  Unit,
  Week,
} from "./mealPlanTypes";

const DEFAULT_INPUT: PlanInput = {
  age: "",
  sex: "female",
  weight: "",
  height: "",
  activity: "low",
  stage: "none",
  goal: "maintain",
};

const GROUP_ORDER: GroupId[] = ["veg", "fruit", "grains", "protein", "dairy", "fats"];
const emptyWeek = (): Week => Array.from({ length: 7 }, () => []);
const newKey = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

type SaveState = "idle" | "saving" | "saved" | "error";

export default function MealPlan({ onUseTargets }: { onUseTargets?: (targets: DiaryTargets) => void }) {
  const { language } = useLanguage();
  const t = (text: Text) => text[language];
  const L = (en: string, ka: string) => (language === "ka" ? ka : en);

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<PlanInput>(DEFAULT_INPUT);
  const [name, setName] = useState("");
  const [week, setWeek] = useState<Week>(emptyWeek);
  const [checked, setChecked] = useState<string[]>([]);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [shopping, setShopping] = useState<ShoppingSection[]>([]);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [ready, setReady] = useState(false);

  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [meal, setMeal] = useState<MealId>("breakfast");
  const [openGroup, setOpenGroup] = useState<GroupId>("veg");
  const [query, setQuery] = useState("");
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
  const [plateHover, setPlateHover] = useState<PlatePart | null>(null);
  const [shownKcal, setShownKcal] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [cat, saved] = await Promise.all([fetchCatalog(), fetchPlan()]);
      setCatalog(cat);
      setInput({ ...DEFAULT_INPUT, ...saved.input });
      setName(saved.name);
      setWeek(saved.week.length === 7 ? saved.week : emptyWeek());
      setChecked(saved.checked);
      setResult(saved.result);
      setShopping(saved.shopping);
      setReady(true);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load the meal plan.");
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const foodById = useMemo(
    () => Object.fromEntries((catalog?.foods ?? []).map((food) => [food.id, food])) as Record<string, FoodItem>,
    [catalog],
  );
  const groupById = useMemo(
    () => Object.fromEntries((catalog?.groups ?? []).map((group) => [group.id, group])),
    [catalog],
  );

  // recalculate on the server while the user types
  const skipCalc = useRef(true);
  useEffect(() => {
    if (!ready) return;
    if (skipCalc.current) {
      skipCalc.current = false;
      return;
    }
    const timer = setTimeout(() => {
      calculatePlan(input).then(setResult).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [input, ready]);

  // save to the account shortly after the last change
  const skipSave = useRef(true);
  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setSaveState("saving");
    const timer = setTimeout(() => {
      savePlan({ input, name, week, checked })
        .then((saved) => {
          setShopping(saved.shopping);
          setSaveState("saved");
        })
        .catch(() => setSaveState("error"));
    }, 700);
    return () => clearTimeout(timer);
  }, [input, name, week, checked, ready]);

  const plan = result && result.ok ? result : null;
  const planKcal = plan?.kcal ?? 0;

  useEffect(() => {
    if (step !== 1 || !planKcal) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700);
      setShownKcal(Math.round(planKcal * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step, planKcal]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const countsFor = useCallback(
    (entries: Entry[]) => {
      const counts: Record<GroupId, number> = { veg: 0, fruit: 0, grains: 0, protein: 0, dairy: 0, fats: 0 };
      entries.forEach((entry) => {
        const food = foodById[entry.foodId];
        if (food) counts[food.group] += 1;
      });
      return counts;
    },
    [foodById],
  );

  const visibleFoods = useMemo(() => {
    if (!catalog) return [];
    const q = query.trim().toLowerCase();
    if (q) {
      return catalog.foods.filter(
        (food) => food.name.en.toLowerCase().includes(q) || food.name.ka.toLowerCase().includes(q),
      );
    }
    return catalog.foods.filter((food) => food.group === openGroup);
  }, [catalog, query, openGroup]);

  const set = <K extends keyof PlanInput>(key: K, value: PlanInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const goTo = (next: number) => {
    if (next > 0 && !plan) return;
    setStep(next);
    setConfirmReset(false);
    document.getElementById("meal-plan-top")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const balanceOf = (entries: Entry[]) => {
    if (!plan) return 0;
    const counts = countsFor(entries);
    const total = GROUP_ORDER.reduce((sum, id) => sum + plan.portions[id], 0);
    const met = GROUP_ORDER.reduce((sum, id) => sum + Math.min(counts[id], plan.portions[id]), 0);
    return total ? met / total : 0;
  };

  const dayEntries = week[day] ?? [];

  const weekStripRef = useRef<HTMLDivElement>(null);
  const dayPlanRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = weekStripRef.current;
    const active = strip?.children[day] as HTMLElement | undefined;
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: active.offsetLeft - strip.offsetLeft - (strip.clientWidth - active.clientWidth) / 2, behavior: "smooth" });
  }, [day, step]);
  const dayCounts = countsFor(dayEntries);
  const dayBalanced = plan ? GROUP_ORDER.every((id) => dayCounts[id] >= plan.portions[id]) : false;
  const groupEntries = (entries: Entry[]) => {
    const groups: Array<{ foodId: string; keys: string[] }> = [];
    entries.forEach((entry) => {
      const existing = groups.find((g) => g.foodId === entry.foodId);
      if (existing) existing.keys.push(entry.key);
      else groups.push({ foodId: entry.foodId, keys: [entry.key] });
    });
    return groups;
  };
  const todayCountOf = (foodId: string) => dayEntries.filter((entry) => entry.foodId === foodId).length;

  const mealName = (id: MealId) => t(catalog?.meals.find((m) => m.id === id)?.name ?? { en: id, ka: id });
  const dayName = (index: number) => (catalog ? t(catalog.days[index]) : "");

  const addFoods = (foodIds: string[], label: string) => {
    setWeek((current) =>
      current.map((entries, index) =>
        index === day ? [...entries, ...foodIds.map((foodId) => ({ key: newKey(), foodId, meal }))] : entries,
      ),
    );
    setPopped(foodIds.length === 1 ? foodIds[0] : null);
    setToast({ id: Date.now(), text: `${L("Added", "დაემატა")}: ${label} → ${mealName(meal)}, ${dayName(day)}` });
  };

  const removeEntry = (key: string) =>
    setWeek((current) => current.map((entries, index) => (index === day ? entries.filter((e) => e.key !== key) : entries)));
  const clearDay = () => setWeek((current) => current.map((entries, index) => (index === day ? [] : entries)));
  const copyToWeek = () => {
    setWeek((current) => current.map(() => current[day].map((entry) => ({ ...entry, key: newKey() }))));
    setToast({ id: Date.now(), text: L("Copied to every day of the week", "გადატანილია კვირის ყველა დღეზე") });
  };

  const startOver = async () => {
    try {
      const fresh = await deletePlan();
      skipSave.current = true;
      skipCalc.current = true;
      setInput(fresh.input);
      setName("");
      setWeek(emptyWeek());
      setChecked([]);
      setResult(fresh.result);
      setShopping([]);
      setSaveState("idle");
      goTo(0);
    } catch {
      setSaveState("error");
    }
  };

  const toggleChecked = (foodId: string) =>
    setChecked((current) => (current.includes(foodId) ? current.filter((id) => id !== foodId) : [...current, foodId]));

  const formatAmount = (amount: number, unit: Unit) => {
    if (unit === "pcs") return L(`${amount} pcs`, `${amount} ც`);
    if (amount >= 1000) {
      const big = (amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1);
      return unit === "g" ? L(`${big} kg`, `${big} კგ`) : L(`${big} L`, `${big} ლ`);
    }
    return unit === "g" ? L(`${amount} g`, `${amount} გ`) : L(`${amount} ml`, `${amount} მლ`);
  };
  const fmt = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

  if (loadError) {
    return (
      <div className={styles.panel}>
        <p className={styles.hint}>{loadError}</p>
        <button type="button" className={styles.primary} onClick={loadAll}>
          {L("Try again", "ხელახლა ცდა")}
        </button>
      </div>
    );
  }

  if (!catalog || !ready) {
    return (
      <div className={styles.panel}>
        <div className={styles.skeleton} />
        <div className={styles.skeleton} />
        <div className={styles.skeletonShort} />
      </div>
    );
  }

  const shoppingItems = shopping.flatMap((section) => section.items).filter((item) => foodById[item.foodId]);
  const boughtCount = shoppingItems.filter((item) => checked.includes(item.foodId)).length;

  const STEPS = [
    { icon: "👤", title: L("About you", "შენ შესახებ"), hint: L("A few quick questions", "რამდენიმე კითხვა") },
    { icon: "🎯", title: L("Your daily needs", "დღიური საჭიროება"), hint: L("Calories and portions", "კალორია და ულუფები") },
    { icon: "🍽️", title: L("Plan your week", "დაგეგმე კვირა"), hint: L("Pick what you'll eat", "აირჩიე საკვები") },
    { icon: "🛒", title: L("Shopping list", "საყიდლების სია"), hint: L("Print and shop", "ამობეჭდე და იყიდე") },
  ];

  const missingReason =
    result && !result.ok
      ? result.reason === "tooYoung"
        ? L("This plan is for ages 10 and up. For younger children, please ask a pediatrician.", "გეგმა განკუთვნილია 10 წლიდან. პატარა ბავშვებისთვის მიმართეთ პედიატრს.")
        : result.reason === "outOfRange"
          ? L("Please check the numbers you entered.", "გადაამოწმე შეყვანილი მონაცემები.")
          : L("Fill in your age, weight and height to continue.", "გასაგრძელებლად შეავსე ასაკი, წონა და სიმაღლე.")
      : null;

  const saveLabel =
    saveState === "saving"
      ? L("Saving…", "ინახება…")
      : saveState === "saved"
        ? L("Saved to your account ✓", "შენახულია ✓")
        : saveState === "error"
          ? L("Couldn't save. Check your connection.", "ვერ შეინახა. შეამოწმე კავშირი.")
          : "";

  const legend: Array<[PlatePart, string, string]> = [
    ["veg", PLATE_COLORS.veg, L("Vegetables — the biggest part", "ბოსტნეული — ყველაზე დიდი ნაწილი")],
    ["fruit", PLATE_COLORS.fruit, L("Fruit — with vegetables, half the plate", "ხილი — ბოსტნეულთან ერთად თეფშის ნახევარი")],
    ["grains", PLATE_COLORS.grains, L("A quarter: grains, ideally whole grain", "მეოთხედი: მარცვლეული, სასურველია მთლიანმარცვლოვანი")],
    ["protein", PLATE_COLORS.protein, L("A quarter: fish, beans, chicken or eggs", "მეოთხედი: თევზი, ლობიო, ქათამი ან კვერცხი")],
    ["side", "#fff", L("Dairy on the side, water to drink", "რძის პროდუქტი გვერდზე, დასალევად — წყალი")],
  ];

  return (
    <div className={styles.wrap} id="meal-plan-top">
      <ol className={styles.stepper}>
        {STEPS.map((item, index) => {
          const state = index === step ? styles.stepCurrent : index < step ? styles.stepDone : styles.stepTodo;
          return (
            <li key={item.title} className={`${styles.stepItem} ${state}`}>
              <button type="button" onClick={() => goTo(index)} disabled={index > 0 && !plan} className={styles.stepButton}>
                <span className={styles.stepNumber}>{index < step ? "✓" : item.icon}</span>
                <span className={styles.stepText}>
                  <span className={styles.stepTitle}>{item.title}</span>
                  <span className={styles.stepHint}>{item.hint}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className={styles.progressTrack}>
        <span style={{ width: `${((step + 1) / 4) * 100}%` }} />
      </div>

      <section className={styles.panel} key={step}>
        <div className={styles.panelHead}>
          <p className={styles.eyebrow}>{L(`Step ${step + 1} of 4`, `ნაბიჯი ${step + 1} / 4`)}</p>
          <span className={saveState === "error" ? styles.saveError : styles.saveState}>{saveLabel}</span>
        </div>

        {step === 0 ? (
          <>
            <h2 className={styles.panelTitle}>{L("Tell us about yourself", "მოგვიყევი შენ შესახებ")}</h2>
            <p className={styles.lead}>
              {L("We use this to work out how much food your body needs.", "ამით ვითვლით, რამდენი საკვები სჭირდება შენს ორგანიზმს.")}
            </p>

            <div className={styles.question}>
              <span className={styles.questionLabel}>{L("I am", "მე ვარ")}</span>
              <div className={styles.choiceRow}>
                {(
                  [
                    ["female", "👩", L("Female", "ქალი")],
                    ["male", "👨", L("Male", "მამაკაცი")],
                  ] as const
                ).map(([value, icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={input.sex === value ? styles.choiceActive : styles.choice}
                    onClick={() =>
                      setInput((current) => ({ ...current, sex: value, stage: value === "male" ? "none" : current.stage }))
                    }
                  >
                    <span aria-hidden="true">{icon}</span> {label}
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
                    ["low", "🚶", L("A little", "ცოტა"), L("Under 30 min of walking or exercise", "30 წთ-ზე ნაკლები სიარული ან ვარჯიში")],
                    ["moderate", "🚴", L("Quite active", "საკმაოდ აქტიური"), L("30–60 min a day", "30–60 წთ დღეში")],
                    ["high", "🏃", L("Very active", "ძალიან აქტიური"), L("Over 60 min a day", "60 წთ-ზე მეტი დღეში")],
                  ] as const
                ).map(([value, icon, title, desc]) => (
                  <button
                    key={value}
                    type="button"
                    className={input.activity === value ? styles.optionActive : styles.option}
                    onClick={() => set("activity", value)}
                  >
                    <span className={styles.optionIcon} aria-hidden="true">
                      {icon}
                    </span>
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
                    ["maintain", "⚖️", L("Keep my weight", "წონის შენარჩუნება"), L("Eat well and stay as I am", "ჯანსაღად კვება და წონის შენარჩუნება")],
                    ["healthy", "🎯", L("Reach a healthy weight", "ჯანსაღი წონის მიღწევა"), L("Lose weight slowly and safely", "წონის ნელი და უსაფრთხო კლება")],
                  ] as const
                ).map(([value, icon, title, desc]) => (
                  <button
                    key={value}
                    type="button"
                    className={input.goal === value ? styles.optionActive : styles.option}
                    onClick={() => set("goal", value)}
                  >
                    <span className={styles.optionIcon} aria-hidden="true">
                      {icon}
                    </span>
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {input.sex === "female" ? (
              <label className={styles.question}>
                <span className={styles.questionLabel}>{L("Are you pregnant or breastfeeding?", "ხარ ორსულად ან აჭმევ ძუძუს?")}</span>
                <select
                  className={styles.select}
                  value={input.stage}
                  onChange={(event) => set("stage", event.target.value as PlanInput["stage"])}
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

            {plan ? (
              <div className={styles.preview}>
                <span>{L("Your estimate", "შენი შეფასება")}</span>
                <strong>
                  {plan.kcal.toLocaleString()} {L("kcal a day", "კკალ დღეში")}
                </strong>
                <span>BMI {plan.bmi}</span>
              </div>
            ) : missingReason ? (
              <p className={styles.hint}>{missingReason}</p>
            ) : null}
          </>
        ) : null}

        {step === 1 && plan ? (
          <>
            <h2 className={styles.panelTitle}>{L("Here is what you need each day", "ეს არის შენი დღიური საჭიროება")}</h2>
            <div className={styles.energyBox}>
              <div>
                <span className={styles.energyValue}>{shownKcal.toLocaleString()}</span>
                <span className={styles.energyUnit}>{L("calories a day", "კალორია დღეში")}</span>
              </div>
              <p className={styles.lead}>
                {plan.usedHealthyWeight
                  ? L(
                      `Planned for a healthy weight of about ${plan.healthyWeight} kg, so you lose weight slowly and safely.`,
                      `გეგმა გათვლილია დაახლოებით ${plan.healthyWeight} კგ ჯანსაღ წონაზე — წონა ნელა და უსაფრთხოდ დაიკლებს.`,
                    )
                  : L("This keeps your weight about where it is now.", "ეს დაახლოებით შეგინარჩუნებს ამჟამინდელ წონას.")}
              </p>
              <div className={styles.tips}>
                <span>💧 {L(`${plan.waterLiters} L of water`, `${plan.waterLiters} ლ წყალი`)}</span>
                <span>🍬 {L(`< ${plan.sugarMaxG} g added sugar`, `< ${plan.sugarMaxG} გ დამატებული შაქარი`)}</span>
                <span>🧂 {L("< 5 g salt", "< 5 გ მარილი")}</span>
              </div>
            </div>

            {plan.healthyWeight && input.goal === "maintain" ? (
              <p className={styles.hint}>
                {L(
                  "Your BMI is above 25. Go back to step 1 and choose “Reach a healthy weight” for a plan that lowers weight gradually.",
                  "შენი BMI 25-ზე მეტია. დაბრუნდი 1-ელ ნაბიჯზე და აირჩიე „ჯანსაღი წონის მიღწევა“.",
                )}
              </p>
            ) : null}

            <h3 className={styles.subTitle}>{L("Eat this many portions every day", "ყოველდღე მიიღე ამდენი ულუფა")}</h3>
            <div className={styles.portionGrid}>
              {catalog.groups.map((group, index) => (
                <div key={group.id} className={styles.portion} style={{ animationDelay: `${index * 60}ms` }}>
                  <GroupIcon group={group.id} size={52} />
                  <span className={styles.portionCount}>{fmt(plan.portions[group.id])}</span>
                  <strong>{t(group.name)}</strong>
                  <span className={styles.dots} aria-hidden="true">
                    {Array.from({ length: Math.ceil(plan.portions[group.id]) }, (_, i) => (
                      <i key={i} />
                    ))}
                  </span>
                  <span className={styles.portionHint}>{t(group.portion)}</span>
                </div>
              ))}
            </div>

            <div className={styles.plateRow}>
              <div className={styles.plateArt}>
                <PlateIllustration highlight={plateHover} />
              </div>
              <div className={styles.plateText}>
                <h3 className={styles.subTitle}>{L("How to fill your plate", "როგორ შეავსო თეფში")}</h3>
                <p className={styles.small}>{L("Point at a line to see it on the plate.", "მიიტანე მაუსი სტრიქონთან და ნახე თეფშზე.")}</p>
                <ul className={styles.legend}>
                  {legend.map(([part, color, text]) => (
                    <li
                      key={part}
                      className={plateHover === part ? styles.legendActive : undefined}
                      onMouseEnter={() => setPlateHover(part)}
                      onMouseLeave={() => setPlateHover(null)}
                      onClick={() => setPlateHover(plateHover === part ? null : part)}
                    >
                      <span className={part === "side" ? styles.swatchOutline : undefined} style={{ background: color }} />
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        ) : null}

        {step === 2 && plan ? (
          <>
            <h2 className={styles.panelTitle}>{L("Plan your week", "დაგეგმე კვირა")}</h2>
            <p className={styles.lead}>
              {L(
                "Pick a day and a meal, then tap foods or a ready meal idea. Each food adds one portion.",
                "აირჩიე დღე და კვება, შემდეგ დააჭირე საკვებს ან მზა იდეას. თითო საკვები = ერთი ულუფა.",
              )}
            </p>

            <div className={styles.weekStrip} ref={weekStripRef}>
              {catalog.days.map((dayText, index) => {
                const balance = balanceOf(week[index] ?? []);
                return (
                  <button
                    key={dayText.en}
                    type="button"
                    className={index === day ? styles.dayCardActive : styles.dayCard}
                    onClick={() => setDay(index)}
                  >
                    <Ring value={balance} max={1} size={44} stroke={4}>
                      <span className={styles.dayPct}>{Math.round(balance * 100)}%</span>
                    </Ring>
                    <span className={styles.dayLabel}>{t(dayText)}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.mealTabs}>
              {catalog.meals.map((m) => {
                const count = dayEntries.filter((entry) => entry.meal === m.id).length;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={meal === m.id ? styles.mealTabActive : styles.mealTab}
                    onClick={() => setMeal(m.id)}
                  >
                    <span aria-hidden="true">{m.emoji}</span>
                    {t(m.name)}
                    {count > 0 ? <span className={styles.mealCount}>{count}</span> : null}
                  </button>
                );
              })}
            </div>

            <div className={styles.planner}>
              <div className={styles.pickerCol}>
                <h3 className={styles.subTitle}>
                  ✨ {L("Quick ideas for", "მზა იდეები:")} {mealName(meal).toLowerCase()}
                </h3>
                <div className={styles.ideas}>
                  {catalog.ideas
                    .filter((idea) => idea.meal === meal)
                    .map((idea) => (
                      <button key={idea.id} type="button" className={styles.idea} onClick={() => addFoods(idea.foods, t(idea.name))}>
                        <span className={styles.ideaPics}>
                          {[...new Set(idea.foods)]
                            .filter((foodId) => foodById[foodId])
                            .slice(0, 4)
                            .map((foodId) => (
                              <FoodPic key={foodId} food={foodById[foodId]} size={34} />
                            ))}
                        </span>
                        <strong>{t(idea.name)}</strong>
                        <span className={styles.ideaMeta}>
                          {idea.foods.length} {L("portions", "ულუფა")} · {L("Add", "დამატება")} +
                        </span>
                      </button>
                    ))}
                </div>

                <div className={styles.searchRow}>
                  <span aria-hidden="true">🔍</span>
                  <input
                    className={styles.search}
                    placeholder={L(`Search ${catalog.foods.length} foods…`, `მოძებნე ${catalog.foods.length} საკვებში…`)}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  {query ? (
                    <button type="button" className={styles.clearSearch} onClick={() => setQuery("")} aria-label={L("Clear", "გასუფთავება")}>
                      ×
                    </button>
                  ) : null}
                </div>

                {!query ? (
                  <div className={styles.groupTabs}>
                    {catalog.groups.map((group) => {
                      const have = dayCounts[group.id];
                      const need = plan.portions[group.id];
                      return (
                        <button
                          key={group.id}
                          type="button"
                          className={openGroup === group.id ? styles.groupTabActive : styles.groupTab}
                          onClick={() => setOpenGroup(group.id)}
                        >
                          <Ring value={have} max={need} size={50} stroke={4}>
                            <GroupIcon group={group.id} size={36} />
                          </Ring>
                          <span>{t(group.name)}</span>
                          <span className={have >= need ? styles.groupCountDone : styles.groupCount}>
                            {have >= need ? "✓ " : ""}
                            {have}/{fmt(need)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                <div className={styles.foodGrid}>
                  {visibleFoods.map((food) => {
                    const count = todayCountOf(food.id);
                    return (
                      <button
                        key={food.id}
                        type="button"
                        className={`${styles.food} ${popped === food.id ? styles.foodPop : ""}`}
                        onClick={() => addFoods([food.id], t(food.name))}
                        onAnimationEnd={() => setPopped(null)}
                      >
                        {count > 0 ? <span className={styles.foodBadge}>×{count}</span> : null}
                        <FoodPic food={food} size={48} />
                        <span className={styles.foodName}>{t(food.name)}</span>
                        <span className={styles.foodPortion}>{t(food.portion)}</span>
                      </button>
                    );
                  })}
                  {visibleFoods.length === 0 ? <p className={styles.small}>{L("No food found.", "საკვები ვერ მოიძებნა.")}</p> : null}
                </div>
              </div>

              <button
                type="button"
                className={styles.menuJump}
                onClick={() => dayPlanRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              >
                🍽️ {L("Your menu", "შენი მენიუ")} · {dayName(day)}
                <span>{dayEntries.length}</span>
              </button>

              <aside className={styles.dayPlan} ref={dayPlanRef}>
                <h3 className={styles.subTitle}>
                  {L("Your menu —", "შენი მენიუ —")} {dayName(day)}
                </h3>
                {dayBalanced ? (
                  <div className={styles.balanced}>
                    🎉 {L("Balanced day! Every food group is covered.", "დაბალანსებული დღე! ყველა ჯგუფი შევსებულია.")}
                  </div>
                ) : null}
                <div className={styles.balanceList}>
                  {catalog.groups.map((group) => {
                    const have = dayCounts[group.id];
                    const need = plan.portions[group.id];
                    return (
                      <div key={group.id} className={styles.balanceRow} title={t(group.name)}>
                        <span aria-hidden="true">{group.emoji}</span>
                        <span className={styles.balanceTrack}>
                          <span
                            style={{ width: `${Math.min(100, (have / need) * 100)}%` }}
                            className={have >= need ? styles.balanceFull : undefined}
                          />
                        </span>
                        <span className={styles.balanceNum}>
                          {have}/{fmt(need)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {catalog.meals.map((m) => {
                  const items = dayEntries.filter((entry) => entry.meal === m.id && foodById[entry.foodId]);
                  return (
                    <div key={m.id} className={m.id === meal ? styles.mealGroupActive : styles.mealGroup}>
                      <button type="button" className={styles.mealType} onClick={() => setMeal(m.id)}>
                        {m.emoji} {t(m.name)}
                      </button>
                      {items.length === 0 ? (
                        <span className={styles.emptyMeal}>{L("Nothing yet", "ჯერ ცარიელია")}</span>
                      ) : (
                        <div className={styles.tags}>
                          {groupEntries(items).map(({ foodId, keys }) => (
                            <span key={foodId} className={styles.tag}>
                              <FoodPic food={foodById[foodId]} size={22} />
                              {t(foodById[foodId].name)}
                              {keys.length > 1 ? <span className={styles.tagCount}>×{keys.length}</span> : null}
                              <button
                                type="button"
                                className={styles.tagRemove}
                                aria-label={L("Remove one", "ერთის წაშლა")}
                                onClick={() => removeEntry(keys[keys.length - 1])}
                              >
                                −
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
                    {L("Copy to whole week", "მთელ კვირაზე გადატანა")}
                  </button>
                  <button type="button" className={styles.textButton} onClick={clearDay} disabled={dayEntries.length === 0}>
                    {L("Clear day", "დღის გასუფთავება")}
                  </button>
                </div>
              </aside>
            </div>
          </>
        ) : null}

        {step === 3 && plan ? (
          <>
            <h2 className={styles.panelTitle}>{L("Your shopping list for the week", "შენი კვირის საყიდლების სია")}</h2>
            {shoppingItems.length === 0 ? (
              <p className={styles.hint}>
                {L("Your list is empty. Go back to step 3 and add foods to your week.", "სია ცარიელია. დაბრუნდი მე-3 ნაბიჯზე და დაამატე საკვები.")}
              </p>
            ) : (
              <>
                <div className={styles.shopProgress}>
                  <span>
                    {L(`${boughtCount} of ${shoppingItems.length} items in the basket`, `კალათაშია ${boughtCount} / ${shoppingItems.length}`)}
                  </span>
                  <span className={styles.balanceTrack}>
                    <span style={{ width: `${(boughtCount / shoppingItems.length) * 100}%` }} />
                  </span>
                </div>
                <div className={styles.shopGrid}>
                  {shopping.map((section) => (
                    <div key={section.group} className={styles.shopGroup}>
                      <div className={styles.shopHead}>
                        <GroupIcon group={section.group} size={30} />
                        <span>{groupById[section.group] ? t(groupById[section.group].name) : section.group}</span>
                      </div>
                      {section.items
                        .filter((item) => foodById[item.foodId])
                        .map((item) => {
                          const food = foodById[item.foodId];
                          const done = checked.includes(item.foodId);
                          return (
                            <button
                              key={item.foodId}
                              type="button"
                              className={done ? styles.shopItemDone : styles.shopItem}
                              onClick={() => toggleChecked(item.foodId)}
                              aria-pressed={done}
                            >
                              <span className={styles.check}>{done ? "✓" : ""}</span>
                              <FoodPic food={food} size={30} />
                              <span className={styles.shopName}>{t(food.name)}</span>
                              <strong>{formatAmount(item.amount, item.unit)}</strong>
                            </button>
                          );
                        })}
                    </div>
                  ))}
                </div>
                <p className={styles.small}>
                  {L(
                    "Tap an item to tick it off. Grains and beans are dry weight; meat and fish are raw.",
                    "დააჭირე პროდუქტს მოსანიშნად. მარცვლეული და ლობიო — მშრალი წონით; ხორცი და თევზი — უმი.",
                  )}
                </p>
              </>
            )}

            <div className={styles.finishBox}>
              <label className={styles.question}>
                <span className={styles.questionLabel}>{L("Name on the printout (optional)", "სახელი ამობეჭდვისთვის (არასავალდებულო)")}</span>
                <input className={styles.select} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
              </label>
              <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => window.print()}>
                  🖨️ {L("Print my plan", "გეგმის ამობეჭდვა")}
                </button>
                {onUseTargets ? (
                  <button type="button" className={styles.secondary} onClick={() => onUseTargets(plan.diaryTargets)}>
                    📓 {L("Use in my Nutrition Diary", "კვების დღიურში გამოყენება")}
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

        <div className={styles.navRow}>
          {step > 0 ? (
            <button type="button" className={styles.secondary} onClick={() => goTo(step - 1)}>
              ← {L("Back", "უკან")}
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button type="button" className={styles.primary} onClick={() => goTo(step + 1)} disabled={!plan}>
              {step === 2 ? L("See shopping list", "საყიდლების სიის ნახვა") : L("Next", "შემდეგი")} →
            </button>
          ) : null}
        </div>
      </section>

      {toast ? (
        <div className={styles.toast} key={toast.id} role="status">
          ✓ {toast.text}
        </div>
      ) : null}

      <style>{`@media print { body * { visibility: hidden; } .${styles.printSheet}, .${styles.printSheet} * { visibility: visible; } }`}</style>
      <div className={styles.printSheet}>
        <h1>
          {L("My meal plan", "ჩემი კვების გეგმა")}
          {name ? ` — ${name}` : ""}
        </h1>
        {plan ? (
          <p>
            {plan.kcal} {L("kcal / day", "კკალ / დღე")} ·{" "}
            {catalog.groups.map((group) => `${t(group.name)}: ${fmt(plan.portions[group.id])}`).join(" · ")}
          </p>
        ) : null}
        <table>
          <thead>
            <tr>
              <th />
              {catalog.meals.map((m) => (
                <th key={m.id}>{t(m.name)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {catalog.days.map((dayText, index) => (
              <tr key={dayText.en}>
                <th>{t(dayText)}</th>
                {catalog.meals.map((m) => (
                  <td key={m.id}>
                    {(week[index] ?? [])
                      .filter((entry) => entry.meal === m.id && foodById[entry.foodId])
                      .map((entry) => t(foodById[entry.foodId].name))
                      .join(", ")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shoppingItems.length > 0 ? (
          <>
            <h2>{L("Shopping list", "საყიდლების სია")}</h2>
            <p>
              {shoppingItems
                .map((item) => `${t(foodById[item.foodId].name)} ${formatAmount(item.amount, item.unit)}`)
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
