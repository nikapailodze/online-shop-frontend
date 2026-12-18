import Link from "next/link";
import styles from "../page.module.css";
import type { Consultation } from "../types";

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export default function ConsultationsCard({
  consultations,
}: {
  consultations: Consultation[];
}) {
  const today = todayIso();
  const active = consultations.filter((item) => (item.status ?? "pending") === "pending" || item.status === "confirmed");
  const upcoming = active
    .filter((item) => item.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const pending = upcoming.filter((item) => (item.status ?? "pending") === "pending").length;
  const todayCount = upcoming.filter((item) => item.date === today).length;

  return (
    <div className={styles.card}>
      <h2>Consultations</h2>
      <div className={styles.consultStats}>
        <div>
          <span>Today</span>
          <strong>{todayCount}</strong>
        </div>
        <div>
          <span>To confirm</span>
          <strong>{pending}</strong>
        </div>
        <div>
          <span>Upcoming</span>
          <strong>{upcoming.length}</strong>
        </div>
      </div>
      <div className={styles.list}>
        {upcoming.slice(0, 4).map((consultation) => (
          <div key={consultation.id} className={styles.listItem}>
            <strong>
              {consultation.name} {consultation.surname}
            </strong>
            <span>
              {consultation.date} at {consultation.time} · {consultation.status ?? "pending"}
            </span>
            <span>{consultation.reason}</span>
          </div>
        ))}
        {upcoming.length === 0 ? <p>No upcoming consultations.</p> : null}
      </div>
      <Link href="/admin/appointments" className={styles.consultOpen}>
        Open appointments
      </Link>
    </div>
  );
}
