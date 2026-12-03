"use client";

/*
 * Database Reports (admin dashboard)
 * Shows the results of the Oracle triggers and PL/SQL cursor procedures:
 *   - Sales report        <- SP_GENERATE_SALES_REPORT (explicit cursor)
 *   - Loyalty tiers       <- SP_UPDATE_LOYALTY_TIERS (cursor FOR loop)
 *   - Inventory / alerts  <- TRG_ORDERITEMS_STOCK + TRG_PRODUCTS_LOW_STOCK
 *   - Restock button      <- SP_RESTOCK_LOW_STOCK (FOR UPDATE cursor)
 *   - Price history       <- TRG_PRODUCTS_PRICE_HISTORY
 *   - Audit log           <- TRG_AUDIT_PRODUCTS / TRG_AUDIT_ORDERS
 *   - Nutrition (weekly)  <- SP_WEEKLY_NUTRITION_REPORT (nested parameterized cursors)
 */
import { useCallback, useEffect, useState } from "react";
import styles from "./DatabaseReports.module.css";
import { toApiUrl } from "../../lib/api";
import { authHeaders } from "../helpers";
import type { ReportsSummary, WeeklyNutritionRow } from "../types";

type Tab = "sales" | "loyalty" | "inventory" | "prices" | "audit" | "nutrition";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "sales", label: "Sales report" },
  { id: "loyalty", label: "Customer loyalty" },
  { id: "inventory", label: "Inventory & alerts" },
  { id: "prices", label: "Price history" },
  { id: "audit", label: "Audit log" },
  { id: "nutrition", label: "Nutrition (weekly)" },
];

const money = (value: number) => `${value.toFixed(2)} GEL`;
const when = (value: string | null) =>
  value ? new Date(value).toLocaleString() : "-";

// Read the API error message (trigger errors arrive as { message })
const readError = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => null);
  if (Array.isArray(body?.message)) return body.message.join(", ");
  return body?.message ?? fallback;
};

