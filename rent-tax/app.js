import {
  DEFAULTS,
  TAX_BRACKETS,
  formatAmountInput,
  parseAmount,
  present,
  sanitizeAmount,
} from "./calc.js";

const $ = (id) => document.getElementById(id);

const rentInput = $("rent");
const incomeInput = $("income");
const deductionInput = $("deductions");
const impactRows = [];

function caretFromDigits(formatted, digitsBefore) {
  if (digitsBefore <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    if (/\d/.test(formatted[i])) {
      seen += 1;
      if (seen === digitsBefore) return i + 1;
    }
  }
  return formatted.length;
}

function reformat(input) {
  const raw = input.value;
  const caret = input.selectionStart ?? raw.length;
  const digitsBefore = sanitizeAmount(raw.slice(0, caret)).length;
  const formatted = formatAmountInput(raw);
  if (formatted === raw) return;
  input.value = formatted;
  const pos = caretFromDigits(formatted, digitsBefore);
  input.setSelectionRange(pos, pos);
}

function bindMoney(input, onChange) {
  input.addEventListener("beforeinput", (event) => {
    if (event.inputType !== "deleteContentBackward") return;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;
    if (start !== end || start < 1 || input.value[start - 1] !== ",") return;
    event.preventDefault();
    const digitPos = start - 2;
    if (digitPos >= 0 && /\d/.test(input.value[digitPos])) {
      input.value = input.value.slice(0, digitPos) + input.value.slice(start);
      input.setSelectionRange(digitPos, digitPos);
    }
    reformat(input);
    onChange();
  });

  input.addEventListener("input", () => {
    reformat(input);
    onChange();
  });
}

function readInput() {
  return {
    monthlyRent: rentInput.value,
    otherIncome: incomeInput.value,
    deductions: deductionInput.value,
    sampleRents: impactRows.map((row) => row.input.value),
  };
}

function setText(id, value) {
  const node = $(id);
  if (node) node.textContent = value;
}

function render() {
  const view = present(readInput());
  setText("hero-saved-label", view.savedLabel);
  setText("hero-saved", view.saved);
  setText("hero-g-rate", view.general.rate);
  setText("hero-s-rate", view.s17.rate);
  setText("out-other-net", view.otherNet);
  setText("out-base-tax", view.baseTax);
  setText("live", `${view.savedLabel} ${view.saved} 元。一般出租稅負率 ${view.general.rate}，包租業 ${view.s17.rate}。`);

  const pairs = [
    ["g-monthly", view.general.monthly],
    ["g-annual", view.general.annual],
    ["g-net", view.general.net],
    ["g-bracket", view.general.bracket],
    ["g-tax", view.general.tax],
    ["g-extra", view.general.extra],
    ["g-rate", view.general.rate],
    ["s-monthly", view.s17.monthly],
    ["s-annual", view.s17.annual],
    ["s-net", view.s17.net],
    ["s-bracket", view.s17.bracket],
    ["s-tax", view.s17.tax],
    ["s-extra", view.s17.extra],
    ["s-rate", view.s17.rate],
  ];
  pairs.forEach(([id, value]) => setText(id, value));

  const rentNow = parseAmount(rentInput.value);
  impactRows.forEach((row, index) => {
    const item = view.impact[index];
    row.general.textContent = item.generalExtra;
    row.section17.textContent = item.s17Extra;
    row.saved.textContent = item.saved;
    const current = item.rent === rentNow;
    row.tr.classList.toggle("is-current", current);
    if (current) row.tr.setAttribute("aria-current", "true");
    else row.tr.removeAttribute("aria-current");
  });

  const body = $("bracket-body");
  body.replaceChildren();
  view.brackets.forEach((row) => {
    const tr = document.createElement("tr");
    if (row.active) tr.className = "is-active";
    [row.floor, row.ceiling, row.rate, row.diff].forEach((text, index) => {
      const cell = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) cell.scope = "row";
      cell.textContent = text;
      tr.append(cell);
    });
    body.append(tr);
  });
}

function buildImpact() {
  const body = $("impact-body");
  DEFAULTS.sampleRents.forEach((rent, index) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    const input = document.createElement("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.enterKeyHint = "done";
    input.setAttribute("aria-label", `第 ${index + 1} 列每月租金`);
    input.value = formatAmountInput(String(rent));
    th.append(input);

    const general = document.createElement("td");
    const section17 = document.createElement("td");
    const saved = document.createElement("td");
    saved.className = "save";
    tr.append(th, general, section17, saved);
    body.append(tr);
    impactRows.push({ tr, input, general, section17, saved });
    bindMoney(input, render);
  });
}

function fillMain(values) {
  rentInput.value = formatAmountInput(String(values.monthlyRent));
  incomeInput.value = formatAmountInput(String(values.otherIncome));
  deductionInput.value = formatAmountInput(String(values.deductions));
}

function resetRents() {
  DEFAULTS.sampleRents.forEach((rent, index) => {
    impactRows[index].input.value = formatAmountInput(String(rent));
  });
  render();
}

document.querySelectorAll("[data-year-label]").forEach((node) => {
  node.textContent = TAX_BRACKETS.yearLabel;
});
$("bracket-note").textContent = TAX_BRACKETS.publicNote;

buildImpact();
[rentInput, incomeInput, deductionInput].forEach((input) => bindMoney(input, render));
$("reset-all").addEventListener("click", () => {
  fillMain(DEFAULTS);
  resetRents();
});
$("reset-rents").addEventListener("click", resetRents);
render();
