const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "klev-pet-state-v3";
const state = {
  food: 72, energy: 86, mood: 90, level: 3,
  sleeping: false, lastUpdate: Date.now()
};

let poseTimer = null;
let blinkTimer = null;
let idleTimer = null;
let wanderTimer = null;
let autonomyTimer = null;
let wakeTimer = null;
let scratchCount = 0;
let lastTouch = Date.now();
let isWandering = false;

const poses = {
  open: "klev-open.png",
  blink: "klev-sleep.png",
  sleep: "klev-sleep.png",
  bored: "klev-bored.png",
  jump: "klev-jump.png"
};

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}
function setPose(pose, duration = 0) {
  const image = $("petImage");
  const tap = $("petTap");
  if (!image || !tap) return;
  image.src = "./" + (poses[pose] || poses.open);
  tap.classList.remove("pose-open", "pose-blink", "pose-sleep", "pose-bored", "pose-jump");
  tap.classList.add("pose-" + pose);
  if (poseTimer) clearTimeout(poseTimer);
  if (duration > 0 && pose !== "sleep") {
    poseTimer = setTimeout(() => {
      if (!state.sleeping && !tap.classList.contains("being-petted")) setPose("open");
    }, duration);
  }
}
function save() {
  state.lastUpdate = Date.now();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
}
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") Object.assign(state, saved);
  } catch (_) {}
  const elapsedHours = Math.min(24, Math.max(0, (Date.now() - (state.lastUpdate || Date.now())) / 3600000));
  state.food = clamp(state.food - elapsedHours * 1.4);
  if (!state.sleeping) state.energy = clamp(state.energy - elapsedHours * 1.1);
  state.mood = clamp(state.mood - elapsedHours * 0.7);
  // Do not leave the pet frozen asleep after a long time away.
  if (state.sleeping) {
    state.sleeping = false;
    state.energy = clamp(state.energy + 18);
  }
  state.lastUpdate = Date.now();
}
function render() {
  $("foodValue").textContent = state.food + "%";
  $("foodBar").style.width = state.food + "%";
  $("energyValue").textContent = state.energy + "%";
  $("energyBar").style.width = state.energy + "%";
  $("moodValue").textContent = state.mood + "%";
  $("moodBar").style.width = state.mood + "%";
  $("level").textContent = state.level;
  const card = document.querySelector(".pet-card");
  card.classList.toggle("is-sleeping", state.sleeping);
  $("status").textContent = state.sleeping ? "Zzz" :
    state.energy < 22 ? "TIRED" : state.mood < 28 ? "BORED" :
    state.food < 25 ? "HUNGRY" : "HEY";
  $("petTap").setAttribute("aria-label", state.sleeping ? "Разбудить Клэва" : "Почухать Клэва");
  $("sleep").querySelector("small").textContent = state.sleeping ? "Проснуться" : "Сон";
  $("play").disabled = state.sleeping || state.energy < 12;
  $("play").classList.toggle("is-disabled", $("play").disabled);
  const bars = document.querySelectorAll(".energy-bars i");
  const filled = Math.ceil(state.energy / 25);
  bars.forEach((bar, i) => bar.classList.toggle("filled", i < filled));
}
function say(message) {
  $("petMessage").textContent = message;
}
function updateLevel() {
  state.level = Math.max(1, Math.floor((state.food + state.energy + state.mood) / 100) + 1);
}
function wakeUp(manual = false) {
  if (!state.sleeping) return;
  state.sleeping = false;
  state.energy = clamp(state.energy + (manual ? 12 : 20));
  state.mood = clamp(state.mood + 3);
  if (wakeTimer) clearTimeout(wakeTimer);
  setPose("open");
  say(manual ? "Ой, уже проснулся. Почешешь ещё?" : "Я выспался! Доброе утро!");
  render(); save();
  scheduleBlink();
  scheduleIdle();
}
function goToSleep(automatic = false) {
  if (state.sleeping) return;
  state.sleeping = true;
  setPose("sleep");
  say(automatic ? "Зеваю… Пожалуй, немного посплю." : "Спокойной ночи. Я сладко посплю.");
  render(); save();
  if (wakeTimer) clearTimeout(wakeTimer);
  // Automatic naps are short; manual sleep lasts until the user wakes him.
  if (automatic) {
    wakeTimer = setTimeout(() => wakeUp(false), randomBetween(28000, 48000));
  }
}
function jumpWithJoy(message = "Ура! Вот это почёсывания!") {
  if (state.sleeping) return;
  setPose("jump", 1250);
  say(message);
  const tap = $("petTap");
  tap.classList.remove("being-petted");
  tap.classList.add("joy-burst");
  setTimeout(() => tap.classList.remove("joy-burst"), 1300);
}
function scratchPet() {
  lastTouch = Date.now();
  if (state.sleeping) {
    wakeUp(true);
    return;
  }
  scratchCount += 1;
  state.mood = clamp(state.mood + 2);
  const tap = $("petTap");
  tap.classList.add("being-petted");
  if (poseTimer) clearTimeout(poseTimer);
  if (scratchCount < 4) {
    setPose(Math.random() < .35 ? "bored" : "open");
    say(["Мр-р… ещё немножко.", "Вот тут приятно!", "Не останавливайся…"][Math.floor(Math.random()*3)]);
    tap.classList.add("petted-wiggle");
    setTimeout(() => {
      tap.classList.remove("petted-wiggle", "being-petted");
      if (!state.sleeping && !tap.classList.contains("pose-bored")) setPose("open");
    }, 500);
  } else {
    scratchCount = 0;
    state.mood = clamp(state.mood + 8);
    jumpWithJoy();
  }
  updateLevel(); render(); save();
  scheduleIdle();
}
function scheduleBlink() {
  if (blinkTimer) clearTimeout(blinkTimer);
  if (state.sleeping || document.hidden) return;
  blinkTimer = setTimeout(() => {
    if (!state.sleeping && !document.hidden) {
      setPose("blink", 180);
    }
    scheduleBlink();
  }, randomBetween(2600, 6800));
}
function scheduleIdle() {
  if (idleTimer) clearTimeout(idleTimer);
  if (state.sleeping) return;
  idleTimer = setTimeout(() => {
    if (state.sleeping || Date.now() - lastTouch < 14000) {
      scheduleIdle();
      return;
    }
    setPose("bored", 4200);
    say("Уф… Скучно одному. Почешешь меня?");
    scratchCount = 0;
    scheduleIdle();
  }, randomBetween(17000, 29000));
}
function wander() {
  if (state.sleeping || document.hidden || isWandering) {
    scheduleWander();
    return;
  }
  const tap = $("petTap");
  const x = Math.round(randomBetween(-26, 26));
  const y = Math.round(randomBetween(-12, 12));
  tap.style.setProperty("--wander-x", x + "px");
  tap.style.setProperty("--wander-y", y + "px");
  isWandering = true;
  setTimeout(() => { isWandering = false; }, 900);
  scheduleWander();
}
function scheduleWander() {
  if (wanderTimer) clearTimeout(wanderTimer);
  wanderTimer = setTimeout(wander, randomBetween(6500, 14500));
}
function autonomousBehavior() {
  if (!state.sleeping) {
    // Low energy causes a nap; otherwise there is a small chance of a spontaneous nap.
    if (state.energy <= 18 || (state.energy < 48 && Math.random() < .14)) {
      goToSleep(true);
    } else if (state.mood < 30 && Date.now() - lastTouch > 12000) {
      setPose("bored", 3800);
      say("Мне немножко грустно. Почешешь?");
    }
  }
  // Needs drift slowly while the page is open.
  if (!state.sleeping) {
    state.food = clamp(state.food - 1);
    state.energy = clamp(state.energy - 1);
    state.mood = clamp(state.mood - (Date.now() - lastTouch > 45000 ? 2 : 1));
  } else {
    state.energy = clamp(state.energy + 3);
  }
  updateLevel(); render(); save();
}
function act(kind) {
  if (kind === "feed") {
    if (state.food >= 95) say("Я уже сыт. Спасибо!");
    else {
      state.food = clamp(state.food + 24);
      state.mood = clamp(state.mood + 6);
      setPose("jump", 900);
      say("М-м-м! Спасибо за угощение.");
    }
  } else if (kind === "sleep") {
    if (state.sleeping) wakeUp(true);
    else goToSleep(false);
  } else if (kind === "play") {
    if (state.sleeping || state.energy < 12) return;
    state.mood = clamp(state.mood + 14);
    state.energy = clamp(state.energy - 9);
    jumpWithJoy("Ура! Давай ещё!");
  }
  updateLevel(); render(); save();
}
$("feed").addEventListener("click", () => act("feed"));
$("sleep").addEventListener("click", () => act("sleep"));
$("play").addEventListener("click", () => act("play"));
$("petTap").addEventListener("click", scratchPet);

