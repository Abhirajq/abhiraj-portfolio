import { cacheLife } from "next/cache";
import { toIsoMonth } from "./format";

/** Current month (UTC) as "YYYY-MM". Cached for a day, so prerendered pages stay static. */
export async function getCurrentMonth() {
  "use cache";
  cacheLife("days");
  return toIsoMonth(new Date());
}
