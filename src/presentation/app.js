import { addDays, toISODate } from "../domain/dates.js";
import {
  expandFinanceTransactions,
  normalizeFinanceRecurrence,
  normalizeFinanceTransaction,
  parseFinanceOccurrenceId,
} from "../domain/finance.js";
import {
  AREAS,
  PRIORITIES,
  compareTasksBySchedule,
  formatTaskTime,
  expandTaskOccurrences,
  getTaskOccurrence,
  normalizeRecurrence,
  normalizeTask,
  normalizeTaskArea,
  normalizeTaskPriority,
  capitalizeTaskTitle,
  taskEndDate,
  taskIncludesDate,
  parseTaskOccurrenceId,
  taskPriorityOrder,
  taskStatus,
  suggestTaskEndTime,
} from "../domain/tasks.js";
import {
  moveTaskToBoard as moveTaskBetweenBoards,
  moveTaskToDate as moveTaskBetweenDays,
  saveTask,
  toggleTaskStatus,
  updateRecurringTaskSchedule,
  updateTaskSchedule,
  deleteTask,
} from "../application/taskService.js";
const TODAY = toISODate(new Date());
const DEFAULT_FINANCE_CATEGORIES = {
  income: ["Salário", "Freelance", "Vendas", "Investimentos", "Aluguel recebido", "Benefícios", "Monetização", "Publicidade", "Afiliados", "Produtos digitais", "Outros"],
  expense: ["Alimentação", "Moradia", "Transporte", "Contas", "Saúde", "Educação", "Lazer", "Compras", "Assinaturas", "Equipamentos", "Edição e produção", "Softwares e ferramentas", "Impostos e taxas", "Outros"],
};
const FINANCE_ACCOUNT_TYPES = ["Conta Corrente", "Poupança", "Conta Salário", "Investimento"];
const SYNC_STATUS_MESSAGES = {
  synced: "Sincronização ativa. Todos os dados estão atualizados na nuvem.",
  syncing: "Sincronizando os dados com a nuvem...",
  error: "Falha na sincronização. Alguns dados podem não estar atualizados na nuvem.",
};
const SECTION_NAMES = {
  inicio: "Visão geral",
  tarefas: "Tarefas",
  planner: "Calendário",
  habitos: "Hábitos",
  financas: "Finanças",
  metas: "Metas",
  diario: "Diário",
  ajustes: "Dados e ajustes",
};
const ICONS = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-6h-4v6H4a1 1 0 0 1-1-1z"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 17 5l3 2M4 17l3 2a7 7 0 0 0 11.4-4"/>',
  check: '<path d="m5 12 4 4L19 6"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/><path d="m19 14 1 2 2 1-2 1-1 2-1-2-2-1 2-1z"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h16a2 2 0 0 1 2 2v2h-5a2 2 0 0 0 0 4h5"/><path d="M16 14h.01"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"/><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4L7.1 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2z"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
  flag: '<path d="M5 21V5m0 0c5-4 9 4 14 0v10c-5 4-9-4-14 0"/>',
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  circle: '<circle cx="12" cy="12" r="9"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  heart: '<path d="M20.8 8.6c0 4.5-8.8 10-8.8 10s-8.8-5.5-8.8-10A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.8 2.6z"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
};

function createInitialState(theme = "light") {
  return { tasks: [], appointments: [], habits: [], transactions: [], accounts: [{ id: "account-default", name: "Conta Principal", bank: "", type: "Conta Corrente" }], financeCategories: { income: [], expense: [] }, goals: [], entries: [], theme };
}

let state = createInitialState();
let activeSection = "inicio";
let taskSearch = "";
let taskView = "weekly";
let plannerDate = TODAY;
let plannerView = "week";
let financeView = "overview";
let financeAccountId = "all";
let financeYear = Number(TODAY.slice(0, 4));
let financeMonth = TODAY.slice(5, 7);
let financeChartMode = "annual";
let plannerDragOffsetY = 0;
let plannerDraggedTaskId = "";
let draggedTaskId = "";
let selectedMood = "🙂";
let lastSavedJSON = null;
let pendingRecurringSchedule = null;
let pendingPlannerSchedule = null;
let pendingImportData = null;
let stateRepository;
let plannerIndicatorInterval = null;

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function sortAlphabetically(items, getLabel = (item) => item) {
  return [...items].sort((a, b) => getLabel(a).localeCompare(getLabel(b), "pt-BR", { sensitivity: "base" }));
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? `item-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeFinanceAccounts(accounts) {
  const normalized = Array.isArray(accounts)
    ? accounts.filter((account) => account && typeof account.id === "string" && account.id
      && typeof account.name === "string" && account.name.trim())
      .map((account) => ({
        id: account.id,
        name: capitalizeTaskTitle(account.name),
        bank: typeof account.bank === "string" ? capitalizeTaskTitle(account.bank) : "",
        type: typeof account.type === "string" && account.type.trim()
          ? capitalizeTaskTitle(account.type)
          : FINANCE_ACCOUNT_TYPES[0],
      }))
    : [];
  if (!normalized.length) return [{ id: "account-default", name: "Conta Principal", bank: "", type: FINANCE_ACCOUNT_TYPES[0] }];
  const seen = new Set();
  const unique = normalized.filter((account) => {
    if (seen.has(account.id)) return false;
    seen.add(account.id);
    return true;
  });
  return unique.length ? unique : [{ id: "account-default", name: "Conta Principal", bank: "", type: FINANCE_ACCOUNT_TYPES[0] }];
}

function defaultFinanceAccountId() {
  return state.accounts[0]?.id || "account-default";
}

function getFinanceAccount(id) {
  return state.accounts.find((account) => account.id === id);
}

function financeAccountName(id) {
  return getFinanceAccount(id)?.name || "Conta principal";
}

function normalizeFinanceCategories(categories, transactions = []) {
  return Object.fromEntries(["income", "expense"].map((type) => {
    const defaults = new Set(DEFAULT_FINANCE_CATEGORIES[type].map((category) => category.toLocaleLowerCase("pt-BR")));
    const seen = new Set(defaults);
    const custom = [];
    const savedCategories = Array.isArray(categories?.[type]) ? categories[type] : [];
    const transactionCategories = transactions
      .filter((item) => item?.type === type)
      .map((item) => item.category);
    [...savedCategories, ...transactionCategories].forEach((value) => {
      if (typeof value !== "string") return;
      const category = capitalizeTaskTitle(value);
      const key = category.toLocaleLowerCase("pt-BR");
      if (!category || seen.has(key)) return;
      seen.add(key);
      custom.push(category);
    });
    return [type, custom];
  }));
}

function financeCategoryNames(type) {
  if (!Object.hasOwn(DEFAULT_FINANCE_CATEGORIES, type)) return [];
  return sortAlphabetically([...DEFAULT_FINANCE_CATEGORIES[type], ...(state.financeCategories[type] || [])]);
}

function icon(name, className = "") {
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ICONS.circle}</svg>`;
}

function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((element) => {
    element.innerHTML = icon(element.dataset.icon);
  });
}

function loadState(fallbackTheme = "light") {
  const saved = stateRepository.read();
  if (!saved) {
    lastSavedJSON = JSON.stringify(state);
    return;
  }
  const parsed = JSON.parse(saved);
  const collections = ["tasks", "habits", "transactions", "goals", "entries"];
  if (!parsed || collections.some((key) => !Array.isArray(parsed[key]))) {
    throw new Error("Os dados da conta não têm o formato esperado.");
  }
  const accounts = normalizeFinanceAccounts(parsed.accounts);
  const accountIds = new Set(accounts.map((account) => account.id));
  const transactions = parsed.transactions.filter((item) => item && typeof item.id === "string" && typeof item.title === "string")
    .map((item) => normalizeFinanceTransaction({
      ...item,
      title: capitalizeTaskTitle(item.title),
      category: typeof item.category === "string" && item.category.trim() ? capitalizeTaskTitle(item.category) : "Geral",
      accountId: accountIds.has(item.accountId) ? item.accountId : accounts[0].id,
    }));
  state = {
    tasks: parsed.tasks.filter((item) => item && typeof item.id === "string" && typeof item.title === "string").map(normalizeTask),
    appointments: Array.isArray(parsed.appointments)
      ? parsed.appointments.filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date))
        .map((item) => {
          const time = typeof item.time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time) ? item.time : "";
          const endTime = time && typeof item.endTime === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.endTime) && item.endTime > time
            ? item.endTime
            : "";
          return {
            id: item.id,
            title: capitalizeTaskTitle(item.title),
            description: typeof item.description === "string" ? item.description : "",
            date: item.date,
            time,
            endTime,
          };
        })
      : [],
    habits: parsed.habits.filter((item) => item && typeof item.id === "string" && typeof item.title === "string")
      .map((item) => ({ ...item, title: capitalizeTaskTitle(item.title) })),
    transactions,
    accounts,
    financeCategories: normalizeFinanceCategories(parsed.financeCategories, transactions),
    goals: parsed.goals.filter((item) => item && typeof item.id === "string" && typeof item.title === "string")
      .map((item) => ({ ...item, title: capitalizeTaskTitle(item.title) })),
    entries: parsed.entries.filter((item) => item && typeof item.id === "string" && typeof item.content === "string"),
    theme: parsed.theme === "dark" ? "dark" : parsed.theme === "light" ? "light" : fallbackTheme,
  };
  lastSavedJSON = JSON.stringify(state);
}

function persist() {
  try {
    lastSavedJSON = stateRepository.write(state);
    updateNavCount();
    return true;
  } catch (error) {
    console.error("Não foi possível preparar os dados da conta para sincronização:", error);
    if (lastSavedJSON) state = JSON.parse(lastSavedJSON);
    notify("Não foi possível preparar a sincronização. Tente novamente.");
    return false;
  }
}

function publishThemePreference() {
  window.dispatchEvent(new CustomEvent("app:theme-change", {
    detail: { theme: state.theme },
  }));
}

function notify(message) {
  const region = document.querySelector("#toast-region");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  region.append(toast);
  window.setTimeout(() => toast.remove(), 3600);
}

window.addEventListener("app:persistence-error", (event) => {
  notify(event.detail?.message || "Não foi possível salvar as alterações.");
});
window.addEventListener("app:sync-status", updateSyncStatus);

function formatDate(value, options = { day: "2-digit", month: "short" }) {
  if (!value) return "Sem data";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Sem data";
  return new Intl.DateTimeFormat("pt-BR", options).format(date).replace(".", "");
}

function formatMoney(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value) || 0);
}

function escapeAttr(value) {
  return escapeHTML(value);
}

function pageHeading(eyebrow, title, description, action = "") {
  return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}

function emptyState(iconName, title, text, action = "") {
  return `<section class="empty-state"><span class="empty-symbol">${icon(iconName)}</span><h3>${title}</h3><p>${text}</p>${action}</section>`;
}

function emptyAction(label, action) {
  return `<button class="button button-primary" data-action="${action}">${icon("plus")}${label}</button>`;
}

function updateNavCount() {
  const count = state.tasks.filter((task) => !task.done).length;
  const badge = document.querySelector("#nav-task-count");
  if (badge) badge.textContent = String(count);
}

function updateShell() {
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  }).format(new Date()).replace(".", "");
  document.body.classList.toggle("dark", state.theme === "dark");
  const themeToggle = document.querySelector(".theme-toggle");
  themeToggle.querySelector(".nav-icon").innerHTML = icon(state.theme === "dark" ? "sun" : "moon");
  themeToggle.querySelector("span:nth-child(2)").textContent = state.theme === "dark" ? "Modo claro" : "Modo escuro";
  themeToggle.setAttribute("aria-label", state.theme === "dark" ? "Ativar modo claro" : "Ativar modo escuro");
  document.querySelectorAll("[data-nav]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.nav === activeSection);
    if (button.dataset.nav === "inicio") button.setAttribute("aria-current", activeSection === "inicio" ? "page" : "false");
    else button.setAttribute("aria-current", activeSection === button.dataset.nav ? "page" : "false");
  });
  updateNavCount();
}

function render() {
  updateShell();
  const content = document.querySelector("#page-content");
  const pageScroll = { x: window.scrollX, y: window.scrollY };
  const calendarScroll = [".calendar-scroll", ".calendar-month-wrap"].map((selector) => (
    [...content.querySelectorAll(selector)].map((element) => ({ top: element.scrollTop, left: element.scrollLeft }))
  ));
  const renderers = {
    inicio: renderHome,
    tarefas: renderTasks,
    planner: renderPlanner,
    habitos: renderHabits,
    financas: renderFinances,
    metas: renderGoals,
    diario: renderJournal,
    ajustes: renderSettings,
  };
  content.innerHTML = (renderers[activeSection] ?? renderHome)();
  hydrateIcons(content);
  [".calendar-scroll", ".calendar-month-wrap"].forEach((selector, groupIndex) => {
    content.querySelectorAll(selector).forEach((element, index) => {
      const position = calendarScroll[groupIndex][index];
      if (position) {
        element.scrollTop = position.top;
        element.scrollLeft = position.left;
      }
    });
  });
  window.scrollTo(pageScroll.x, pageScroll.y);
  updatePlannerCurrentTimeIndicator();
}

function updatePlannerCurrentTimeIndicator() {
  const grid = document.querySelector(".calendar-time-grid");
  if (!grid || activeSection !== "planner" || plannerView === "month") {
    document.querySelectorAll(".current-time-indicator").forEach((indicator) => indicator.remove());
    return;
  }

  const now = new Date();
  const date = toISODate(now);
  const hour = `${String(now.getHours()).padStart(2, "0")}:00`;
  const quarterHour = Math.floor(now.getMinutes() / 15) * 15;
  const markerKey = `${date}T${hour.slice(0, 2)}:${String(quarterHour).padStart(2, "0")}`;
  const existing = grid.querySelector(".current-time-indicator");
  if (existing?.dataset.markerKey === markerKey) return;

  grid.querySelectorAll(".current-time-indicator").forEach((indicator) => indicator.remove());
  const cell = [...grid.querySelectorAll(".calendar-hour-cell")]
    .find((item) => item.dataset.calendarDate === date && item.dataset.calendarTime === hour);
  if (!cell) return;

  const indicator = document.createElement("span");
  indicator.className = "current-time-indicator";
  indicator.dataset.markerKey = markerKey;
  indicator.dataset.time = `${hour.slice(0, 2)}:${String(quarterHour).padStart(2, "0")}`;
  indicator.setAttribute("aria-label", `Horário atual aproximado: ${indicator.dataset.time}`);
  indicator.style.top = `${quarterHour / 60 * 56}px`;
  cell.append(indicator);
}

function getTodayTasks() {
  return expandTaskOccurrences(state.tasks, TODAY, TODAY).filter((task) => taskIncludesDate(task, TODAY));
}

function getTaskForDate(date) {
  const maxDuration = state.tasks.reduce((longest, task) => {
    if (task.recurrence || !task.date || !taskEndDate(task)) return longest;
    const duration = Math.max(0, Math.round((new Date(`${taskEndDate(task)}T12:00:00`) - new Date(`${task.date}T12:00:00`)) / 86400000));
    return Math.max(longest, duration);
  }, 0);
  return expandTaskOccurrences(state.tasks, addDays(date, -maxDuration), date)
    .filter((task) => taskIncludesDate(task, date));
}

function getCalendarItemsForDate(date) {
  const tasks = getTaskForDate(date).map((task) => ({ ...task, calendarType: "task" }));
  const appointments = state.appointments
    .filter((appointment) => appointment.date === date)
    .map((appointment) => ({ ...appointment, calendarType: "appointment" }));
  return [...tasks, ...appointments].sort((a, b) => (a.time || "").localeCompare(b.time || "")
    || a.calendarType.localeCompare(b.calendarType)
    || a.title.localeCompare(b.title, "pt-BR"));
}

function calendarItemEndDate(item) {
  return item.calendarType === "appointment" ? item.date : taskEndDate(item);
}

function calendarItemKey(item) {
  return `${item.calendarType}:${item.id}`;
}

function getTaskById(id) {
  const occurrence = parseTaskOccurrenceId(id);
  return state.tasks.find((task) => task.id === (occurrence?.taskId || id));
}

function currentMonthTransactions() {
  const monthKey = TODAY.slice(0, 7);
  const lastDay = new Date(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)), 0, 12).getDate();
  return financeTransactionsInRange(`${monthKey}-01`, `${monthKey}-${String(lastDay).padStart(2, "0")}`, "all");
}

function financeTransactionsInRange(startDate, endDate, accountId = financeAccountId) {
  const transactions = accountId === "all"
    ? state.transactions
    : state.transactions.filter((item) => item.accountId === accountId);
  return expandFinanceTransactions(transactions.map((item) => ({ ...item, date: item.date || TODAY })), startDate, endDate);
}

function financeTransactionsForMonth(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(year, month, 0, 12).getDate();
  return financeTransactionsInRange(`${monthKey}-01`, `${monthKey}-${String(lastDay).padStart(2, "0")}`);
}

function allFinanceTransactions() {
  const monthEndDay = new Date(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)), 0, 12).getDate();
  const monthEnd = `${TODAY.slice(0, 7)}-${String(monthEndDay).padStart(2, "0")}`;
  const transactions = financeAccountId === "all"
    ? state.transactions
    : state.transactions.filter((item) => item.accountId === financeAccountId);
  return transactions.flatMap((item) => {
    const startDate = item.date || TODAY;
    const endDate = item.recurrence
      ? [monthEnd, startDate, item.recurrence.endDate || ""].reduce((latest, date) => date > latest ? date : latest, monthEnd)
      : startDate;
    return expandFinanceTransactions([{ ...item, date: startDate }], startDate, endDate);
  });
}

function renderHome() {
  const todayTasks = getTodayTasks();
  const pendingToday = todayTasks.filter((task) => !task.done);
  const completedToday = todayTasks.filter((task) => task.done).length;
  const doneHabits = state.habits.filter((habit) => (habit.days ?? []).includes(TODAY)).length;
  const transactions = currentMonthTransactions();
  const income = transactions.filter((item) => item.type === "income" && (!item.isRecurringOccurrence || item.paid))
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = transactions.filter((item) => item.type === "expense" && item.paid).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const taskContent = todayTasks.length
    ? `<div class="task-list">${[...todayTasks].sort((a, b) => Number(a.done) - Number(b.done)).slice(0, 5).map(taskRow).join("")}</div>`
    : `<p class="empty-inline">Seu dia ainda está em branco. Adicione uma tarefa para começar a organizar suas prioridades.</p>`;
  const habitsContent = state.habits.length
    ? `<div class="habit-list">${state.habits.slice(0, 4).map(habitRow).join("")}</div>`
    : `<p class="empty-inline">Crie um hábito simples para acompanhar sua constância.</p>`;
  return `
    ${pageHeading("ORGANIZAÇÃO PESSOAL", "Um passo de cada vez", "Um espaço tranquilo para cuidar do que importa hoje.")}
    <div class="dashboard-grid">
      <div class="dashboard-main">
        <section class="welcome-card">
          <div class="welcome-content">
            <p class="eyebrow">SEU DIA, NO SEU RITMO</p>
            <h2>${pendingToday.length ? `Você tem ${pendingToday.length} ${pendingToday.length === 1 ? "prioridade" : "prioridades"} para hoje.` : "Abra espaço para o que importa."}</h2>
            <p>${completedToday ? `Você já concluiu ${completedToday} ${completedToday === 1 ? "tarefa" : "tarefas"} hoje. ` : ""}Organização não precisa ser complicada — comece pelo próximo passo.</p>
            <button class="button welcome-cta" data-action="add-task">Anotar uma tarefa ${icon("arrow")}</button>
          </div>
          <div class="welcome-illustration" aria-hidden="true"><span>m</span></div>
        </section>
        <div class="stats-grid">
          <article class="stat-card"><span class="stat-icon">${icon("check")}</span><div><p class="stat-label">Tarefas de hoje</p><p class="stat-value">${pendingToday.length}</p><p class="stat-note">${completedToday} concluídas</p></div></article>
          <article class="stat-card"><span class="stat-icon green">${icon("spark")}</span><div><p class="stat-label">Hábitos feitos</p><p class="stat-value">${doneHabits}<span style="font-size:12px;color:#a0a3b2"> / ${state.habits.length}</span></p><p class="stat-note">um dia de cada vez</p></div></article>
          <article class="stat-card"><span class="stat-icon orange">${icon("wallet")}</span><div><p class="stat-label">Saldo do mês</p><p class="stat-value" style="font-size:16px">${formatMoney(income - expenses)}</p><p class="stat-note">entradas menos saídas</p></div></article>
        </div>
        <section class="panel">
          <div class="panel-heading"><div><h2>O que vem hoje</h2><p class="panel-subtitle">Suas tarefas para este dia</p></div><button class="text-button" data-nav="tarefas">Ver tarefas ${icon("arrow")}</button></div>
          ${taskContent}
          ${todayTasks.length > 5 ? `<button class="text-button" data-nav="tarefas">Ver mais ${todayTasks.length - 5} tarefas</button>` : ""}
        </section>
      </div>
      <div class="dashboard-aside">
        <section class="panel"><div class="panel-heading"><div><h2>Pequenas constâncias</h2><p class="panel-subtitle">${doneHabits} de ${state.habits.length} feitos hoje</p></div><button class="text-button" data-nav="habitos">Ver todos</button></div>${habitsContent}</section>
      </div>
    </div>`;
}

