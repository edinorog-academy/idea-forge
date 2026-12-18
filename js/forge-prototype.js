const sparks = [
  { id: "octopus", icon: "🐙", name: "Осьминог", idea: "умеет менять форму и притворяться кем угодно" },
  { id: "music", icon: "🎺", name: "Музыка", idea: "может менять настроение и собирать всех вместе" },
  { id: "bubble", icon: "🫧", name: "Мыльный пузырь", idea: "лёгкий, прозрачный и переливается цветами" },
  { id: "mirror", icon: "🪞", name: "Зеркало", idea: "показывает знакомое с неожиданной стороны" },
  { id: "dance", icon: "🩰", name: "Танец", idea: "рассказывает историю движением" },
  { id: "magnet", icon: "🧲", name: "Магнит", idea: "притягивает то, что обычно держится порознь" }
];

const twists = [
  { title: "В городе пропал весь свет!", description: "Твоя задумка должна работать в полной темноте." },
  { title: "Тени боятся громких звуков!", description: "Сделай так, чтобы план сработал совершенно тихо." },
  { title: "Тени умеют только прыгать!", description: "Добавь в идею движение, которое поможет им вернуться." },
  { title: "На помощь пришёл крошечный дракон!", description: "У него есть только лапы, хвост и один смешной чих." },
  { title: "Начался дождь из конфетти!", description: "Измени план так, чтобы он стал ещё веселее." }
];

const state = { phase: "imagine", ideas: [], selectedIdea: null, selectedSpark: null, remix: "", evolved: "", twist: null };
const $ = (id) => document.getElementById(id);
const fields = [$("idea-1"), $("idea-2"), $("idea-3")];

function setPhase(phase) {
  state.phase = phase;
  $("remix-stage").hidden = phase !== "remix";
  $("twist-stage").hidden = phase !== "twist";
  $("finish-stage").hidden = phase !== "finish";
  $("idea-list").hidden = phase === "remix" || phase === "twist" || phase === "finish";
  $("workshop-footer").hidden = phase === "finish";
  $("step-imagine").classList.toggle("active", phase === "imagine" || phase === "select");
  $("step-imagine").classList.toggle("done", phase === "remix" || phase === "twist" || phase === "finish");
  $("step-remix").classList.toggle("active", phase === "remix");
  $("step-remix").classList.toggle("done", phase === "twist" || phase === "finish");
  $("step-twist").classList.toggle("active", phase === "twist");
  $("step-twist").classList.toggle("done", phase === "finish");
  $("step-finish").classList.toggle("active", phase === "finish");

  if (phase === "imagine") {
    $("phase-eyebrow").textContent = "ЭТАП 1 · РАЗОГРЕВ ВООБРАЖЕНИЯ";
    $("phase-title").textContent = "Найди три пути";
    $("phase-description").textContent = "Придумай три разных способа вернуть тени. Не оценивай идеи сразу: сначала дай им появиться.";
    $("phase-token").textContent = "💭 × 3";
    $("inline-feedback").textContent = "Заполни три карточки — коротких фраз достаточно.";
    $("action-button").textContent = "Показать идеи агенту →";
  } else if (phase === "select") {
    $("phase-eyebrow").textContent = "ЭТАП 1 · ВЫБЕРИ ИСКРУ";
    $("phase-title").textContent = "Какая идея зовёт дальше?";
    $("phase-description").textContent = "Нет лучшей или худшей — выбери ту, которую интереснее всего раскрутить.";
    $("phase-token").textContent = "✨ 1 ИСКРА";
    $("inline-feedback").textContent = state.selectedIdea === null ? "Нажми на одну из трёх идей." : "Искра выбрана. Готова к неожиданному повороту?";
    $("action-button").textContent = "Перемешать идеи →";
  } else if (phase === "remix") {
    $("phase-eyebrow").textContent = "ЭТАП 2 · НЕОЖИДАННАЯ СВЯЗЬ";
    $("phase-title").textContent = "Позови помощника из другой вселенной";
    $("phase-description").textContent = "Выбери карту и добавь её свойство в свою задумку. Неожиданная смесь может открыть новый путь.";
    $("phase-token").textContent = "🔗 МИКС";
    $("inline-feedback").textContent = state.selectedSpark ? `В идее уже есть ${state.selectedSpark.name}.` : "Выбери карту-искру и придумай, что она изменит.";
    $("action-button").textContent = "Открыть новое условие ⚡";
  } else if (phase === "twist") {
    $("phase-eyebrow").textContent = "ЭТАП 3 · ГИБКОСТЬ МЫШЛЕНИЯ";
    $("phase-title").textContent = "План меняется на ходу!";
    $("phase-description").textContent = "Сохрани то, что тебе нравится, и найди новый ход под неожиданное условие.";
    $("phase-token").textContent = "🪄 ПОВОРОТ";
    $("inline-feedback").textContent = "Твоя идея может измениться — это часть изобретения.";
    $("action-button").textContent = "Раскрыть дело ✦";
  } else {
    $("phase-eyebrow").textContent = "ТВОЯ КАРТА МЫШЛЕНИЯ";
    $("phase-title").textContent = "Смотри, какой путь ты прошёл";
    $("phase-description").textContent = "Сохрани свою искру и забери её в следующее дело.";
    $("phase-token").textContent = "✦ ДЕЛО №01";
  }
  updateAction();
}

