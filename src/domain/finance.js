import { addDays, toISODate } from "./dates.js";

const RECURRENCE_FREQUENCIES = ["weekly", "biweekly", "monthly", "yearly"];

function isISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && toISODate(date) === value;
}

function weekdayFor(date) {
  return new Date(`${date}T12:00:00`).getDay() || 7;
}

function daysInMonth(year, month) {
  const date = new Date(`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01T12:00:00`);
  date.setMonth(date.getMonth() + 1);
  date.setDate(0);
  return date.getDate();
}

function dateWithDay(year, month, day) {
  const date = new Date(`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01T12:00:00`);
  date.setDate(Math.min(day, daysInMonth(year, month)));
  return toISODate(date);
}

function normalizeOccurrenceDates(dates) {
  return Array.isArray(dates) ? [...new Set(dates.filter(isISODate))].sort() : [];
}

export function normalizeFinanceRecurrence(recurrence, startDate = "") {
  if (!recurrence || !RECURRENCE_FREQUENCIES.includes(recurrence.frequency) || !isISODate(startDate)) return null;
  const endDate = isISODate(recurrence.endDate) && recurrence.endDate >= startDate ? recurrence.endDate : "";
  const weekdays = Array.isArray(recurrence.weekdays)
    ? [...new Set(recurrence.weekdays.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))].sort((a, b) => a - b)
    : [];
  const recurrenceDay = Number(recurrence.dayOfMonth);
  const dayOfMonth = Number.isInteger(recurrenceDay) && recurrenceDay >= 1 && recurrenceDay <= 31
    ? recurrenceDay
    : Number(startDate.slice(8, 10));
  const recurrenceMonth = Number(recurrence.month);
  const month = Number.isInteger(recurrenceMonth) && recurrenceMonth >= 1 && recurrenceMonth <= 12
    ? recurrenceMonth
    : Number(startDate.slice(5, 7));
  return {
    frequency: recurrence.frequency,
    endDate,
    weekdays: recurrence.frequency === "weekly" ? weekdays.length ? weekdays : [weekdayFor(startDate)] : [],
    dayOfMonth,
    month,
  };
}

export function normalizeFinanceTransaction(transaction) {
  const normalized = { ...transaction };
  const recurrence = normalizeFinanceRecurrence(transaction.recurrence, transaction.date);
  if (recurrence) {
    normalized.recurrence = recurrence;
    normalized.paidOccurrences = normalizeOccurrenceDates(transaction.paidOccurrences);
    normalized.excludedOccurrences = normalizeOccurrenceDates(transaction.excludedOccurrences);
  } else {
    delete normalized.recurrence;
    delete normalized.paidOccurrences;
    delete normalized.excludedOccurrences;
  }
  return normalized;
}

export function financeOccurrenceId(seriesId, date) {
  return `finance-occurrence:${encodeURIComponent(seriesId)}:${date}`;
}

export function parseFinanceOccurrenceId(id) {
  const match = /^finance-occurrence:(.*):(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!match) return null;
  return { seriesId: decodeURIComponent(match[1]), date: match[2] };
}

function recurrenceDateAt(startDate, recurrence, index) {
  const start = new Date(`${startDate}T12:00:00`);
  if (recurrence.frequency === "biweekly") return addDays(startDate, index * 15);
  if (index === 0) return startDate;
  if (recurrence.frequency === "monthly") {
    const monthIndex = start.getFullYear() * 12 + start.getMonth() + index;
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12 + 1;
    return dateWithDay(year, month, recurrence.dayOfMonth);
  }
  const year = start.getFullYear() + index;
  return dateWithDay(year, recurrence.month, recurrence.dayOfMonth);
}

export function expandFinanceTransactions(transactions, startDate, endDate) {
  if (!isISODate(startDate) || !isISODate(endDate) || endDate < startDate) return [];
  const expanded = [];
  transactions.forEach((transaction) => {
    const recurrence = normalizeFinanceRecurrence(transaction.recurrence, transaction.date);
    if (!recurrence) {
      const date = transaction.date || startDate;
      if (date >= startDate && date <= endDate) expanded.push({ ...transaction, date });
      return;
    }

    const firstDate = transaction.date > startDate ? transaction.date : startDate;
    const lastDate = recurrence.endDate && recurrence.endDate < endDate ? recurrence.endDate : endDate;
    if (lastDate < firstDate) return;
    const paidOccurrences = normalizeOccurrenceDates(transaction.paidOccurrences);
    const excludedOccurrences = new Set(normalizeOccurrenceDates(transaction.excludedOccurrences));
    const addOccurrence = (date) => {
      if (excludedOccurrences.has(date)) return;
      expanded.push({
        ...transaction,
        id: financeOccurrenceId(transaction.id, date),
        date,
        isRecurringOccurrence: true,
        recurrenceId: transaction.id,
        paid: paidOccurrences.includes(date),
      });
    };

    if (recurrence.frequency === "weekly") {
      for (let date = firstDate; date <= lastDate; date = addDays(date, 1)) {
        if (date >= transaction.date && recurrence.weekdays.includes(weekdayFor(date))) addOccurrence(date);
      }
      return;
    }

    const firstOccurrence = new Date(`${transaction.date}T12:00:00`);
    const target = new Date(`${firstDate}T12:00:00`);
    let index = recurrence.frequency === "biweekly"
      ? Math.ceil(Math.max(0, (target - firstOccurrence) / 86400000) / 15)
      : recurrence.frequency === "monthly"
        ? Math.max(0, (target.getFullYear() - firstOccurrence.getFullYear()) * 12 + target.getMonth() - firstOccurrence.getMonth())
        : Math.max(0, target.getFullYear() - firstOccurrence.getFullYear());
    let occurrenceDate = recurrenceDateAt(transaction.date, recurrence, index);
    while (occurrenceDate < firstDate) {
      index += 1;
      occurrenceDate = recurrenceDateAt(transaction.date, recurrence, index);
    }
    while (occurrenceDate <= lastDate) {
      addOccurrence(occurrenceDate);
      index += 1;
      occurrenceDate = recurrenceDateAt(transaction.date, recurrence, index);
    }
  });
  return expanded;
}