function updateSyncStatus() {
  const indicator = document.querySelector("[data-sync-status]");
  if (!indicator || !stateRepository) return;
  const status = stateRepository.getSyncStatus();
  indicator.dataset.syncStatus = status;
  indicator.querySelector("[data-sync-message]").textContent = SYNC_STATUS_MESSAGES[status];
}

function taskRow(task) {
  return `<div class="task-row">
    <button class="check-button ${task.done ? "is-done" : ""}" data-action="toggle-task" data-id="${escapeAttr(task.id)}" aria-label="${task.done ? "Reabrir" : "Concluir"} ${escapeAttr(task.title)}">${task.done ? icon("check") : ""}</button>
    <div class="task-copy"><p class="task-title ${task.done ? "is-done" : ""}">${escapeHTML(task.title)}</p>${task.description ? `<p class="task-description">${escapeHTML(task.description)}</p>` : ""}<div class="task-meta">${task.date && taskEndDate(task) !== task.date ? `<span>${formatDate(task.date)} – ${formatDate(taskEndDate(task))}</span>` : ""}${formatTaskTime(task) ? `<span>${escapeHTML(formatTaskTime(task))}</span>` : ""}${task.recurrence ? `<span class="tag task-recurrence-tag">${icon("refresh")}${recurrenceLabel(task.recurrence.frequency)}</span>` : ""}${task.area ? `<span class="tag">${escapeHTML(task.area)}</span>` : ""}</div></div>
    <div class="task-actions"><button class="small-icon-button" data-action="edit-task" data-id="${escapeAttr(task.id)}" aria-label="Editar ${escapeAttr(task.title)}">${icon("edit")}</button><button class="small-icon-button" data-action="delete-task" data-id="${escapeAttr(task.id)}" aria-label="Excluir ${escapeAttr(task.title)}">${icon("trash")}</button></div>
  </div>`;
}

function recurrenceLabel(frequency) {
  return ({ daily: "Diária", weekly: "Semanal", monthly: "Mensal" })[frequency] || "";
}

function taskViewButtons() {
  const views = [
    ["weekly", "Dia a Dia"],
    ["kanban", "Kanban"],
    ["eisenhower", "Eisenhower"],
  ];
  return `<div class="task-view-switch" role="group" aria-label="Visualização das tarefas">${views.map(([view, label]) => `<button class="filter-chip ${taskView === view ? "is-active" : ""}" data-task-view="${view}" aria-pressed="${taskView === view}">${label}</button>`).join("")}</div>`;
}

function taskViewCard(task, showDate = true, draggable = false) {
  const done = taskStatus(task) === "done";
  return `<article class="task-view-card ${taskStatus(task) === "done" ? "is-complete" : ""}" ${draggable && !task.occurrenceDate ? `draggable="true" data-task-card-id="${escapeAttr(task.id)}"` : ""}>
    <div class="task-view-card-main">
      <button class="task-complete-button ${done ? "is-done" : ""}" data-action="toggle-task" data-id="${escapeAttr(task.id)}" aria-label="${done ? "Reabrir" : "Concluir"} ${escapeAttr(task.title)}">${done ? icon("check") : ""}</button>
      <button class="task-view-title ${done ? "is-complete" : ""}" data-action="edit-task" data-id="${escapeAttr(task.id)}">${escapeHTML(task.title)}</button>
    </div>
    <div class="task-meta">${showDate ? task.date ? `<span>${escapeHTML(formatDate(task.date, { day: "2-digit", month: "short" }))}</span>` : `<span>Sem data</span>` : ""}${task.time ? `<span>${escapeHTML(formatTaskTime(task))}</span>` : ""}${task.recurrence ? `<span class="tag task-recurrence-tag">${icon("refresh")}${recurrenceLabel(task.recurrence.frequency)}</span>` : ""}</div>
  </article>`;
}

function sortTaskCards(tasks) {
  return [...tasks].sort((a, b) => Number(taskStatus(a) === "done") - Number(taskStatus(b) === "done")
    || compareTasksBySchedule(a, b));
}

function renderWeeklyTasks(tasks) {
  const overdueTasks = sortTaskCards(tasks.filter((task) => task.date && taskEndDate(task) < TODAY && !task.done));
  const latestOverdueBySeries = new Map();
  overdueTasks.forEach((task) => {
    if (task.seriesId) latestOverdueBySeries.set(task.seriesId, task);
  });
  const visibleOverdueTasks = overdueTasks.filter((task) => !task.seriesId || latestOverdueBySeries.get(task.seriesId) === task);
  const overdueColumn = `<div class="task-day-group"><h2 class="task-overdue-heading">Em atraso<span>${visibleOverdueTasks.length}</span></h2><section class="task-day-column task-overdue-column">${visibleOverdueTasks.length ? visibleOverdueTasks.map((task) => taskViewCard(task, true, true)).join("") : `<p class="task-view-empty">Sem tarefas</p>`}</section></div>`;
  const dates = Array.from({ length: 4 }, (_, index) => addDays(TODAY, index));
  const days = dates.map((date, index) => {
    const dayTasks = sortTaskCards(tasks.filter((task) => taskIncludesDate(task, date)));
    const heading = formatDate(date, { weekday: "long", day: "numeric", month: "short" });
    const pendingCount = dayTasks.filter((task) => !task.done).length;
    const progress = `<span class="task-day-progress" aria-label="${pendingCount} tarefas para fazer em ${escapeAttr(heading)}">${pendingCount}</span>`;
    const todayClass = index === 0 ? " is-today" : "";
    const todayMarker = index === 0 ? `<span class="task-today-marker" aria-label="Dia de hoje">Hoje</span>` : "";
    return `<div class="task-day-group${todayClass}"><h2><span class="task-day-heading">${escapeHTML(heading)}</span>${progress}</h2><section class="task-day-column${todayClass}" data-week-date="${date}">${todayMarker}${dayTasks.length ? dayTasks.map((task) => taskViewCard(task, true, true)).join("") : `<p class="task-view-empty">Sem tarefas</p>`}</section></div>`;
  }).join("");
  const undatedTasks = sortTaskCards(tasks.filter((task) => !task.date));
  return `<div class="task-week-grid">${overdueColumn}${days}</div>${undatedTasks.length ? `<section class="task-undated-group"><h2>Sem data</h2><div class="task-view-card-list">${undatedTasks.map((task) => taskViewCard(task, true, true)).join("")}</div></section>` : ""}`;
}

function renderKanbanTasks(tasks) {
  const columns = [
    ["todo", "A Fazer"],
    ["doing", "Fazendo"],
    ["done", "Feito"],
  ];
  return `<div class="task-kanban">${columns.map(([status, label]) => {
    const columnTasks = sortTaskCards(tasks.filter((task) => taskStatus(task) === status));
    return `<section class="task-kanban-column" data-task-status="${status}"><h2>${label}<span>${columnTasks.length}</span></h2>${columnTasks.length ? columnTasks.map((task) => taskViewCard(task, true, true)).join("") : `<p class="task-view-empty">Nenhuma tarefa</p>`}</section>`;
  }).join("")}</div>`;
}

function renderEisenhowerTasks(tasks) {
  return `<div class="task-eisenhower-grid">${PRIORITIES.map((priority) => {
    const quadrantTasks = sortTaskCards(tasks.filter((task) => normalizeTaskPriority(task.priority) === priority));
    return `<section class="task-eisenhower-quadrant" data-task-priority="${escapeAttr(priority)}"><h2>${escapeHTML(priority)}<span>${quadrantTasks.length}</span></h2>${quadrantTasks.length ? quadrantTasks.map((task) => taskViewCard(task, true, true)).join("") : `<p class="task-view-empty">Nenhuma tarefa</p>`}</section>`;
  }).join("")}</div>`;
}

function habitRow(habit) {
  const done = (habit.days ?? []).includes(TODAY);
  const streak = getStreak(habit);
  return `<div class="habit-row"><span class="habit-emoji">${escapeHTML(habit.emoji || "✦")}</span><span class="habit-name">${escapeHTML(habit.title)}</span><span class="habit-streak">${streak} ${streak === 1 ? "dia" : "dias"}</span><button class="check-button habit-toggle ${done ? "is-done" : ""}" data-action="toggle-habit" data-id="${escapeAttr(habit.id)}" aria-label="${done ? "Desmarcar" : "Marcar"} ${escapeAttr(habit.title)}">${done ? icon("check") : ""}</button></div>`;
}

function goalMini(goal) {
  const progress = goal.target > 0 ? Math.min(100, Math.round((Number(goal.current) / Number(goal.target)) * 100)) : 0;
  return `<div class="goal-mini"><span class="goal-symbol">${icon("target")}</span><div class="goal-info"><strong>${escapeHTML(goal.title)}</strong><span>${formatMoney(goal.current)} de ${formatMoney(goal.target)}</span><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div></div></div>`;
}

function renderTasks() {
  const query = taskSearch.trim().toLocaleLowerCase("pt-BR");
  let allTasks = [...state.tasks];
  if (query) allTasks = allTasks.filter((task) => `${task.title} ${task.area} ${task.priority}`.toLocaleLowerCase("pt-BR").includes(query));
  if (taskView !== "weekly") {
    const content = taskView === "kanban" ? renderKanbanTasks(allTasks) : renderEisenhowerTasks(allTasks);
    return `
      ${pageHeading("TUDO COMEÇA POR AQUI", "Tarefas", "Tire as ideias da cabeça e organize o próximo passo.", emptyAction("Nova tarefa", "add-task"))}
      <div class="task-view-toolbar">${taskViewButtons()}<label class="search-box">${icon("search")}<input type="search" id="task-search" placeholder="Buscar uma tarefa" value="${escapeAttr(taskSearch)}" aria-label="Buscar uma tarefa"></label></div>
      <div class="task-page-list">${content}</div>`;
  }
  const tasks = taskView === "weekly"
    ? expandTaskOccurrences(allTasks, addDays(TODAY, -30), addDays(TODAY, 3), { includePastFinal: true })
    : allTasks;
  return `
    ${pageHeading("TUDO COMEÇA POR AQUI", "Tarefas", "Tire as ideias da cabeça e organize o próximo passo.", emptyAction("Nova tarefa", "add-task"))}
    <div class="task-view-toolbar">${taskViewButtons()}<label class="search-box">${icon("search")}<input type="search" id="task-search" placeholder="Buscar uma tarefa" value="${escapeAttr(taskSearch)}" aria-label="Buscar uma tarefa"></label></div>
    <div class="task-page-list">${renderWeeklyTasks(tasks)}</div>`;
}

function getPlannerDates() {
  if (plannerView === "day") return [plannerDate];
  if (plannerView === "week") {
    return Array.from({ length: 7 }, (_, index) => addDays(plannerDate, index - 3));
  }

  const monthStart = new Date(`${plannerDate.slice(0, 7)}-01T12:00:00`);
  const firstDay = new Date(monthStart);
  firstDay.setDate(monthStart.getDate() - ((monthStart.getDay() + 6) % 7));
  const lastDay = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 12);
  const totalDays = Math.ceil((((monthStart.getDay() + 6) % 7) + lastDay.getDate()) / 7) * 7;
  return Array.from({ length: totalDays }, (_, index) => {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + index);
    return toISODate(date);
  });
}

function plannerRangeLabel(dates) {
  if (plannerView === "day") {
    return formatDate(plannerDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  if (plannerView === "month") {
    return formatDate(plannerDate, { month: "long", year: "numeric" });
  }
  return `${formatDate(dates[0], { day: "2-digit", month: "short" })} — ${formatDate(dates[6], { day: "2-digit", month: "short", year: "numeric" })}`;
}

function plannerEventCard(item, showDate = false, timedGrid = false, dayIndex = 0, segment = null) {
  const isAppointment = item.calendarType === "appointment";
  const areaIndex = AREAS.indexOf(normalizeTaskArea(item.area));
  const minuteOffset = segment?.startMinutes % 60 || 0;
  const startMinutes = segment?.startMinutes ?? (item.time ? Number(item.time.slice(0, 2)) * 60 + Number(item.time.slice(3, 5)) : 0);
  const endMinutes = segment?.endMinutes ?? (item.endTime ? Number(item.endTime.slice(0, 2)) * 60 + Number(item.endTime.slice(3, 5)) : startMinutes + 60);
  const eventDuration = endMinutes - startMinutes;
  const rowSpan = Math.max(1, Math.ceil((minuteOffset + eventDuration) / 60));
  const eventHeight = Math.max(14, eventDuration / 60 * 56 - 6);
  const eventStyle = timedGrid
    ? ` style="grid-column:${segment?.gridColumn || dayIndex + 2};grid-row:${Math.floor(startMinutes / 60) + 3}/span ${rowSpan};margin-top:${minuteOffset / 60 * 56 + 3}px;height:${eventHeight}px;min-height:${eventHeight}px"`
    : segment?.monthSpan
      ? ` style="left:${segment.leftPercent};width:${segment.widthPercent};top:${segment.marginTop}px"`
    : segment?.gridColumn
      ? ` style="grid-column:${segment.gridColumn};grid-row:${segment.gridRow};${segment.marginTop ? `margin-top:${segment.marginTop}px;` : ""}"`
    : "";
  const segmentDate = segment?.date || item.date || "";
  const segmentTime = segment?.startTime ?? item.time ?? "";
  const eventMeta = showDate && (segment?.showTime || segment?.isStart) ? formatTaskTime(item) : "";
  const dateHandles = !isAppointment && segment?.isStart
    ? `<span class="calendar-resize-handle resize-date-start" data-resize-edge="start-date" aria-hidden="true"></span>`
    : "";
  const dateEndHandle = !isAppointment && segment?.isEnd
    ? `<span class="calendar-resize-handle resize-date-end" data-resize-edge="end-date" aria-hidden="true"></span>`
    : "";
  const timeHandles = !isAppointment && timedGrid
    ? `${segment?.isStart ? `<span class="calendar-resize-handle resize-time-start" data-resize-edge="start-time" aria-hidden="true"></span>` : ""}${segment?.isEnd ? `<span class="calendar-resize-handle resize-time-end" data-resize-edge="end-time" aria-hidden="true"></span>` : ""}`
    : "";
  const eventType = isAppointment ? "Compromisso" : "Tarefa";
  const editAction = isAppointment ? "edit-appointment" : "edit-task";
  const eventColor = isAppointment ? "calendar-appointment" : `area-color-${areaIndex}`;
  const dragAttributes = isAppointment ? "" : ' draggable="true"';
  return `<button class="calendar-event ${eventColor} ${!isAppointment && item.done ? "is-complete" : ""} ${timedGrid ? "calendar-event--timed" : ""} ${(timedGrid && eventDuration <= 30) || segment?.compact ? "calendar-event--compact" : ""} ${segment?.monthSpan ? "calendar-month-span" : ""} ${segment?.continuesBefore ? "continues-before" : ""} ${segment?.continuesAfter ? "continues-after" : ""}"${eventStyle} data-action="${editAction}" data-id="${escapeAttr(item.id)}" data-calendar-date="${escapeAttr(segmentDate)}" data-calendar-time="${escapeAttr(segmentTime)}"${dragAttributes} aria-label="${eventType}: ${escapeAttr(item.title)}${formatTaskTime(item) ? `, ${escapeAttr(formatTaskTime(item))}` : ""}"${item.description ? ` title="${escapeAttr(item.description)}"` : ""}>
    <span class="calendar-event-kind">${eventType}</span>
    <span class="calendar-event-title">${escapeHTML(item.title)}</span>
    ${showDate && eventMeta ? `<span class="calendar-event-meta">${escapeHTML(eventMeta)}</span>` : ""}
    ${dateHandles}${dateEndHandle}${timeHandles}
  </button>`;
}

function plannerDayHeader(date) {
  const weekday = new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(new Date(`${date}T12:00:00`)).replace(".", "");
  const day = new Intl.DateTimeFormat("pt-BR", { day: "numeric" }).format(new Date(`${date}T12:00:00`));
  return `<div class="calendar-day-heading ${date === TODAY ? "is-today" : ""}"><span>${weekday}</span><button data-action="planner-select-day" data-date="${date}" aria-label="Ver ${formatDate(date, { weekday: "long", day: "numeric", month: "long" })}">${day}</button></div>`;
}

function renderUntimedLane(dates) {
  const itemMap = new Map(dates.flatMap((date) => getCalendarItemsForDate(date))
    .filter((item) => !item.time)
    .map((item) => [calendarItemKey(item), item]));
  const { tasks, laneCount } = layoutCalendarTaskSpans([...itemMap.values()], dates);
  const rowCount = Math.max(1, laneCount);
  const cells = dates.map((date, index) => `<div class="calendar-lane-cell" data-calendar-date="${date}" style="grid-column:${index + 2};grid-row:1 / span ${rowCount}"></div>`).join("");
  const cards = tasks.map(({ task, span, gridRow }) => plannerEventCard(task, Boolean(task.time), false, span.startIndex, {
    date: dates[span.startIndex],
    isStart: span.startsInRange,
    isEnd: span.endsInRange,
    showTime: Boolean(task.time),
    continuesBefore: !span.startsInRange,
    continuesAfter: !span.endsInRange,
    gridColumn: `${span.startIndex + 2}/${span.endIndex + 3}`,
    gridRow,
    compact: true,
  })).join("");
  return `<div class="calendar-lane-row" style="grid-template-rows:repeat(${rowCount},minmax(26px,auto))">
    <div class="calendar-lane-label" style="grid-column:1;grid-row:1 / span ${rowCount}">Sem horário</div>
    ${cells}${cards}
  </div>`;
}

function calendarTaskDateSpan(task, dates) {
  const eventEndDate = calendarItemEndDate(task);
  if (!task.date || !dates.length || task.date > dates[dates.length - 1] || eventEndDate < dates[0]) return null;
  const firstVisibleDateIndex = dates.findIndex((date) => date >= task.date);
  const lastVisibleDateIndex = dates.reduce((lastIndex, date, index) => (
    date <= eventEndDate ? index : lastIndex
  ), -1);
  if (firstVisibleDateIndex < 0 || lastVisibleDateIndex < firstVisibleDateIndex) return null;
  return {
    startIndex: firstVisibleDateIndex,
    endIndex: lastVisibleDateIndex,
    startsInRange: task.date >= dates[0],
    endsInRange: eventEndDate <= dates[dates.length - 1],
  };
}

function layoutCalendarTaskSpans(sourceTasks, dates) {
  const tasks = sourceTasks.flatMap((task) => {
    const span = calendarTaskDateSpan(task, dates);
    return span ? [{ task, span }] : [];
  }).sort((a, b) => (a.task.time || "").localeCompare(b.task.time || "")
    || a.span.startIndex - b.span.startIndex
    || a.span.endIndex - b.span.endIndex);
  const laneEnds = [];
  tasks.forEach((item) => {
    let laneIndex = laneEnds.findIndex((endIndex) => endIndex < item.span.startIndex);
    if (laneIndex < 0) laneIndex = laneEnds.length;
    laneEnds[laneIndex] = item.span.endIndex;
    item.gridRow = laneIndex + 1;
  });
  return { tasks, laneCount: laneEnds.length };
}

function renderDayWeekGrid(dates) {
  const columns = `54px repeat(${dates.length}, minmax(${plannerView === "day" ? "320px" : "105px"}, 1fr))`;
  const itemMap = new Map(dates.flatMap((date) => getCalendarItemsForDate(date))
    .filter((item) => item.time)
    .map((item) => [calendarItemKey(item), item]));
  const timedTasks = [...itemMap.values()]
    .sort((a, b) => a.time.localeCompare(b.time))
    .flatMap((task) => {
      const span = calendarTaskDateSpan(task, dates);
      if (!span) return [];
      const taskStartMinutes = Number(task.time.slice(0, 2)) * 60 + Number(task.time.slice(3, 5));
      const taskEndMinutes = task.endTime
        ? Number(task.endTime.slice(0, 2)) * 60 + Number(task.endTime.slice(3, 5))
        : Math.min(1440, taskStartMinutes + 60);
      const crossesMidnight = Boolean(task.endTime && task.endTime <= task.time && calendarItemEndDate(task) > task.date);
      const endMinutes = crossesMidnight
        ? taskStartMinutes + 60
        : taskEndMinutes < taskStartMinutes ? taskStartMinutes + 60 : taskEndMinutes;
      return [plannerEventCard(task, true, true, span.startIndex, {
        date: dates[span.startIndex],
        startMinutes: taskStartMinutes,
        endMinutes,
        startTime: task.time,
        isStart: span.startsInRange,
        isEnd: span.endsInRange,
        continuesBefore: !span.startsInRange,
        continuesAfter: !span.endsInRange,
        gridColumn: `${span.startIndex + 2}/${span.endIndex + 3}`,
      })];
    }).join("");
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const timeLabel = `${String(hour).padStart(2, "0")}:00`;
    const cells = dates.map((date) => {
      return `<div class="calendar-hour-cell" data-calendar-date="${date}" data-calendar-time="${timeLabel}">
        <button class="calendar-slot" data-action="add-planner-task" data-date="${date}" data-time="${timeLabel}" aria-label="Adicionar tarefa em ${formatDate(date, { day: "numeric", month: "long" })} às ${timeLabel}"></button>
      </div>`;
    }).join("");
    return `<div class="calendar-hour-row" style="grid-column:1 / -1;grid-row:${hour + 3};grid-template-columns:${columns}"><div class="calendar-hour-label ${hour === 0 ? "calendar-hour-label--first" : ""}">${hour === 0 ? "" : timeLabel}</div>${cells}</div>`;
  }).join("");

  return `<div class="calendar-scroll"><div class="calendar-time-grid" style="--calendar-columns:${columns};--calendar-min-width:${plannerView === "day" ? "374px" : "790px"}">
    <div class="calendar-header-row" style="grid-template-columns:${columns}"><div class="calendar-hour-label"></div>${dates.map(plannerDayHeader).join("")}</div>
    ${renderUntimedLane(dates)}
    ${hours}
    ${timedTasks}
  </div></div>`;
}