function updateAction() {
  const action = $("action-button");
  if (state.phase === "imagine") action.disabled = fields.some((field) => field.value.trim().length < 5);
  else if (state.phase === "select") action.disabled = state.selectedIdea === null;
  else if (state.phase === "remix") action.disabled = !state.selectedSpark || $("remix-answer").value.trim().length < 8;
  else if (state.phase === "twist") action.disabled = $("evolved-answer").value.trim().length < 8;
  else action.disabled = true;
}

function renderIdeaChoices() {
  const list = $("idea-list");
  list.innerHTML = state.ideas.map((idea, index) => `<button class="idea-choice ${state.selectedIdea === index ? "selected" : ""}" type="button" data-idea="${index}" aria-pressed="${state.selectedIdea === index}"><span class="idea-number">ИСКРА 0${index + 1}</span><span>${escapeHTML(idea)}</span><b>${state.selectedIdea === index ? "ВЫБРАНО ✦" : "ВЫБРАТЬ ИСКРУ →"}</b></button>`).join("");
  list.querySelectorAll("[data-idea]").forEach((button) => button.addEventListener("click", () => {
    state.selectedIdea = Number(button.dataset.idea);
    renderIdeaChoices();
    setPhase("select");
  }));
}

function renderSparkCards() {
  $("spark-cards").innerHTML = sparks.map((spark) => `<button class="spark-card ${state.selectedSpark?.id === spark.id ? "selected" : ""}" type="button" data-spark="${spark.id}" aria-pressed="${state.selectedSpark?.id === spark.id}"><span>${spark.icon}</span>${spark.name}</button>`).join("");
  $("spark-cards").querySelectorAll("[data-spark]").forEach((button) => button.addEventListener("click", () => {
    state.selectedSpark = sparks.find((spark) => spark.id === button.dataset.spark);
    $("spark-cards").querySelectorAll("[data-spark]").forEach((card) => {
      const selected = card.dataset.spark === state.selectedSpark.id;
      card.classList.toggle("selected", selected);
      card.setAttribute("aria-pressed", String(selected));
    });
    setPhase("remix");
  }));
}

function showRemix() {
  $("chosen-idea").textContent = `Твоя искра: «${state.ideas[state.selectedIdea]}»`;
  renderSparkCards();
  $("remix-answer").value = state.remix;
  setPhase("remix");
}

function revealTwist() {
  state.remix = $("remix-answer").value.trim();
  state.twist = twists[Math.floor(Math.random() * twists.length)];
  $("remix-recap").textContent = `Твой микс: «${state.remix}»`;
  $("twist-title").textContent = state.twist.title;
  $("twist-description").textContent = state.twist.description;
  $("evolved-answer").value = state.evolved;
  setPhase("twist");
}

