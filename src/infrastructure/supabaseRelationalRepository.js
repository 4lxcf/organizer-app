const TABLES = [
  "tasks",
  "appointments",
  "habits",
  "finance_accounts",
  "finance_categories",
  "finance_transactions",
  "goals",
  "journal_entries",
  "user_preferences",
];

function dateValue(value) {
  return value || "";
}

function timeValue(value) {
  return typeof value === "string" ? value.slice(0, 5) : "";
}

function mapTask(row) {
  return {
    ...(row.extra_data || {}),
    id: row.id,
    title: row.title,
    description: row.description || "",
    date: dateValue(row.start_date),
    endDate: dateValue(row.end_date),
    time: timeValue(row.start_time),
    endTime: timeValue(row.end_time),
    endTimeAutoSuggested: Boolean(row.end_time_auto_suggested),
    area: row.area || "Outros",
    priority: row.priority || "Quando der",
    status: row.status || "todo",
    done: Boolean(row.done),
    recurrence: row.recurrence || null,
    scheduleOverrides: row.schedule_overrides || {},
    completedOccurrences: row.completed_occurrences || [],
  };
}

function mapAppointment(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    date: dateValue(row.event_date),
    time: timeValue(row.start_time),
    endTime: timeValue(row.end_time),
  };
}

function mapHabit(row) {
  return {
    id: row.id,
    title: row.title,
    emoji: row.emoji || "✦",
    days: row.completed_days || [],
  };
}

function mapTransaction(row) {
  return {
    ...(row.extra_data || {}),
    id: row.id,
    accountId: row.account_id,
    title: row.title,
    type: row.kind,
    amount: Number(row.amount),
    date: dateValue(row.transaction_date),
    category: row.category || "Geral",
    paid: Boolean(row.paid),
    recurrence: row.recurrence || null,
    paidOccurrences: row.paid_occurrences || [],
    excludedOccurrences: row.excluded_occurrences || [],
  };
}

function persistenceError(error) {
  console.error("Não foi possível sincronizar os dados com sua conta:", error);
  window.dispatchEvent(new CustomEvent("app:persistence-error", {
    detail: { message: "Não foi possível sincronizar os dados com sua conta. Confira sua conexão e tente salvar novamente." },
  }));
}

export async function createSupabaseRelationalRepository(supabase) {
  const results = await Promise.all(TABLES.map((table) => supabase.from(table).select("*")));
  const failedResult = results.find((result) => result.error);
  if (failedResult) throw failedResult.error;

  const rows = Object.fromEntries(TABLES.map((table, index) => [table, results[index].data || []]));
  const categories = { income: [], expense: [] };
  rows.finance_categories.forEach((row) => {
    if (categories[row.kind]) categories[row.kind].push(row.name);
  });
  const preferences = rows.user_preferences[0];
  let serializedState = JSON.stringify({
    tasks: rows.tasks.map(mapTask),
    appointments: rows.appointments.map(mapAppointment),
    habits: rows.habits.map(mapHabit),
    transactions: rows.finance_transactions.map(mapTransaction),
    accounts: rows.finance_accounts.map((row) => ({
      id: row.id,
      name: row.name,
      bank: row.bank || "",
      type: row.type || "Conta Corrente",
    })),
    financeCategories: categories,
    goals: rows.goals.map((row) => ({
      id: row.id,
      title: row.title,
      current: Number(row.current_amount),
      target: Number(row.target_amount),
      deadline: dateValue(row.deadline),
    })),
    entries: rows.journal_entries.map((row) => ({
      id: row.id,
      content: row.content,
      date: dateValue(row.entry_date),
      mood: row.mood || "",
    })),
    theme: preferences?.theme ?? null,
  });
  let writeQueue = Promise.resolve();
  let lastWriteError = null;
  let pendingWrites = 0;
  let active = true;

  function getSyncStatus() {
    if (pendingWrites > 0) return "syncing";
    return lastWriteError ? "error" : "synced";
  }

  function notifySyncStatus() {
    window.dispatchEvent(new CustomEvent("app:sync-status", {
      detail: { status: getSyncStatus() },
    }));
  }

  async function save(serialized) {
    const { error } = await supabase.rpc("save_app_state", {
      p_state: JSON.parse(serialized),
    });
    if (error) throw error;
  }

  function enqueue(serialized) {
    pendingWrites += 1;
    notifySyncStatus();
    writeQueue = writeQueue.catch(() => {}).then(async () => {
      try {
        if (!active) return;
        await save(serialized);
        lastWriteError = null;
      } catch (error) {
        lastWriteError = error;
        persistenceError(error);
      } finally {
        pendingWrites -= 1;
        notifySyncStatus();
      }
    });
  }

  return {
    read: () => serializedState,
    hasThemePreference: Boolean(preferences),
    getSyncStatus,
    write(state) {
      serializedState = JSON.stringify(state);
      lastWriteError = null;
      enqueue(serializedState);
      return serializedState;
    },
    async flush() {
      await writeQueue;
      if (!lastWriteError) return;
      pendingWrites += 1;
      notifySyncStatus();
      try {
        await save(serializedState);
        lastWriteError = null;
      } catch (error) {
        lastWriteError = error;
        throw error;
      } finally {
        pendingWrites -= 1;
        notifySyncStatus();
      }
    },
    deactivate() {
      active = false;
    },
  };
}