function renderMonthGrid(dates) {
  const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const monthCardPitch = 54;
  const monthCardOffset = 35;
  const maxVisibleTasks = 4;
  const headers = weekdays.map((weekday) => `<div class="calendar-month-weekday">${weekday}</div>`).join("");
  const weekRows = Array.from({ length: dates.length / 7 }, (_, weekIndex) => {
    const weekDates = dates.slice(weekIndex * 7, weekIndex * 7 + 7);
    const tasksByDate = weekDates.map((date) => getCalendarItemsForDate(date)
      .sort((a, b) => Number(Boolean(a.time)) - Number(Boolean(b.time))
        || (a.time || "").localeCompare(b.time || "")
        || a.date.localeCompare(b.date)
        || a.calendarType.localeCompare(b.calendarType)
        || a.id.localeCompare(b.id)));
    const visibleRanksByDate = new Map();
    const overflowByDate = new Map();
    tasksByDate.forEach((tasks, index) => {
      visibleRanksByDate.set(weekDates[index], new Map(tasks.slice(0, maxVisibleTasks)
        .map((task, rank) => [calendarItemKey(task), rank])));
      overflowByDate.set(weekDates[index], Math.max(0, tasks.length - maxVisibleTasks));
    });

    const uniqueTasks = new Map(tasksByDate.flat().map((task) => [calendarItemKey(task), task]));
    const visibleSegments = [...uniqueTasks.values()].flatMap((task) => {
      const segments = [];
      let segmentStart = -1;
      let segmentRank = -1;
      const finishSegment = (endIndex) => {
        if (segmentStart < 0) return;
        segments.push({ task, startIndex: segmentStart, endIndex, rank: segmentRank });
        segmentStart = -1;
      };
      weekDates.forEach((date, index) => {
        const rank = visibleRanksByDate.get(date).get(calendarItemKey(task));
        if (rank === undefined || (segmentStart >= 0 && rank !== segmentRank)) {
          finishSegment(index - 1);
        }
        if (rank !== undefined && segmentStart < 0) {
          segmentStart = index;
          segmentRank = rank;
        }
      });
      finishSegment(weekDates.length - 1);
      return segments;
    }).sort((a, b) => a.rank - b.rank || a.startIndex - b.startIndex || a.endIndex - b.endIndex);

    const cells = weekDates.map((date) => {
      const inMonth = date.slice(0, 7) === plannerDate.slice(0, 7);
      return `<section class="calendar-month-cell ${inMonth ? "" : "is-outside-month"} ${date === TODAY ? "is-today" : ""}" data-calendar-date="${date}">
        <button class="calendar-month-date" data-action="planner-select-day" data-date="${date}" aria-label="Ver ${formatDate(date, { weekday: "long", day: "numeric", month: "long" })}">${Number(date.slice(-2))}</button>
        ${overflowByDate.get(date) ? `<button class="calendar-more-tasks" data-action="planner-select-day" data-date="${date}" aria-label="Ver ${overflowByDate.get(date)} eventos adicionais em ${formatDate(date, { day: "numeric", month: "long" })}">+${overflowByDate.get(date)} eventos</button>` : ""}
      </section>`;
    }).join("");
    const cards = visibleSegments.map(({ task, startIndex, endIndex, rank }) => plannerEventCard(task, Boolean(task.time), false, startIndex, {
      date: weekDates[startIndex],
      isStart: task.date === weekDates[startIndex],
      isEnd: calendarItemEndDate(task) === weekDates[endIndex],
      showTime: Boolean(task.time),
      continuesBefore: task.date < weekDates[startIndex],
      continuesAfter: calendarItemEndDate(task) > weekDates[endIndex],
      leftPercent: `calc(${startIndex * 100 / 7}% + 4px)`,
      widthPercent: `calc(${(endIndex - startIndex + 1) * 100 / 7}% - 8px)`,
      marginTop: monthCardOffset + rank * monthCardPitch,
      monthSpan: true,
    })).join("");
    const hasOverflow = [...overflowByDate.values()].some((count) => count > 0);
    const maxVisibleCount = Math.max(0, ...[...visibleRanksByDate.values()].map((ranks) => ranks.size));
    const minHeight = Math.max(110, monthCardOffset + maxVisibleCount * monthCardPitch + (hasOverflow ? 20 : 5));
    return `<div class="calendar-month-week" style="min-height:${minHeight}px">${cells}${cards}</div>`;
  }).join("");
  return `<div class="calendar-month-wrap"><div class="calendar-month-grid" style="grid-template-rows:30px repeat(${dates.length / 7}, minmax(110px, auto))">${headers}${weekRows}</div></div>`;
}

function renderPlanner() {
  const dates = getPlannerDates();
  const calendarActions = `<div class="calendar-create-menu">
    <button class="icon-button calendar-create-trigger" type="button" data-action="toggle-calendar-create" aria-label="Criar item no calendário" aria-expanded="false" aria-controls="calendar-create-dropdown">${icon("plus")}</button>
    <div class="calendar-create-dropdown" id="calendar-create-dropdown" role="group" aria-label="Escolha o que deseja criar" hidden>
      <button class="calendar-create-option" type="button" data-action="add-task"><span class="calendar-create-option-icon">${icon("check")}</span><span><strong>Tarefa</strong><small>Algo que você precisa fazer</small></span></button>
      <button class="calendar-create-option" type="button" data-action="add-appointment"><span class="calendar-create-option-icon">${icon("calendar")}</span><span><strong>Compromisso</strong><small>Um evento a que você precisa comparecer</small></span></button>
    </div>
  </div>`;
  const viewButtons = [
    ["day", "Dia"],
    ["week", "Semana"],
    ["month", "Mês"],
  ].map(([view, label]) => `<button class="planner-view-button ${plannerView === view ? "is-active" : ""}" data-action="planner-view" data-view="${view}" aria-pressed="${plannerView === view}">${label}</button>`).join("");
  return `
    <div class="page-heading calendar-page-heading"><div><p class="eyebrow">TAREFAS E COMPROMISSOS</p><h1>Calendário</h1><p>Organize o que você precisa fazer e os eventos aos quais precisa comparecer.</p></div>${calendarActions}</div>
    <section class="panel planner-panel">
      <div class="panel-heading planner-toolbar">
        <div><p class="panel-subtitle">${plannerRangeLabel(dates)}</p></div>
        <div class="planner-controls"><div class="planner-view-switch" role="group" aria-label="Visualização do calendário">${viewButtons}</div><div class="planner-actions"><button class="icon-button" data-action="planner-shift" data-step="-1" aria-label="Período anterior">‹</button><button class="button button-secondary" data-action="planner-today">Hoje</button><button class="icon-button" data-action="planner-shift" data-step="1" aria-label="Próximo período">›</button></div></div>
      </div>
      <div class="calendar-legend" aria-label="Tipos de item no calendário"><span><i class="calendar-legend-task"></i>Tarefa</span><span><i class="calendar-legend-appointment"></i>Compromisso</span></div>
      ${plannerView === "month" ? renderMonthGrid(dates) : renderDayWeekGrid(dates)}
      <p class="calendar-help">Clique em um compromisso para editar. Arraste tarefas para mudar o início e use as alças nas bordas para ajustar datas e horários.</p>
    </section>`;
}

function setCalendarCreateMenuOpen(open) {
  const trigger = document.querySelector(".calendar-create-trigger");
  const dropdown = document.querySelector(".calendar-create-dropdown");
  if (!trigger || !dropdown) return;
  trigger.setAttribute("aria-expanded", String(open));
  trigger.classList.toggle("is-open", open);
  dropdown.hidden = !open;
}

function plannerTaskIntervalsOnDate(task, date) {
  const taskEnd = taskEndDate(task);
  if (!task.date || date < task.date || date > taskEnd) return [];
  if (!task.time) return [[0, 1440]];

  const start = Number(task.time.slice(0, 2)) * 60 + Number(task.time.slice(3, 5));
  const end = task.endTime
    ? Number(task.endTime.slice(0, 2)) * 60 + Number(task.endTime.slice(3, 5))
    : start + 60;
  const duration = end <= start ? 60 : end - start;
  const adjustedEnd = start + duration;
  return adjustedEnd > 1440
    ? [[start, 1440], [0, adjustedEnd - 1440]]
    : [[start, adjustedEnd]];
}

function findPlannerScheduleConflict(taskId, schedule) {
  if (!schedule.date) return null;
  const proposed = { ...schedule, endDate: schedule.endDate || schedule.date };
  for (let date = proposed.date; date <= proposed.endDate; date = addDays(date, 1)) {
    const proposedIntervals = plannerTaskIntervalsOnDate(proposed, date);
    for (const task of getTaskForDate(date)) {
      if (task.id === taskId) continue;
      const taskIntervals = plannerTaskIntervalsOnDate(task, date);
      if (proposedIntervals.some(([start, end]) => taskIntervals.some(([otherStart, otherEnd]) => (
        start < otherEnd && otherStart < end
      )))) return task;
    }
  }
  return null;
}

function movePlannerTask(taskId, dropTarget, clientX, clientY) {
  const occurrence = parseTaskOccurrenceId(taskId);
  const series = state.tasks.find((item) => item.id === (occurrence?.taskId || taskId));
  const task = occurrence && series?.recurrence ? getTaskOccurrence(series, occurrence.date) : series;
  if (!task) return;

  const target = dropTarget.closest(".calendar-event, .calendar-hour-cell, .calendar-lane-cell, .calendar-month-cell, .calendar-undated-drop");
  if (!target || !target.closest(".planner-panel")) return;

  let date = target.dataset.calendarDate || "";
  const durationDays = task.date && taskEndDate(task)
    ? Math.round((new Date(`${taskEndDate(task)}T12:00:00`) - new Date(`${task.date}T12:00:00`)) / 86400000)
    : 0;
  let endDate = date ? addDays(date, durationDays) : "";
  let time = task.time || "";
  let endTime = task.endTime || "";
  const setTime = (startMinutes) => {
    if (task.time && task.endTime) {
      const oldStart = Number(task.time.slice(0, 2)) * 60 + Number(task.time.slice(3, 5));
      const oldEnd = Number(task.endTime.slice(0, 2)) * 60 + Number(task.endTime.slice(3, 5));
      const duration = (oldEnd - oldStart + 1440) % 1440;
      startMinutes = Math.min(startMinutes, Math.floor((1439 - duration) / 15) * 15);
      const shiftedEnd = (startMinutes + duration) % 1440;
      endTime = `${String(Math.floor(shiftedEnd / 60)).padStart(2, "0")}:${String(shiftedEnd % 60).padStart(2, "0")}`;
    }
    time = `${String(Math.floor(startMinutes / 60)).padStart(2, "0")}:${String(startMinutes % 60).padStart(2, "0")}`;
  };

  if (target.matches(".calendar-undated-drop")) {
    date = "";
    time = "";
    endTime = "";
  } else if (target.matches(".calendar-hour-cell")) {
    const dropTime = plannerDropTimeAtPoint(clientY - plannerDragOffsetY) || target.dataset.calendarTime;
    const [hour, minute] = dropTime.split(":").map(Number);
    setTime(hour * 60 + minute);
  } else if (target.matches(".calendar-lane-cell")) {
    time = "";
    endTime = "";
  } else if (target.matches(".calendar-event")) {
    if (target.dataset.calendarTime) {
      const dropTime = plannerDropTimeAtPoint(clientY - plannerDragOffsetY) || target.dataset.calendarTime;
      const [hour, minute] = dropTime.split(":").map(Number);
      setTime(hour * 60 + minute);
    } else {
      time = "";
      endTime = "";
    }
  }

  if (task.date === date && taskEndDate(task) === endDate && task.time === time && task.endTime === endTime) return;
  const schedule = { date, endDate, time, endTime };
  const conflict = findPlannerScheduleConflict(taskId, schedule);
  if (conflict) {
    showPlannerScheduleConflictPrompt(taskId, schedule, conflict.title, "move");
    return;
  }
  applyPlannerTaskSchedule(taskId, schedule);
}

function moveTaskToBoard(taskId, target) {
  const status = target.closest(".task-kanban-column")?.dataset.taskStatus;
  const priority = target.closest(".task-eisenhower-quadrant")?.dataset.taskPriority;
  if (!status && !priority) return;
  const updatedTasks = moveTaskBetweenBoards(state.tasks, taskId, { status, priority });
  if (updatedTasks === state.tasks) return;
  state.tasks = updatedTasks;
  if (!persist()) { render(); return; }
  render();
}

function moveTaskToDate(taskId, date) {
  const updatedTasks = moveTaskBetweenDays(state.tasks, taskId, date);
  if (updatedTasks === state.tasks) return;
  state.tasks = updatedTasks;
  if (!persist()) { render(); return; }
  render();
}

let plannerResize = null;

function plannerDateAtPoint(x, y) {
  if (plannerView !== "month") {
    const heading = [...document.querySelectorAll(".planner-panel .calendar-day-heading button[data-date]")].find((item) => {
      const rect = item.parentElement.getBoundingClientRect();
      return x >= rect.left && x <= rect.right;
    });
    if (heading) return heading.dataset.date;
  } else {
    const cell = [...document.querySelectorAll(".planner-panel .calendar-month-cell")].find((item) => {
      const rect = item.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    });
    if (cell) return cell.dataset.calendarDate;
  }
  const hit = document.elementFromPoint(x, y)?.closest(".calendar-hour-cell, .calendar-lane-cell, .calendar-month-cell, .calendar-event");
  return hit?.closest(".planner-panel") ? hit.dataset.calendarDate || "" : "";
}

function plannerTimeAtPoint(y) {
  const row = plannerHourRowAtPoint(y);
  if (!row) return "";
  const rect = row.getBoundingClientRect();
  const hour = Number(row.querySelector(".calendar-slot").dataset.time.slice(0, 2));
  const minute = Math.min(45, Math.max(0, Math.round(((y - rect.top) / rect.height * 60) / 15) * 15));
  const minutes = hour * 60 + minute;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function plannerHourRowAtPoint(y) {
  return [...document.querySelectorAll(".planner-panel .calendar-hour-row")].find((item) => {
    const rect = item.getBoundingClientRect();
    return y >= rect.top && y <= rect.bottom;
  });
}

function plannerDropTimeAtPoint(y) {
  const time = plannerTimeAtPoint(y);
  const task = state.tasks.find((item) => item.id === plannerDraggedTaskId);
  if (!time || !task?.time || !task.endTime) return time;
  const originalStart = Number(task.time.slice(0, 2)) * 60 + Number(task.time.slice(3, 5));
  const originalEnd = Number(task.endTime.slice(0, 2)) * 60 + Number(task.endTime.slice(3, 5));
  const duration = originalEnd - originalStart;
  const start = Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  const adjustedStart = Math.min(start, Math.floor((1439 - duration) / 15) * 15);
  return `${String(Math.floor(adjustedStart / 60)).padStart(2, "0")}:${String(adjustedStart % 60).padStart(2, "0")}`;
}

function clearPlannerSnapIndicator() {
  document.querySelectorAll(".planner-snap-indicator").forEach((indicator) => indicator.remove());
}

function showPlannerSnapIndicator(time, date, y) {
  clearPlannerSnapIndicator();
  const row = plannerHourRowAtPoint(y);
  const cell = row && [...row.querySelectorAll(".calendar-hour-cell")].find((item) => item.dataset.calendarDate === date);
  if (!cell || !time) return;

  const minute = Number(time.slice(3, 5));
  const indicator = document.createElement("div");
  indicator.className = "planner-snap-indicator";
  indicator.style.top = `${minute / 60 * cell.clientHeight}px`;
  indicator.dataset.time = time;
  cell.append(indicator);
}

function updatePlannerSnapIndicator(event, target) {
  const date = target.dataset.calendarDate || "";
  const anchorY = event.clientY - plannerDragOffsetY;
  const time = plannerDropTimeAtPoint(anchorY);
  showPlannerSnapIndicator(time, date, anchorY);
}

function resizePlannerTask(taskId, edge, value) {
  const occurrence = parseTaskOccurrenceId(taskId);
  const series = state.tasks.find((item) => item.id === (occurrence?.taskId || taskId));
  const task = occurrence && series?.recurrence ? getTaskOccurrence(series, occurrence.date) : series;
  if (!task || !value) return;
  let updated = { ...task };
  if (edge === "start-date" && value <= taskEndDate(task)) updated.date = value;
  else if (edge === "end-date" && value >= task.date) updated.endDate = value;
  else if (edge === "start-time") {
    if (task.endTime && value >= task.endTime) return;
    updated.time = value;
  } else if (edge === "end-time") {
    if (task.time && value <= task.time) return;
    updated.endTime = value;
  }
  if (updated.date === task.date && updated.endDate === taskEndDate(task)
    && updated.time === task.time && updated.endTime === task.endTime) return;
  const schedule = {
    date: updated.date,
    endDate: updated.endDate,
    time: updated.time,
    endTime: updated.endTime,
  };
  const conflict = findPlannerScheduleConflict(taskId, schedule);
  if (conflict) {
    showPlannerScheduleConflictPrompt(taskId, schedule, conflict.title, "resize");
    return;
  }
  applyPlannerTaskSchedule(taskId, schedule);
}

function showRecurringSchedulePrompt(taskId, occurrenceDate, schedule) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;
  pendingRecurringSchedule = { taskId, occurrenceDate, schedule };
  const modal = document.querySelector("#modal");
  modal.classList.remove("modal-task");
  document.querySelector("#modal-content").innerHTML = `<div class="modal-header"><h2>Alterar tarefa recorrente?</h2><button class="modal-close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div><div class="recurring-edit-prompt"><p>Como deseja aplicar a alteração feita em <strong>${escapeHTML(task.title)}</strong>?</p><div class="modal-actions"><button type="button" class="button button-secondary" data-action="recurring-schedule-scope" data-scope="occurrence">Somente esta ocorrência</button><button type="button" class="button button-primary" data-action="recurring-schedule-scope" data-scope="series">Todas as ocorrências</button></div><button type="button" class="recurring-edit-cancel" data-action="close-modal">Cancelar</button></div>`;
  modal.showModal();
  modal.querySelector('[data-action="recurring-schedule-scope"]')?.focus();
}

function showPlannerScheduleConflictPrompt(taskId, schedule, occupiedTaskTitle, action) {
  const task = getTaskById(taskId);
  if (!task) return;
  pendingPlannerSchedule = { taskId, schedule };
  const startDate = schedule.date
    ? formatDate(schedule.date, { weekday: "long", day: "numeric", month: "long" })
    : "a lista de tarefas sem data";
  const endDate = schedule.endDate && schedule.endDate !== schedule.date
    ? ` até ${formatDate(schedule.endDate, { weekday: "long", day: "numeric", month: "long" })}`
    : "";
  const time = schedule.time
    ? `, das ${schedule.time}${schedule.endTime ? ` às ${schedule.endTime}` : ""}`
    : "";
  const actionLabel = action === "resize" ? "redimensionar" : "mover";
  const confirmLabel = action === "resize" ? "Redimensionar mesmo assim" : "Mover mesmo assim";
  const modal = document.querySelector("#modal");
  modal.classList.remove("modal-task");
  document.querySelector("#modal-content").innerHTML = `<div class="modal-header"><h2>Conflito na agenda</h2><button class="modal-close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div><div class="recurring-edit-prompt"><p>A alteração de <strong>${escapeHTML(task.title)}</strong> vai se sobrepor à tarefa <strong>${escapeHTML(occupiedTaskTitle)}</strong>. Deseja ${actionLabel} para ${escapeHTML(`${startDate}${endDate}${time}`)}?</p><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button type="button" class="button button-primary" data-action="confirm-planner-schedule">${confirmLabel}</button></div></div>`;
  modal.showModal();
  modal.querySelector('[data-action="confirm-planner-schedule"]')?.focus();
}

