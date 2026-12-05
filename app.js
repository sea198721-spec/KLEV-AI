const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "klev-pet-state-v2";
const state = {
  food: 72, energy: 86, mood: 90, level: 3,
  sleeping: false, lastUpdate: Date.now()
};

let idleTimer = null;
let blinkTimer = null;
let poseTimer = null;

function setPose(pose, duration = 0) {
  const image = $("petImage");
  if (!image) return;
  const files = {open:"klev-open.png",blink:"klev-sleep.png",sleep:"klev-sleep.png",bored:"klev-bored.png",jump:"klev-jump.png"};
  image.src = "./" + (files[pose] || files.open);
  const tap = $("petTap");
  tap.classList.remove("pose-open","pose-blink","pose-sleep","pose-bored","pose-jump");
  tap.classList.add("pose-" + pose);
  if (poseTimer) clearTimeout(poseTimer);
  if (duration > 0 && pose !== "sleep") poseTimer = setTimeout(() => { if (!state.sleeping) setPose("open"); }, duration);
}
function scheduleIdle() {
  if (idleTimer) clearTimeout(idleTimer);
  if (state.sleeping) return;
  idleTimer = setTimeout(() => {
    if (state.sleeping) return;
    $("petMessage").textContent = "Уф… Что-то заскучал. Может, поиграем?";
    setPose("bored", 2600);
    idleTimer = setTimeout(scheduleIdle, 18000);
  }, 22000);
}
function scheduleBlink() {
  if (blinkTimer) clearTimeout(blinkTimer);
  blinkTimer = setTimeout(() => {
    if (!document.hidden && !state.sleeping && !$("petTap").classList.contains("pose-bored") && !$("petTap").classList.contains("pose-jump")) setPose("blink", 190);
    scheduleBlink();
  }, 3200 + Math.random() * 3600);
}
function clamp(value) { return Math.max(0, Math.min(100, Math.round(value))); }

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") Object.assign(state, saved);
  } catch (_) {}
  // Gentle time-based needs decay while the app is closed.
  const elapsedHours = Math.min(24, Math.max(0, (Date.now() - (state.lastUpdate || Date.now())) / 3600000));
  state.food = clamp(state.food - elapsedHours * 1.4);
  if (!state.sleeping) state.energy = clamp(state.energy - elapsedHours * 1.1);
  state.mood = clamp(state.mood - elapsedHours * 0.7);
  state.lastUpdate = Date.now();
}

function save() {
  state.lastUpdate = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  $("foodValue").textContent = state.food + "%";
  $("foodBar").style.width = state.food + "%";
  $("energyValue").textContent = state.energy + "%";
  $("energyBar").style.width = state.energy + "%";
  $("moodValue").textContent = state.mood + "%";
  $("moodBar").style.width = state.mood + "%";
  $("level").textContent = state.level;

  if (state.sleeping) setPose("sleep");
  const card = document.querySelector(".pet-card");
  card.classList.toggle("is-sleeping", state.sleeping);
  $("status").textContent = state.sleeping ? "Zzz" : state.food < 25 ? "HUNGRY" : state.energy < 25 ? "TIRED" : "HEY";
  $("petTap").setAttribute("aria-label", state.sleeping ? "Разбудить Клэва" : "Погладить Клэва и открыть разговор");
  $("sleep").querySelector("small").textContent = state.sleeping ? "Проснуться" : "Сон";
  $("play").disabled = state.sleeping;
  $("play").classList.toggle("is-disabled", state.sleeping);
  const bars = document.querySelectorAll(".energy-bars i");
  const filled = Math.ceil(state.energy / 25);
  bars.forEach((bar, i) => bar.classList.toggle("filled", i < filled));
}

function say(text, moodClass) {
  $("petMessage").textContent = text;
  const image = $("petTap");
  image.classList.remove("reaction-happy", "reaction-play", "reaction-feed", "reaction-wake");
  if (moodClass) {
    void image.offsetWidth;
    image.classList.add(moodClass);
    window.setTimeout(() => image.classList.remove(moodClass), 900);
  }
}

function act(kind) {
  if (kind === "feed") {
    if (state.food >= 95) {
      say("Я уже сыт. Оставим угощение на потом.");
    } else {
      state.food = clamp(state.food + 24);
      state.mood = clamp(state.mood + 6);
      say("М-м-м! Спасибо за угощение.", "reaction-feed");
    }
  }

  if (kind === "sleep") {
    state.sleeping = !state.sleeping;
    if (state.sleeping) {
      say("Спокойной ночи. Я немного посплю.");
    } else {
      state.energy = clamp(state.energy + 28);
      state.mood = clamp(state.mood + 4);
      say("Я проснулся! Рад тебя видеть.", "reaction-wake");
    }
  }

  if (kind === "play") {
    if (state.sleeping) return;
    if (state.energy < 12) {
      say("Я устал. Давай сначала немного отдохну.");
    } else {
      state.mood = clamp(state.mood + 14);
      state.energy = clamp(state.energy - 9);
      say("Ура! Это весело!", "reaction-play");
    }
  }

  state.level = Math.max(1, Math.floor((state.food + state.energy + state.mood) / 100) + 1);
  save();
  render();
  if (state.sleeping) setPose("sleep");
  else if (kind === "play") setPose("jump", 1100);
  else if (kind === "sleep") setPose("open", 900);
  else if (kind === "feed") setPose("open");
  scheduleIdle();
}

$("feed").addEventListener("click", () => act("feed"));
$("sleep").addEventListener("click", () => act("sleep"));
$("play").addEventListener("click", () => act("play"));
$("petTap").addEventListener("click", () => {
  if (state.sleeping) {
    state.sleeping = false;
    state.energy = clamp(state.energy + 8);
    say("О, ты меня разбудила. Я здесь.", "reaction-wake");
    setPose("open");
    save(); render(); setPose("open"); scheduleIdle();
    return;
  }
  say("Привет. Я рад, что ты заглянула.", "reaction-happy");
  setPose("jump", 850);
  $("chat").scrollIntoView({ behavior: "smooth", block: "start" });
  $("messageInput").focus({ preventScroll: true });
});

function addMessage(text, who) {
  const node = document.createElement("div");
  node.className = "bubble " + who;
  node.textContent = text;
  $("messages").append(node);
  $("messages").scrollTop = $("messages").scrollHeight;
}

$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("messageInput");
  const text = input.value.trim();
  if (!text) return;
  addMessage(text, "user");
  input.value = "";
  window.setTimeout(() => {
    addMessage("Я пока могу реагировать как питомец, но полноценный ИИ-диалог ещё не подключён. Для него нужен серверный API-адрес и защищённый ключ ИИ.", "assistant");
  }, 350);
});

load();
render();
if (state.sleeping) setPose("sleep"); else setPose("open");
scheduleIdle();
scheduleBlink();

// Update needs slowly while the app is open.
window.setInterval(() => {
  if (state.sleeping) {
    state.energy = clamp(state.energy + 1);
  } else {
    state.food = clamp(state.food - 1);
    state.energy = clamp(state.energy - 1);
  }
  state.level = Math.max(1, Math.floor((state.food + state.energy + state.mood) / 100) + 1);
  save();
  render();
}, 15 * 60 * 1000);
