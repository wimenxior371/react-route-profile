import { relative, resolve } from "node:path";

const packagePath = "packages/react-route-profile";
const minimum = 0.9;
const records = new Map<string, { lines: number; hitLines: number; functions: number; hitFunctions: number }>();
const lcov = await Bun.file("coverage/lcov.info").text();

for (const section of lcov.split("end_of_record")) {
  const source = /^SF:(.+)$/m.exec(section)?.[1];
  if (!source) continue;

  const file = relative(process.cwd(), resolve(source));
  const metric = (key: string) => Number(new RegExp("^" + key + ":(\\d+)$", "m").exec(section)?.[1] ?? 0);
  records.set(file, {
    lines: metric("LF"), hitLines: metric("LH"), functions: metric("FNF"), hitFunctions: metric("FNH"),
  });
}

// Bun only reports imported files. Require a record for every executable library
// source file so an entire untested module cannot disappear from the denominator.
const sourceFiles = [...new Bun.Glob("{src,bin}/**/*.{js,ts,tsx}").scanSync(packagePath)];
const missing: string[] = [];
const totals = { lines: 0, hitLines: 0, functions: 0, hitFunctions: 0 };

for (const name of sourceFiles) {
  if (name.endsWith(".d.ts")) continue;
  const path = packagePath + "/" + name;
  const loader = name.endsWith(".tsx") ? "tsx" : name.endsWith(".ts") ? "ts" : "js";
  const javascript = new Bun.Transpiler({ loader }).transformSync(await Bun.file(path).text());
  if (!javascript.replace(/export\s*\{\s*\};?\s*/g, "").trim()) continue;

  const record = records.get(path);
  if (!record) {
    missing.push(path);
    continue;
  }
  totals.lines += record.lines;
  totals.hitLines += record.hitLines;
  totals.functions += record.functions;
  totals.hitFunctions += record.hitFunctions;
}

const lineCoverage = totals.hitLines / totals.lines;
const functionCoverage = totals.hitFunctions / totals.functions;
console.log("Library and CLI coverage");
console.log((lineCoverage * 100).toFixed(2) + "% lines, " + (functionCoverage * 100).toFixed(2) + "% functions");
if (missing.length) console.error("Executable source files missing from coverage:\n" + missing.join("\n"));
if (missing.length || !(lineCoverage >= minimum && functionCoverage >= minimum)) {
  console.error("Coverage requires at least " + minimum * 100 + "% of library lines and functions.");
  process.exitCode = 1;
}