function revealCase() {
  state.evolved = $("evolved-answer").value.trim();
  $("thinking-map").innerHTML = `<div class="map-chip"><b>3 ВАРИАНТА</b>${escapeHTML(state.ideas[state.selectedIdea])}</div><div class="map-chip"><b>НОВАЯ СВЯЗЬ · ${state.selectedSpark.icon} ${escapeHTML(state.selectedSpark.name.toUpperCase())}</b>${escapeHTML(state.remix)}</div><div class="map-chip"><b>ПОСЛЕ ПОВОРОТА</b>${escapeHTML(state.evolved)}</div>`;
  setPhase("finish");
}

function escapeHTML(value) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function handleAction() {
  if (state.phase === "imagine") {
    state.ideas = fields.map((field) => field.value.trim());
    state.selectedIdea = null;
    renderIdeaChoices();
    setPhase("select");
  } else if (state.phase === "select") showRemix();
  else if (state.phase === "remix") revealTwist();
  else if (state.phase === "twist") revealCase();
}

async function copyCase() {
  const text = `IDEA FORGE · Дело раскрыто!\nМоя искра: ${state.ideas[state.selectedIdea]}\nМикс с ${state.selectedSpark.name}: ${state.remix}\nПосле неожиданного условия: ${state.evolved}`;
  try {
    await navigator.clipboard.writeText(text);
    $("share-feedback").textContent = "Твоя идея скопирована. Поделись ею или сохрани!";
  } catch {
    $("share-feedback").textContent = "Браузер запретил копирование. Выдели идею на карточке и скопируй вручную.";
  }
}

function restart() {
  fields.forEach((field) => { field.value = ""; field.disabled = false; });
  $("idea-list").innerHTML = `<label class="idea-input-card"><span class="idea-number">01</span><span class="idea-placeholder">А если попробовать…</span><textarea id="idea-1" maxlength="240" placeholder="Напиши первую идею своими словами" aria-label="Первая идея"></textarea></label><label class="idea-input-card"><span class="idea-number">02</span><span class="idea-placeholder">А если совсем иначе…</span><textarea id="idea-2" maxlength="240" placeholder="Теперь придумай другой путь" aria-label="Вторая идея"></textarea></label><label class="idea-input-card"><span class="idea-number">03</span><span class="idea-placeholder">А если нарушить правила…</span><textarea id="idea-3" maxlength="240" placeholder="Третья идея может быть самой странной" aria-label="Третья идея"></textarea></label>`;
  fields.splice(0, fields.length, $("idea-1"), $("idea-2"), $("idea-3"));
  fields.forEach((field) => field.addEventListener("input", updateAction));
  state.ideas = []; state.selectedIdea = null; state.selectedSpark = null; state.remix = ""; state.evolved = ""; state.twist = null;
  $("remix-answer").value = ""; $("evolved-answer").value = ""; $("share-feedback").textContent = ""; $("reflection-note").textContent = "Выбери мыслительный ход, который пригодится в следующем деле.";
  $("reflection-options").querySelectorAll("button").forEach((button) => button.classList.remove("selected"));
  setPhase("imagine");
}

$("action-button").addEventListener("click", handleAction);
$("restart-button").addEventListener("click", restart);
$("copy-case").addEventListener("click", copyCase);
fields.forEach((field) => field.addEventListener("input", updateAction));
$("remix-answer").addEventListener("input", updateAction);
$("evolved-answer").addEventListener("input", updateAction);
$("reflection-options").querySelectorAll("button").forEach((button) => button.addEventListener("click", () => {
  $("reflection-options").querySelectorAll("button").forEach((option) => option.classList.remove("selected"));
  button.classList.add("selected");
  $("reflection-note").textContent = "Заметил этот ход — в следующем деле попробуй применить его ещё смелее.";
}));
setPhase("imagine");