function confirmPlannerSchedule() {
  const pending = pendingPlannerSchedule;
  pendingPlannerSchedule = null;
  const modal = document.querySelector("#modal");
  if (modal.open) modal.close();
  if (pending) applyPlannerTaskSchedule(pending.taskId, pending.schedule);
}

function applyPlannerTaskSchedule(taskId, schedule) {
  const occurrence = parseTaskOccurrenceId(taskId);
  if (occurrence) {
    const series = state.tasks.find((item) => item.id === occurrence.taskId);
    if (series?.recurrence) {
      showRecurringSchedulePrompt(series.id, occurrence.date, schedule);
      return;
    }
  }
  state.tasks = updateTaskSchedule(state.tasks, taskId, schedule);
  if (!persist()) {
    render();
    return;
  }
  render();
}

function applyRecurringScheduleScope(scope) {
  const pending = pendingRecurringSchedule;
  pendingRecurringSchedule = null;
  if (!pending) return;
  state.tasks = updateRecurringTaskSchedule(
    state.tasks,
    pending.taskId,
    pending.occurrenceDate,
    pending.schedule,
    scope,
  );
  const modal = document.querySelector("#modal");
  if (modal.open) modal.close();
  if (!persist()) {
    render();
    return;
  }
  render();
}

document.addEventListener("pointerdown", (event) => {
  const handle = event.target.closest(".planner-panel .calendar-resize-handle");
  if (!handle) return;
  const card = handle.closest(".calendar-event");
  if (!card) return;
  event.preventDefault();
  event.stopPropagation();
  plannerResize = {
    id: card.dataset.id,
    edge: handle.dataset.resizeEdge,
    date: card.dataset.calendarDate || "",
    pointerId: event.pointerId,
    value: "",
  };
  clearPlannerSnapIndicator();
  card.classList.add("is-resizing");
  handle.setPointerCapture(event.pointerId);
});

document.addEventListener("pointermove", (event) => {
  if (!plannerResize || event.pointerId !== plannerResize.pointerId) return;
  plannerResize.value = plannerResize.edge.endsWith("-date")
    ? plannerDateAtPoint(event.clientX, event.clientY)
    : plannerTimeAtPoint(event.clientY);
  if (plannerResize.edge.endsWith("-time")) {
    showPlannerSnapIndicator(plannerResize.value, plannerResize.date, event.clientY);
  } else {
    clearPlannerSnapIndicator();
  }
});

document.addEventListener("pointerup", (event) => {
  if (!plannerResize || event.pointerId !== plannerResize.pointerId) return;
  const resize = plannerResize;
  plannerResize = null;
  clearPlannerSnapIndicator();
  document.querySelectorAll(".is-resizing").forEach((card) => card.classList.remove("is-resizing"));
  resizePlannerTask(resize.id, resize.edge, resize.value);
});

document.addEventListener("pointercancel", () => {
  plannerResize = null;
  clearPlannerSnapIndicator();
  document.querySelectorAll(".is-resizing").forEach((card) => card.classList.remove("is-resizing"));
});

document.addEventListener("dragstart", (event) => {
  if (event.target.closest(".calendar-resize-handle")) {
    event.preventDefault();
    return;
  }
  const boardCard = event.target.closest(".task-view-card[draggable='true']");
  if (boardCard && event.dataTransfer) {
    draggedTaskId = boardCard.dataset.taskCardId;
    event.dataTransfer.setData("text/plain", draggedTaskId);
    event.dataTransfer.effectAllowed = "move";
    boardCard.classList.add("is-dragging");
    return;
  }
  const taskCard = event.target.closest(".planner-panel .calendar-event[draggable='true']");
  if (!taskCard || !event.dataTransfer) return;
  plannerDragOffsetY = Math.max(0, event.clientY - taskCard.getBoundingClientRect().top);
  plannerDraggedTaskId = taskCard.dataset.id;
  event.dataTransfer.setData("text/plain", taskCard.dataset.id);
  event.dataTransfer.effectAllowed = "move";
  taskCard.classList.add("is-dragging");
});

document.addEventListener("dragover", (event) => {
  const boardTarget = event.target.closest(".task-kanban-column[data-task-status], .task-eisenhower-quadrant[data-task-priority]");
  if (boardTarget && draggedTaskId) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".is-drop-target").forEach((item) => {
      if (item !== boardTarget) item.classList.remove("is-drop-target");
    });
    boardTarget.classList.add("is-drop-target");
    return;
  }
  const dayTarget = event.target.closest(".task-day-column[data-week-date]");
  if (dayTarget && draggedTaskId) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".is-drop-target").forEach((item) => {
      if (item !== dayTarget) item.classList.remove("is-drop-target");
    });
    dayTarget.classList.add("is-drop-target");
    return;
  }
  const target = event.target.closest(".planner-panel .calendar-event, .planner-panel .calendar-hour-cell, .planner-panel .calendar-lane-cell, .planner-panel .calendar-month-cell, .planner-panel .calendar-undated-drop");
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  document.querySelectorAll(".is-drop-target").forEach((item) => {
    if (item !== target && !item.contains(target)) item.classList.remove("is-drop-target");
  });
  target.classList.add("is-drop-target");
  if (target.matches(".calendar-hour-cell, .calendar-event[data-calendar-time]")) {
    updatePlannerSnapIndicator(event, target);
  } else {
    clearPlannerSnapIndicator();
  }
});

document.addEventListener("dragleave", (event) => {
  const target = event.target.closest(".is-drop-target");
  if (target && !target.contains(event.relatedTarget)) target.classList.remove("is-drop-target");
  const indicatorCell = document.querySelector(".planner-snap-indicator")?.parentElement;
  if (indicatorCell && !indicatorCell.contains(event.relatedTarget)) clearPlannerSnapIndicator();
});

document.addEventListener("drop", (event) => {
  const boardTarget = event.target.closest(".task-kanban-column[data-task-status], .task-eisenhower-quadrant[data-task-priority]");
  if (boardTarget && event.dataTransfer) {
    event.preventDefault();
    moveTaskToBoard(event.dataTransfer.getData("text/plain") || draggedTaskId, boardTarget);
    boardTarget.classList.remove("is-drop-target");
    document.querySelectorAll(".is-dragging").forEach((element) => element.classList.remove("is-dragging"));
    draggedTaskId = "";
    return;
  }
  const dayTarget = event.target.closest(".task-day-column[data-week-date]");
  if (dayTarget && event.dataTransfer) {
    event.preventDefault();
    moveTaskToDate(event.dataTransfer.getData("text/plain") || draggedTaskId, dayTarget.dataset.weekDate);
    dayTarget.classList.remove("is-drop-target");
    document.querySelectorAll(".is-dragging").forEach((element) => element.classList.remove("is-dragging"));
    draggedTaskId = "";
    return;
  }
  const target = event.target.closest(".planner-panel .calendar-event, .planner-panel .calendar-hour-cell, .planner-panel .calendar-lane-cell, .planner-panel .calendar-month-cell, .planner-panel .calendar-undated-drop");
  if (!target || !event.dataTransfer) return;
  event.preventDefault();
  movePlannerTask(event.dataTransfer.getData("text/plain"), target, event.clientX, event.clientY);
  document.querySelectorAll(".is-drop-target, .is-dragging").forEach((element) => element.classList.remove("is-drop-target", "is-dragging"));
  clearPlannerSnapIndicator();
});

document.addEventListener("dragend", (event) => {
  event.target.closest(".is-dragging")?.classList.remove("is-dragging");
  draggedTaskId = "";
  document.querySelectorAll(".is-drop-target").forEach((element) => element.classList.remove("is-drop-target"));
  clearPlannerSnapIndicator();
  plannerDraggedTaskId = "";
  plannerDragOffsetY = 0;
});