function addMessage(text, who) {
  const node = document.createElement("div");
  node.className = "bubble " + who;
  node.textContent = text;
  $("messages").append(node);
  $("messages").scrollTop = $("messages").scrollHeight;
}
const CHAT_STORAGE_KEY = "klev-chat-history-v1";
let chatHistory = [];
let isSending = false;

function restoreChat() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) chatHistory = saved.slice(-16).filter(item =>
      item && ["user", "assistant"].includes(item.role) && typeof item.text === "string"
    );
  } catch (_) { chatHistory = []; }
  if (chatHistory.length) {
    $("messages").innerHTML = "";
    chatHistory.forEach(item => addMessage(item.text, item.role));
  }
}
function saveChat() {
  try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatHistory.slice(-16))); } catch (_) {}
}
function setEmotion(emotion, intensity, visual) {
  const allowed = ["happy", "sad", "angry", "surprised", "serious", "curious", "calm", "worried", "playful"];
  const safeEmotion = allowed.includes(emotion) ? emotion : "calm";
  const card = document.querySelector(".pet-card");
  card.dataset.emotion = safeEmotion;
  card.style.setProperty("--emotion-strength", String(Math.max(.2, Math.min(1, Number(intensity) || .5))));
  const pose = ({happy:"jump", sad:"bored", angry:"bored", surprised:"jump", serious:"open", curious:"open", calm:"open", worried:"bored", playful:"jump"})[safeEmotion];
  if (!state.sleeping) setPose(visual && poses[visual] ? visual : pose, 1500);
  const tap = $("petTap");
  tap.classList.remove("emotion-pulse");
  void tap.offsetWidth;
  tap.classList.add("emotion-pulse");
  window.setTimeout(() => tap.classList.remove("emotion-pulse"), 900);
}
function setConnection(text, online) {
  const el = $("connectionStatus");
  if (el) { el.textContent = text; el.classList.toggle("offline", !online); }
}
async function sendMessage(text) {
  if (isSending) return;
  isSending = true;
  const sendButton = $("chatForm").querySelector("button[type=submit]");
  sendButton.disabled = true;
  $("messageInput").disabled = true;
  const typing = document.createElement("div");
  typing.className = "bubble assistant typing";
  typing.textContent = "Клэв думает…";
  $("messages").append(typing);
  $("messages").scrollTop = $("messages").scrollHeight;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {"Content-Type":"application/json"},
      body: JSON.stringify({message:text, history:chatHistory.slice(-12)})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Не удалось получить ответ от Gemini.");
    typing.remove();
    const reply = String(data.reply || "Я здесь. Повтори, пожалуйста, мысль?").slice(0, 3500);
    addMessage(reply, "assistant");
    chatHistory.push({role:"user", text}, {role:"assistant", text:reply});
    chatHistory = chatHistory.slice(-16);
    saveChat();
    setEmotion(data.emotion, data.intensity, data.visual);
    if (data.petMessage) say(String(data.petMessage).slice(0, 120));
    setConnection("● Клэв на связи", true);
  } catch (error) {
    typing.remove();
    addMessage("Не получилось связаться с моим AI-мозгом: " + (error.message || "ошибка соединения") + ". Попробуй ещё раз чуть позже.", "assistant");
    setConnection("● Нет связи с AI", false);
  } finally {
    isSending = false;
    sendButton.disabled = false;
    $("messageInput").disabled = false;
    $("messageInput").focus();
  }
}

$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = $("messageInput");
  const text = input.value.trim();
  if (!text || isSending) return;
  addMessage(text, "user");
  input.value = "";
  sendMessage(text);
});
restoreChat();
fetch("/api/health").then(r => r.ok ? r.json() : Promise.reject()).then(() => setConnection("● Клэв на связи", true)).catch(() => setConnection("● Проверяю AI-связь", false));

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    scheduleBlink();
    if (!state.sleeping) scheduleWander();
  }
});

load();
render();
setPose(state.sleeping ? "sleep" : "open");
scheduleBlink();
scheduleIdle();
scheduleWander();
autonomyTimer = setInterval(autonomousBehavior, 60000);
setTimeout(() => {
  // first spontaneous movement and needs check are delayed to avoid an immediate surprise
  if (!state.sleeping && state.energy < 20) goToSleep(true);
}, 12000);
