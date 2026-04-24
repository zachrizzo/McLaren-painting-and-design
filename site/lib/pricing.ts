/**
 * McLaren Painting — instant quote pricing engine (v1)
 *
 * Formula from research/website_build_prompt.md §Instant Quote Tool,
 * originally implemented inline in components/design/DesignApp.jsx.
 *
 * Inputs:
 *   - job        : job type (interior / exterior / commercial / deck / repair)
 *   - rooms      : per-room preset scope (from ROOM_PRESETS, filtered by user)
 *   - surfaces   : per-surface preset scope (from SURFACE_PRESETS)
 *   - addOns     : { ceilings, trim, doors, windows } toggles
 *   - condition  : 1-5 (1 rough / 5 pristine) drives prep hours
 *   - wageRate   : regional wage $/hr (see wageForZip)
 *
 * Output: price range (low/mid/high, rounded to nearest $50) +
 *         cost breakdown + estimated days.
 *
 * This is a v1 formula. Calibration against Rob's 400 historical
 * estimates happens in Phase 7.
 */

export const WAGE_BY_ZIP_PREFIX: Record<string, number> = {
  // DMV
  "201": 62,
  "202": 64,
  "220": 64,
  "221": 66,
  "222": 60,
  // Orlando (Phase 8 expansion)
  "327": 48,
  "328": 48,
  "348": 50,
  // Phoenix (Phase 8 expansion)
  "850": 52,
  "851": 52,
  "853": 52,
};

export function wageForZip(zip?: string | null): number {
  if (!zip || zip.length < 3) return 60;
  return WAGE_BY_ZIP_PREFIX[zip.slice(0, 3)] ?? 60;
}

export type JobType = "interior" | "exterior" | "commercial" | "deck" | "repair";

export interface RoomPreset {
  id: string;
  label: string;
  wallSqft: number;
  ceilingSqft: number;
  trimFt: number;
  doors: number;
}

export interface SurfacePreset {
  id: string;
  label: string;
  sqft: number;
  trimFt?: number;
}

export interface AddOns {
  ceilings?: boolean;
  trim?: boolean;
  doors?: boolean;
  windows?: boolean;
}

export interface EstimateInput {
  job: JobType;
  rooms?: RoomPreset[];
  surfaces?: SurfacePreset[];
  addOns?: AddOns;
  /** 1 = rough condition (heavy prep), 5 = pristine (minimal prep) */
  condition?: number;
  wageRate?: number;
}

export interface EstimateResult {
  low: number;
  mid: number;
  high: number;
  hours: number;
  days: number;
  breakdown: {
    labor: number;
    materials: number;
    overhead: number;
    profit: number;
    prep_hours: number;
    walls_hours: number;
  };
  wall_sqft: number;
}

export function estimateQuote(input: EstimateInput): EstimateResult {
  const {
    job,
    rooms = [],
    surfaces = [],
    addOns = {},
    condition = 3,
    wageRate = 60,
  } = input;

  let wall_sqft = 0;
  let ceiling_sqft = 0;
  let trim_ft = 0;
  let door_count = 0;
  let window_count = 0;

  if (job === "interior") {
    rooms.forEach((r) => {
      wall_sqft += r.wallSqft;
      if (addOns.ceilings) ceiling_sqft += r.ceilingSqft;
      if (addOns.trim) trim_ft += r.trimFt;
      if (addOns.doors) door_count += r.doors;
    });
  } else if (job === "exterior") {
    surfaces.forEach((s) => {
      wall_sqft += s.sqft;
      trim_ft += s.trimFt || 0;
    });
    window_count = addOns.windows ? 18 : 0;
  } else if (job === "commercial") {
    wall_sqft = 8000;
  } else if (job === "deck") {
    wall_sqft = 600;
  } else if (job === "repair") {
    wall_sqft = 300;
  }

  const coats = 2;
  // Prep factor by condition: heavy (1-2) = 6%, medium (3) = 3%, light (4-5) = 1%
  const prepFactor = condition >= 4 ? 0.01 : condition >= 3 ? 0.03 : 0.06;

  // Industry labor productivity rates (sqft/hr)
  const walls_hours = (wall_sqft / 175) * coats;
  const ceiling_hours = (ceiling_sqft / 115) * coats;
  const trim_hours = trim_ft / 25;
  const door_hours = door_count * 4;
  const window_hours = window_count * 2.3;
  const prep_hours = wall_sqft * prepFactor;

  const total_hours = walls_hours + ceiling_hours + trim_hours + door_hours + window_hours + prep_hours;
  const labor_cost = total_hours * wageRate;
  const materials = wall_sqft * 0.35;
  const overhead = (labor_cost + materials) * 0.25;
  const profit = (labor_cost + materials + overhead) * 0.2;
  const total = labor_cost + materials + overhead + profit;

  const round50 = (n: number) => Math.round(n / 50) * 50;

  return {
    low: round50(total * 0.85),
    high: round50(total * 1.15),
    mid: round50(total),
    hours: Math.round(total_hours),
    days: Math.max(1, Math.ceil(total_hours / 24)),
    breakdown: {
      labor: Math.round(labor_cost),
      materials: Math.round(materials),
      overhead: Math.round(overhead),
      profit: Math.round(profit),
      prep_hours: Math.round(prep_hours),
      walls_hours: Math.round(walls_hours),
    },
    wall_sqft,
  };
}
