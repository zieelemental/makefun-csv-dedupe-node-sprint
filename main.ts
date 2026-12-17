// Fastest CSV Dedupe Sprint in Node — make.fun entry.
// entry.txt IS the judged program (main.mjs, 896 chars, cap 1000):
// single pass, one Set of whole lines, one join — no per-row writes.
// Edge calls documented in the code itself: header is not a data row,
// one trailing empty line ignored, CRLF treated as line ending.
// Node stdlib only, no network, deterministic.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PROGRAM = `// main.mjs — CSV dedupe: header once, first data occurrence wins, whole-line compare.
// CRLF: a trailing CR counts as line ending, stripped before compare/output.
import {readdirSync,readFileSync,writeFileSync,mkdirSync} from "node:fs";
mkdirSync("/output",{recursive:true});
for (const f of readdirSync("/input")) {
  if (!f.endsWith(".in")) continue;
  const lines = readFileSync("/input/"+f,"utf8").split("\\n");
  if (lines.at(-1)==="") lines.pop(); // ignore one trailing empty line
  const seen=new Set(), out=[];
  for (let i=0;i<lines.length;i++) {
    const line = lines[i].endsWith("\\r") ? lines[i].slice(0,-1) : lines[i];
    // Header is not a data row: a data row equal to it is kept once.
    if (i===0) out.push(line);
    else if (!seen.has(line)) { seen.add(line); out.push(line); }
  }
  writeFileSync("/output/"+f.slice(0,-3)+".out", out.length ? out.join("\\n")+"\\n" : "");
}
`;

// --- Self-checks on the emitted program (outside the string above) ---
// The judged artifact is PROGRAM itself, so these guards verify its
// size cap and that every documented edge-case decision is still
// implemented in the code a grader will actually run. The string is
// never modified here — checks only read it.
function checkProgram(program: string): void {
  const chars = [...program].length; // code points, not UTF-8 bytes
  if (chars > 1000) {
    throw new Error(`program length ${chars} exceeds 1000-char cap`);
  }
  if (chars < 600) {
    throw new Error(`program length ${chars} suspiciously short`);
  }
  // Entry point contract: reads /input/*.in, writes /output/*.out,
  // creating the output directory first so a bare grader run works.
  const contract = [
    'mkdirSync("/output",{recursive:true})',
    'readdirSync("/input")',
    'f.endsWith(".in")',
    'f.slice(0,-3)+".out"',
  ];
  for (const fragment of contract) {
    if (!program.includes(fragment)) {
      throw new Error(`program missing I/O contract fragment: ${fragment}`);
    }
  }
  // Edge case 1 — header is not a data row: row 0 is emitted verbatim
  // and never enters the seen-set, so a data row identical to the
  // header is still kept exactly once instead of being deduped away.
  if (!program.includes("if (i===0) out.push(line);")) {
    throw new Error("header handling branch missing");
  }
  // Edge case 2 — one trailing empty line ignored: a final newline
  // produces an empty last element after split, which must not be
  // treated as a real (empty) data row or emitted as a blank line.
  if (!program.includes('if (lines.at(-1)==="") lines.pop();')) {
    throw new Error("trailing empty line handling missing");
  }
  // Edge case 3 — CRLF: a trailing CR is part of the line ending,
  // stripped before comparison and output, so the same row saved
  // with LF and CRLF endings still dedupes to a single copy.
  if (!program.includes('endsWith("\\r") ? lines[i].slice(0,-1)')) {
    throw new Error("CRLF stripping missing");
  }
  // Core algorithm: one Set of whole lines, first occurrence wins,
  // original order preserved, single join per file — no per-row
  // writes, which is where the speed in this sprint comes from.
  if (!program.includes("const seen=new Set(), out=[];")) {
    throw new Error("single-pass Set dedupe missing");
  }
  if (!program.includes("else if (!seen.has(line))")) {
    throw new Error("first-occurrence-wins branch missing");
  }
  if (!program.includes('out.length ? out.join("\\n")+"\\n" : ""')) {
    throw new Error("single-join output with trailing newline missing");
  }
  // No network / process escapes in the judged program: it must be
  // a pure file transform the grader can run offline, and it must
  // end with a newline so entry.txt is a well-formed text file.
  for (const banned of ["fetch(", "http", "child_process", "process."]) {
    if (program.includes(banned)) {
      throw new Error(`program must not contain: ${banned}`);
    }
  }
  if (!program.endsWith("\n")) {
    throw new Error("program must end with a trailing newline");
  }
  // Stdlib only: the sole import is node:fs, no network, no deps.
  const imports = program.match(/^import .*$/gm) ?? [];
  if (imports.length !== 1 || !imports[0].includes('from "node:fs"')) {
    throw new Error("program must import only node:fs");
  }
  // Ordering guards: presence alone is not enough — the trailing-
  // line pop must precede the row loop, the header branch must be
  // tested before the dedupe branch, and a line must enter the
  // seen-set in the same step that emits it, or first-occurrence
  // order / header handling silently break while fragments remain.
  const at = (fragment: string) => program.indexOf(fragment);
  if (!(at("lines.pop()") < at("for (let i=0"))) {
    throw new Error("trailing-line pop must precede the row loop");
  }
  if (!(at("if (i===0)") < at("else if (!seen.has(line))"))) {
    throw new Error("header branch must precede the dedupe branch");
  }
  if (!program.includes("seen.add(line); out.push(line);")) {
    throw new Error("seen.add and out.push must stay paired");
  }
}
checkProgram(PROGRAM);

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), PROGRAM, "utf8");
