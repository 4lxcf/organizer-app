import { getSupabaseClient } from "./infrastructure/supabaseClient.js";
import { createSupabaseRelationalRepository } from "./infrastructure/supabaseRelationalRepository.js";
import { startApp, stopApp } from "./presentation/app.js";

const authShell = document.querySelector("#auth-shell");
const authContent = document.querySelector("#auth-content");
const appShell = document.querySelector("#app-shell");
let supabase;
let authMode = "login";
let activeUserId = "";
let activeRepository = null;
let sessionGeneration = 0;
const THEME_KEY = "meu-ritmo:auth-theme";
let authTheme = "light";

try {
  authTheme = localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
} catch (error) {
  console.error("Não foi possível ler a preferência de tema da autenticação:", error);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function renderAuth({ mode = authMode, message = "", error = "", loading = false } = {}) {
  authMode = mode;
  authShell.hidden = false;
  appShell.hidden = true;
  document.body.classList.toggle("dark", authTheme === "dark");
  updateAuthThemeToggle();
  const registering = mode === "signup";
  authContent.innerHTML = `
    <p class="eyebrow">SEU ESPAÇO, SUA CONTA</p>
    <h1 id="auth-title">${loading ? "Conectando seu espaço" : registering ? "Crie sua conta" : "Entre no seu espaço"}</h1>
    <p class="auth-description">${loading ? "Estamos carregando seus dados com segurança." : "Acesse seus planos e mantenha seus dados sincronizados."}</p>
    ${loading ? `<div class="auth-loading" role="status">Conectando...</div>` : `
      ${error ? `<p class="auth-message is-error" role="alert">${escapeHTML(error)}</p>` : ""}
      ${message ? `<p class="auth-message" role="status">${escapeHTML(message)}</p>` : ""}
      <form class="auth-form" id="auth-form" data-auth-form="${registering ? "signup" : "login"}">
        ${registering ? `<label class="form-field"><span>Seu nome</span><input name="name" type="text" autocomplete="name" maxlength="80" required></label>` : ""}
        <label class="form-field"><span>E-mail</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="form-field"><span>Senha</span><input name="password" type="password" autocomplete="${registering ? "new-password" : "current-password"}" minlength="8" required></label>
        <button class="button button-primary auth-submit" type="submit">${registering ? "Criar conta" : "Entrar"}</button>
      </form>
      <p class="auth-switch">${registering ? "Já tem uma conta?" : "Ainda não tem uma conta?"}
        <button type="button" class="auth-link" data-auth-mode="${registering ? "login" : "signup"}">${registering ? "Entrar" : "Cadastre-se"}</button>
      </p>
    `}
  `;
}

function updateAuthThemeToggle() {
  const toggle = document.querySelector("#auth-theme-toggle");
  const dark = authTheme === "dark";
  toggle.setAttribute("aria-label", dark ? "Ativar modo claro" : "Ativar modo escuro");
  toggle.setAttribute("aria-pressed", String(dark));
  toggle.querySelector(".auth-theme-label").textContent = dark ? "Modo claro" : "Modo escuro";
  toggle.querySelector(".auth-theme-icon").innerHTML = dark
    ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13z"/></svg>';
}

function toggleAuthTheme() {
  authTheme = authTheme === "dark" ? "light" : "dark";
  document.body.classList.toggle("dark", authTheme === "dark");
  updateAuthThemeToggle();
  try {
    localStorage.setItem(THEME_KEY, authTheme);
  } catch (error) {
    console.error("Não foi possível salvar a preferência de tema da autenticação:", error);
  }
}

window.addEventListener("app:theme-change", (event) => {
  authTheme = event.detail?.theme === "dark" ? "dark" : "light";
  try {
    localStorage.setItem(THEME_KEY, authTheme);
  } catch (error) {
    console.error("Não foi possível salvar a preferência de tema:", error);
  }
  updateAuthThemeToggle();
  if (!authShell.hidden) document.body.classList.toggle("dark", authTheme === "dark");
});

function showApp(repository, user) {
  activeRepository = repository;
  activeUserId = user?.id || "";
  const name = user?.user_metadata?.full_name || user?.email || "Minha conta";
  const initial = [...name][0]?.toLocaleUpperCase("pt-BR") || "M";
  document.querySelector("#profile-card").innerHTML = `
    <span class="avatar">${escapeHTML(initial)}</span>
    <span class="profile-name"><strong>${escapeHTML(name)}</strong><small>Conta sincronizada</small></span>
    <button class="profile-action" type="button" aria-label="Sair da conta" data-auth-action="logout">Sair</button>
  `;
  document.querySelector("#privacy-note-copy").innerHTML = "Seu espaço é privado.<br><strong>Os dados ficam na sua conta.</strong>";
  startApp(repository, authTheme);
  authShell.hidden = true;
  appShell.hidden = false;
}

async function applySession(session, generation) {
  if (generation !== sessionGeneration) return;
  if (!session?.user) {
    stopApp();
    activeRepository = null;
    activeUserId = "";
    renderAuth();
    return;
  }
  if (activeRepository && activeUserId === session.user.id) return;

  stopApp();
  activeUserId = "";
  renderAuth({ loading: true });
  try {
    const repository = await createSupabaseRelationalRepository(supabase);
    if (generation !== sessionGeneration) {
      repository.deactivate();
      return;
    }
    showApp(repository, session.user);
  } catch (error) {
    if (generation !== sessionGeneration) return;
    activeRepository?.deactivate?.();
    activeRepository = null;
    activeUserId = "";
    stopApp();
    console.error("Não foi possível carregar os dados da conta:", error);
    renderAuth({
      error: error.code === "PGRST205"
        ? "O banco ainda não está configurado para as tabelas relacionais. Execute o arquivo supabase/schema.sql no SQL Editor do seu projeto Supabase e tente entrar novamente."
        : "Não foi possível carregar os dados da conta. Confira a configuração do banco e tente novamente.",
    });
  }
}

async function submitAuthForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Aguarde...";
  try {
    if (form.dataset.authForm === "signup") {
      const { data: result, error } = await supabase.auth.signUp({
        email: data.email.trim(),
        password: data.password,
        options: { data: { full_name: data.name.trim() } },
      });
      if (error) throw error;
      if (!result.session) {
        renderAuth({
          mode: "login",
          message: "Se o cadastro puder ser concluído, enviaremos um e-mail para confirmar o endereço antes do primeiro acesso.",
        });
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: data.email.trim(),
        password: data.password,
      });
      if (error) throw error;
    }
  } catch (error) {
    renderAuth({
      mode: form.dataset.authForm,
      error: error.message || "Não foi possível concluir a autenticação. Tente novamente.",
    });
  }
}

async function signOut() {
  try {
    await activeRepository?.flush();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error("Não foi possível sair da conta:", error);
    window.dispatchEvent(new CustomEvent("app:persistence-error", {
      detail: { message: "Não foi possível concluir a saída porque há dados que ainda não foram sincronizados. Tente novamente." },
    }));
  }
}

document.addEventListener("click", (event) => {
  const modeButton = event.target.closest("[data-auth-mode]");
  if (modeButton) {
    renderAuth({ mode: modeButton.dataset.authMode });
    return;
  }
  const actionButton = event.target.closest("[data-auth-action]");
  if (!actionButton) return;
  if (actionButton.dataset.authAction === "logout") void signOut();
  else if (actionButton.dataset.authAction === "toggle-theme") toggleAuthTheme();
});

document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-auth-form]")) return;
  event.preventDefault();
  void submitAuthForm(event.target);
});

renderAuth({ loading: true });
try {
  supabase = getSupabaseClient();
  supabase.auth.onAuthStateChange((_event, session) => {
    const generation = ++sessionGeneration;
    Promise.resolve().then(() => applySession(session, generation));
  });
} catch (error) {
  console.error("Não foi possível iniciar a autenticação:", error);
  renderAuth({ error: error.message });
}
