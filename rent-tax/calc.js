/**
 * 房東租賃所得試算（一般出租 vs 出租給包租業）。
 *
 * 級距調整時只要改 TAX_BRACKETS 這一個物件。
 * 累進差額依試算表公式自動重算，不必手填：
 *   本級累進差額 = 上一級累進差額 + 上一級所得淨額上限 ×（本級稅率 − 上一級稅率）
 * 稅率請寫小數且為百分點整數，例如 12% 寫 0.12。只有最後一級的上限可以是 null。
 */

export const TAX_BRACKETS = {
  yearLabel: "115 年度",
  publicNote:
    "115 年度綜合所得稅課稅級距（2027 年 5 月申報適用，財政部 2025/11/27 公告）。",
  rows: [
    { floor: 0, ceiling: 610000, rate: 0.05 },
    { floor: 610001, ceiling: 1380000, rate: 0.12 },
    { floor: 1380001, ceiling: 2770000, rate: 0.2 },
    { floor: 2770001, ceiling: 5190000, rate: 0.3 },
    { floor: 5190001, ceiling: null, rate: 0.4 },
  ],
};

/** 一般出租：43% 必要費用，租金的 57% 計入所得。 */
export const GENERAL_TAXABLE_PERCENT = 57;

/**
 * 租賃住宅市場發展及管理條例 §17（每屋、每月）。
 * 6,000 以下免稅；6,000–20,000 部分減除 53%（47% 計入）；
 * 超過 20,000 部分減除 43%（57% 計入）。
 */
export const SECTION_17 = {
  exemptUpTo: 6000,
  midUpTo: 20000,
  midTaxablePercent: 47,
  highTaxablePercent: 57,
};

export const DEFAULTS = {
  monthlyRent: 35000,
  otherIncome: 1200000,
  deductions: 464000,
  sampleRents: [6000, 10000, 15000, 20000, 25000, 30000, 40000, 50000, 60000, 80000],
};

function ratePercent(rate) {
  const pct = Math.round(rate * 100);
  if (Math.abs(rate * 100 - pct) > 1e-6) {
    throw new Error("TAX_BRACKETS：稅率請用百分點整數，例如 12% 寫 0.12");
  }
  return pct;
}

export function progressiveDiffs(brackets = TAX_BRACKETS) {
  const diffs = [0];
  const { rows } = brackets;
  for (let i = 1; i < rows.length; i += 1) {
    const prev = rows[i - 1];
    if (prev.ceiling == null) {
      throw new Error("TAX_BRACKETS：只有最後一級的上限可以留空");
    }
    const gap = ratePercent(rows[i].rate) - ratePercent(prev.rate);
    diffs.push(diffs[i - 1] + (prev.ceiling * gap) / 100);
  }
  return diffs;
}

/** 試算表的 MAX(所得淨額 × 各級稅率 − 累進差額)。 */
export function taxOn(netIncome, brackets = TAX_BRACKETS) {
  const income = Math.max(0, Number(netIncome) || 0);
  const diffs = progressiveDiffs(brackets);
  let best = 0;
  brackets.rows.forEach((row, i) => {
    const value = (income * ratePercent(row.rate)) / 100 - diffs[i];
    if (value > best) best = value;
  });
  return best;
}

export function applicableRate(netIncome, brackets = TAX_BRACKETS) {
  let rate = brackets.rows[0]?.rate ?? 0;
  for (const row of brackets.rows) {
    if (netIncome >= row.floor) rate = row.rate;
  }
  return rate;
}

export function applicableIndex(netIncome, brackets = TAX_BRACKETS) {
  let index = 0;
  brackets.rows.forEach((row, i) => {
    if (netIncome >= row.floor) index = i;
  });
  return index;
}

function percentOf(amount, percent) {
  return (amount * percent) / 100;
}

export function monthlyTaxableGeneral(rent) {
  return percentOf(Math.max(0, rent), GENERAL_TAXABLE_PERCENT);
}

export function monthlyTaxableSection17(rent) {
  const value = Math.max(0, rent);
  const mid = Math.max(Math.min(value, SECTION_17.midUpTo) - SECTION_17.exemptUpTo, 0);
  const high = Math.max(value - SECTION_17.midUpTo, 0);
  return (
    percentOf(mid, SECTION_17.midTaxablePercent) +
    percentOf(high, SECTION_17.highTaxablePercent)
  );
}

function asAmount(value) {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return 0;
    return value;
  }
  return parseAmount(value);
}

