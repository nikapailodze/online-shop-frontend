"use client";

import { useEffect, useState } from "react";
import { FiMapPin, FiVideo, FiX } from "react-icons/fi";
import styles from "./page.module.css";
import { API_BASE_URL } from "../lib/api";
import { getStoredToken, handleExpiredLogin } from "../lib/auth";
import { useLanguage } from "../Context/LanguageContext";
import TopicIcon from "./TopicIcon";
import {
  MONTHS,
  STATUS_TEXT,
  appointmentRef,
  formatLongDate,
  isUpcoming,
  topicById,
  type Appointment,
} from "./booking";

export default function MyAppointments({
  refreshKey,
  onChange,
}: {
  refreshKey: number;
  onChange: () => void;
}) {
  const { language } = useLanguage();
  const lang = language === "ka" ? "ka" : "en";
  const L = (en: string, ka: string) => (lang === "ka" ? ka : en);

  const [items, setItems] = useState<Appointment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [showPast, setShowPast] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    let active = true;
    fetch(`${API_BASE_URL}/api/Consultations/mine`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => {
        if (response.status === 401) {
          handleExpiredLogin();
          return [];
        }
        return response.ok ? response.json() : [];
      })
      .then((body) => active && setItems(Array.isArray(body) ? body : []))
      .catch(() => active && setItems([]))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const cancel = async (id: number) => {
    const token = getStoredToken();
    if (!token) return;
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/Consultations/mine/${id}/cancel`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        handleExpiredLogin();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "");
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status: "cancelled" } : item)));
      setConfirmId(null);
      onChange();
    } catch (cancelError) {
      setError(
        (cancelError instanceof Error && cancelError.message) ||
          L("Could not cancel this appointment.", "ვიზიტის გაუქმება ვერ მოხერხდა.")
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!loaded || items.length === 0) return null;

  const upcoming = items
    .filter((item) => isUpcoming(item) && item.status !== "cancelled" && item.status !== "completed")
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const past = items.filter((item) => !upcoming.includes(item));
  const visible = showPast ? [...upcoming, ...past] : upcoming;

  return (
    <section className={styles.mine}>
      <div className={styles.mineHead}>
        <h2>{L("My appointments", "ჩემი ვიზიტები")}</h2>
        {past.length > 0 && (
          <button type="button" className={styles.linkButton} onClick={() => setShowPast((value) => !value)}>
            {showPast ? L("Hide past", "წარსულის დამალვა") : L(`Show past (${past.length})`, `წარსული (${past.length})`)}
          </button>
        )}
      </div>

      {visible.length === 0 && (
        <p className={styles.muted}>{L("No upcoming appointments.", "მომავალი ვიზიტები არ გაქვთ.")}</p>
      )}

      <ul className={styles.mineList}>
        {visible.map((item) => {
          const topic = topicById(item.topic);
          const canCancel = upcoming.includes(item);
          return (
            <li key={item.id} className={`${styles.mineItem} ${canCancel ? "" : styles.mineMuted}`}>
              <div className={styles.mineDate}>
                <span>{MONTHS[lang][Number(item.date.slice(5, 7)) - 1].slice(0, 3)}</span>
                <strong>{Number(item.date.slice(8, 10))}</strong>
              </div>
              <div className={styles.mineBody}>
                <div className={styles.mineTitle}>
                  <TopicIcon id={topic.id} className={styles.mineIcon} />
                  <strong>{topic.title[lang]}</strong>
                </div>
                <span>
                  {formatLongDate(item.date, lang)} · {item.time} ·{" "}
                  {item.visitType === "video" ? <FiVideo /> : <FiMapPin />}{" "}
                  {item.visitType === "video" ? L("Video call", "ვიდეოზარი") : L("In clinic", "კლინიკაში")}
                </span>
                <small>{appointmentRef(item.id)}</small>
              </div>
              <span className={`${styles.status} ${styles[`status_${item.status}`] ?? ""}`}>
                {STATUS_TEXT[item.status]?.[lang] ?? item.status}
              </span>
              {canCancel &&
                (confirmId === item.id ? (
                  <div className={styles.cancelConfirm}>
                    <span>{L("Cancel this visit?", "გავაუქმოთ ვიზიტი?")}</span>
                    <button type="button" onClick={() => cancel(item.id)} disabled={busyId === item.id}>
                      {L("Yes, cancel", "დიახ")}
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)}>
                      {L("Keep", "არა")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.cancelButton}
                    onClick={() => setConfirmId(item.id)}
                    aria-label={L("Cancel appointment", "ვიზიტის გაუქმება")}
                  >
                    <FiX /> {L("Cancel", "გაუქმება")}
                  </button>
                ))}
            </li>
          );
        })}
      </ul>
      {error && <p className={styles.error}>{error}</p>}
    </section>
  );
}
