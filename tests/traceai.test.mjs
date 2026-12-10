import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const projectRoot = process.cwd();
const moduleCache = new Map();

function loadTsModule(relPath) {
  const absPath = path.resolve(projectRoot, relPath);
  if (moduleCache.has(absPath)) {
    return moduleCache.get(absPath).exports;
  }

  const source = fs.readFileSync(absPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  moduleCache.set(absPath, mod);

  const customRequire = (specifier) => {
    if (specifier.startsWith("@/")) {
      const target = path.join("src", specifier.slice(2));
      const candidateTs = path.resolve(projectRoot, `${target}.ts`);
      if (fs.existsSync(candidateTs)) {
        return loadTsModule(`${target}.ts`);
      }
      const candidateIndexTs = path.resolve(projectRoot, target, "index.ts");
      if (fs.existsSync(candidateIndexTs)) {
        return loadTsModule(path.join(target, "index.ts"));
      }
    }
    if (specifier.startsWith(".")) {
      const resolved = path.resolve(path.dirname(absPath), specifier);
      if (fs.existsSync(`${resolved}.ts`)) {
        return loadTsModule(path.relative(projectRoot, `${resolved}.ts`));
      }
    }
    return require(specifier);
  };

  const wrapper = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${outputText}\n})`,
    { filename: absPath }
  );
  const fn = wrapper.runInThisContext();
  fn(mod.exports, customRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

const { shortlistOppositeCandidates } = loadTsModule("src/lib/matching.ts");
const { sanitizeRedirectPath, formatSupabaseAuthError } = loadTsModule(
  "src/lib/auth-client.ts"
);

test("shortlistOppositeCandidates ranks semantically matching opposite-type report highest", () => {
  const lostTarget = {
    id: "lost-1",
    report_type: "lost",
    title: "Space Gray MacBook Pro 14-inch",
    description: "Lost 14-inch MacBook Pro with a blue NIAT sticker near study desk.",
    category: "electronics",
    color: "Space Gray",
    brand: "Apple",
    distinctive_features: ["blue NIAT sticker"],
    location_area: "Central Library",
    location_landmark: "2nd Floor",
    occurred_at: "2026-12-10T09:00:00.000Z",
    status: "open",
  };

  const pool = [
    lostTarget,
    {
      id: "same-type-lost",
      report_type: "lost",
      title: "Another Lost MacBook",
      description: "Same report type should be excluded.",
      category: "electronics",
      color: "Space Gray",
      brand: "Apple",
      distinctive_features: [],
      location_area: "Central Library",
      location_landmark: null,
      occurred_at: "2026-12-10T09:00:00.000Z",
      status: "open",
    },
    {
      id: "found-similar",
      report_type: "found",
      title: "Grey Apple MacBook Pro 14",
      description: "Found Apple laptop on 2nd floor Central Library with blue sticker.",
      category: "electronics",
      color: "Gray",
      brand: "Apple",
      distinctive_features: ["blue sticker"],
      location_area: "Central Library",
      location_landmark: "2nd Floor",
      occurred_at: "2026-12-10T09:30:00.000Z",
      status: "open",
    },
    {
      id: "found-unrelated",
      report_type: "found",
      title: "Red Nike Running Shoes",
      description: "Found red sneakers near sports complex.",
      category: "clothing",
      color: "Red",
      brand: "Nike",
      distinctive_features: [],
      location_area: "Sports Complex",
      location_landmark: null,
      occurred_at: "2026-12-01T09:00:00.000Z",
      status: "open",
    },
    {
      id: "found-resolved",
      report_type: "found",
      title: "Resolved MacBook",
      description: "Already returned.",
      category: "electronics",
      color: "Space Gray",
      brand: "Apple",
      distinctive_features: [],
      location_area: "Central Library",
      location_landmark: null,
      occurred_at: "2026-12-10T09:15:00.000Z",
      status: "resolved",
    },
  ];

  const shortlisted = shortlistOppositeCandidates(lostTarget, pool, 6);
  assert.equal(shortlisted.length, 1);
  assert.equal(shortlisted[0].row.id, "found-similar");
  assert.ok(shortlisted[0].heuristicScore >= 50);
  assert.ok(shortlisted[0].matchedSignals.some((s) => s.includes("Apple")));
});

test("sanitizeRedirectPath blocks open redirects and preserves safe relative paths", () => {
  assert.equal(sanitizeRedirectPath("/dashboard"), "/dashboard");
  assert.equal(sanitizeRedirectPath("/detective?reportId=123"), "/detective?reportId=123");
  assert.equal(sanitizeRedirectPath("https://evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath("//evil.com/path"), "/dashboard");
  assert.equal(sanitizeRedirectPath("/\\evil.com"), "/dashboard");
  assert.equal(sanitizeRedirectPath(""), "/dashboard");
});

test("formatSupabaseAuthError detects rate limits and extracts cooldown", () => {
  const rateLimited = formatSupabaseAuthError({
    status: 429,
    code: "over_email_send_rate_limit",
    message: "For security purposes, you can only request this after 45 seconds.",
  });
  assert.equal(rateLimited.isRateLimit, true);
  assert.equal(rateLimited.retryAfterSeconds, 45);
  assert.match(rateLimited.message, /rate limit/i);

  const generic = formatSupabaseAuthError({
    status: 400,
    message: "Invalid login credentials",
  });
  assert.equal(generic.isRateLimit, false);
  assert.equal(generic.message, "Invalid login credentials");
});