export function sanitizeAmount(value) {
  const normalized = String(value ?? "").replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  );
  return normalized.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 10);
}

export function parseAmount(value) {
  const digits = sanitizeAmount(value);
  return digits ? Number(digits) : 0;
}

/** 與試算表數字格式相同：正數四捨五入到整數元。 */
export function roundMoney(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function formatMoney(value) {
  const rounded = roundMoney(value);
  const sign = rounded < 0 ? "-" : "";
  const body = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return sign + body;
}

export function formatAmountInput(value) {
  const digits = sanitizeAmount(value);
  return digits ? formatMoney(Number(digits)) : "";
}

/** 百分比顯示一位小數，例如 0.0684 → 6.8%。 */
export function formatRate(ratio) {
  if (!Number.isFinite(ratio)) return "0.0%";
  const sign = ratio < 0 ? "-" : "";
  const tenths = Math.round(Math.abs(ratio) * 1000);
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return `${sign}${whole}.${frac}%`;
}

export function formatBracketRate(rate) {
  return `${ratePercent(rate)}%`;
}

function side(otherNet, baseTax, rent, monthlyTaxable) {
  const annual = monthlyTaxable * 12;
  const net = otherNet + annual;
  const tax = taxOn(net);
  const extra = tax - baseTax;
  const rate = rent > 0 ? extra / (rent * 12) : 0;
  return {
    monthlyTaxable,
    annual,
    net,
    bracketRate: applicableRate(net),
    tax,
    extra,
    rate,
  };
}

export function calculate(input) {
  const monthlyRent = asAmount(input.monthlyRent);
  const otherIncome = asAmount(input.otherIncome);
  const deductions = asAmount(input.deductions);
  const sampleRents = (input.sampleRents || []).map(asAmount);
  const otherNet = Math.max(otherIncome - deductions, 0);
  const baseTax = taxOn(otherNet);
  const general = side(otherNet, baseTax, monthlyRent, monthlyTaxableGeneral(monthlyRent));
  const s17 = side(otherNet, baseTax, monthlyRent, monthlyTaxableSection17(monthlyRent));
  return {
    otherNet,
    baseTax,
    saved: general.extra - s17.extra,
    general,
    s17,
    impact: sampleRents.map((rent) => {
      const regular = side(otherNet, baseTax, rent, monthlyTaxableGeneral(rent));
      const preferential = side(otherNet, baseTax, rent, monthlyTaxableSection17(rent));
      return {
        rent,
        generalExtra: regular.extra,
        s17Extra: preferential.extra,
        saved: regular.extra - preferential.extra,
      };
    }),
    bracketIndexes: {
      base: applicableIndex(otherNet),
      general: applicableIndex(general.net),
      s17: applicableIndex(s17.net),
    },
  };
}

function presentSide(entry) {
  return {
    monthly: formatMoney(entry.monthlyTaxable),
    annual: formatMoney(entry.annual),
    net: formatMoney(entry.net),
    bracket: formatBracketRate(entry.bracketRate),
    tax: formatMoney(entry.tax),
    extra: formatMoney(entry.extra),
    rate: formatRate(entry.rate),
  };
}

/** 頁面上實際顯示的文字。測試以此對照試算表。 */
export function present(input) {
  const result = calculate(input);
  const savedRounded = roundMoney(result.saved);
  const active = new Set([
    result.bracketIndexes.base,
    result.bracketIndexes.general,
    result.bracketIndexes.s17,
  ]);
  const diffs = progressiveDiffs();
  return {
    otherNet: formatMoney(result.otherNet),
    baseTax: formatMoney(result.baseTax),
    saved: formatMoney(Math.abs(savedRounded)),
    savedLabel:
      savedRounded < 0 ? "出租給包租業，每年多繳" : "出租給包租業，每年少繳",
    general: presentSide(result.general),
    s17: presentSide(result.s17),
    impact: result.impact.map((row) => ({
      rent: row.rent,
      rentText: formatMoney(row.rent),
      generalExtra: formatMoney(row.generalExtra),
      s17Extra: formatMoney(row.s17Extra),
      saved: formatMoney(row.saved),
    })),
    brackets: TAX_BRACKETS.rows.map((row, index) => ({
      floor: formatMoney(row.floor),
      ceiling: row.ceiling == null ? "以上" : formatMoney(row.ceiling),
      rate: formatBracketRate(row.rate),
      diff: formatMoney(diffs[index]),
      active: active.has(index),
    })),
  };
}
