import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createRequire } from "node:module";
import * as OTPAuth from "otpauth";

const require = createRequire(import.meta.url);
const root = process.cwd();
const moduleCache = new Map();

function loadTsModule(relativePath, mocks = {}) {
  const fullPath = path.resolve(root, relativePath);
  if (moduleCache.has(fullPath)) return moduleCache.get(fullPath);

  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  moduleCache.set(fullPath, mod.exports);

  const localRequire = (specifier) => {
    if (mocks[specifier]) return mocks[specifier];
    if (specifier.startsWith("@/")) {
      const target = specifier.slice(2);
      for (const candidate of [`src/${target}.ts`, `src/${target}.tsx`]) {
        if (fs.existsSync(path.resolve(root, candidate))) {
          return loadTsModule(candidate, mocks);
        }
      }
    }
    return require(specifier);
  };

  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const { applyOtpInput, applyOtpPaste } = loadTsModule("src/lib/mfa/otp-input.ts");
const { generateTotpSecret, verifyTotp } = loadTsModule("src/lib/mfa/totp.ts");

// 1. Typing 6 digits triggers auto-verify cleanly on the 6th digit
let digits = ["", "", "", "", "", ""];
for (let i = 0; i < 5; i++) {
  const step = applyOtpInput(digits, i, String(i + 1));
  digits = step.nextDigits;
  assert.equal(step.completedToken, null);
  assert.equal(step.nextFocusIndex, i + 1);
}
const finalStep = applyOtpInput(digits, 5, "6");
assert.deepEqual(finalStep.nextDigits, ["1", "2", "3", "4", "5", "6"]);
assert.equal(finalStep.completedToken, "123456");

// 2. Pasting 6 digits from any box (even index 3) fills [0..5] and triggers auto-verify
const pasted1 = applyOtpPaste(["", "", "", "", "", ""], 3, "Code: 482 910!");
assert.deepEqual(pasted1.nextDigits, ["4", "8", "2", "9", "1", "0"]);
assert.equal(pasted1.completedToken, "482910");

// 3. Partial paste starting at index 2 finishes only when all 6 become filled
const partial1 = applyOtpPaste(["1", "2", "", "", "5", "6"], 2, "34");
assert.deepEqual(partial1.nextDigits, ["1", "2", "3", "4", "5", "6"]);
assert.equal(partial1.completedToken, "123456");

// 4. OS single-input 6-digit autofill spreads cleanly across all 6 boxes
const autofill = applyOtpInput(["", "", "", "", "", ""], 0, "908172");
assert.deepEqual(autofill.nextDigits, ["9", "0", "8", "1", "7", "2"]);
assert.equal(autofill.completedToken, "908172");

// 5. Fast typing ("12" when box 1 is empty) spreads; editing filled box replaces only current
const fast = applyOtpInput(["1", "", "", "", "", ""], 0, "12");
assert.deepEqual(fast.nextDigits, ["1", "2", "", "", "", ""]);
assert.equal(fast.nextFocusIndex, 2);

const replace = applyOtpInput(["1", "2", "3", "4", "5", "6"], 0, "19");
assert.deepEqual(replace.nextDigits, ["9", "2", "3", "4", "5", "6"]);
assert.equal(replace.completedToken, "923456");

// 6. TOTP verify + replay protection behaves deterministically
const secret = generateTotpSecret();
const totp = new OTPAuth.TOTP({
  issuer: "AI Haat",
  algorithm: "SHA1",
  digits: 6,
  period: 30,
  secret: OTPAuth.Secret.fromBase32(secret),
});
const code = totp.generate();
const firstCheck = verifyTotp(secret, code, null);
assert.equal(firstCheck?.valid, true);
assert.equal(verifyTotp(secret, code, firstCheck.step), null);

// 7. Regression guards on routing, prefetch, double-submit, and shake animation
const verifySource = fs.readFileSync(path.join(root, "src/app/auth/verify/page.tsx"), "utf8");
assert.match(verifySource, /window\.location\.assign\(/);
assert.doesNotMatch(verifySource, /router\.push\(/);
assert.match(verifySource, /submittingRef\.current/);
assert.match(verifySource, /animate-otp-shake/);
assert.match(verifySource, /e\.key === "Enter"[\s\S]*?e\.preventDefault\(\)/);

const headerSource = fs.readFileSync(path.join(root, "src/components/Header.tsx"), "utf8");
assert.match(headerSource, /href="\/admin"\s+prefetch=\{false\}/);

const dashSource = fs.readFileSync(path.join(root, "src/components/dashboard/DashboardLayoutClient.tsx"), "utf8");
assert.equal((dashSource.match(/href="\/admin"[\s\S]{0,40}prefetch=\{false\}/g) || []).length, 3);

console.log("ALL MFA ROUTING, OTP INPUT & SHAKE REGRESSION CHECKS PASSED");
