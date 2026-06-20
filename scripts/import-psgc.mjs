#!/usr/bin/env node
/**
 * import-psgc.mjs
 * ────────────────────────────────────────────────────────────────────
 * Kinukuha ang buong Philippine Standard Geographic Code (PSGC) dataset
 * mula sa libreng public API (https://psgc.rootscratch.com) at:
 *   1) Bumubuo ng SQL insert file → sql/seed_psgc.sql (default), at/o
 *   2) Direktang nag-i-insert sa Supabase kapag may --push flag.
 *
 * Endpoints na ginagamit:
 *   /region
 *   /province?id=<region_code>
 *   /municipal-city?id=<province_code>
 *   /barangay?id=<city_code>
 *
 * Gamit:
 *   node scripts/import-psgc.mjs            # bumuo ng sql/seed_psgc.sql
 *   node scripts/import-psgc.mjs --push     # idagdag pa: direktang i-insert
 * ────────────────────────────────────────────────────────────────────
 */

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import "dotenv/config";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE = "https://psgc.rootscratch.com";
const PUSH = process.argv.includes("--push");

// ── Maliit na fetch helper na may retry/backoff ──────────────────────
async function getJSON(url, attempt = 1) {
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status} sa ${url}`);
    return await res.json();
  } catch (err) {
    if (attempt >= 4) throw err;
    const wait = 2 ** attempt * 1000; // 2s, 4s, 8s
    console.warn(`  ⚠️  Retry ${attempt} (${url}): ${err.message}`);
    await new Promise((r) => setTimeout(r, wait));
    return getJSON(url, attempt + 1);
  }
}

// Iba't iba ang field naming ng API kaya defensive ang pag-extract natin.
function pick(obj, candidates) {
  for (const key of candidates) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "")
      return String(obj[key]);
  }
  return null;
}

function getCode(o) {
  // Subukan ang mga karaniwang pangalan ng code field.
  return pick(o, [
    "code",
    "psgc_code",
    "psgc",
    "region_code",
    "province_code",
    "city_code",
    "municipal_code",
    "mun_code",
    "brgy_code",
    "barangay_code",
    "id",
  ]);
}

function getName(o) {
  return pick(o, [
    "name",
    "region_name",
    "province_name",
    "city_name",
    "municipal_name",
    "mun_name",
    "brgy_name",
    "barangay_name",
    "label",
  ]);
}

// Tinitiyak na array ang nakukuha (minsan naka-wrap sa { data: [...] }).
function asArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  if (payload && Array.isArray(payload.result)) return payload.result;
  return [];
}

// SQL string escaping.
function q(val) {
  if (val === null || val === undefined) return "null";
  return "'" + String(val).replace(/'/g, "''") + "'";
}

async function main() {
  console.log("🌏 Kinukuha ang PSGC dataset mula sa", BASE, "...\n");

  const provinces = []; // { code, name, region_code }
  const cities = []; // { code, name, province_code }
  const barangays = []; // { code, name, city_code }

  const regions = asArray(await getJSON(`${BASE}/region`));
  console.log(`📍 ${regions.length} rehiyon nakuha.`);

  for (const region of regions) {
    const regionCode = getCode(region);
    if (!regionCode) continue;

    const provList = asArray(await getJSON(`${BASE}/province?id=${regionCode}`));
    for (const prov of provList) {
      const provCode = getCode(prov);
      const provName = getName(prov);
      if (!provCode || !provName) continue;
      provinces.push({ code: provCode, name: provName, region_code: regionCode });

      const cityList = asArray(
        await getJSON(`${BASE}/municipal-city?id=${provCode}`),
      );
      for (const city of cityList) {
        const cityCode = getCode(city);
        const cityName = getName(city);
        if (!cityCode || !cityName) continue;
        cities.push({ code: cityCode, name: cityName, province_code: provCode });

        const brgyList = asArray(
          await getJSON(`${BASE}/barangay?id=${cityCode}`),
        );
        for (const brgy of brgyList) {
          const brgyCode = getCode(brgy);
          const brgyName = getName(brgy);
          if (!brgyCode || !brgyName) continue;
          barangays.push({
            code: brgyCode,
            name: brgyName,
            city_code: cityCode,
          });
        }
      }
      console.log(
        `   ✓ ${provName}: ${cityList.length} city/munisipyo`,
      );
    }
  }

  console.log(
    `\n📊 Kabuuan: ${provinces.length} probinsya, ${cities.length} city/munisipyo, ${barangays.length} barangay.`,
  );

  // ── Bumuo ng SQL file ──────────────────────────────────────────────
  const lines = [];
  lines.push("-- Auto-generated ng scripts/import-psgc.mjs — HUWAG i-edit nang manu-mano.");
  lines.push("-- PSGC seed data (provinces, cities, barangays).");
  lines.push("begin;");

  for (const p of provinces) {
    lines.push(
      `insert into public.provinces (code, name, region_code) values (${q(p.code)}, ${q(p.name)}, ${q(p.region_code)}) on conflict (code) do update set name = excluded.name, region_code = excluded.region_code;`,
    );
  }
  for (const c of cities) {
    lines.push(
      `insert into public.cities (code, name, province_code) values (${q(c.code)}, ${q(c.name)}, ${q(c.province_code)}) on conflict (code) do update set name = excluded.name, province_code = excluded.province_code;`,
    );
  }
  for (const b of barangays) {
    lines.push(
      `insert into public.barangays (code, name, city_code) values (${q(b.code)}, ${q(b.name)}, ${q(b.city_code)}) on conflict (code) do update set name = excluded.name, city_code = excluded.city_code;`,
    );
  }
  lines.push("commit;");

  const outPath = join(__dirname, "..", "sql", "seed_psgc.sql");
  await writeFile(outPath, lines.join("\n") + "\n", "utf8");
  console.log(`\n💾 Na-save ang SQL sa: ${outPath}`);

  // ── Optional: direktang i-push sa Supabase ─────────────────────────
  if (PUSH) {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      console.error(
        "❌ Kailangan ng NEXT_PUBLIC_SUPABASE_URL at SUPABASE_SERVICE_ROLE_KEY para sa --push.",
      );
      process.exit(1);
    }
    const supabase = createClient(url, key, {
      auth: { persistSession: false },
    });

    const upsert = async (table, rows) => {
      for (let i = 0; i < rows.length; i += 1000) {
        const chunk = rows.slice(i, i + 1000);
        const { error } = await supabase
          .from(table)
          .upsert(chunk, { onConflict: "code" });
        if (error) throw new Error(`${table}: ${error.message}`);
      }
      console.log(`   ⬆️  ${table}: ${rows.length} rows na-upsert.`);
    };

    console.log("\n⬆️  Dine-direkta sa Supabase...");
    await upsert("provinces", provinces);
    await upsert("cities", cities);
    await upsert("barangays", barangays);
    console.log("✅ Tapos ang direct push.");
  }

  console.log("\n✅ Tapos na ang PSGC import.");
}

main().catch((err) => {
  console.error("\n❌ Nabigo ang import:", err.message);
  process.exit(1);
});
