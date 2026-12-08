/**
 * 對照試算表「租賃所得試算」的顯示值。
 * 執行：node --test rent-tax/calc.test.js
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULTS,
  present,
  progressiveDiffs,
  roundMoney,
  taxOn,
} from "./calc.js";

test("累進差額與 115 年度級距表一致", () => {
  assert.deepEqual(progressiveDiffs(), [0, 42700, 153100, 430100, 949100]);
});

test("預設 月租 35,000、所得 1,200,000、扣除 464,000 與試算表一致", () => {
  const view = present(DEFAULTS);

  assert.equal(view.otherNet, "736,000");
  assert.equal(view.baseTax, "45,620");
  assert.equal(view.savedLabel, "出租給包租業，每年少繳");
  assert.equal(view.saved, "6,941");

  assert.equal(view.general.monthly, "19,950");
  assert.equal(view.s17.monthly, "15,130");
  assert.equal(view.general.annual, "239,400");
  assert.equal(view.s17.annual, "181,560");
  assert.equal(view.general.net, "975,400");
  assert.equal(view.s17.net, "917,560");
  assert.equal(view.general.bracket, "12%");
  assert.equal(view.s17.bracket, "12%");
  assert.equal(view.general.tax, "74,348");
  assert.equal(view.s17.tax, "67,407");
  assert.equal(view.general.extra, "28,728");
  assert.equal(view.s17.extra, "21,787");
  assert.equal(view.general.rate, "6.8%");
  assert.equal(view.s17.rate, "5.2%");

  assert.deepEqual(
    view.impact.map((row) => [row.rentText, row.generalExtra, row.s17Extra, row.saved]),
    [
      ["6,000", "4,925", "0", "4,925"],
      ["10,000", "8,208", "2,707", "5,501"],
      ["15,000", "12,312", "6,091", "6,221"],
      ["20,000", "16,416", "9,475", "6,941"],
      ["25,000", "20,520", "13,579", "6,941"],
      ["30,000", "24,624", "17,683", "6,941"],
      ["40,000", "32,832", "25,891", "6,941"],
      ["50,000", "41,040", "34,099", "6,941"],
      ["60,000", "49,248", "42,307", "6,941"],
      ["80,000", "65,664", "58,723", "6,941"],
    ],
  );

  assert.deepEqual(
    view.brackets.map((row) => [row.floor, row.ceiling, row.rate, row.diff, row.active]),
    [
      ["0", "610,000", "5%", "0", false],
      ["610,001", "1,380,000", "12%", "42,700", true],
      ["1,380,001", "2,770,000", "20%", "153,100", false],
      ["2,770,001", "5,190,000", "30%", "430,100", false],
      ["5,190,001", "以上", "40%", "949,100", false],
    ],
  );
});

test("每月租金 6,000 以下，§17 應稅租金與多繳稅都是 0", () => {
  const view = present({ ...DEFAULTS, monthlyRent: 6000 });
  assert.equal(view.s17.monthly, "0");
  assert.equal(view.s17.extra, "0");
  assert.equal(view.general.extra, "4,925");
  assert.equal(view.saved, "4,925");
});

test("沒有租金時稅負率為 0；扣除額大於所得時其他所得淨額為 0", () => {
  const view = present({
    monthlyRent: 0,
    otherIncome: 100000,
    deductions: 500000,
    sampleRents: [],
  });
  assert.equal(view.otherNet, "0");
  assert.equal(view.baseTax, "0");
  assert.equal(view.general.rate, "0.0%");
  assert.equal(view.s17.rate, "0.0%");
  assert.equal(view.saved, "0");
});

test("所得跨過級距時，一般出租與 §17 各自用自己的稅率", () => {
  const view = present({
    monthlyRent: 35000,
    otherIncome: 1190000,
    deductions: 0,
    sampleRents: [],
  });
  assert.equal(view.otherNet, "1,190,000");
  assert.equal(view.baseTax, "100,100");
  assert.equal(view.general.bracket, "20%");
  assert.equal(view.s17.bracket, "12%");
  assert.equal(view.general.extra, "32,680");
  assert.equal(view.s17.extra, "21,787");
  assert.equal(view.saved, "10,893");
});

test("級距邊界與 40% 級距的稅額", () => {
  assert.equal(roundMoney(taxOn(610000)), 30500);
  assert.equal(roundMoney(taxOn(610001)), 30500);
  assert.equal(roundMoney(taxOn(5190001)), 1126900);
});
