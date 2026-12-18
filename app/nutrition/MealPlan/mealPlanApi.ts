import { API_BASE_URL } from "../../lib/api";
import { getStoredToken, handleExpiredLogin } from "../../lib/auth";
import type { Catalog, PlanInput, PlanResult, SavedPlan } from "./mealPlanTypes";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/MealPlan${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    throw new Error("Can't connect to the server right now. Please try again in a moment.");
  }

  if (response.status === 401) {
    handleExpiredLogin();
    throw new Error("Your login has expired. Please sign in again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.message ?? "Something went wrong.");
  }
  return body as T;
}

export const fetchCatalog = () => request<Catalog>("/catalog");

export const calculatePlan = (input: PlanInput) =>
  request<PlanResult>("/calculate", { method: "POST", body: JSON.stringify(input) });

export const fetchPlan = () => request<SavedPlan>("");

export const savePlan = (plan: Pick<SavedPlan, "input" | "name" | "week" | "checked">) =>
  request<SavedPlan>("", { method: "PUT", body: JSON.stringify(plan) });

export const deletePlan = () => request<SavedPlan>("", { method: "DELETE" });
