"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiDownload,
  FiEdit2,
  FiMapPin,
  FiVideo,
} from "react-icons/fi";
import styles from "./page.module.css";
import { API_BASE_URL } from "../lib/api";
import { getStoredToken, getStoredUser, getUserFromToken, handleExpiredLogin } from "../lib/auth";
import { useLanguage } from "../Context/LanguageContext";
import TopicIcon from "./TopicIcon";
import MyAppointments from "./MyAppointments";
import {
  COMMON_PREP,
  MONTHS,
  REASON_CHIPS,
  TOPICS,
  VISIT_PREP,
  WEEKDAYS,
  appointmentRef,
  downloadIcs,
  formatLongDate,
  monthGrid,
  monthKey,
  toIsoDate,
  topicById,
  type CalendarDay,
  type Slot,
  type TopicId,
  type VisitType,
} from "./booking";

const DRAFT_KEY = "consultationDraft";
const WINDOW_DAYS = 60;

type Details = {
  name: string;
  surname: string;
  email: string;
  phone: string;
  idNumber: string;
  reason: string;
};

type Booked = {
  id: number | null;
  date: string;
  time: string;
  topic: TopicId;
  visitType: VisitType;
};

const emptyDetails: Details = { name: "", surname: "", email: "", phone: "", idNumber: "", reason: "" };

const readMessage = (body: unknown, fallback: string) => {
  const message = (body as { message?: unknown })?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join(" ");
  return fallback;
};

