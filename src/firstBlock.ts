import { PlanValues } from "./forms";

/** The block a visitor writes on the landing page. It waits here until the account exists. */

const KEY = "stint-first-block";

export const keepFirstBlock = (values: PlanValues) => sessionStorage.setItem(KEY, JSON.stringify(values));

export function firstBlock(): PlanValues | undefined {
  return JSON.parse(sessionStorage.getItem(KEY) ?? "null") ?? undefined;
}

export const forgetFirstBlock = () => sessionStorage.removeItem(KEY);
