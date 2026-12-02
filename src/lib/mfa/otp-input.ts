export interface OtpUpdateResult {
  nextDigits: string[];
  nextFocusIndex: number;
  completedToken: string | null;
}

function getCompletedToken(digits: string[]): string | null {
  return digits.every((d) => /^\d$/.test(d)) ? digits.join("") : null;
}

/** Handles typing, fast keystrokes, and multi-digit OS autofill on a 6-box OTP input. */
export function applyOtpInput(digits: string[], index: number, rawValue: string): OtpUpdateResult {
  const clean = rawValue.replace(/\D/g, "");
  if (rawValue.length > 0 && clean.length === 0) {
    return { nextDigits: digits, nextFocusIndex: index, completedToken: null };
  }

  const nextDigits = [...digits];
  if (clean.length === 0) {
    nextDigits[index] = "";
    return { nextDigits, nextFocusIndex: index, completedToken: null };
  }

  if (clean.length >= 6) {
    const filled = clean.slice(0, 6).split("");
    return { nextDigits: filled, nextFocusIndex: 5, completedToken: filled.join("") };
  }

  if (clean.length === 1) {
    nextDigits[index] = clean;
    return {
      nextDigits,
      nextFocusIndex: Math.min(index + 1, 5),
      completedToken: getCompletedToken(nextDigits),
    };
  }

  const currentDigit = digits[index];
  if (clean.length === 2 && currentDigit && digits[index + 1] !== "") {
    const replacement = clean[0] === currentDigit ? clean[1] : clean[clean.length - 1];
    nextDigits[index] = replacement;
    return {
      nextDigits,
      nextFocusIndex: Math.min(index + 1, 5),
      completedToken: getCompletedToken(nextDigits),
    };
  }

  for (let i = 0; i < clean.length && index + i < 6; i++) {
    nextDigits[index + i] = clean[i];
  }
  return {
    nextDigits,
    nextFocusIndex: Math.min(index + clean.length, 5),
    completedToken: getCompletedToken(nextDigits),
  };
}

/** Handles pasting up to 6 numeric digits from any box, auto-filling from box 0 when 6 digits exist. */
export function applyOtpPaste(digits: string[], index: number, rawClipboard: string): OtpUpdateResult {
  const pasted = rawClipboard.replace(/\D/g, "").slice(0, 6);
  if (!pasted) {
    return { nextDigits: digits, nextFocusIndex: index, completedToken: null };
  }

  const nextDigits = [...digits];
  const startIndex = pasted.length >= 6 ? 0 : index;
  for (let i = 0; i < pasted.length && startIndex + i < 6; i++) {
    nextDigits[startIndex + i] = pasted[i];
  }

  const nextFocusIndex = Math.min(startIndex + pasted.length - (pasted.length === 6 ? 1 : 0), 5);
  return {
    nextDigits,
    nextFocusIndex,
    completedToken: getCompletedToken(nextDigits),
  };
}