export default function ConsultationPage() {
  const router = useRouter();
  const { language } = useLanguage();
  const lang = language === "ka" ? "ka" : "en";
  const L = (en: string, ka: string) => (lang === "ka" ? ka : en);

  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState<TopicId | "">("");
  const [visitType, setVisitType] = useState<VisitType>("clinic");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [details, setDetails] = useState<Details>(emptyDetails);
  const [loggedIn, setLoggedIn] = useState(false);

  const today = useMemo(() => new Date(), []);
  const todayIso = toIsoDate(today);
  const lastIso = toIsoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + WINDOW_DAYS));
  const [viewMonth, setViewMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [calendar, setCalendar] = useState<Record<string, CalendarDay>>({});
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [booked, setBooked] = useState<Booked | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const user = getStoredUser() ?? getUserFromToken();
    setLoggedIn(Boolean(user && getStoredToken()));

    let draft: Partial<{ topic: TopicId; visitType: VisitType; date: string; time: string; details: Details }> | null = null;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        draft = JSON.parse(raw);
        sessionStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      draft = null;
    }

    setDetails({
      ...emptyDetails,
      ...(draft?.details ?? {}),
      name: draft?.details?.name || user?.Name || "",
      surname: draft?.details?.surname || user?.Surname || "",
      email: draft?.details?.email || user?.Email || "",
    });

    if (draft?.topic) {
      setTopic(draft.topic);
      setVisitType(draft.visitType ?? "clinic");
      if (draft.date) {
        setDate(draft.date);
        const [y, m] = draft.date.split("-").map(Number);
        setViewMonth(new Date(y, m - 1, 1));
      }
      if (draft.time) setTime(draft.time);
      setStep(draft.time ? 3 : 1);
    }
  }, []);

  const loadMonth = useCallback(async (month: Date) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/Consultations/calendar?month=${monthKey(month)}`);
      if (!response.ok) return;
      const body = (await response.json()) as { days?: CalendarDay[] };
      setCalendar((prev) => {
        const next = { ...prev };
        for (const day of body.days ?? []) next[day.date] = day;
        return next;
      });
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    loadMonth(viewMonth);
  }, [viewMonth, loadMonth, refreshKey]);

  useEffect(() => {
    if (!date) {
      setSlots(null);
      return;
    }
    let active = true;
    setSlotsLoading(true);
    fetch(`${API_BASE_URL}/api/Consultations/slots?date=${date}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((body: { slots?: Slot[] }) => {
        if (!active) return;
        const list = body.slots ?? [];
        setSlots(list);
        setTime((current) => (list.some((slot) => slot.time === current && slot.available) ? current : ""));
      })
      .catch(() => active && setSlots([]))
      .finally(() => active && setSlotsLoading(false));
    return () => {
      active = false;
    };
  }, [date, refreshKey]);

  const selectedTopic = topic ? topicById(topic) : null;
  const firstMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + WINDOW_DAYS);
  const lastMonth = new Date(lastDate.getFullYear(), lastDate.getMonth(), 1);
  const cells = useMemo(() => monthGrid(viewMonth), [viewMonth]);

  const morning = (slots ?? []).filter((slot) => slot.time < "12:00");
  const afternoon = (slots ?? []).filter((slot) => slot.time >= "12:00");

  const detailsValid =
    details.name.trim() &&
    details.surname.trim() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim()) &&
    details.phone.replace(/\D/g, "").length >= 6 &&
    details.reason.trim().length >= 5;

  const canContinue = [Boolean(topic), Boolean(date && time), Boolean(detailsValid), true][step];

  const steps = [
    L("Topic", "თემა"),
    L("Date & time", "დრო"),
    L("Your details", "მონაცემები"),
    L("Confirm", "დადასტურება"),
  ];

  const updateDetail = (field: keyof Details, value: string) =>
    setDetails((prev) => ({ ...prev, [field]: value }));

  const addReasonChip = (chip: string) =>
    setDetails((prev) => {
      if (prev.reason.includes(chip)) return prev;
      const base = prev.reason.trim();
      return { ...prev, reason: base ? `${base}. ${chip}` : chip };
    });

  const goToLogin = () => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ topic, visitType, date, time, details }));
    } catch {
      return router.push("/login?next=/consultation");
    }
    router.push("/login?next=/consultation");
  };

  const submit = async () => {
    const token = getStoredToken();
    if (!token) {
      goToLogin();
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/Consultations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: details.name,
          surname: details.surname,
          email: details.email,
          phoneNumber: details.phone,
          idNumber: details.idNumber || null,
          reason: details.reason,
          date,
          time,
          topic,
          visitType,
        }),
      });

      if (response.status === 401) {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ topic, visitType, date, time, details }));
        handleExpiredLogin();
        return;
      }

      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(readMessage(body, L("Unable to book this time.", "ამ დროის დაჯავშნა ვერ მოხერხდა.")));
      }

      setBooked({ id: body?.id ?? null, date, time, topic: topic as TopicId, visitType });
      setRefreshKey((key) => key + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (submitError) {
      const message =
        submitError instanceof TypeError
          ? L("We couldn't reach the server. Please try again in a moment.", "სერვერთან დაკავშირება ვერ მოხერხდა. სცადეთ ცოტა ხანში.")
          : submitError instanceof Error
            ? submitError.message
            : L("Something went wrong.", "დაფიქსირდა შეცდომა.");
      setError(message);
      if (/booked|available|დაკავებ/i.test(message)) {
        setRefreshKey((key) => key + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startOver = () => {
    setBooked(null);
    setStep(0);
    setTopic("");
    setDate("");
    setTime("");
    setDetails((prev) => ({ ...prev, reason: "", idNumber: "" }));
  };

  const visitLabel = (type: VisitType) => (type === "video" ? L("Video call", "ვიდეოზარი") : L("In clinic", "კლინიკაში"));

  const prepList = (topicId: TopicId, type: VisitType) => [
    ...topicById(topicId).prepare.map((item) => item[lang]),
    ...COMMON_PREP.map((item) => item[lang]),
    VISIT_PREP[type][lang],
  ];

  if (booked) {
    const bookedTopic = topicById(booked.topic);
    return (
      <div className={styles.page}>
        <section className={styles.successCard}>
          <div className={styles.successBadge}>
            <FiCheck />
          </div>
          <p className={styles.eyebrow}>{L("Request received", "მოთხოვნა მიღებულია")}</p>
          <h1 className={styles.successTitle}>{L("You're booked in", "ვიზიტი დაჯავშნილია")}</h1>
          <p className={styles.successLead}>
            {L(
              "We'll confirm your appointment by email. You can follow its status below.",
              "ვიზიტს ელფოსტით დაგიდასტურებთ. სტატუსს ქვემოთ ნახავთ."
            )}
          </p>

          <div className={styles.ticket}>
            <div className={styles.ticketDate}>
              <span>{MONTHS[lang][Number(booked.date.slice(5, 7)) - 1].slice(0, 3)}</span>
              <strong>{Number(booked.date.slice(8, 10))}</strong>
              <span>{booked.time}</span>
            </div>
            <div className={styles.ticketBody}>
              <span className={styles.ticketRef}>{appointmentRef(booked.id)}</span>
              <strong>{bookedTopic.title[lang]}</strong>
              <span>{formatLongDate(booked.date, lang)}</span>
              <span className={styles.ticketVisit}>
                {booked.visitType === "video" ? <FiVideo /> : <FiMapPin />}
                {visitLabel(booked.visitType)}
              </span>
            </div>
          </div>

          <div className={styles.prepare}>
            <h2>{L("Before your visit", "ვიზიტამდე")}</h2>
            <ul>
              {prepList(booked.topic, booked.visitType).map((item) => (
                <li key={item}>
                  <FiCheck /> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.successActions}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() =>
                downloadIcs({
                  id: booked.id,
                  date: booked.date,
                  time: booked.time,
                  title: `Endopai: ${bookedTopic.title.en}`,
                  description: `Endocrinology consultation (${booked.visitType === "video" ? "video call" : "in clinic"}). Ref ${appointmentRef(booked.id)}`,
                  location: booked.visitType === "video" ? "Video call" : "Endopai clinic, Tbilisi",
                })
              }
            >
              <FiDownload /> {L("Add to calendar", "კალენდარში დამატება")}
            </button>
            <button type="button" className={styles.ghostButton} onClick={startOver}>
              {L("Book another visit", "კიდევ ერთი ვიზიტი")}
            </button>
          </div>
        </section>

        <MyAppointments refreshKey={refreshKey} onChange={() => setRefreshKey((key) => key + 1)} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.shell}>
        <aside className={styles.summary}>
          <div className={styles.doctor}>
            <div className={styles.doctorPhoto}>
              <Image src="/drPicture/drPic.JPG" alt="Dr. Mariami Pailodze" width={72} height={72} />
            </div>
            <div>
              <span className={styles.doctorRole}>{L("Endocrinologist", "ენდოკრინოლოგი")}</span>
              <strong className={styles.doctorName}>{L("Dr. Mariami Pailodze", "დოქტ. მარიამი ფაილოძე")}</strong>
            </div>
          </div>

          <ol className={styles.summaryList}>
            <li className={selectedTopic ? styles.summaryDone : ""}>
              <span className={styles.summaryIcon}>
                {selectedTopic ? <TopicIcon id={selectedTopic.id} /> : <FiEdit2 />}
              </span>
              <div>
                <small>{L("Topic", "თემა")}</small>
                <strong>{selectedTopic ? selectedTopic.title[lang] : L("Not chosen yet", "ჯერ არ არის არჩეული")}</strong>
              </div>
            </li>
            <li className={topic ? styles.summaryDone : ""}>
              <span className={styles.summaryIcon}>{visitType === "video" ? <FiVideo /> : <FiMapPin />}</span>
              <div>
                <small>{L("Visit", "ვიზიტი")}</small>
                <strong>{visitLabel(visitType)}</strong>
              </div>
            </li>
            <li className={date ? styles.summaryDone : ""}>
              <span className={styles.summaryIcon}>
                <FiCalendar />
              </span>
              <div>
                <small>{L("Date", "თარიღი")}</small>
                <strong>{date ? formatLongDate(date, lang) : L("Not chosen yet", "ჯერ არ არის არჩეული")}</strong>
              </div>
            </li>
            <li className={time ? styles.summaryDone : ""}>
              <span className={styles.summaryIcon}>
                <FiClock />
              </span>
              <div>
                <small>{L("Time", "დრო")}</small>
                <strong>{time || L("Not chosen yet", "ჯერ არ არის არჩეული")}</strong>
              </div>
            </li>
          </ol>

          <p className={styles.summaryNote}>
            {L(
              "Mon–Fri 09:00–18:00 · Sat 10:00–14:00 · Tbilisi time",
              "ორშ–პარ 09:00–18:00 · შაბ 10:00–14:00 · თბილისის დრო"
            )}
          </p>
        </aside>

        <section className={styles.content}>
          <div className={styles.progress} aria-label={L("Booking steps", "ჯავშნის ეტაპები")}>
            {steps.map((label, index) => (
              <button
                key={label}
                type="button"
                className={`${styles.progressStep} ${index === step ? styles.progressActive : ""} ${
                  index < step ? styles.progressDone : ""
                }`}
                onClick={() => index < step && setStep(index)}
                disabled={index > step}
              >
                <span className={styles.progressDot}>{index < step ? <FiCheck /> : index + 1}</span>
                <span className={styles.progressLabel}>{label}</span>
              </button>
            ))}
          </div>

          <div key={step} className={styles.panel}>
            {step === 0 && (
              <>
                <header className={styles.panelHeader}>
                  <p className={styles.eyebrow}>{L("Step 1 of 4", "ეტაპი 1 / 4")}</p>
                  <h1 className={styles.title}>{L("What would you like to talk about?", "რაზე გსურთ საუბარი?")}</h1>
                </header>
                <div className={styles.topicGrid}>
                  {TOPICS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`${styles.topicCard} ${topic === item.id ? styles.topicActive : ""}`}
                      onClick={() => setTopic(item.id)}
                      aria-pressed={topic === item.id}
                    >
                      <TopicIcon id={item.id} className={styles.topicIcon} />
                      <strong>{item.title[lang]}</strong>
                      <span>{item.hint[lang]}</span>
                      {topic === item.id && (
                        <span className={styles.topicCheck}>
                          <FiCheck />
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <h2 className={styles.subTitle}>{L("How would you like to meet?", "როგორ გსურთ შეხვედრა?")}</h2>
                <div className={styles.visitToggle} role="radiogroup">
                  {(["clinic", "video"] as VisitType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={visitType === type}
                      className={`${styles.visitOption} ${visitType === type ? styles.visitActive : ""}`}
                      onClick={() => setVisitType(type)}
                    >
                      {type === "video" ? <FiVideo /> : <FiMapPin />}
                      <div>
                        <strong>{visitLabel(type)}</strong>
                        <span>
                          {type === "video"
                            ? L("From home, link sent by email", "სახლიდან, ბმული ელფოსტით")
                            : L("Face to face in Tbilisi", "პირისპირ, თბილისში")}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <header className={styles.panelHeader}>
                  <p className={styles.eyebrow}>{L("Step 2 of 4", "ეტაპი 2 / 4")}</p>
                  <h1 className={styles.title}>{L("Pick a day and time", "აირჩიეთ დღე და დრო")}</h1>
                </header>

                <div className={styles.scheduler}>
                  <div className={styles.calendar}>
                    <div className={styles.calendarHead}>
                      <button
                        type="button"
                        className={styles.monthButton}
                        onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
                        disabled={viewMonth <= firstMonth}
                        aria-label={L("Previous month", "წინა თვე")}
                      >
                        <FiChevronLeft />
                      </button>
                      <strong>
                        {MONTHS[lang][viewMonth.getMonth()]} {viewMonth.getFullYear()}
                      </strong>
                      <button
                        type="button"
                        className={styles.monthButton}
                        onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
                        disabled={viewMonth >= lastMonth}
                        aria-label={L("Next month", "შემდეგი თვე")}
                      >
                        <FiChevronRight />
                      </button>
                    </div>
                    <div className={styles.weekdays}>
                      {WEEKDAYS[lang].map((day) => (
                        <span key={day}>{day}</span>
                      ))}
                    </div>
                    <div className={styles.days}>
                      {cells.map((cell, index) => {
                        if (!cell) return <span key={`empty-${index}`} />;
                        const info = calendar[cell];
                        const inWindow = cell >= todayIso && cell <= lastIso;
                        const closed = info ? info.total === 0 : new Date(`${cell}T12:00`).getDay() === 0;
                        const full = Boolean(info && info.total > 0 && info.available === 0);
                        const disabled = !inWindow || closed || full;
                        return (
                          <button
                            key={cell}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setDate(cell);
                              setTime("");
                            }}
                            className={`${styles.day} ${date === cell ? styles.daySelected : ""} ${
                              cell === todayIso ? styles.dayToday : ""
                            } ${inWindow && full ? styles.dayFull : ""}`}
                            title={inWindow && full ? L("Fully booked", "სრულად დაკავებულია") : undefined}
                          >
                            {Number(cell.slice(8))}
                            {inWindow && !closed && info && info.available > 0 && (
                              <span className={styles.dayDot} style={{ opacity: Math.max(0.35, info.available / info.total) }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className={styles.legend}>
                      <span>
                        <i className={styles.legendOpen} /> {L("Free times", "თავისუფალი")}
                      </span>
                      <span>
                        <i className={styles.legendFull} /> {L("Fully booked", "დაკავებული")}
                      </span>
                    </div>
                  </div>

                  <div className={styles.times}>
                    {!date && (
                      <div className={styles.timesEmpty}>
                        <FiCalendar />
                        <p>{L("Choose a day to see free times.", "აირჩიეთ დღე თავისუფალი დროის სანახავად.")}</p>
                      </div>
                    )}
                    {date && (
                      <>
                        <strong className={styles.timesDate}>{formatLongDate(date, lang)}</strong>
                        {slotsLoading && <p className={styles.muted}>{L("Loading times…", "იტვირთება…")}</p>}
                        {!slotsLoading &&
                          [
                            { label: L("Morning", "დილა"), list: morning },
                            { label: L("Afternoon", "შუადღე"), list: afternoon },
                          ]
                            .filter((group) => group.list.length > 0)
                            .map((group) => (
                              <div key={group.label} className={styles.timeGroup}>
                                <span className={styles.timeGroupLabel}>{group.label}</span>
                                <div className={styles.timeChips}>
                                  {group.list.map((slot) => (
                                    <button
                                      key={slot.time}
                                      type="button"
                                      disabled={!slot.available}
                                      className={`${styles.timeChip} ${time === slot.time ? styles.timeActive : ""}`}
                                      onClick={() => setTime(slot.time)}
                                    >
                                      {slot.time}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                        {!slotsLoading && slots && slots.every((slot) => !slot.available) && (
                          <p className={styles.muted}>{L("No free times left on this day.", "ამ დღეს თავისუფალი დრო აღარ არის.")}</p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <header className={styles.panelHeader}>
                  <p className={styles.eyebrow}>{L("Step 3 of 4", "ეტაპი 3 / 4")}</p>
                  <h1 className={styles.title}>{L("A little about you", "ცოტა თქვენ შესახებ")}</h1>
                </header>
                <div className={styles.formGrid}>
                  <label className={styles.field}>
                    <span>{L("First name", "სახელი")}</span>
                    <input value={details.name} onChange={(e) => updateDetail("name", e.target.value)} autoComplete="given-name" />
                  </label>
                  <label className={styles.field}>
                    <span>{L("Last name", "გვარი")}</span>
                    <input value={details.surname} onChange={(e) => updateDetail("surname", e.target.value)} autoComplete="family-name" />
                  </label>
                  <label className={styles.field}>
                    <span>{L("Email", "ელფოსტა")}</span>
                    <input type="email" value={details.email} onChange={(e) => updateDetail("email", e.target.value)} autoComplete="email" />
                  </label>
                  <label className={styles.field}>
                    <span>{L("Phone", "ტელეფონი")}</span>
                    <input
                      type="tel"
                      value={details.phone}
                      placeholder="+995 5XX XX XX XX"
                      onChange={(e) => updateDetail("phone", e.target.value)}
                      autoComplete="tel"
                    />
                  </label>
                  <label className={`${styles.field} ${styles.fieldWide}`}>
                    <span>
                      {L("Personal ID number", "პირადი ნომერი")} <em>{L("optional", "არასავალდებულო")}</em>
                    </span>
                    <input value={details.idNumber} onChange={(e) => updateDetail("idNumber", e.target.value)} />
                  </label>
                  <div className={`${styles.field} ${styles.fieldWide}`}>
                    <span>{L("What brings you in?", "რა გაწუხებთ?")}</span>
                    <div className={styles.reasonChips}>
                      {REASON_CHIPS.map((chip) => (
                        <button key={chip.en} type="button" onClick={() => addReasonChip(chip[lang])}>
                          + {chip[lang]}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={4}
                      value={details.reason}
                      maxLength={2000}
                      placeholder={L(
                        "Symptoms, how long you've had them, medicines you take…",
                        "სიმპტომები, რამდენი ხანია გაწუხებთ, რა მედიკამენტებს იღებთ…"
                      )}
                      onChange={(e) => updateDetail("reason", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            {step === 3 && selectedTopic && (
              <>
                <header className={styles.panelHeader}>
                  <p className={styles.eyebrow}>{L("Step 4 of 4", "ეტაპი 4 / 4")}</p>
                  <h1 className={styles.title}>{L("Check and confirm", "შეამოწმეთ და დაადასტურეთ")}</h1>
                </header>
                <div className={styles.review}>
                  {[
                    { label: L("Topic", "თემა"), value: selectedTopic.title[lang], go: 0 },
                    { label: L("Visit", "ვიზიტი"), value: visitLabel(visitType), go: 0 },
                    { label: L("When", "როდის"), value: `${formatLongDate(date, lang)}, ${time}`, go: 1 },
                    { label: L("Name", "სახელი"), value: `${details.name} ${details.surname}`, go: 2 },
                    { label: L("Contact", "კონტაქტი"), value: `${details.email} · ${details.phone}`, go: 2 },
                    { label: L("Reason", "მიზეზი"), value: details.reason, go: 2 },
                  ].map((row) => (
                    <div key={row.label} className={styles.reviewRow}>
                      <span>{row.label}</span>
                      <p>{row.value}</p>
                      <button type="button" onClick={() => setStep(row.go)}>
                        {L("Edit", "შეცვლა")}
                      </button>
                    </div>
                  ))}
                </div>
                {!loggedIn && (
                  <p className={styles.loginNote}>
                    {L(
                      "You'll need to log in to confirm. Your choices will be kept.",
                      "დასადასტურებლად საჭიროა ავტორიზაცია. თქვენი არჩევანი შეინახება."
                    )}
                  </p>
                )}
              </>
            )}

            {error && <p className={styles.error}>{error}</p>}
          </div>

          <div className={styles.actions}>
            {step > 0 ? (
              <button type="button" className={styles.ghostButton} onClick={() => setStep(step - 1)}>
                <FiArrowLeft /> {L("Back", "უკან")}
              </button>
            ) : (
              <span />
            )}
            {step < 3 ? (
              <button
                type="button"
                className={styles.primaryButton}
                disabled={!canContinue}
                onClick={() => {
                  setError("");
                  setStep(step + 1);
                }}
              >
                {L("Continue", "გაგრძელება")} <FiArrowRight />
              </button>
            ) : loggedIn ? (
              <button type="button" className={styles.primaryButton} onClick={submit} disabled={submitting}>
                {submitting ? L("Booking…", "იჯავშნება…") : L("Confirm booking", "ჯავშნის დადასტურება")} <FiCheck />
              </button>
            ) : (
              <button type="button" className={styles.primaryButton} onClick={goToLogin}>
                {L("Log in to confirm", "შესვლა და დადასტურება")} <FiArrowRight />
              </button>
            )}
          </div>
        </section>
      </div>

      {loggedIn ? (
        <MyAppointments refreshKey={refreshKey} onChange={() => setRefreshKey((key) => key + 1)} />
      ) : (
        <p className={styles.footNote}>
          {L("Already booked?", "უკვე დაჯავშნეთ?")}{" "}
          <Link href="/login?next=/consultation">{L("Log in to see your appointments", "შედით ვიზიტების სანახავად")}</Link>
        </p>
      )}
    </div>
  );
}