export default function DatabaseReportsCard() {
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [tab, setTab] = useState<Tab>("sales");
  const [output, setOutput] = useState<string[]>([]);
  const [busy, setBusy] = useState<"load" | "refresh" | "restock" | null>("load");
  const [error, setError] = useState<string | null>(null);
  const [restockQty, setRestockQty] = useState("25");
  const [weekly, setWeekly] = useState<WeeklyNutritionRow[] | null>(null);
  const [weekEnd, setWeekEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [weeklyError, setWeeklyError] = useState<string | null>(null);

  // Load the current report data
  const load = useCallback(async () => {
    setBusy("load");
    setError(null);
    try {
      const response = await fetch(toApiUrl("/api/Reports/admin/summary"), {
        headers: authHeaders(),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Unable to load reports."));
      }
      setSummary(await response.json());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load reports.");
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Run the two cursor report procedures on the database
  const runCursorReports = async () => {
    setBusy("refresh");
    setError(null);
    try {
      const response = await fetch(toApiUrl("/api/Reports/admin/refresh"), {
        method: "POST",
        headers: authHeaders(),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Unable to run reports."));
      }
      const body = await response.json();
      setSummary(body.summary);
      setOutput(body.output ?? []);
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : "Unable to run reports.");
    } finally {
      setBusy(null);
    }
  };

  // Restock every product at or below its reorder level
  const restock = async () => {
    setBusy("restock");
    setError(null);
    try {
      const response = await fetch(toApiUrl("/api/Reports/admin/restock"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ quantity: Number(restockQty) }),
      });
      if (!response.ok) {
        throw new Error(await readError(response, "Unable to restock."));
      }
      const body = await response.json();
      setSummary(body.summary);
      setOutput(body.output ?? []);
      setTab("inventory");
    } catch (restockError) {
      setError(restockError instanceof Error ? restockError.message : "Unable to restock.");
    } finally {
      setBusy(null);
    }
  };

  // Weekly nutrition report: read the last snapshot, or run the procedure
  const loadWeekly = useCallback(async (run: boolean) => {
    setWeeklyBusy(true);
    setWeeklyError(null);
    try {
      const response = await fetch(
        toApiUrl(run ? "/api/Nutrition/admin/weekly/refresh" : "/api/Nutrition/admin/weekly"),
        run
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json", ...authHeaders() },
              body: JSON.stringify({ endDate: weekEnd }),
            }
          : { headers: authHeaders() },
      );
      if (!response.ok) {
        throw new Error(await readError(response, "Unable to load the nutrition report."));
      }
      const body = await response.json();
      if (run) {
        setWeekly(body.report ?? []);
        setOutput(body.output ?? []);
      } else {
        setWeekly(Array.isArray(body) ? body : []);
      }
    } catch (weeklyLoadError) {
      setWeeklyError(
        weeklyLoadError instanceof Error ? weeklyLoadError.message : "Unable to load the nutrition report.",
      );
    } finally {
      setWeeklyBusy(false);
    }
  }, [weekEnd]);

  useEffect(() => {
    if (tab === "nutrition" && weekly === null && !weeklyBusy && !weeklyError) {
      loadWeekly(false);
    }
  }, [tab, weekly, weeklyBusy, weeklyError, loadWeekly]);

  const isOracle = summary?.engine.name === "Oracle";
  const openAlerts = summary?.stockAlerts.filter((a) => a.alertStatus === "Open").length ?? 0;
  const totalRevenue = summary?.salesReport.reduce((sum, row) => sum + row.revenue, 0) ?? 0;
  const unitsSold = summary?.salesReport.reduce((sum, row) => sum + row.unitsSold, 0) ?? 0;

  return (
    <section className={styles.card}>
      {/* Header: title, database engine badge and actions */}
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Database Reports</h2>
          <p className={styles.subtitle}>
            Results of the Oracle triggers and PL/SQL cursor procedures
          </p>
        </div>
        {summary ? (
          <span className={isOracle ? styles.badgeOracle : styles.badgeSqlite}>
            {summary.engine.version}
          </span>
        ) : null}
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={runCursorReports}
          disabled={busy !== null}
        >
          {busy === "refresh" ? "Running..." : "Run cursor reports"}
        </button>
        <label className={styles.restock}>
          Restock low items by
          <input
            className={styles.qty}
            type="number"
            min={1}
            max={1000}
            value={restockQty}
            onChange={(event) => setRestockQty(event.target.value)}
          />
          <button
            type="button"
            className={styles.secondary}
            onClick={restock}
            disabled={busy !== null || !isOracle}
          >
            {busy === "restock" ? "Restocking..." : "Restock"}
          </button>
        </label>
        <button
          type="button"
          className={styles.ghost}
          onClick={load}
          disabled={busy !== null}
        >
          Reload
        </button>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}
      {busy === "load" && !summary ? <p>Loading reports...</p> : null}

      {summary ? (
        <>
          {/* Key figures */}
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span>Total revenue</span>
              <strong>{money(totalRevenue)}</strong>
            </div>
            <div className={styles.stat}>
              <span>Units sold</span>
              <strong>{unitsSold}</strong>
            </div>
            <div className={styles.stat}>
              <span>Customers ranked</span>
              <strong>{summary.loyalty.length}</strong>
            </div>
            <div className={openAlerts > 0 ? styles.statWarn : styles.stat}>
              <span>Open stock alerts</span>
              <strong>{openAlerts}</strong>
            </div>
          </div>

          {/* DBMS_OUTPUT printed by the procedures */}
          {output.length > 0 ? (
            <pre className={styles.console}>{output.join("\n")}</pre>
          ) : null}

          <div className={styles.tabs} role="tablist">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? styles.tabActive : styles.tab}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className={styles.tableWrap}>
            {tab === "sales" ? (
              <>
                <p className={styles.source}>
                  Source: SP_GENERATE_SALES_REPORT (explicit cursor) · generated{" "}
                  {when(summary.salesGeneratedAt)}
                </p>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Product</th>
                      <th>Units sold</th>
                      <th>Orders</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.salesReport.map((row) => (
                      <tr key={row.productId ?? row.productName}>
                        <td>#{row.salesRank}</td>
                        <td>{row.productName}</td>
                        <td>{row.unitsSold}</td>
                        <td>{row.orderCount}</td>
                        <td>{money(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : null}

            {tab === "loyalty" ? (
              <>
                <p className={styles.source}>
                  Source: SP_UPDATE_LOYALTY_TIERS (cursor FOR loop) · Gold ≥ 1000,
                  Silver ≥ 400, Bronze &gt; 0 GEL
                </p>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Email</th>
                      <th>Total spent</th>
                      <th>Tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.loyalty.map((row) => (
                      <tr key={row.userId}>
                        <td>{row.customerName}</td>
                        <td>{row.email}</td>
                        <td>{money(row.totalSpent)}</td>
                        <td>
                          <span className={styles[`tier${row.loyaltyTier}`]}>
                            {row.loyaltyTier}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : null}

            {tab === "inventory" ? (
              <>
                <p className={styles.source}>
                  Source: TRG_ORDERITEMS_STOCK reduces stock on every order ·
                  TRG_PRODUCTS_LOW_STOCK opens and resolves alerts
                </p>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Reorder level</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.inventory.map((row) => {
                      const low =
                        row.stock !== null &&
                        row.reorderLevel !== null &&
                        row.stock <= row.reorderLevel;
                      return (
                        <tr key={row.productId}>
                          <td>{row.productName}</td>
                          <td>{money(row.price)}</td>
                          <td>{row.stock ?? "-"}</td>
                          <td>{row.reorderLevel ?? "-"}</td>
                          <td>
                            {row.stock === null ? (
                              "-"
                            ) : (
                              <span className={low ? styles.pillWarn : styles.pillOk}>
                                {low ? "Low" : "OK"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <h3 className={styles.subheading}>Stock alerts</h3>
                {summary.stockAlerts.length === 0 ? (
                  <p className={styles.empty}>No alerts.</p>
                ) : (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Stock at alert</th>
                        <th>Status</th>
                        <th>Opened</th>
                        <th>Resolved</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.stockAlerts.map((row) => (
                        <tr key={row.alertId}>
                          <td>{row.productName}</td>
                          <td>
                            {row.stockLevel} / {row.reorderLevel}
                          </td>
                          <td>
                            <span
                              className={
                                row.alertStatus === "Open" ? styles.pillWarn : styles.pillOk
                              }
                            >
                              {row.alertStatus}
                            </span>
                          </td>
                          <td>{when(row.createdAt)}</td>
                          <td>{when(row.resolvedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            ) : null}

            {tab === "prices" ? (
              <>
                <p className={styles.source}>
                  Source: TRG_PRODUCTS_PRICE_HISTORY - edit a product price above to add a row
                </p>
                {summary.priceHistory.length === 0 ? (
                  <p className={styles.empty}>No price changes recorded.</p>
                ) : (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Old price</th>
                        <th>New price</th>
                        <th>Change</th>
                        <th>Changed at</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.priceHistory.map((row) => {
                        const change = row.newPrice - row.oldPrice;
                        return (
                          <tr key={row.historyId}>
                            <td>{row.productName}</td>
                            <td>{money(row.oldPrice)}</td>
                            <td>{money(row.newPrice)}</td>
                            <td className={change < 0 ? styles.down : styles.up}>
                              {change > 0 ? "+" : ""}
                              {change.toFixed(2)}
                            </td>
                            <td>{when(row.changedAt)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </>
            ) : null}

            {tab === "nutrition" ? (
              <>
                <p className={styles.source}>
                  Source: SP_WEEKLY_NUTRITION_REPORT (nested cursors with parameters) ·
                  meal totals from TRG_MEALLOGS_DAILY
                </p>
                <div className={styles.actions}>
                  <label className={styles.restock}>
                    Week ending
                    <input
                      className={styles.dateInput}
                      type="date"
                      value={weekEnd}
                      onChange={(event) => setWeekEnd(event.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => loadWeekly(true)}
                    disabled={weeklyBusy || !isOracle}
                  >
                    {weeklyBusy ? "Running..." : "Run weekly report"}
                  </button>
                </div>
                {weeklyError ? <p className={styles.error}>{weeklyError}</p> : null}
                {weekly && weekly.length === 0 ? (
                  <p className={styles.empty}>No report yet. Run it for a week.</p>
                ) : null}
                {weekly && weekly.length > 0 ? (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Goal</th>
                        <th>Days on target</th>
                        <th>Adherence</th>
                        <th>Avg kcal</th>
                        <th>Avg carbs</th>
                        <th>Alerts</th>
                        <th>Recommendation</th>
                      </tr>
                    </thead>
                    <tbody>
                      {weekly.map((row) => (
                        <tr key={row.userId}>
                          <td>{row.customerName}</td>
                          <td>{row.goal}</td>
                          <td>
                            {row.daysOnTarget} / {row.daysLogged}
                          </td>
                          <td>
                            <span className={row.adherencePct >= 70 ? styles.pillOk : styles.pillWarn}>
                              {row.adherencePct}%
                            </span>
                          </td>
                          <td>{Math.round(row.avgCalories)}</td>
                          <td>{Math.round(row.avgCarbs)} g</td>
                          <td>{row.alertCount}</td>
                          <td className={styles.advice}>{row.recommendation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
              </>
            ) : null}

            {tab === "audit" ? (
              <>
                <p className={styles.source}>
                  Source: TRG_AUDIT_PRODUCTS and TRG_AUDIT_ORDERS (latest 20 entries)
                </p>
                {summary.auditLog.length === 0 ? (
                  <p className={styles.empty}>No audit entries.</p>
                ) : (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Table</th>
                        <th>Action</th>
                        <th>Record</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.auditLog.map((row) => (
                        <tr key={row.auditId}>
                          <td>{when(row.loggedAt)}</td>
                          <td>{row.tableName}</td>
                          <td>{row.action}</td>
                          <td>{row.recordId ?? "-"}</td>
                          <td>{row.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            ) : null}
          </div>

          {!isOracle ? (
            <p className={styles.note}>
              Running on the original SQLite database. Start the backend with{" "}
              <code>npm run start:oracle</code> to use the Oracle triggers and cursors.
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