function getStreak(habit) {
  const days = new Set(habit.days ?? []);
  const cursor = new Date(`${TODAY}T12:00:00`);
  let streak = 0;
  while (days.has(toISODate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderHabits() {
  const done = state.habits.filter((habit) => (habit.days ?? []).includes(TODAY)).length;
  return `
    ${pageHeading("PEQUENAS AÇÕES, GRANDES MUDANÇAS", "Hábitos", "Acompanhe o que você quer cultivar, um dia de cada vez.", emptyAction("Novo hábito", "add-habit"))}
    <section class="welcome-card" style="min-height:145px;margin-bottom:16px"><div class="welcome-content"><p class="eyebrow">CONSTÂNCIA SEM PRESSA</p><h2>${done} de ${state.habits.length} ${state.habits.length === 1 ? "hábito feito" : "hábitos feitos"} hoje</h2><p>Pequeno também é progresso. Marque o que você fez e siga no seu ritmo.</p></div><div class="welcome-illustration" aria-hidden="true"><span>✦</span></div></section>
    ${state.habits.length ? `<section class="panel"><div class="panel-heading"><h2>Seus hábitos</h2></div><div class="habit-list">${state.habits.map((habit) => `<div class="habit-card">${habitRow(habit)}<span class="habit-card-streak">${getStreak(habit) ? `Sequência atual: ${getStreak(habit)} ${getStreak(habit) === 1 ? "dia" : "dias"}` : "O primeiro dia começa hoje"}</span><button class="small-icon-button habit-delete" data-action="delete-habit" data-id="${escapeAttr(habit.id)}" aria-label="Excluir ${escapeAttr(habit.title)}">${icon("trash")}</button></div>`).join("")}</div></section>` : emptyState("spark", "Crie um hábito que faça sentido", "Pode ser beber água, caminhar, ler ou simplesmente fazer uma pausa. Escolha algo possível para você.", emptyAction("Criar meu primeiro hábito", "add-habit"))}`;
}

const FINANCE_CATEGORY_COLORS = ["#8b7cf6", "#48b88a", "#35b8cc", "#f0ac43", "#f27684", "#b16de1", "#618de8", "#8b99aa"];

function financeMonthKey(item) {
  return item.date ? item.date.slice(0, 7) : TODAY.slice(0, 7);
}

function financeMonthLabel(year, month, options = { month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("pt-BR", options).format(new Date(`${year}-${month}-01T12:00:00`));
}

function financeTotals(items) {
  return items.reduce((totals, item) => {
    if (item.type === "income" && (!item.isRecurringOccurrence || item.paid)) totals.income += Number(item.amount || 0);
    else if (item.type === "expense" && item.paid) totals.expense += Number(item.amount || 0);
    return totals;
  }, { income: 0, expense: 0 });
}

function financeTabs() {
  const tabs = [["overview", "Visão geral"], ["transactions", "Movimentações"], ["categories", "Categorias"], ["accounts", "Contas"]];
  return `<nav class="finance-tabs" aria-label="Seções financeiras">${tabs.map(([view, label]) => `<button class="finance-tab ${financeView === view ? "is-active" : ""}" type="button" aria-current="${financeView === view ? "page" : "false"}" data-finance-view="${view}">${label}</button>`).join("")}</nav>`;
}

function financeAccountFilter() {
  const selectedAccountExists = state.accounts.some((account) => account.id === financeAccountId);
  if (!selectedAccountExists) financeAccountId = "all";
  return `<label class="finance-account-filter"><span>Conta</span><select data-finance-account-filter aria-label="Filtrar por conta"><option value="all" ${financeAccountId === "all" ? "selected" : ""}>Todas as contas</option>${sortAlphabetically(state.accounts, (account) => account.name).map((account) => `<option value="${escapeAttr(account.id)}" ${financeAccountId === account.id ? "selected" : ""}>${escapeHTML(account.name)} · ${escapeHTML(account.type)}${account.bank ? ` · ${escapeHTML(account.bank)}` : ""}</option>`).join("")}</select></label>`;
}

function financeTransactionRows(items) {
  return items.map((item) => {
    const canToggleStatus = item.type === "expense" || item.isRecurringOccurrence;
    const status = item.type === "income" ? item.paid ? "Recebido" : "Pendente" : item.paid ? "Pago" : "Pendente";
    const deleteLabel = item.isRecurringOccurrence
      ? `Excluir ocorrência de ${item.title} em ${formatDate(item.date)}`
      : `Excluir ${item.title}`;
    return `<tr><td>${formatDate(item.date)}</td><td>${escapeHTML(item.title)}${item.isRecurringOccurrence ? `<small class="finance-recurring-mark">Recorrente</small>` : ""}${state.accounts.length > 1 ? `<small class="finance-account-mark">${escapeHTML(financeAccountName(item.accountId))}</small>` : ""}</td><td>${escapeHTML(item.category || "Geral")}</td><td class="${item.type === "income" ? "money-positive" : "money-negative"}">${item.type === "income" ? "+" : "−"} ${formatMoney(item.amount)}</td><td>${canToggleStatus ? `<button class="status-pill ${item.paid ? "paid" : ""}" data-action="toggle-paid" data-id="${escapeAttr(item.id)}">${status}</button>` : `<span class="status-pill paid">${status}</span>`}</td><td><button class="small-icon-button finance-transaction-delete" type="button" data-action="delete-finance" data-id="${escapeAttr(item.id)}" aria-label="${escapeAttr(deleteLabel)}">${icon("trash")}</button></td></tr>`;
  }).join("");
}

function financeYearChart() {
  const months = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
  const yearItems = financeTransactionsInRange(`${financeYear}-01-01`, `${financeYear}-12-31`);
  const summaries = months.map((month) => {
    const totals = financeTotals(yearItems.filter((item) => financeMonthKey(item) === `${financeYear}-${month}`));
    return { month, ...totals, balance: totals.income - totals.expense };
  });
  const maxMonthTotal = Math.max(1, ...summaries.map(({ income, expense }) => income + expense));
  let runningBalance = 0;
  const balances = summaries.map(({ balance }) => (runningBalance += balance));
  const minBalance = Math.min(0, ...balances);
  const maxBalance = Math.max(0, ...balances);
  const balanceRange = maxBalance - minBalance || 1;
  const points = balances.map((balance, index) => {
    const x = (index + 0.5) * 50;
    const y = 116 - ((balance - minBalance) / balanceRange) * 100;
    return `${x},${y}`;
  }).join(" ");
  const monthBars = summaries.map(({ month, income, expense }) => {
    const total = income + expense;
    const incomeHeight = total ? Math.max(4, income / maxMonthTotal * 100) : 0;
    const expenseHeight = total ? Math.max(4, expense / maxMonthTotal * 100) : 0;
    const monthLabel = financeMonthLabel(financeYear, month, { month: "short" }).replace(".", "");
    return `<button class="finance-chart-month ${month === financeMonth ? "is-selected" : ""}" type="button" data-finance-month="${month}" aria-label="${monthLabel}: entradas ${formatMoney(income)}, saídas ${formatMoney(expense)}"><span class="finance-chart-bars"><span class="finance-chart-bar is-income" style="height:${incomeHeight}%"></span><span class="finance-chart-bar is-expense" style="height:${expenseHeight}%"></span></span><span class="finance-chart-month-label">${monthLabel}</span></button>`;
  }).join("");
  const selectedBalance = balances[Number(financeMonth) - 1] ?? 0;
  const selectedMonthLabel = financeMonthLabel(financeYear, financeMonth, { month: "long" });
  return `<div class="finance-chart-wrap"><div class="finance-chart" role="group" aria-label="Receitas e despesas mensais em ${financeYear}"><svg class="finance-chart-line" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"></polyline></svg>${monthBars}</div><div class="finance-chart-legend"><span><i class="is-income"></i>Entradas</span><span><i class="is-expense"></i>Saídas</span><span><i class="is-balance"></i>Saldo acumulado em ${escapeHTML(selectedMonthLabel)}: ${formatMoney(selectedBalance)}</span></div></div>`;
}

function financeLifetimeChart() {
  let firstYear = financeYear;
  let lastYear = financeYear;
  const transactions = financeAccountId === "all"
    ? state.transactions
    : state.transactions.filter((item) => item.accountId === financeAccountId);
  transactions.forEach((item) => {
    const year = Number(financeMonthKey(item).slice(0, 4));
    if (!Number.isInteger(year) || year < 1000 || year > 9999) return;
    firstYear = Math.min(firstYear, year);
    lastYear = Math.max(lastYear, year);
    const recurrenceEndYear = Number(item.recurrence?.endDate?.slice(0, 4));
    if (Number.isInteger(recurrenceEndYear)) lastYear = Math.max(lastYear, recurrenceEndYear);
  });
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => String(firstYear + index));
  const yearlyTotals = new Map(years.map((year) => [year, { income: 0, expense: 0 }]));
  const items = financeTransactionsInRange(`${firstYear}-01-01`, `${lastYear}-12-31`);
  items.forEach((item) => {
    const totals = yearlyTotals.get(financeMonthKey(item).slice(0, 4));
    const recognized = item.type === "income" ? (!item.isRecurringOccurrence || item.paid) : item.type === "expense" && item.paid;
    if (totals && recognized) {
      totals[item.type] += Number(item.amount || 0);
    }
  });
  const summaries = years.map((year) => ({ year, ...yearlyTotals.get(year) }));
  const maxYearTotal = Math.max(1, ...summaries.map(({ income, expense }) => income + expense));
  let runningBalance = 0;
  const balances = summaries.map(({ income, expense }) => (runningBalance += income - expense));
  const minBalance = Math.min(0, ...balances);
  const maxBalance = Math.max(0, ...balances);
  const balanceRange = maxBalance - minBalance || 1;
  const points = balances.map((balance, index) => {
    const x = (index + 0.5) * 50;
    const y = 116 - ((balance - minBalance) / balanceRange) * 100;
    return `${x},${y}`;
  }).join(" ");
  const yearBars = summaries.map(({ year, income, expense }, index) => {
    const total = income + expense;
    const incomeHeight = total ? Math.max(4, income / maxYearTotal * 100) : 0;
    const expenseHeight = total ? Math.max(4, expense / maxYearTotal * 100) : 0;
    const balance = balances[index];
    return `<button class="finance-chart-year ${year === String(financeYear) ? "is-selected" : ""}" type="button" data-finance-year-select="${year}" aria-label="${year}: entradas ${formatMoney(income)}, saídas ${formatMoney(expense)}, saldo acumulado ${formatMoney(balance)}"><span class="finance-chart-bars"><span class="finance-chart-bar is-income" style="height:${incomeHeight}%"></span><span class="finance-chart-bar is-expense" style="height:${expenseHeight}%"></span></span><span class="finance-chart-year-label">${year}</span></button>`;
  }).join("");
  const selectedBalance = balances[financeYear - firstYear] ?? 0;
  const chartWidth = Math.max(650, years.length * 50);
  return `<div class="finance-chart-wrap"><div class="finance-chart finance-chart-lifetime" style="min-width:${chartWidth}px;grid-template-columns:repeat(${years.length},minmax(0,1fr))" role="group" aria-label="Receitas, despesas e saldo acumulado por ano"><svg class="finance-chart-line" viewBox="0 0 ${years.length * 50} 120" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"></polyline></svg>${yearBars}</div><div class="finance-chart-legend"><span><i class="is-income"></i>Entradas</span><span><i class="is-expense"></i>Saídas</span><span><i class="is-balance"></i>Saldo acumulado até ${financeYear}: ${formatMoney(selectedBalance)}</span></div></div>`;
}

function financeCategoryChart(items, type, title) {
  const totalsByCategory = new Map();
  items.filter((item) => item.type === type && (item.type === "income" ? (!item.isRecurringOccurrence || item.paid) : item.paid)).forEach((item) => {
    const category = item.category?.trim() || "Geral";
    totalsByCategory.set(category, (totalsByCategory.get(category) || 0) + Number(item.amount || 0));
  });
  const categories = [...totalsByCategory].sort((a, b) => b[1] - a[1]);
  const total = categories.reduce((sum, [, amount]) => sum + amount, 0);
  let angle = 0;
  const gradient = categories.length && total > 0
    ? categories.map(([, amount], index) => {
      const nextAngle = angle + (amount / total) * 360;
      const segment = `${FINANCE_CATEGORY_COLORS[index % FINANCE_CATEGORY_COLORS.length]} ${angle}deg ${nextAngle}deg`;
      angle = nextAngle;
      return segment;
    }).join(", ")
    : "var(--line) 0deg 360deg";
  return `<section class="finance-category-card"><div class="finance-section-heading"><div><h3>${title}</h3><p>${categories.length} ${categories.length === 1 ? "categoria" : "categorias"}</p></div></div><div class="finance-category-content"><div class="finance-donut" style="background:conic-gradient(${gradient})" role="img" aria-label="${title}: ${formatMoney(total)}"><span>${formatMoney(total)}</span></div>${categories.length ? `<ul class="finance-category-list">${categories.map(([category, amount], index) => `<li><i style="--category-color:${FINANCE_CATEGORY_COLORS[index % FINANCE_CATEGORY_COLORS.length]}"></i><span>${escapeHTML(category)}</span><strong>${formatMoney(amount)}</strong><small>${total ? Math.round(amount / total * 100) : 0}%</small></li>`).join("")}</ul>` : `<p class="finance-empty">${type === "expense" ? "Sem despesas pagas neste mês." : "Sem dados de entrada neste mês."}</p>`}</div></section>`;
}

function renderFinanceOverview(monthItems) {
  const totals = financeTotals(monthItems);
  const monthlyExpenses = monthItems.filter((item) => item.type === "expense").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const paidExpenseCount = monthlyExpenses.filter((item) => item.paid).length;
  const monthLabel = financeMonthLabel(financeYear, financeMonth);
  const pending = allFinanceTransactions().filter((item) => item.type === "expense" && !item.paid
    && (!item.isRecurringOccurrence || item.date <= `${TODAY.slice(0, 7)}-${String(new Date(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)), 0, 12).getDate()).padStart(2, "0")}`));
  const pendingAmount = pending.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const hasChartData = financeChartMode === "annual"
    ? financeTransactionsInRange(`${financeYear}-01-01`, `${financeYear}-12-31`).length > 0
    : allFinanceTransactions().length > 0;
  const chart = financeChartMode === "annual" ? financeYearChart() : financeLifetimeChart();
  const chartDescription = financeChartMode === "annual"
    ? "Gráfico anual com receitas, despesas e saldo acumulado mês a mês."
    : "Veja suas receitas, despesas e o saldo acumulado de cada ano desde o início.";
  return `
    <div class="finance-summary">
      <article class="finance-metric"><span class="finance-metric-icon is-balance">${icon("wallet")}</span><div><p class="stat-label">Saldo do mês</p><p class="finance-metric-value ${totals.income >= totals.expense ? "money-positive" : "money-negative"}">${formatMoney(totals.income - totals.expense)}</p><small>${escapeHTML(monthLabel)}</small></div></article>
      <article class="finance-metric"><span class="finance-metric-icon is-income">${icon("trend")}</span><div><p class="stat-label">Entradas</p><p class="finance-metric-value money-positive">${formatMoney(totals.income)}</p><small>${escapeHTML(monthLabel)}</small></div></article>
      <article class="finance-metric"><span class="finance-metric-icon is-expense">${icon("wallet")}</span><div><p class="stat-label">Saídas</p><p class="finance-metric-value money-negative">${formatMoney(totals.expense)}</p><small>${escapeHTML(monthLabel)} · despesas pagas</small></div></article>
      <article class="finance-metric"><span class="finance-metric-icon is-pending">${icon("calendar")}</span><div><p class="stat-label">Em aberto</p><p class="finance-metric-value">${formatMoney(pendingAmount)}</p></div></article>
    </div>
    ${financeTabs()}
    <section class="panel finance-chart-panel"><div class="finance-section-heading"><div><h2>Receitas e despesas</h2><p>${chartDescription}</p></div><div class="finance-chart-controls"><div class="finance-chart-modes" role="group" aria-label="Período do gráfico"><button class="finance-chart-mode ${financeChartMode === "annual" ? "is-active" : ""}" type="button" data-finance-chart-mode="annual" aria-pressed="${financeChartMode === "annual"}">Anual</button><button class="finance-chart-mode ${financeChartMode === "lifetime" ? "is-active" : ""}" type="button" data-finance-chart-mode="lifetime" aria-pressed="${financeChartMode === "lifetime"}">Desde o início</button></div>${financeChartMode === "annual" ? `<div class="finance-year-control"><button class="small-icon-button" type="button" data-action="finance-year" data-step="-1" aria-label="Ano anterior">‹</button><strong>${financeYear}</strong><button class="small-icon-button" type="button" data-action="finance-year" data-step="1" aria-label="Próximo ano">›</button></div>` : ""}</div></div>${hasChartData ? chart : `<div class="finance-chart-empty">${chart}<p>Registre suas movimentações para ver a evolução ao longo do tempo.</p></div>`}</section>
    <div class="finance-category-grid">${financeCategoryChart(monthItems, "income", "De onde vem")}${financeCategoryChart(monthItems, "expense", "Para onde vai")}</div>
    <section class="panel finance-expenses-panel"><div class="finance-section-heading"><div><h2>Despesas do mês</h2><p>${escapeHTML(monthLabel)} · ${monthlyExpenses.length} ${monthlyExpenses.length === 1 ? "movimentação" : "movimentações"} · ${paidExpenseCount} pagas</p></div><strong class="finance-expense-total">${formatMoney(totals.expense)}</strong></div>${monthlyExpenses.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>DATA</th><th>DESCRIÇÃO</th><th>CATEGORIA</th><th>VALOR</th><th>STATUS</th><th></th></tr></thead><tbody>${financeTransactionRows(monthlyExpenses.slice(0, 8))}</tbody></table></div>${monthlyExpenses.length > 8 ? `<button class="finance-more-button" type="button" data-finance-view="transactions">Ver todas as movimentações</button>` : ""}` : `<p class="finance-empty">Nenhuma despesa registrada neste mês.</p>`}</section>`;
}

function renderFinanceAccounts() {
  const accounts = state.accounts.map((account) => {
    const transactionCount = state.transactions.filter((item) => item.accountId === account.id).length;
    return `<article class="finance-account-card"><div class="finance-account-info"><span class="finance-metric-icon">${icon("wallet")}</span><div><h2>${escapeHTML(account.name)}</h2><p>${escapeHTML(account.type)}</p><small>${account.bank ? escapeHTML(account.bank) : "Banco não informado"} · ${transactionCount} ${transactionCount === 1 ? "lançamento" : "lançamentos"}</small></div></div><div class="finance-account-actions"><button class="small-icon-button" type="button" data-action="edit-finance-account" data-id="${escapeAttr(account.id)}" aria-label="Editar ${escapeAttr(account.name)}" title="Editar conta">${icon("edit")}</button><button class="small-icon-button" type="button" data-action="delete-finance-account" data-id="${escapeAttr(account.id)}" aria-label="Excluir ${escapeAttr(account.name)}" title="Excluir conta" ${state.accounts.length <= 1 ? "disabled" : ""}>${icon("trash")}</button></div></article>`;
  }).join("");
  return `${financeTabs()}<section class="panel finance-account-panel"><div class="finance-section-heading"><div><h2>Suas contas</h2><p>Organize lançamentos por banco ou conta.</p></div><button class="button button-primary" type="button" data-action="add-finance-account">${icon("plus")} Nova conta</button></div><div class="finance-account-list">${accounts}</div></section>`;
}

function renderFinances() {
  const monthKey = `${financeYear}-${financeMonth}`;
  const monthItems = financeTransactionsForMonth(monthKey);
  const transactions = allFinanceTransactions().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return `
    ${pageHeading("SEU DINHEIRO, COM MAIS CLAREZA", "Finanças", "Acompanhe suas entradas, despesas e planos em um só lugar.", emptyAction("Nova movimentação", "add-finance"))}
    <div class="finance-page">
      ${financeAccountFilter()}
      ${financeView === "transactions"
        ? `${financeTabs()}<section class="panel finance-expenses-panel"><div class="finance-section-heading"><div><h2>Todas as movimentações</h2><p>Entradas, despesas e pagamentos registrados</p></div><span class="tag">${transactions.length} ${transactions.length === 1 ? "registro" : "registros"}</span></div>${transactions.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>DATA</th><th>DESCRIÇÃO</th><th>CATEGORIA</th><th>VALOR</th><th>STATUS</th><th></th></tr></thead><tbody>${financeTransactionRows(transactions)}</tbody></table></div>` : `<p class="finance-empty">Registre uma entrada ou despesa para iniciar seu histórico.</p>`}</section>`
        : financeView === "categories"
          ? `${financeTabs()}<section class="finance-category-page-heading"><div><h2>Categorias de ${escapeHTML(financeMonthLabel(financeYear, financeMonth))}</h2><p>Veja como suas entradas e despesas se distribuem.</p></div><div class="finance-month-select"><button class="small-icon-button" type="button" data-action="finance-month-shift" data-step="-1" aria-label="Mês anterior">‹</button><button type="button" data-finance-month="${financeMonth}">${escapeHTML(financeMonthLabel(financeYear, financeMonth, { month: "long", year: "numeric" }))}</button><button class="small-icon-button" type="button" data-action="finance-month-shift" data-step="1" aria-label="Próximo mês">›</button></div></section><div class="finance-category-grid finance-category-grid--page">${financeCategoryChart(monthItems, "income", "De onde vem")}${financeCategoryChart(monthItems, "expense", "Para onde vai")}</div>`
          : financeView === "accounts"
            ? renderFinanceAccounts()
          : renderFinanceOverview(monthItems)}
    </div>`;
}

function renderGoals() {
  return `
    ${pageHeading("PLANOS QUE IMPORTAM PARA VOCÊ", "Metas", "Transforme intenções em passos possíveis e acompanhe seu avanço.", emptyAction("Nova meta", "add-goal"))}
    ${state.goals.length ? `<div class="goal-grid">${state.goals.map((goal) => {
      const progress = goal.target > 0 ? Math.min(100, Math.round((Number(goal.current) / Number(goal.target)) * 100)) : 0;
      return `<article class="goal-card"><div class="goal-card-top"><div><h3>${escapeHTML(goal.title)}</h3><p>${goal.deadline ? `Até ${formatDate(goal.deadline, { day: "numeric", month: "long", year: "numeric" })}` : "Sem prazo definido"}</p></div><span class="goal-percent">${progress}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div><div class="goal-numbers"><span>${formatMoney(goal.current)} guardados</span><span>Meta ${formatMoney(goal.target)}</span></div><div class="goal-controls"><button class="button button-secondary" data-action="goal-step" data-id="${escapeAttr(goal.id)}" data-step="-1">− R$ 50</button><button class="button button-secondary" data-action="goal-step" data-id="${escapeAttr(goal.id)}" data-step="1">+ R$ 50</button><button class="small-icon-button" data-action="delete-goal" data-id="${escapeAttr(goal.id)}" aria-label="Excluir meta ${escapeAttr(goal.title)}">${icon("trash")}</button></div></article>`;
    }).join("")}</div>` : emptyState("target", "O que você quer realizar?", "Uma meta pode ser uma viagem, um curso, uma reserva ou qualquer plano que seja seu.", emptyAction("Criar minha primeira meta", "add-goal"))}`;
}

const MOODS = [
  { emoji: "😌", label: "Calmo" },
  { emoji: "🙂", label: "Feliz" },
  { emoji: "😐", label: "Neutro" },
  { emoji: "😔", label: "Triste" },
  { emoji: "😣", label: "Desconfortável" },
];

function renderJournal() {
  const entries = [...state.entries].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const journalPrivacy = "Só você tem acesso a estas palavras na sua conta.";
  return `
    ${pageHeading("UM ESPAÇO SEU", "Diário", "Escreva sem se preocupar com formato ou frequência.", "")}
    <section class="panel journal-composer"><div class="panel-heading"><div><h2>Como você está hoje?</h2><p class="panel-subtitle">${journalPrivacy}</p></div><span>${icon("lock")}</span></div>
      <form data-form="entry"><textarea name="content" id="journal-text" placeholder="Pode começar com uma frase, uma ideia ou um agradecimento..." required maxlength="3000"></textarea><div class="mood-row"><div class="mood-options" aria-label="Como você está se sentindo?">${sortAlphabetically(MOODS, (mood) => mood.label).map(({ emoji, label }) => `<button type="button" class="mood-button ${selectedMood === emoji ? "is-active" : ""}" data-mood="${emoji}" aria-label="Humor: ${label}" title="${label}" aria-pressed="${selectedMood === emoji}">${emoji}</button>`).join("")}</div><button class="button button-primary" type="submit">Guardar registro</button></div></form>
    </section>
    <section class="panel"><div class="panel-heading"><div><h2>Suas anotações</h2><p class="panel-subtitle">${entries.length} ${entries.length === 1 ? "registro" : "registros"}</p></div></div>${entries.length ? `<div class="entry-list">${entries.map((entry) => `<article class="entry-card"><div class="entry-top"><span><span class="entry-mood">${escapeHTML(entry.mood || "🙂")}</span>${formatDate(entry.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><span><button class="small-icon-button" data-action="edit-entry" data-id="${escapeAttr(entry.id)}" aria-label="Editar anotação">${icon("edit")}</button><button class="small-icon-button" data-action="delete-entry" data-id="${escapeAttr(entry.id)}" aria-label="Excluir anotação">${icon("trash")}</button></span></div><p class="entry-content">${escapeHTML(entry.content)}</p></article>`).join("")}</div>` : `<p class="empty-inline">Seus registros aparecerão aqui quando você escrever.</p>`}</section>`;
}

function renderFinanceCategorySettings(type, label) {
  const defaults = new Set(DEFAULT_FINANCE_CATEGORIES[type].map((category) => category.toLocaleLowerCase("pt-BR")));
  const categories = financeCategoryNames(type);
  return `<section class="finance-category-settings-group"><div class="finance-category-settings-heading"><h3>${label}</h3><button class="button button-secondary" type="button" data-action="add-finance-category" data-type="${type}">${icon("plus")} Nova categoria</button></div><ul class="finance-settings-category-list">${categories.map((category) => {
    const isDefault = defaults.has(category.toLocaleLowerCase("pt-BR"));
    const inUse = state.transactions.some((item) => item.type === type && item.category?.toLocaleLowerCase("pt-BR") === category.toLocaleLowerCase("pt-BR"));
    return `<li><span>${escapeHTML(category)}</span>${isDefault ? `<small class="finance-category-origin">Sugestão</small>` : `<small class="finance-category-origin is-custom">Personalizada</small><button class="small-icon-button finance-category-remove" type="button" data-action="delete-finance-category" data-type="${type}" data-category="${escapeAttr(category)}" aria-label="Excluir categoria ${escapeAttr(category)}" title="${inUse ? "Categoria usada em movimentações" : "Excluir categoria"}" ${inUse ? "disabled" : ""}>${icon("trash")}</button>`}</li>`;
  }).join("")}</ul></section>`;
}

function renderSettings() {
  const syncStatus = stateRepository.getSyncStatus();
  return `
    ${pageHeading("VOCÊ NO CONTROLE", "Dados e ajustes", "Gerencie os dados, categorias e preferências da sua conta.", "")}
    <div class="settings-grid">
      <section class="settings-card"><h2>Sincronização</h2><div class="storage-indicator" data-sync-status="${syncStatus}" role="status" aria-live="polite"><span aria-hidden="true"></span><span data-sync-message>${SYNC_STATUS_MESSAGES[syncStatus]}</span></div></section>
      <section class="settings-card"><h2>Cópia de segurança</h2><p>Baixe seus dados ou restaure uma cópia neste espaço. Restaurar substitui os dados atuais da sua conta.</p><div class="settings-actions"><button class="button button-primary" data-action="export">${icon("download")} Baixar cópia de segurança</button><button class="button button-secondary" data-action="import">${icon("upload")} Restaurar cópia</button></div></section>
      <section class="settings-card finance-category-settings"><h2>Categorias financeiras</h2><p>Escolha uma sugestão ao registrar movimentações ou crie categorias personalizadas para entradas e despesas.</p><div class="finance-category-settings-grid">${renderFinanceCategorySettings("income", "Categorias de entrada")}${renderFinanceCategorySettings("expense", "Categorias de despesa")}</div></section>
      <section class="settings-card"><h2>Preferências de aparência</h2><p>Escolha uma aparência confortável para o seu dia a dia. A preferência fica salva na sua conta.</p><div class="settings-actions"><button class="button button-secondary" data-action="theme">${icon(state.theme === "dark" ? "sun" : "moon")} Usar tema ${state.theme === "dark" ? "claro" : "escuro"}</button></div></section>
      <section class="settings-card"><h2>Recomeçar do zero</h2><p>Isso remove todos os registros e configurações salvos na sua conta. Esta ação não pode ser desfeita.</p><div class="settings-actions"><button class="button button-danger" data-action="reset">Apagar todos os meus dados</button></div></section>
    </div>`;
}

function taskFields(task = null, defaults = {}) {
  const startDate = task ? task.date || "" : defaults.date ?? TODAY;
  const recurrence = normalizeRecurrence(task?.recurrence, task?.date);
  const endDate = task
    ? recurrence ? task.endDate || "" : taskEndDate(task)
    : defaults.endDate || startDate;
  const weekdays = recurrence?.weekdays || [];
  const weekdayOptions = sortAlphabetically([[1, "Seg"], [2, "Ter"], [3, "Qua"], [4, "Qui"], [5, "Sex"], [6, "Sáb"], [7, "Dom"]], ([, label]) => label);
  const taskFrequencies = sortAlphabetically([
    ["daily", "Diariamente"],
    ["monthly", "Mensalmente"],
    ["weekly", "Semanalmente"],
  ], ([, label]) => label);
  return `
    <div class="task-primary-fields">
      <input id="task-title" name="title" maxlength="120" required autofocus value="${escapeAttr(task?.title || "")}" placeholder="Nome da tarefa" aria-label="Nome da tarefa">
      <textarea id="task-description" name="description" maxlength="500" placeholder="Descrição (opcional)" aria-label="Descrição">${escapeHTML(task?.description || "")}</textarea>
    </div>
    <section class="task-recurrence">
      <div class="task-recurrence-heading"><span class="task-detail-icon">${icon("calendar")}</span><span class="task-detail-label">Repetir</span><button class="task-recurrence-switch" type="button" role="switch" aria-checked="${Boolean(recurrence)}" aria-label="Repetir tarefa" data-action="toggle-recurrence"><span></span></button><input type="hidden" name="recurrenceEnabled" value="${recurrence ? "true" : ""}"></div>
      <div class="task-recurrence-options" ${recurrence ? "" : "hidden"}>
        <label class="task-recurrence-field"><span>Frequência</span><select name="recurrenceFrequency" ${recurrence ? "" : "disabled"}>${taskFrequencies.map(([value, label]) => `<option value="${value}" ${recurrence?.frequency === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>
        <fieldset class="task-weekday-options" ${recurrence?.frequency === "weekly" ? "" : "hidden"} ${recurrence ? "" : "disabled"}><legend>Repetir nos dias</legend><div>${weekdayOptions.map(([day, label]) => `<button class="task-weekday-button" type="button" data-recurrence-day="${day}" aria-pressed="${weekdays.includes(day)}" ${recurrence?.frequency === "weekly" ? "" : "disabled"}>${label}</button>`).join("")}</div></fieldset>
        <p class="task-recurrence-hint">A repetição termina na data de fim em Data. Sem data de fim, continua indefinidamente.</p>
      </div>
    </section>
    <section class="task-detail-group" aria-label="Data e horário">
      <div class="task-detail-row task-date-row"><span class="task-detail-icon">${icon("calendar")}</span><span class="task-detail-label">Data</span><div class="task-detail-values"><label><span class="visually-hidden">Data de início</span><input id="task-date" name="date" type="date" value="${escapeAttr(startDate)}"></label><span class="task-date-separator">até</span><label><span class="visually-hidden">Data de fim</span><input id="task-end-date" name="endDate" type="date" value="${escapeAttr(endDate)}"></label></div></div>
      <div class="task-detail-row"><span class="task-detail-icon">${icon("calendar")}</span><span class="task-detail-label">Horário</span><div class="task-detail-values task-time-values"><div class="task-time-input"><span class="visually-hidden">Horário de início</span><input id="task-time-hour" class="task-time-part" data-time-part="hour" data-time-field="time" type="text" inputmode="numeric" maxlength="2" placeholder="HH" aria-label="Hora de início"><span aria-hidden="true">:</span><input id="task-time-minute" class="task-time-part" data-time-part="minute" data-time-field="time" type="text" inputmode="numeric" maxlength="2" placeholder="MM" aria-label="Minutos de início"><input id="task-time" name="time" type="hidden" value="${escapeAttr(task ? task.time || "" : defaults.time || "")}"></div><span class="task-time-separator">–</span><div class="task-time-input"><span class="visually-hidden">Horário de fim</span><input id="task-end-time-hour" class="task-time-part" data-time-part="hour" data-time-field="endTime" type="text" inputmode="numeric" maxlength="2" placeholder="HH" aria-label="Hora de fim"><span aria-hidden="true">:</span><input id="task-end-time-minute" class="task-time-part" data-time-part="minute" data-time-field="endTime" type="text" inputmode="numeric" maxlength="2" placeholder="MM" aria-label="Minutos de fim"><input id="task-end-time" name="endTime" type="hidden" value="${escapeAttr(task?.endTime || "")}"></div></div></div>
    </section>
    <div class="task-detail-row task-select-row"><span class="task-detail-icon">${icon("circle")}</span><label class="task-detail-label" for="task-area">Área</label><select id="task-area" name="area">${sortAlphabetically(AREAS).map((area) => `<option ${normalizeTaskArea(task?.area) === area ? "selected" : ""}>${area}</option>`).join("")}</select></div>
    <div class="task-detail-row task-select-row"><span class="task-detail-icon">${icon("flag")}</span><label class="task-detail-label" for="task-priority">Prioridade</label><select id="task-priority" name="priority">${sortAlphabetically(PRIORITIES).map((item) => `<option ${normalizeTaskPriority(task?.priority) === item ? "selected" : ""}>${item}</option>`).join("")}</select></div>
    <p class="task-form-hint">Sem horário, a tarefa fica como atividade do dia todo.</p>
    <div class="modal-actions task-modal-actions">${task ? `<button type="button" class="task-delete-button" data-action="delete-task" data-id="${escapeAttr(task.id)}" aria-label="Excluir tarefa">${icon("trash")}</button>` : `<span></span>`}<div><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar</button></div></div>
    <input type="hidden" name="id" value="${escapeAttr(task?.id || "")}">
    <input type="hidden" name="endTimeAutoSuggested" value="${task?.endTimeAutoSuggested ? "true" : ""}">`;
}

function showModal(title, formType, formFields, id = "") {
  const modal = document.querySelector("#modal");
  document.querySelector("#modal-content").innerHTML = `<div class="modal-header"><h2>${title}</h2><button class="modal-close" type="button" data-action="close-modal" aria-label="Fechar">×</button></div><form class="modal-form ${formType === "task" ? "task-form" : ""} ${formType === "appointment" ? "appointment-form" : ""}" data-form="${formType}" ${id ? `data-id="${escapeAttr(id)}"` : ""}>${formFields}</form>`;
  const taskForm = modal.querySelector('[data-form="task"]');
  const appointmentForm = modal.querySelector('[data-form="appointment"]');
  const financeForm = modal.querySelector('[data-form="finance"]');
  const titleInputs = modal.querySelectorAll('[name="title"], [data-form="finance-account"] [name="name"]');
  modal.classList.toggle("modal-task", Boolean(taskForm));
  titleInputs.forEach((titleInput) => {
    titleInput.addEventListener("blur", () => {
      titleInput.value = capitalizeTaskTitle(titleInput.value);
    });
  });
  const accountTypeSelect = modal.querySelector('[data-form="finance-account"] [name="type"]');
  if (accountTypeSelect) {
    const customTypeField = modal.querySelector("[data-account-custom-type-field]");
    const customTypeInput = modal.querySelector('[data-form="finance-account"] [name="customType"]');
    const updateAccountTypeField = () => {
      const customTypeSelected = accountTypeSelect.value === "custom";
      customTypeField.hidden = !customTypeSelected;
      customTypeInput.disabled = !customTypeSelected;
      customTypeInput.required = customTypeSelected;
    };
    accountTypeSelect.addEventListener("change", updateAccountTypeField);
    updateAccountTypeField();
  }
  if (taskForm) {
    const startDateInput = taskForm.querySelector('[name="date"]');
    const endDateInput = taskForm.querySelector('[name="endDate"]');
    const startInput = taskForm.querySelector('[name="time"]');
    const endInput = taskForm.querySelector('[name="endTime"]');
    const recurrenceEnabled = taskForm.querySelector('[name="recurrenceEnabled"]');
    const recurrenceOptions = taskForm.querySelector(".task-recurrence-options");
    const recurrenceSwitch = taskForm.querySelector(".task-recurrence-switch");
    const recurrenceFrequency = taskForm.querySelector('[name="recurrenceFrequency"]');
    const weekdayOptions = taskForm.querySelector(".task-weekday-options");
    const weekdayButtons = [...taskForm.querySelectorAll("[data-recurrence-day]")];
    const timeParts = [...taskForm.querySelectorAll(".task-time-part")];
    const descriptionInput = taskForm.querySelector('[name="description"]');
    const endTimeAutoSuggestedInput = taskForm.querySelector('[name="endTimeAutoSuggested"]');
    const syncTimeField = (fieldName) => {
      const parts = timeParts.filter((part) => part.dataset.timeField === fieldName);
      const hour = parts.find((part) => part.dataset.timePart === "hour");
      const minute = parts.find((part) => part.dataset.timePart === "minute");
      const hidden = taskForm.elements.namedItem(fieldName);
      const stored = hidden.value;
      if (stored) {
        hour.value = stored.slice(0, 2);
        minute.value = stored.slice(3, 5);
      }
      const update = () => {
        hour.value = hour.value.replace(/\D/g, "").slice(0, 2);
        minute.value = minute.value.replace(/\D/g, "").slice(0, 2);
        const complete = hour.value.length === 2 && minute.value.length === 2;
        hidden.value = complete ? `${hour.value}:${minute.value}` : "";
        validateRange();
      };
      parts.forEach((part) => part.addEventListener("input", update));
      parts.forEach((part) => part.addEventListener("blur", update));
      return { hour, minute };
    };
    const startParts = syncTimeField("time");
    const endParts = syncTimeField("endTime");
    const autoSizeDescription = () => {
      descriptionInput.style.height = "auto";
      descriptionInput.style.height = `${descriptionInput.scrollHeight}px`;
    };
    const validateRange = () => {
      if (!startDateInput.value) endDateInput.value = "";
      endDateInput.min = startDateInput.value;
      endDateInput.setCustomValidity(!endDateInput.value ? "" : !startDateInput.value
        ? "Informe a data de início antes da data de fim."
        : endDateInput.value < startDateInput.value ? "A data de fim precisa ser igual ou posterior à data de início." : "");
      startDateInput.setCustomValidity(recurrenceEnabled.value === "true" && !startDateInput.value
        ? "Informe a data de início para configurar a recorrência." : "");
      recurrenceFrequency.setCustomValidity(recurrenceEnabled.value === "true" && recurrenceFrequency.value === "weekly"
        && !weekdayButtons.some((button) => button.getAttribute("aria-pressed") === "true")
        ? "Selecione ao menos um dia da semana." : "");
      const validTime = (input, parts) => {
        const hasValue = Boolean(parts.hour.value || parts.minute.value);
        const complete = input.value && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.value);
        const endsBeforeStart = input.value <= startInput.value && recurrenceEnabled.value !== "true"
          && (!startDateInput.value || !endDateInput.value || endDateInput.value <= startDateInput.value);
        const message = hasValue && !complete ? "Informe uma hora entre 00 e 23 e minutos entre 00 e 59."
          : input === endInput && complete && !startInput.value ? "Informe o horário de início antes do horário de fim."
            : input === endInput && complete && endsBeforeStart ? "O horário de fim precisa ser depois do horário de início." : "";
        parts.hour.setCustomValidity(message);
        parts.minute.setCustomValidity(message);
        return !message;
      };
      validTime(startInput, startParts);
      validTime(endInput, endParts);
      if (endInput.value && !startInput.value && !endParts.hour.validationMessage) {
        endParts.hour.setCustomValidity("Informe o horário de início antes do horário de fim.");
        endParts.minute.setCustomValidity("Informe o horário de início antes do horário de fim.");
      }
    };
    let suggestedEndTime = endTimeAutoSuggestedInput.value === "true" ? endInput.value : "";
    let suggestedEndDate = "";
    let endDateWasSuggested = false;
    const updateSuggestedEndTime = () => {
      if (!startInput.value) {
        if (suggestedEndTime && endInput.value === suggestedEndTime) {
          endInput.value = "";
          endParts.hour.value = "";
          endParts.minute.value = "";
          if (endDateWasSuggested && endDateInput.value === suggestedEndDate) {
            endDateInput.value = startDateInput.value;
          }
          suggestedEndTime = "";
          endTimeAutoSuggestedInput.value = "";
          suggestedEndDate = "";
          endDateWasSuggested = false;
        }
        validateRange();
        return;
      }
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startInput.value)
        || (endInput.value && endInput.value !== suggestedEndTime)) return;

      const nextEndTime = suggestTaskEndTime(startInput.value);
      const wrapsToNextDay = nextEndTime <= startInput.value;
      const canUpdateEndDate = recurrenceEnabled.value !== "true" && (endDateInput.value === startDateInput.value
        || (endDateWasSuggested && endDateInput.value === suggestedEndDate)
        || (!endDateInput.value && endTimeAutoSuggestedInput.value === "true"));

      endInput.value = nextEndTime;
      endParts.hour.value = nextEndTime.slice(0, 2);
      endParts.minute.value = nextEndTime.slice(3, 5);
      suggestedEndTime = nextEndTime;
      endTimeAutoSuggestedInput.value = "true";
      if (startDateInput.value && canUpdateEndDate) {
        endDateInput.value = wrapsToNextDay ? addDays(startDateInput.value, 1) : startDateInput.value;
        endDateWasSuggested = wrapsToNextDay;
        suggestedEndDate = endDateInput.value;
      }
      validateRange();
    };
    startParts.hour.addEventListener("input", updateSuggestedEndTime);
    startParts.minute.addEventListener("input", updateSuggestedEndTime);
    startParts.hour.addEventListener("blur", updateSuggestedEndTime);
    startParts.minute.addEventListener("blur", updateSuggestedEndTime);
    const preserveManualEndTime = () => {
      if (endInput.value !== suggestedEndTime) {
        if (endDateWasSuggested && endDateInput.value === suggestedEndDate) {
          endDateInput.value = startDateInput.value;
        }
        suggestedEndTime = "";
        endTimeAutoSuggestedInput.value = "";
        suggestedEndDate = "";
        endDateWasSuggested = false;
        validateRange();
      }
    };
    endParts.hour.addEventListener("input", preserveManualEndTime);
    endParts.minute.addEventListener("input", preserveManualEndTime);
    endParts.hour.addEventListener("blur", preserveManualEndTime);
    endParts.minute.addEventListener("blur", preserveManualEndTime);
    startDateInput.addEventListener("input", () => {
      if (suggestedEndTime && endInput.value === suggestedEndTime) updateSuggestedEndTime();
    });
    endDateInput.addEventListener("input", () => {
      endDateWasSuggested = false;
      suggestedEndDate = "";
    });
    const updateRecurrenceFields = (enabled) => {
      recurrenceEnabled.value = enabled ? "true" : "";
      recurrenceSwitch.setAttribute("aria-checked", String(enabled));
      recurrenceOptions.hidden = !enabled;
      recurrenceFrequency.disabled = !enabled;
      startDateInput.required = enabled;
      const weekly = enabled && recurrenceFrequency.value === "weekly";
      weekdayOptions.hidden = !weekly;
      weekdayOptions.disabled = !weekly;
      weekdayButtons.forEach((button) => { button.disabled = !weekly; });
      validateRange();
    };
    recurrenceSwitch.addEventListener("click", () => {
      const enabled = recurrenceEnabled.value !== "true";
      if (enabled && endDateWasSuggested && endDateInput.value === suggestedEndDate) {
        endDateInput.value = "";
        endDateWasSuggested = false;
        suggestedEndDate = "";
      } else if (!enabled && suggestedEndTime && endInput.value === suggestedEndTime
        && startDateInput.value && !endDateInput.value) {
        endDateInput.value = startDateInput.value;
      }
      if (enabled && endDateInput.value === startDateInput.value) endDateInput.value = "";
      updateRecurrenceFields(enabled);
      updateSuggestedEndTime();
    });
    recurrenceFrequency.addEventListener("change", () => updateRecurrenceFields(recurrenceEnabled.value === "true"));
    weekdayButtons.forEach((button) => button.addEventListener("click", () => {
      const selected = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(selected));
      validateRange();
    }));
    startDateInput.addEventListener("input", validateRange);
    endDateInput.addEventListener("input", validateRange);
    descriptionInput.addEventListener("input", autoSizeDescription);
    updateRecurrenceFields(recurrenceEnabled.value === "true");
    updateSuggestedEndTime();
    autoSizeDescription();
  } else if (appointmentForm) {
    const startTimeInput = appointmentForm.querySelector('[name="time"]');
    const endTimeInput = appointmentForm.querySelector('[name="endTime"]');
    const validateAppointmentTimes = () => {
      const missingStart = Boolean(endTimeInput.value && !startTimeInput.value);
      const invalidEnd = Boolean(endTimeInput.value && startTimeInput.value && endTimeInput.value <= startTimeInput.value);
      startTimeInput.setCustomValidity(missingStart ? "Informe o início para definir o horário de término." : "");
      endTimeInput.setCustomValidity(invalidEnd ? "O término precisa ser depois do horário de início." : "");
    };
    startTimeInput.addEventListener("input", validateAppointmentTimes);
    endTimeInput.addEventListener("input", validateAppointmentTimes);
    validateAppointmentTimes();
  } else if (financeForm) {
    const typeSelect = financeForm.querySelector('[name="type"]');
    const categorySelect = financeForm.querySelector('[name="category"]');
    const dateInput = financeForm.querySelector('[name="date"]');
    const recurrenceSwitch = financeForm.querySelector(".finance-recurrence .task-recurrence-switch");
    const recurrenceEnabled = financeForm.querySelector('[name="recurrenceEnabled"]');
    const recurrenceOptions = financeForm.querySelector("[data-finance-recurrence-options]");
    const recurrenceFrequency = financeForm.querySelector('[name="recurrenceFrequency"]');
    const weekdayOptions = financeForm.querySelector("[data-finance-weekdays]");
    const weekdayButtons = [...financeForm.querySelectorAll("[data-finance-recurrence-day]")];
    const biweeklyHint = financeForm.querySelector("[data-finance-biweekly-hint]");
    const monthlyFields = financeForm.querySelector("[data-finance-monthly-fields]");
    const monthlyHint = financeForm.querySelector("[data-finance-monthly-hint]");
    const yearlyFields = financeForm.querySelector("[data-finance-yearly-fields]");
    const monthlyDay = financeForm.querySelector('[name="recurrenceDayOfMonth"]');
    const yearlyMonth = financeForm.querySelector('[name="recurrenceMonth"]');
    const yearlyDay = financeForm.querySelector('[name="recurrenceYearlyDay"]');
    const recurrenceEndDate = financeForm.querySelector('[name="recurrenceEndDate"]');
    let weekdaysCustomized = false;
    let monthlyDayCustomized = false;
    let yearlyDateCustomized = false;
    const updateRecurrenceDefaults = () => {
      if (!dateInput.value) return;
      const day = Number(dateInput.value.slice(8, 10));
      const month = Number(dateInput.value.slice(5, 7));
      if (!weekdaysCustomized) {
        const defaultWeekday = weekdayForFinanceDate(dateInput.value);
        weekdayButtons.forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.financeRecurrenceDay) === defaultWeekday)));
      }
      if (!monthlyDayCustomized) monthlyDay.value = String(day);
      if (!yearlyDateCustomized) {
        yearlyMonth.value = String(month);
        yearlyDay.value = String(day);
      }
    };
    const updateRecurrenceFields = () => {
      const enabled = recurrenceEnabled.value === "true";
      const frequency = recurrenceFrequency.value;
      const weekly = enabled && frequency === "weekly";
      const biweekly = enabled && frequency === "biweekly";
      const monthly = enabled && frequency === "monthly";
      const yearly = enabled && frequency === "yearly";
      recurrenceSwitch.setAttribute("aria-checked", String(enabled));
      recurrenceOptions.hidden = !enabled;
      recurrenceFrequency.disabled = !enabled;
      weekdayOptions.hidden = !weekly;
      weekdayOptions.disabled = !weekly;
      weekdayButtons.forEach((button) => { button.disabled = !weekly; });
      biweeklyHint.hidden = !biweekly;
      monthlyFields.hidden = !monthly;
      monthlyDay.disabled = !monthly;
      monthlyDay.required = monthly;
      yearlyFields.hidden = !yearly;
      yearlyMonth.disabled = !yearly;
      yearlyMonth.required = yearly;
      yearlyDay.disabled = !yearly;
      yearlyDay.required = yearly;
      monthlyHint.hidden = !monthly && !yearly;
      recurrenceEndDate.disabled = !enabled;
      recurrenceEndDate.min = dateInput.value;
      dateInput.required = enabled;
      recurrenceFrequency.setCustomValidity(weekly && !weekdayButtons.some((button) => button.getAttribute("aria-pressed") === "true")
        ? "Selecione ao menos um dia da semana." : "");
      dateInput.setCustomValidity(enabled && !dateInput.value ? "Informe a data inicial da recorrência." : "");
      recurrenceEndDate.setCustomValidity(recurrenceEndDate.value && recurrenceEndDate.value < dateInput.value
        ? "A data final precisa ser igual ou posterior à data inicial." : "");
    };
    const updateFinanceCategories = () => {
      categorySelect.setCustomValidity("");
      const selectedCategory = categorySelect.value;
      categorySelect.innerHTML = `<option value="">Selecione uma categoria</option>${financeCategoryNames(typeSelect.value)
        .map((category) => `<option value="${escapeAttr(category)}">${escapeHTML(category)}</option>`).join("")}`;
      if (financeCategoryNames(typeSelect.value).includes(selectedCategory)) categorySelect.value = selectedCategory;
    };
    typeSelect.addEventListener("change", updateFinanceCategories);
    categorySelect.addEventListener("change", () => categorySelect.setCustomValidity(""));
    recurrenceSwitch.addEventListener("click", () => {
      recurrenceEnabled.value = recurrenceEnabled.value === "true" ? "" : "true";
      updateRecurrenceFields();
    });
    recurrenceFrequency.addEventListener("change", updateRecurrenceFields);
    weekdayButtons.forEach((button) => button.addEventListener("click", () => {
      weekdaysCustomized = true;
      button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
      updateRecurrenceFields();
    }));
    monthlyDay.addEventListener("change", () => { monthlyDayCustomized = true; });
    yearlyMonth.addEventListener("change", () => { yearlyDateCustomized = true; });
    yearlyDay.addEventListener("change", () => { yearlyDateCustomized = true; });
    dateInput.addEventListener("input", () => {
      updateRecurrenceDefaults();
      updateRecurrenceFields();
    });
    recurrenceEndDate.addEventListener("input", updateRecurrenceFields);
    updateRecurrenceDefaults();
    updateRecurrenceFields();
    updateFinanceCategories();
  }
  modal.showModal();
  window.setTimeout(() => modal.querySelector("input:not([type=hidden]), textarea")?.focus(), 0);
}

function showConfirmModal({ title, message, confirmLabel, action, id = "", type = "", category = "", destructive = true }) {
  const modal = document.querySelector("#confirm-modal");
  const confirmButtonClass = destructive ? "button-danger" : "button-primary";
  modal.innerHTML = `<div class="modal-header"><h2 id="confirm-modal-title">${escapeHTML(title)}</h2><button class="modal-close" type="button" data-action="close-confirm-modal" aria-label="Fechar">×</button></div><div class="modal-form modal-confirmation-content"><p>${escapeHTML(message)}</p><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-confirm-modal">Cancelar</button><button type="button" class="button ${confirmButtonClass}" data-action="${escapeAttr(action)}" data-id="${escapeAttr(id)}" data-type="${escapeAttr(type)}" data-category="${escapeAttr(category)}">${escapeHTML(confirmLabel)}</button></div></div>`;
  modal.showModal();
  window.setTimeout(() => modal.querySelector('[data-action="close-confirm-modal"]')?.focus(), 0);
}

function showDeleteFinanceAccountPrompt(account) {
  const targets = sortAlphabetically(state.accounts.filter((item) => item.id !== account.id), (item) => item.name);
  if (!targets.length) {
    notify("Crie outra conta antes de excluir esta conta.");
    return;
  }
  const transactionCount = state.transactions.filter((item) => item.accountId === account.id).length;
  const modal = document.querySelector("#confirm-modal");
  modal.innerHTML = `<div class="modal-header"><h2 id="confirm-modal-title">Excluir conta?</h2><button class="modal-close" type="button" data-action="close-confirm-modal" aria-label="Fechar">×</button></div><div class="modal-form modal-confirmation-content"><p>Os ${transactionCount} lançamentos de <strong>${escapeHTML(account.name)}</strong> serão transferidos para a conta escolhida.</p><label class="form-field"><span>Transferir lançamentos para</span><select id="finance-account-transfer" required>${targets.map((target) => `<option value="${escapeAttr(target.id)}">${escapeHTML(target.name)} · ${escapeHTML(target.type)}${target.bank ? ` · ${escapeHTML(target.bank)}` : ""}</option>`).join("")}</select></label><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-confirm-modal">Cancelar</button><button type="button" class="button button-danger" data-action="confirm-delete-finance-account" data-id="${escapeAttr(account.id)}">Excluir conta</button></div></div>`;
  modal.showModal();
  window.setTimeout(() => modal.querySelector("#finance-account-transfer")?.focus(), 0);
}

function closeConfirmModal() {
  const modal = document.querySelector("#confirm-modal");
  if (modal.open) modal.close();
}

function openTaskModal(id = "", defaults = {}) {
  const task = getTaskById(id);
  showModal(task ? "Editar tarefa" : "Nova tarefa", "task", taskFields(task, defaults));
}

function appointmentFields(appointment = null, defaults = {}) {
  const monthDate = plannerDate.slice(0, 7) === TODAY.slice(0, 7) ? TODAY : `${plannerDate.slice(0, 7)}-01`;
  const date = appointment?.date || defaults.date || (plannerView === "month" ? monthDate : plannerDate) || TODAY;
  return `<div class="appointment-kind-label"><span class="appointment-kind-icon">${icon("calendar")}</span><div><strong>Compromisso</strong><small>Um evento para você comparecer. Ele aparece somente no calendário.</small></div></div>
    <div class="form-field"><label for="appointment-title">Nome do compromisso</label><input id="appointment-title" name="title" maxlength="120" required autofocus value="${escapeAttr(appointment?.title || "")}" placeholder="Ex.: Consulta médica"></div>
    <div class="form-field"><label for="appointment-description">Descrição (opcional)</label><textarea id="appointment-description" name="description" maxlength="500" rows="3" placeholder="Local, informações ou observações">${escapeHTML(appointment?.description || "")}</textarea></div>
    <div class="form-grid"><div class="form-field"><label for="appointment-date">Data</label><input id="appointment-date" name="date" type="date" required value="${escapeAttr(date)}"></div><div class="form-field"><label for="appointment-time">Horário de início (opcional)</label><input id="appointment-time" name="time" type="time" value="${escapeAttr(appointment?.time || defaults.time || "")}"></div></div>
    <div class="form-field"><label for="appointment-end-time">Horário de término (opcional)</label><input id="appointment-end-time" name="endTime" type="time" value="${escapeAttr(appointment?.endTime || "")}"><span class="form-hint">Se informar o término, informe também o início. Para eventos sem horário, deixe ambos em branco.</span></div>
    <input type="hidden" name="id" value="${escapeAttr(appointment?.id || "")}">
    <div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button>${appointment ? `<button type="button" class="button button-danger" data-action="delete-appointment" data-id="${escapeAttr(appointment.id)}">Excluir</button>` : ""}<button class="button button-primary" type="submit">${appointment ? "Salvar alterações" : "Criar compromisso"}</button></div>`;
}

function openAppointmentModal(id = "", defaults = {}) {
  const appointment = state.appointments.find((item) => item.id === id);
  if (id && !appointment) return;
  showModal(appointment ? "Editar compromisso" : "Novo compromisso", "appointment", appointmentFields(appointment, defaults), id);
}

function financeCategoryOptions(type) {
  return `<option value="">Selecione uma categoria</option>${financeCategoryNames(type)
    .map((category) => `<option value="${escapeAttr(category)}">${escapeHTML(category)}</option>`).join("")}`;
}

function financeRecurrenceFields() {
  const weekdays = sortAlphabetically([[1, "Seg"], [2, "Ter"], [3, "Qua"], [4, "Qui"], [5, "Sex"], [6, "Sáb"], [7, "Dom"]], ([, label]) => label);
  const months = sortAlphabetically(Array.from({ length: 12 }, (_, index) => {
    const month = String(index + 1).padStart(2, "0");
    const label = financeMonthLabel("2000", month, { month: "long" });
    return { value: index + 1, label };
  }), (month) => month.label).map(({ value, label }) => `<option value="${value}" ${Number(TODAY.slice(5, 7)) === value ? "selected" : ""}>${escapeHTML(label)}</option>`).join("");
  const days = Array.from({ length: 31 }, (_, index) => {
    const day = index + 1;
    return `<option value="${day}" ${Number(TODAY.slice(8, 10)) === day ? "selected" : ""}>${day}</option>`;
  }).join("");
  const financeFrequencies = sortAlphabetically([
    ["yearly", "Anualmente"],
    ["monthly", "Mensalmente"],
    ["biweekly", "Quinzenalmente (a cada 15 dias)"],
    ["weekly", "Semanalmente"],
  ], ([, label]) => label);
  return `<section class="task-recurrence finance-recurrence">
    <div class="task-recurrence-heading"><span class="task-detail-icon">${icon("calendar")}</span><span class="task-detail-label">Repetir movimentação</span><button class="task-recurrence-switch" type="button" role="switch" aria-checked="false" aria-label="Repetir movimentação" data-action="toggle-finance-recurrence"><span></span></button><input type="hidden" name="recurrenceEnabled"></div>
    <div class="task-recurrence-options" data-finance-recurrence-options hidden>
      <label class="task-recurrence-field"><span>Frequência</span><select name="recurrenceFrequency" disabled>${financeFrequencies.map(([value, label]) => `<option value="${value}" ${value === "monthly" ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <fieldset class="task-weekday-options" data-finance-weekdays hidden disabled><legend>Repetir nos dias</legend><div>${weekdays.map(([day, label]) => `<button class="task-weekday-button" type="button" data-finance-recurrence-day="${day}" aria-pressed="${weekdayForFinanceDate(TODAY) === day}" disabled>${label}</button>`).join("")}</div></fieldset>
      <p class="task-recurrence-hint" data-finance-biweekly-hint hidden>A próxima ocorrência será 15 dias após a data inicial, repetindo a cada 15 dias.</p>
      <label class="task-recurrence-field" data-finance-monthly-fields hidden><span>Dia do mês</span><select name="recurrenceDayOfMonth" disabled>${days}</select></label>
      <div class="finance-yearly-fields" data-finance-yearly-fields hidden><label class="task-recurrence-field"><span>Mês</span><select name="recurrenceMonth" disabled>${months}</select></label><label class="task-recurrence-field"><span>Dia do mês</span><select name="recurrenceYearlyDay" disabled>${days}</select></label></div>
      <p class="task-recurrence-hint" data-finance-monthly-hint hidden>Se o mês não tiver esse dia, a ocorrência será no último dia do mês.</p>
      <div class="form-field"><label for="finance-recurrence-end-date">Repetir até (opcional)</label><input id="finance-recurrence-end-date" name="recurrenceEndDate" type="date" disabled><span class="task-recurrence-hint">Sem data final, a recorrência continua indefinidamente.</span></div>
    </div>
  </section>`;
}

function weekdayForFinanceDate(date) {
  return new Date(`${date}T12:00:00`).getDay() || 7;
}

function openModalFor(action, id = "", defaults = {}) {
  if (action === "add-task") return openTaskModal();
  if (action === "add-planner-task") return openTaskModal("", defaults);
  if (action === "edit-task") return openTaskModal(id);
  if (action === "add-appointment") return openAppointmentModal("", defaults);
  if (action === "edit-appointment") return openAppointmentModal(id);
  if (action === "add-habit") {
    return showModal("Novo hábito", "habit", `<div class="form-field"><label for="habit-title">Qual hábito quer acompanhar?</label><input id="habit-title" name="title" maxlength="80" required placeholder="Ex.: ler por 15 minutos"></div><div class="form-field"><label for="habit-emoji">Símbolo (emoji)</label><input id="habit-emoji" name="emoji" maxlength="4" value="✦"></div><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar hábito</button></div>`);
  }
  if (action === "add-finance") {
    const selectedAccountId = financeAccountId !== "all" && getFinanceAccount(financeAccountId)
      ? financeAccountId
      : defaultFinanceAccountId();
    const accountOptions = sortAlphabetically(state.accounts, (account) => account.name).map((account) => `<option value="${escapeAttr(account.id)}" ${account.id === selectedAccountId ? "selected" : ""}>${escapeHTML(account.name)} · ${escapeHTML(account.type)}${account.bank ? ` · ${escapeHTML(account.bank)}` : ""}</option>`).join("");
    return showModal("Nova movimentação", "finance", `<div class="form-field"><label for="finance-title">Descrição</label><input id="finance-title" name="title" maxlength="100" required placeholder="Ex.: mercado, salário, transporte"></div><div class="form-grid"><div class="form-field"><label for="finance-type">Tipo</label><select id="finance-type" name="type"><option value="income">Entrada</option><option value="expense">Saída</option></select></div><div class="form-field"><label for="finance-amount">Valor (R$)</label><input id="finance-amount" name="amount" type="number" min="0.01" step="0.01" required placeholder="0,00"></div></div><div class="form-grid"><div class="form-field"><label for="finance-date">Data</label><input id="finance-date" name="date" type="date" value="${TODAY}"></div><div class="form-field"><label for="finance-category">Categoria</label><select id="finance-category" name="category" required>${financeCategoryOptions("expense")}</select></div></div><div class="form-field"><label for="finance-account">Conta</label><select id="finance-account" name="accountId" required>${accountOptions}</select></div>${financeRecurrenceFields()}<p class="form-hint">As categorias podem ser personalizadas em Dados e ajustes.</p><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar movimentação</button></div>`);
  }
  if (action === "add-finance-account" || action === "edit-finance-account") {
    const account = action === "edit-finance-account" ? getFinanceAccount(id) : null;
    if (action === "edit-finance-account" && !account) return;
    const isEditing = Boolean(account);
    const accountTypeIsCustom = Boolean(account?.type && !FINANCE_ACCOUNT_TYPES.includes(account.type));
    const accountTypeOptions = sortAlphabetically([
      ...FINANCE_ACCOUNT_TYPES.map((type) => ({ value: type, label: type })),
      { value: "custom", label: "Outro tipo (personalizado)" },
    ], (option) => option.label);
    const typeOptions = accountTypeOptions.map(({ value, label }) => `<option value="${escapeAttr(value)}" ${value === (accountTypeIsCustom ? "custom" : account?.type) ? "selected" : ""}>${escapeHTML(label)}</option>`).join("");
    return showModal(isEditing ? "Editar conta" : "Nova conta", "finance-account", `<div class="form-field"><label for="finance-account-name">Nome da conta</label><input id="finance-account-name" name="name" maxlength="60" required value="${escapeAttr(account?.name || "")}" placeholder="Ex.: Conta principal"></div><div class="form-field"><label for="finance-account-type">Tipo da conta</label><select id="finance-account-type" name="type" required>${typeOptions}</select></div><div class="form-field finance-account-custom-type" data-account-custom-type-field ${accountTypeIsCustom ? "" : "hidden"}><label for="finance-account-custom-type">Nome do tipo personalizado</label><input id="finance-account-custom-type" name="customType" maxlength="60" value="${accountTypeIsCustom ? escapeAttr(account.type) : ""}" ${accountTypeIsCustom ? "required" : ""} placeholder="Ex.: Conta digital"></div><div class="form-field"><label for="finance-account-bank">Banco (opcional)</label><input id="finance-account-bank" name="bank" maxlength="60" value="${escapeAttr(account?.bank || "")}" placeholder="Ex.: Banco do Brasil"></div><input type="hidden" name="id" value="${escapeAttr(account?.id || "")}"><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">${isEditing ? "Salvar alterações" : "Criar conta"}</button></div>`);
  }
  if (action === "add-finance-category") {
    const type = defaults.type === "income" ? "income" : "expense";
    const label = type === "income" ? "entrada" : "despesa";
    return showModal(`Nova categoria de ${label}`, "finance-category", `<div class="form-field"><label for="finance-category-name">Nome da categoria</label><input id="finance-category-name" name="title" maxlength="40" required placeholder="${type === "income" ? "Ex.: Consultorias" : "Ex.: Academia"}"></div><input type="hidden" name="type" value="${type}"><div class="form-hint">Essa opção ficará disponível ao registrar uma ${label}.</div><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar categoria</button></div>`);
  }
  if (action === "add-goal") {
    return showModal("Nova meta", "goal", `<div class="form-field"><label for="goal-title">O que você quer alcançar?</label><input id="goal-title" name="title" maxlength="90" required placeholder="Ex.: fazer uma viagem"></div><div class="form-grid"><div class="form-field"><label for="goal-current">Quanto já juntou (R$)</label><input id="goal-current" name="current" type="number" min="0" step="0.01" value="0"></div><div class="form-field"><label for="goal-target">Valor da meta (R$)</label><input id="goal-target" name="target" type="number" min="0.01" step="0.01" required placeholder="0,00"></div></div><div class="form-field"><label for="goal-deadline">Data desejada (opcional)</label><input id="goal-deadline" name="deadline" type="date"></div><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Criar meta</button></div>`);
  }
  if (action === "edit-entry") {
    const entry = state.entries.find((item) => item.id === id);
    if (!entry) return;
    selectedMood = entry.mood || "🙂";
    return showModal("Editar anotação", "edit-entry", `<div class="form-field"><label for="entry-content">Sua anotação</label><textarea id="entry-content" name="content" maxlength="3000" required>${escapeHTML(entry.content)}</textarea></div><div class="form-field"><label for="entry-date">Data</label><input id="entry-date" name="date" type="date" value="${escapeAttr(entry.date || TODAY)}"></div><div class="form-field"><label for="entry-mood">Como você estava se sentindo?</label><select id="entry-mood" name="mood">${sortAlphabetically(MOODS, (mood) => mood.label).map(({ emoji, label }) => `<option value="${emoji}" ${emoji === (entry.mood || "🙂") ? "selected" : ""}>${label} ${emoji}</option>`).join("")}</select></div><input type="hidden" name="id" value="${escapeAttr(id)}"><div class="modal-actions"><button type="button" class="button button-secondary" data-action="close-modal">Cancelar</button><button class="button button-primary" type="submit">Salvar alterações</button></div>`, id);
  }
}

function submitForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  if (form.dataset.form === "task") {
    data.recurrenceWeekdays = [...form.querySelectorAll('[data-recurrence-day][aria-pressed="true"]')]
      .map((button) => Number(button.dataset.recurrenceDay));
    const existing = getTaskById(data.id);
    state.tasks = saveTask(state.tasks, data, existing, makeId);
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
  } else if (form.dataset.form === "appointment") {
    const title = capitalizeTaskTitle(data.title);
    if (!title || !data.date) {
      notify("Informe o nome e a data do compromisso.");
      return;
    }
    if (data.endTime && (!data.time || data.endTime <= data.time)) {
      notify("O horário de término precisa ser depois do horário de início.");
      return;
    }
    const appointment = {
      id: data.id || makeId(),
      title,
      description: data.description.trim(),
      date: data.date,
      time: data.time || "",
      endTime: data.endTime || "",
    };
    const existing = state.appointments.some((item) => item.id === appointment.id);
    state.appointments = existing
      ? state.appointments.map((item) => item.id === appointment.id ? appointment : item)
      : [appointment, ...state.appointments];
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify(existing ? "Compromisso atualizado." : "Compromisso criado.");
  } else if (form.dataset.form === "habit") {
    state.habits.unshift({ id: makeId(), title: capitalizeTaskTitle(data.title), emoji: data.emoji.trim() || "✦", days: [] });
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify("Hábito criado.");
  } else if (form.dataset.form === "finance") {
    if (!getFinanceAccount(data.accountId)) {
      notify("Selecione uma conta válida para a movimentação.");
      return;
    }
    if (!financeCategoryNames(data.type).includes(data.category)) {
      const categoryField = form.querySelector('[name="category"]');
      categoryField.setCustomValidity("Selecione uma categoria disponível para este tipo de movimentação.");
      categoryField.reportValidity();
      return;
    }
    const recurrence = data.recurrenceEnabled === "true"
      ? normalizeFinanceRecurrence({
        frequency: data.recurrenceFrequency,
        weekdays: [...form.querySelectorAll('[data-finance-recurrence-day][aria-pressed="true"]')]
          .map((button) => Number(button.dataset.financeRecurrenceDay)),
        dayOfMonth: data.recurrenceFrequency === "yearly" ? Number(data.recurrenceYearlyDay) : Number(data.recurrenceDayOfMonth),
        month: Number(data.recurrenceMonth),
        endDate: data.recurrenceEndDate || "",
      }, data.date)
      : null;
    if (data.recurrenceEnabled === "true" && !recurrence) {
      notify("Informe uma data inicial válida para a recorrência.");
      return;
    }
    state.transactions.unshift(normalizeFinanceTransaction({
      id: makeId(),
      title: capitalizeTaskTitle(data.title),
      type: data.type,
      amount: Number(data.amount),
      date: data.date || "",
      category: capitalizeTaskTitle(data.category),
      accountId: data.accountId,
      paid: data.type === "income",
      ...(recurrence ? { recurrence, paidOccurrences: [], excludedOccurrences: [] } : {}),
    }));
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify("Movimentação salva.");
  } else if (form.dataset.form === "finance-account") {
    const name = capitalizeTaskTitle(data.name);
    const bank = capitalizeTaskTitle(data.bank || "");
    const type = capitalizeTaskTitle(data.type === "custom" ? data.customType : data.type);
    if (!name || !type) {
      notify("Informe o nome e o tipo da conta.");
      return;
    }
    if (type.length > 60) {
      notify("O tipo da conta deve ter no máximo 60 caracteres.");
      return;
    }
    if (state.accounts.some((account) => account.id !== data.id
      && account.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")
      && account.bank.toLocaleLowerCase("pt-BR") === bank.toLocaleLowerCase("pt-BR"))) {
      notify("Já existe uma conta com esse nome e banco.");
      return;
    }
    if (data.id && getFinanceAccount(data.id)) {
      state.accounts = state.accounts.map((account) => account.id === data.id ? { ...account, name, bank, type } : account);
    } else {
      state.accounts.push({ id: makeId(), name, bank, type });
    }
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify(data.id ? "Conta atualizada." : "Conta criada.");
  } else if (form.dataset.form === "finance-category") {
    const type = data.type;
    const category = capitalizeTaskTitle(data.title);
    if (!["income", "expense"].includes(type) || !category) {
      notify("Informe um nome válido para a categoria.");
      return;
    }
    if (financeCategoryNames(type).some((item) => item.toLocaleLowerCase("pt-BR") === category.toLocaleLowerCase("pt-BR"))) {
      notify("Essa categoria já existe para esse tipo de movimentação.");
      return;
    }
    state.financeCategories[type].push(category);
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify("Categoria criada.");
  } else if (form.dataset.form === "goal") {
    state.goals.push({ id: makeId(), title: capitalizeTaskTitle(data.title), current: Number(data.current) || 0, target: Number(data.target), deadline: data.deadline || "" });
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify("Meta criada.");
  } else if (form.dataset.form === "edit-entry") {
    state.entries = state.entries.map((entry) => entry.id === data.id
      ? { ...entry, content: data.content.trim(), date: data.date || TODAY, mood: data.mood || "🙂" }
      : entry);
    if (!persist()) { render(); return; }
    document.querySelector("#modal").close();
    render();
    notify("Anotação atualizada.");
  }
}

function toggleTask(id) {
  state.tasks = toggleTaskStatus(state.tasks, id);
  if (!persist()) { render(); return; }
  render();
}

function toggleHabit(id) {
  state.habits = state.habits.map((habit) => {
    if (habit.id !== id) return habit;
    const days = new Set(habit.days ?? []);
    if (days.has(TODAY)) days.delete(TODAY);
    else days.add(TODAY);
    return { ...habit, days: [...days].sort() };
  });
  persist();
  render();
}

function exportData() {
  const blob = new Blob([JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `meu-ritmo-backup-${TODAY}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify("Cópia de segurança baixada.");
}

function normalizeImportedData(parsed) {
  const collectionNames = ["tasks", "habits", "transactions", "goals", "entries"];
  if (!parsed || collectionNames.some((key) => !Array.isArray(parsed[key]))) {
    throw new Error("O arquivo não parece ser uma cópia de segurança válida do Meu ritmo.");
  }
  if (parsed.appointments !== undefined && !Array.isArray(parsed.appointments)) {
    throw new Error("A seção de compromissos da cópia é inválida.");
  }
  if (parsed.accounts !== undefined && !Array.isArray(parsed.accounts)) {
    throw new Error("A seção de contas da cópia é inválida.");
  }
  const validItems = (key, requiredFields) => parsed[key].map((item) => {
    if (!item || typeof item !== "object" || requiredFields.some((field) => typeof item[field] !== "string" || !item[field])) {
      throw new Error(`Há um registro inválido na seção ${key}.`);
    }
    return item;
  });
  const accounts = normalizeFinanceAccounts(parsed.accounts === undefined ? [] : validItems("accounts", ["id", "name"]));
  const accountIds = new Set(accounts.map((account) => account.id));
  const transactions = validItems("transactions", ["id", "title"]).map((item) => {
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount < 0 || !["income", "expense"].includes(item.type)) {
      throw new Error("Há uma movimentação inválida na cópia.");
    }
    const date = item.date || "";
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Há uma data inválida em uma movimentação da cópia.");
    const recurrence = normalizeFinanceRecurrence(item.recurrence, date);
    if (item.recurrence && !recurrence) throw new Error("Há uma recorrência inválida em uma movimentação da cópia.");
    return normalizeFinanceTransaction({
      ...item,
      amount,
      date,
      category: typeof item.category === "string" && item.category.trim() ? item.category.trim() : "Geral",
      accountId: accountIds.has(item.accountId) ? item.accountId : accounts[0].id,
      paid: Boolean(item.paid),
      ...(recurrence ? { recurrence } : {}),
    });
  });
  const tasks = validItems("tasks", ["id", "title"]).map((item) => {
    const task = { ...item, date: item.date || "" };
    const endDate = typeof task.endDate === "string" && task.endDate ? task.endDate : task.date;
    if (task.date && !/^\d{4}-\d{2}-\d{2}$/.test(task.date)) throw new Error("Há uma data de início inválida em uma tarefa da cópia.");
    if (endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || !task.date || endDate < task.date)) {
      throw new Error("Há uma data de fim inválida em uma tarefa da cópia.");
    }
    if (task.time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(task.time)) throw new Error("Há um horário inválido em uma tarefa da cópia.");
    if (task.endTime && (!task.time || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(task.endTime))) {
      throw new Error("Há um horário de fim inválido em uma tarefa da cópia.");
    }
    if (task.endTime && task.time && task.endTime <= task.time && task.date && endDate <= task.date && !task.recurrence) {
      throw new Error("O horário de fim de uma tarefa precisa ser posterior ao início.");
    }
    return normalizeTask({ ...task, endDate });
  });
  const appointments = (parsed.appointments ?? []).map((item) => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id
      || typeof item.title !== "string" || !item.title
      || typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
      throw new Error("Há um compromisso inválido na cópia.");
    }
    const time = typeof item.time === "string" ? item.time : "";
    const endTime = typeof item.endTime === "string" ? item.endTime : "";
    if ((time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))
      || (endTime && (!time || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= time))) {
      throw new Error("Há um horário inválido em um compromisso da cópia.");
    }
    return {
      id: item.id,
      title: capitalizeTaskTitle(item.title),
      description: typeof item.description === "string" ? item.description : "",
      date: item.date,
      time,
      endTime,
    };
  });
  return {
    tasks,
    appointments,
    habits: validItems("habits", ["id", "title"]).map((item) => ({
      ...item,
      title: capitalizeTaskTitle(item.title),
      emoji: item.emoji || "✦",
      days: Array.isArray(item.days) ? item.days.filter((day) => typeof day === "string") : [],
    })),
    transactions,
    accounts,
    financeCategories: normalizeFinanceCategories(parsed.financeCategories, transactions),
    goals: validItems("goals", ["id", "title"]).map((item) => {
      const current = Number(item.current);
      const target = Number(item.target);
      if (!Number.isFinite(current) || !Number.isFinite(target) || current < 0 || target <= 0) {
        throw new Error("Há uma meta inválida na cópia.");
      }
      if (item.deadline && (typeof item.deadline !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.deadline))) {
        throw new Error("Há uma data inválida em uma meta da cópia.");
      }
      return { ...item, current, target, deadline: item.deadline || "" };
    }),
    entries: validItems("entries", ["id", "content"]).map((item) => ({
      ...item,
      date: item.date || TODAY,
      mood: item.mood || "🙂",
    })).map((entry) => {
      if (typeof entry.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
        throw new Error("Há uma data inválida em uma anotação da cópia.");
      }
      return entry;
    }),
    theme: parsed.theme === "dark" ? "dark" : "light",
  };
}

async function importData(file) {
  try {
    pendingImportData = normalizeImportedData(JSON.parse(await file.text()));
    showConfirmModal({
      title: "Restaurar cópia de segurança?",
      message: "A cópia vai substituir os dados atuais da sua conta. Deseja continuar?",
      confirmLabel: "Restaurar cópia",
      action: "confirm-import",
      destructive: false,
    });
  } catch (error) {
    console.error("Não foi possível restaurar a cópia:", error);
    notify(error instanceof SyntaxError ? "Não foi possível ler o arquivo JSON." : error.message || "Não foi possível restaurar a cópia.");
  } finally {
    document.querySelector("#import-file").value = "";
  }
}

async function restoreImportedData() {
  const imported = pendingImportData;
  pendingImportData = null;
  if (!imported) {
    closeConfirmModal();
    notify("A cópia não está mais disponível para restauração.");
    return;
  }
  const previousState = state;
  state = imported;
  const saved = persist();
  closeConfirmModal();
  if (!saved) {
    state = previousState;
    render();
    return;
  }
  publishThemePreference();
  render();
  try {
    await stateRepository.flush();
    notify("Cópia de segurança restaurada e sincronizada.");
  } catch (error) {
    console.error("A cópia foi carregada, mas não foi sincronizada:", error);
    notify("A cópia foi carregada, mas ainda não foi sincronizada. Confira sua conexão e o status de sincronização.");
  }
}

document.addEventListener("click", (event) => {
  const calendarCreateMenu = document.querySelector(".calendar-create-menu");
  if (calendarCreateMenu && !calendarCreateMenu.contains(event.target)) {
    setCalendarCreateMenuOpen(false);
  }
  const target = event.target.closest("button, [data-nav]");
  if (!target) return;
  if (target.dataset.nav) {
    activeSection = target.dataset.nav;
    document.body.classList.remove("menu-open");
    render();
    return;
  }
  const { action, id } = target.dataset;
  if (!action) {
    if (target.dataset.financeChartMode) {
      financeChartMode = target.dataset.financeChartMode === "lifetime" ? "lifetime" : "annual";
      render();
    } else if (target.dataset.financeYearSelect) {
      financeYear = Number(target.dataset.financeYearSelect);
      render();
    } else if (target.dataset.financeView) {
      financeView = target.dataset.financeView;
      render();
    } else if (target.dataset.financeMonth) {
      financeMonth = target.dataset.financeMonth;
      render();
    } else if (target.dataset.taskView) {
      taskView = target.dataset.taskView;
      render();
    } else if (target.dataset.date) {
      plannerDate = target.dataset.date; render();
    } else if (target.dataset.mood) {
      selectedMood = target.dataset.mood;
      document.querySelectorAll("[data-mood]").forEach((button) => {
        const active = button.dataset.mood === selectedMood;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    }
    return;
  }
  if (action === "toggle-calendar-create") {
    setCalendarCreateMenuOpen(target.getAttribute("aria-expanded") !== "true");
    return;
  }
  if (target.closest(".calendar-create-menu") && (action === "add-task" || action === "add-appointment")) {
    setCalendarCreateMenuOpen(false);
  }
  if (action === "menu") document.body.classList.toggle("menu-open");
  else if (action === "close-menu") document.body.classList.remove("menu-open");
  else if (action === "close-modal") {
    pendingRecurringSchedule = null;
    pendingPlannerSchedule = null;
    document.querySelector("#modal").close();
  }
  else if (action === "recurring-schedule-scope") applyRecurringScheduleScope(target.dataset.scope);
  else if (action === "confirm-planner-schedule") confirmPlannerSchedule();
  else if (action === "close-confirm-modal") closeConfirmModal();
  else if (action === "add-task" || action === "edit-task" || action === "add-appointment" || action === "edit-appointment" || action === "add-habit" || action === "add-finance" || action === "add-goal" || action === "edit-entry") openModalFor(action, id);
  else if (action === "add-finance-category") openModalFor(action, id, { type: target.dataset.type });
  else if (action === "add-finance-account" || action === "edit-finance-account") openModalFor(action, id);
  else if (action === "add-planner-task") openModalFor(action, id, { date: target.dataset.date ?? "", time: target.dataset.time ?? "" });
  else if (action === "delete-appointment") {
    const appointment = state.appointments.find((item) => item.id === id);
    if (appointment) {
      showConfirmModal({
        title: "Excluir compromisso?",
        message: `Deseja excluir “${appointment.title}”? Essa ação não poderá ser desfeita.`,
        confirmLabel: "Excluir compromisso",
        action: "confirm-delete-appointment",
        id,
      });
    }
  } else if (action === "confirm-delete-appointment") {
    if (state.appointments.some((item) => item.id === id)) {
      state.appointments = state.appointments.filter((item) => item.id !== id);
      const saved = persist();
      closeConfirmModal();
      const modal = document.querySelector("#modal");
      if (modal.open) modal.close();
      render();
      if (saved) notify("Compromisso excluído.");
    }
  }
  else if (action === "toggle-task") toggleTask(id);
  else if (action === "toggle-habit") toggleHabit(id);
  else if (action === "delete-task") {
    const task = getTaskById(id);
    if (task) {
      showConfirmModal({
        title: task.recurrence ? "Excluir recorrência?" : "Excluir tarefa?",
        message: `Deseja excluir ${task.recurrence ? `a recorrência da tarefa “${task.title}”` : `a tarefa “${task.title}”`}? Essa ação não poderá ser desfeita.`,
        confirmLabel: task.recurrence ? "Excluir recorrência" : "Excluir tarefa",
        action: "confirm-delete-task",
        id,
      });
    }
  } else if (action === "confirm-delete-task") {
    if (getTaskById(id)) {
      state.tasks = deleteTask(state.tasks, id);
      const saved = persist();
      closeConfirmModal();
      const modal = document.querySelector("#modal");
      if (modal.open) modal.close();
      render();
      if (saved) notify("Tarefa excluída.");
    }
  } else if (action === "delete-habit") {
    const habit = state.habits.find((item) => item.id === id);
    if (habit) {
      showConfirmModal({
        title: "Excluir hábito?",
        message: `Deseja excluir o hábito “${habit.title}” e todo o seu histórico? Essa ação não poderá ser desfeita.`,
        confirmLabel: "Excluir hábito",
        action: "confirm-delete-habit",
        id,
      });
    }
  } else if (action === "confirm-delete-habit") {
    if (state.habits.some((item) => item.id === id)) {
      state.habits = state.habits.filter((item) => item.id !== id);
      const saved = persist();
      closeConfirmModal();
      render();
      if (saved) notify("Hábito excluído.");
    }
  } else if (action === "delete-finance") {
    const occurrence = parseFinanceOccurrenceId(id);
    const transaction = state.transactions.find((item) => item.id === (occurrence?.seriesId || id));
    if (transaction) {
      showConfirmModal({
        title: occurrence ? "Excluir ocorrência?" : "Excluir movimentação?",
        message: occurrence
          ? `Deseja apagar a ocorrência de ${formatDate(occurrence.date)} de “${transaction.title}”? As outras ocorrências serão mantidas.`
          : `Deseja apagar “${transaction.title}”? Essa ação não poderá ser desfeita.`,
        confirmLabel: occurrence ? "Apagar ocorrência" : "Apagar movimentação",
        action: "confirm-delete-finance",
        id,
      });
    }
  } else if (action === "confirm-delete-finance") {
    const occurrence = parseFinanceOccurrenceId(id);
    const transaction = state.transactions.find((item) => item.id === (occurrence?.seriesId || id));
    if (transaction) {
      state.transactions = occurrence
        ? state.transactions.map((item) => item.id === occurrence.seriesId
          ? {
            ...item,
            excludedOccurrences: [...new Set([...(item.excludedOccurrences || []), occurrence.date])],
            paidOccurrences: (item.paidOccurrences || []).filter((date) => date !== occurrence.date),
          }
          : item)
        : state.transactions.filter((item) => item.id !== id);
      const saved = persist();
      closeConfirmModal();
      render();
      if (saved) notify(occurrence ? "Ocorrência excluída." : "Movimentação excluída.");
    }
  } else if (action === "delete-finance-account") {
    const account = getFinanceAccount(id);
    if (account) showDeleteFinanceAccountPrompt(account);
  } else if (action === "confirm-delete-finance-account") {
    const account = getFinanceAccount(id);
    const transferAccountId = document.querySelector("#finance-account-transfer")?.value;
    if (!account || !getFinanceAccount(transferAccountId) || transferAccountId === id) {
      notify("Selecione uma conta de destino válida.");
      return;
    }
    state.transactions = state.transactions.map((transaction) => transaction.accountId === id
      ? { ...transaction, accountId: transferAccountId }
      : transaction);
    state.accounts = state.accounts.filter((item) => item.id !== id);
    if (financeAccountId === id) financeAccountId = "all";
    const saved = persist();
    closeConfirmModal();
    render();
    if (saved) notify("Conta excluída e lançamentos transferidos.");
  } else if (action === "delete-finance-category") {
    const { type, category } = target.dataset;
    const inUse = state.transactions.some((item) => item.type === type && item.category?.toLocaleLowerCase("pt-BR") === category?.toLocaleLowerCase("pt-BR"));
    if (inUse) {
      notify("Não é possível excluir uma categoria que está em uso.");
    } else if (["income", "expense"].includes(type) && category
    ) {
      showConfirmModal({
        title: "Excluir categoria?",
        message: `Deseja excluir a categoria personalizada “${category}”? Essa ação não poderá ser desfeita.`,
        confirmLabel: "Excluir categoria",
        action: "confirm-delete-finance-category",
        type,
        category,
      });
    }
  } else if (action === "confirm-delete-finance-category") {
    const { type, category } = target.dataset;
    const inUse = state.transactions.some((item) => item.type === type && item.category?.toLocaleLowerCase("pt-BR") === category?.toLocaleLowerCase("pt-BR"));
    if (inUse) {
      closeConfirmModal();
      notify("Não é possível excluir uma categoria que está em uso.");
    } else if (["income", "expense"].includes(type) && category) {
      state.financeCategories[type] = state.financeCategories[type].filter((item) => item !== category);
      const saved = persist();
      closeConfirmModal();
      render();
      if (saved) notify("Categoria excluída.");
    }
  } else if (action === "toggle-paid") {
    const occurrence = parseFinanceOccurrenceId(id);
    if (occurrence) {
      state.transactions = state.transactions.map((item) => {
        if (item.id !== occurrence.seriesId) return item;
        const paidOccurrences = new Set(item.paidOccurrences || []);
        if (paidOccurrences.has(occurrence.date)) paidOccurrences.delete(occurrence.date);
        else paidOccurrences.add(occurrence.date);
        return { ...item, paidOccurrences: [...paidOccurrences].sort() };
      });
    } else {
      state.transactions = state.transactions.map((item) => item.id === id ? { ...item, paid: !item.paid } : item);
    }
    if (!persist()) { render(); return; }
    render();
  } else if (action === "add-entry") {
    document.querySelector("#journal-text")?.focus();
  } else if (action === "delete-entry") {
    if (state.entries.some((item) => item.id === id)) {
      showConfirmModal({
        title: "Excluir anotação?",
        message: "Deseja excluir esta anotação do diário? Essa ação não poderá ser desfeita.",
        confirmLabel: "Excluir anotação",
        action: "confirm-delete-entry",
        id,
      });
    }
  } else if (action === "confirm-delete-entry") {
    if (state.entries.some((item) => item.id === id)) {
      state.entries = state.entries.filter((item) => item.id !== id);
      const saved = persist();
      closeConfirmModal();
      render();
      if (saved) notify("Anotação excluída.");
    }
  } else if (action === "delete-goal") {
    if (state.goals.some((item) => item.id === id)) {
      showConfirmModal({
        title: "Excluir meta?",
        message: "Deseja excluir esta meta? Essa ação não poderá ser desfeita.",
        confirmLabel: "Excluir meta",
        action: "confirm-delete-goal",
        id,
      });
    }
  } else if (action === "confirm-delete-goal") {
    if (state.goals.some((item) => item.id === id)) {
      state.goals = state.goals.filter((item) => item.id !== id);
      const saved = persist();
      closeConfirmModal();
      render();
      if (saved) notify("Meta excluída.");
    }
  } else if (action === "goal-step") {
    const step = Number(target.dataset.step) * 50;
    state.goals = state.goals.map((goal) => goal.id === id ? { ...goal, current: Math.max(0, Number(goal.current) + step) } : goal);
    persist(); render();
  } else if (action === "theme") {
    state.theme = state.theme === "dark" ? "light" : "dark";
    if (persist()) publishThemePreference();
    render();
  } else if (action === "planner-today") {
    plannerDate = TODAY; render();
  } else if (action === "finance-year") {
    financeYear += Number(target.dataset.step);
    render();
  } else if (action === "finance-month-shift") {
    const shifted = new Date(`${financeYear}-${financeMonth}-01T12:00:00`);
    shifted.setMonth(shifted.getMonth() + Number(target.dataset.step));
    financeYear = shifted.getFullYear();
    financeMonth = String(shifted.getMonth() + 1).padStart(2, "0");
    render();
  } else if (action === "planner-view") {
    plannerView = target.dataset.view;
    render();
  } else if (action === "planner-select-day") {
    plannerDate = target.dataset.date;
    plannerView = "day";
    render();
  } else if (action === "planner-shift") {
    const direction = Number(target.dataset.step);
    if (plannerView === "month") {
      const shifted = new Date(`${plannerDate.slice(0, 7)}-01T12:00:00`);
      shifted.setMonth(shifted.getMonth() + direction);
      plannerDate = toISODate(shifted);
    } else {
      plannerDate = addDays(plannerDate, direction * (plannerView === "week" ? 7 : 1));
    }
    render();
  } else if (action === "reset") {
    showConfirmModal({
      title: "Apagar todos os dados?",
      message: "Deseja apagar todos os registros salvos na sua conta? Essa ação não pode ser desfeita.",
      confirmLabel: "Apagar todos os dados",
      action: "confirm-reset",
    });
  } else if (action === "confirm-reset") {
    state = { tasks: [], appointments: [], habits: [], transactions: [], accounts: [{ id: "account-default", name: "Conta Principal", bank: "", type: FINANCE_ACCOUNT_TYPES[0] }], financeCategories: { income: [], expense: [] }, goals: [], entries: [], theme: state.theme };
    const saved = persist();
    closeConfirmModal();
    render();
    if (saved) notify("Seus dados foram apagados da sua conta.");
  } else if (action === "export") {
    exportData();
  } else if (action === "import") {
    document.querySelector("#import-file").click();
  } else if (action === "confirm-import") {
    void restoreImportedData();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const trigger = document.querySelector(".calendar-create-trigger[aria-expanded=\"true\"]");
  if (!trigger) return;
  setCalendarCreateMenuOpen(false);
  trigger.focus();
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("form");
  if (!form) return;
  event.preventDefault();
  if (form.dataset.form === "entry") {
    const content = new FormData(form).get("content").trim();
    if (!content) return;
    state.entries.unshift({ id: makeId(), date: TODAY, mood: selectedMood, content });
    if (!persist()) return;
    selectedMood = "🙂"; render(); notify("Anotação guardada.");
  } else {
    submitForm(form);
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id !== "task-search") return;
  taskSearch = event.target.value;
  const start = event.target.selectionStart;
  render();
  const replacement = document.querySelector("#task-search");
  replacement.focus();
  replacement.setSelectionRange(start, start);
});

document.addEventListener("change", (event) => {
  if (!event.target.matches("[data-finance-account-filter]")) return;
  financeAccountId = state.accounts.some((account) => account.id === event.target.value) ? event.target.value : "all";
  render();
});

document.querySelector("#modal").addEventListener("click", (event) => {
  if (event.target === event.currentTarget && !pendingRecurringSchedule && !pendingPlannerSchedule) event.currentTarget.close();
});
document.querySelector("#modal").addEventListener("close", () => {
  pendingRecurringSchedule = null;
  pendingPlannerSchedule = null;
});
document.querySelector("#confirm-modal").addEventListener("close", () => {
  pendingImportData = null;
});
document.querySelector("#mobile-overlay").addEventListener("click", () => document.body.classList.remove("menu-open"));
document.querySelector("#import-file").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (file) void importData(file);
});
export function startApp(repository, fallbackTheme = "light") {
  stateRepository = repository;
  state = createInitialState(fallbackTheme);
  activeSection = "inicio";
  financeAccountId = "all";
  taskSearch = "";
  selectedMood = "🙂";
  loadState(fallbackTheme);
  if (!repository.hasThemePreference) persist();
  publishThemePreference();
  hydrateIcons();
  render();
  if (!plannerIndicatorInterval) {
    plannerIndicatorInterval = window.setInterval(updatePlannerCurrentTimeIndicator, 15000);
  }
}

export function stopApp() {
  stateRepository?.deactivate?.();
  stateRepository = null;
  state = createInitialState();
  document.querySelector("#page-content").replaceChildren();
  document.body.classList.remove("dark");
}
