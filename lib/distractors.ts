// Bẫy N2: đáp án sai phải "suýt đúng".
// - nearestReadings: gần âm (おばさん/おばあさん, rendaku, trường đoản âm)
// - homophones: đồng âm khác chữ (交渉/公傷)
// - blankWord: khoét từ trong câu thật làm câu điền từ (文脈規定)
export function kanaDistance(a: string, b: string): number {
  const A = [...a], B = [...b];
  const dp: number[][] = Array.from({ length: A.length + 1 }, (_, i) => [i, ...new Array(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) dp[0][j] = j;
  for (let i = 1; i <= A.length; i++) {
    for (let j = 1; j <= B.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[A.length][B.length];
}

export function nearestReadings(answer: string, pool: string[], n = 3): string[] {
  return [...new Set(pool)]
    .filter((r) => r !== answer)
    .map((r) => ({ r, d: kanaDistance(answer, r) }))
    .sort((a, b) => a.d - b.d || (a.r < b.r ? -1 : 1))
    .slice(0, n)
    .map((x) => x.r);
}

export function homophones(reading: string, words: { keb: string; reading: string }[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    if (w.reading === reading && !seen.has(w.keb)) {
      seen.add(w.keb);
      out.push(w.keb);
    }
  }
  return out;
}

// Bẫy khó: cùng chữ Hán đầu (交渉/交易, 期待/期限) — nhìn lướt dễ nhầm.
export function sharedKanji(keb: string, words: { keb: string }[]): string[] {
  const first = [...keb][0];
  if (!first || !/[一-鿿]/.test(first)) return [];
  const out: string[] = [];
  for (const w of words) {
    if (w.keb !== keb && [...w.keb][0] === first && !out.includes(w.keb)) out.push(w.keb);
  }
  return out;
}

// Bẫy khó (表記): cùng độ dài + đọc gần âm (1 mora khác) — loại ngay đáp án
// "nhìn là biết sai" vì dài ngắn khác hẳn.
export function nearMissHyoki(
  keb: string,
  reading: string,
  words: { keb: string; reading: string }[],
  n = 3,
): string[] {
  const len = [...keb].length;
  return words
    .filter((w) => w.keb !== keb && [...w.keb].length === len)
    .map((w) => ({ w, d: kanaDistance(reading, w.reading) }))
    .sort((a, b) => a.d - b.d || (a.w.keb < b.w.keb ? -1 : 1))
    .slice(0, n)
    .map((x) => x.w.keb);
}

export function blankWord(sentence: string, word: string): string | null {
  if (!sentence || !word) return null;
  const first = sentence.indexOf(word);
  if (first < 0) return null;
  if (sentence.indexOf(word, first + word.length) >= 0) return null; // 2+ lần → mơ hồ
  return sentence.slice(0, first) + "＿＿" + sentence.slice(first + word.length);
}
