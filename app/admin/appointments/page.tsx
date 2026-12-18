"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiCheck,
  FiChevronDown,
  FiDownload,
  FiMail,
  FiMapPin,
  FiPhone,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiVideo,
  FiX,
} from "react-icons/fi";
import styles from "./page.module.css";
import { toApiUrl } from "../../lib/api";
import { getStoredUser, getUserFromToken, handleExpiredLogin, isAdminUser } from "../../lib/auth";
import { authHeaders } from "../helpers";
import TopicIcon from "../../consultation/TopicIcon";
import {
  STATUS_TEXT,
  TOPICS,
  appointmentRef,
  formatLongDate,
  isUpcoming,
  toIsoDate,
  topicById,
  type Appointment,
  type AppointmentStatus,
} from "../../consultation/booking";

type StatusFilter = "all" | AppointmentStatus;
type TimeFilter = "upcoming" | "today" | "past" | "all";

const STATUS_TABS: StatusFilter[] = ["all", "pending", "confirmed", "completed", "cancelled"];
const TIME_TABS: { id: TimeFilter; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "today", label: "Today" },
  { id: "past", label: "Past" },
  { id: "all", label: "All dates" },
];

const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function AdminAppointmentsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("upcoming");
  const [topicFilter, setTopicFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const todayIso = toIsoDate(new Date());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(toApiUrl("/api/Consultations/admin/all"), { headers: authHeaders() });
      if (response.status === 401) {
        handleExpiredLogin();
        return;
      }
      if (!response.ok) throw new Error("Unable to load appointments.");
      const body = await response.json();
      setItems(Array.isArray(body) ? body : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdminUser(getStoredUser() ?? getUserFromToken())) {
      router.push("/login?next=/admin/appointments");
      return;
    }
    load();
  }, [load, router]);

  const setStatus = async (id: number, status: AppointmentStatus) => {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(toApiUrl(`/api/Consultations/admin/${id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ status }),
      });
      if (response.status === 401) {
        handleExpiredLogin();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.message || "Unable to update this appointment.");
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...body } : item)));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Unable to update this appointment.");
    } finally {
      setBusyId(null);
    }
  };

  const stats = useMemo(() => {
    const active = items.filter((item) => item.status === "pending" || item.status === "confirmed");
    const weekEnd = toIsoDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
    return {
      today: active.filter((item) => item.date === todayIso).length,
      pending: items.filter((item) => item.status === "pending" && isUpcoming(item)).length,
      week: active.filter((item) => item.date >= todayIso && item.date <= weekEnd).length,
      total: items.length,
    };
  }, [items, todayIso]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items
      .filter((item) => statusFilter === "all" || item.status === statusFilter)
      .filter((item) => topicFilter === "all" || item.topic === topicFilter)
      .filter((item) => {
        if (timeFilter === "today") return item.date === todayIso;
        if (timeFilter === "upcoming") return isUpcoming(item);
        if (timeFilter === "past") return !isUpcoming(item);
        return true;
      })
      .filter((item) => {
        if (!term) return true;
        return [item.name, item.surname, item.email, item.phoneNumber, item.reason, appointmentRef(item.id)]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => {
        const order = `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
        return timeFilter === "past" || timeFilter === "all" ? -order : order;
      });
  }, [items, statusFilter, topicFilter, timeFilter, query, todayIso]);

  const groups = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const item of filtered) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date)!.push(item);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const countFor = (status: StatusFilter) =>
    status === "all" ? items.length : items.filter((item) => item.status === status).length;

  const exportCsv = () => {
    const header = ["Ref", "Date", "Time", "Status", "Topic", "Visit", "Name", "Surname", "Email", "Phone", "Reason", "Booked at"];
    const rows = filtered.map((item) => [
      appointmentRef(item.id),
      item.date,
      item.time,
      item.status,
      topicById(item.topic).title.en,
      item.visitType === "video" ? "Video call" : "In clinic",
      item.name,
      item.surname,
      item.email,
      item.phoneNumber,
      item.reason,
      item.createdAtUtc,
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `appointments-${todayIso}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <Link href="/admin" className={styles.back}>
            <FiArrowLeft /> Dashboard
          </Link>
          <h1 className={styles.title}>Appointments</h1>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.ghostButton} onClick={load} disabled={loading}>
            <FiRefreshCw className={loading ? styles.spin : ""} /> Refresh
          </button>
          <button type="button" className={styles.ghostButton} onClick={exportCsv} disabled={!filtered.length}>
            <FiDownload /> Export CSV
          </button>
        </div>
      </header>

      <section className={styles.stats}>
        <div className={styles.stat}>
          <span>Today</span>
          <strong>{stats.today}</strong>
        </div>
        <button
          type="button"
          className={`${styles.stat} ${styles.statAccent}`}
          onClick={() => {
            setStatusFilter("pending");
            setTimeFilter("upcoming");
          }}
        >
          <span>Waiting for you</span>
          <strong>{stats.pending}</strong>
        </button>
        <div className={styles.stat}>
          <span>Next 7 days</span>
          <strong>{stats.week}</strong>
        </div>
        <div className={styles.stat}>
          <span>All time</span>
          <strong>{stats.total}</strong>
        </div>
      </section>

      <section className={styles.toolbar}>
        <div className={styles.tabs}>
          {STATUS_TABS.map((status) => (
            <button
              key={status}
              type="button"
              className={`${styles.tab} ${statusFilter === status ? styles.tabActive : ""}`}
              onClick={() => setStatusFilter(status)}
            >
              {status === "all" ? "All" : STATUS_TEXT[status].en.replace("Waiting for confirmation", "Pending")}
              <span>{countFor(status)}</span>
            </button>
          ))}
        </div>
        <div className={styles.filters}>
          <div className={styles.segment}>
            {TIME_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={timeFilter === tab.id ? styles.segmentActive : ""}
                onClick={() => setTimeFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <select className={styles.select} value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)}>
            <option value="all">All topics</option>
            {TOPICS.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.title.en}
              </option>
            ))}
          </select>
          <label className={styles.search}>
            <FiSearch />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, email, phone or EP-0001"
            />
          </label>
        </div>
      </section>

      {error && <p className={styles.error}>{error}</p>}
      {loading && !items.length && <p className={styles.empty}>Loading appointments…</p>}
      {!loading && groups.length === 0 && (
        <div className={styles.empty}>
          <strong>Nothing here</strong>
          <p>No appointments match these filters.</p>
        </div>
      )}

      <div className={styles.groups}>
        {groups.map(([date, list]) => (
          <section key={date} className={styles.group}>
            <h2 className={styles.groupTitle}>
              {formatLongDate(date, "en")}
              {date === todayIso && <span className={styles.todayBadge}>Today</span>}
              <small>{list.length}</small>
            </h2>
            <ul className={styles.list}>
              {list.map((item) => {
                const topic = topicById(item.topic);
                const open = openId === item.id;
                const busy = busyId === item.id;
                return (
                  <li key={item.id} className={`${styles.row} ${styles[`row_${item.status}`] ?? ""}`}>
                    <button type="button" className={styles.rowMain} onClick={() => setOpenId(open ? null : item.id)}>
                      <span className={styles.time}>{item.time}</span>
                      <span className={styles.person}>
                        <strong>
                          {item.name} {item.surname}
                        </strong>
                        <small>{appointmentRef(item.id)}</small>
                      </span>
                      <span className={styles.topic}>
                        <TopicIcon id={topic.id} className={styles.topicIcon} />
                        {topic.title.en}
                      </span>
                      <span className={styles.visit}>
                        {item.visitType === "video" ? <FiVideo /> : <FiMapPin />}
                        {item.visitType === "video" ? "Video" : "Clinic"}
                      </span>
                      <span className={`${styles.status} ${styles[`status_${item.status}`] ?? ""}`}>
                        {item.status}
                      </span>
                      <FiChevronDown className={`${styles.chevron} ${open ? styles.chevronOpen : ""}`} />
                    </button>

                    {open && (
                      <div className={styles.detail}>
                        <div className={styles.reason}>
                          <span>Reason</span>
                          <p>{item.reason}</p>
                        </div>
                        <div className={styles.contact}>
                          <a href={`mailto:${item.email}`}>
                            <FiMail /> {item.email}
                          </a>
                          <a href={`tel:${item.phoneNumber.replace(/\s/g, "")}`}>
                            <FiPhone /> {item.phoneNumber}
                          </a>
                          <small>Booked {new Date(item.createdAtUtc).toLocaleString("en-GB")}</small>
                        </div>
                        <div className={styles.rowActions}>
                          {item.status === "pending" && (
                            <button
                              type="button"
                              className={styles.confirmButton}
                              disabled={busy}
                              onClick={() => setStatus(item.id, "confirmed")}
                            >
                              <FiCheck /> Confirm
                            </button>
                          )}
                          {item.status === "confirmed" && (
                            <button
                              type="button"
                              className={styles.doneButton}
                              disabled={busy}
                              onClick={() => setStatus(item.id, "completed")}
                            >
                              <FiCheck /> Mark completed
                            </button>
                          )}
                          {(item.status === "pending" || item.status === "confirmed") && (
                            <button
                              type="button"
                              className={styles.ghostButton}
                              disabled={busy}
                              onClick={() => setStatus(item.id, "cancelled")}
                            >
                              <FiX /> Cancel
                            </button>
                          )}
                          {(item.status === "cancelled" || item.status === "completed") && (
                            <button
                              type="button"
                              className={styles.ghostButton}
                              disabled={busy}
                              onClick={() => setStatus(item.id, "pending")}
                            >
                              <FiRotateCcw /> Reopen
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
