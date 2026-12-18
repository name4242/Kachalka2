// Интерфейс: собираем настройки, вызываем логику, показываем результат.

// --- Блок с чекбоксами инвентаря ---
const equipmentBox = document.getElementById("equipment");
for (const item of EQUIPMENT) {
  const label = document.createElement("label");
  label.className = "chip";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = item;
  const span = document.createElement("span");
  span.textContent = item;
  label.append(input, span);
  equipmentBox.append(label);
}

// --- Ползунок времени ---
const minutesInput = document.getElementById("minutes");
const minutesOut = document.getElementById("minutes-out");
minutesInput.addEventListener("input", function () {
  minutesOut.textContent = minutesInput.value;
});

// --- Переключатели цели ---
const goalsBox = document.getElementById("goals");
let goalKey = "сила";
for (const key of Object.keys(GOALS)) {
  const labelEl = document.createElement("label");
  labelEl.className = "radio";
  const input = document.createElement("input");
  input.type = "radio";
  input.name = "goal";
  input.value = key;
  if (key === goalKey) input.checked = true;
  input.addEventListener("change", function () { goalKey = input.value; });
  const span = document.createElement("span");
  span.textContent = GOALS[key];
  labelEl.append(input, span);
  goalsBox.append(labelEl);
}

// --- Кнопка «Собрать тренировку» ---
let lastPlan = null;
const resultBox = document.getElementById("result");
const planBox = document.getElementById("plan");
const errorBox = document.getElementById("error");

document.getElementById("build").addEventListener("click", function () {
  const available = Array.from(document.querySelectorAll("#equipment input:checked"))
    .map(function (cb) { return cb.value; });
  const plan = buildWorkout(available, Number(minutesInput.value), goalKey);

  lastPlan = plan;
  resultBox.classList.remove("hidden");
  planBox.innerHTML = "";
  errorBox.classList.add("hidden");

  if (!plan) {
    errorBox.classList.remove("hidden");
    return;
  }

  planBox.innerHTML =
    '<p class="ok">Готово! Примерно <b>' + plan.total + " минут</b> тренировки.</p>" +
    "<h3>🔥 Разминка — " + plan.warmTotal + " мин</h3>" +
    listHtml(plan.warm) +
    "<h3>💪 Основная часть — " + plan.mainTotal + " мин</h3>" +
    detailsHtml(plan.main) +
    "<h3>🧘 Заминка — " + plan.stretchTotal + " мин</h3>" +
    listHtml(plan.stretch);
});

function listHtml(list) {
  return "<ul>" + list.map(function (ex) {
    return "<li><b>" + ex.name + "</b> — " + ex.scheme + "</li>";
  }).join("") + "</ul>";
}

function detailsHtml(list) {
  return list.map(function (ex, i) {
    return "<details><summary>" + (i + 1) + ". " + ex.name + " — " + ex.scheme +
      " (~" + ex.dur + " мин)</summary>" +
      "<p><b>Группа мышц:</b> " + ex.group + ".<br><b>Как делать:</b> " + ex.tip + "</p></details>";
  }).join("");
}

// --- Кнопка «Скачать план в .txt» ---
document.getElementById("download").addEventListener("click", function () {
  if (!lastPlan) return;
  const blob = new Blob([planToText(lastPlan)], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "trenirovka.txt";
  link.click();
  URL.revokeObjectURL(link.href);
});
