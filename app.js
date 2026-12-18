// Интерфейс: настройки, таймер, история и прогресс.
// Логика подбора — в workout.js, данные — в exercises.js.

// ================= Хранение (localStorage) =================
const HISTORY_KEY = "hw_history";

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch (e) { return []; }
}
function saveHistory(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}

// Сколько раз сделано каждое упражнение: считается по истории
function doneCounts() {
  const counts = {};
  for (const entry of loadHistory()) {
    for (const item of entry.items) {
      if (item.done) counts[item.name] = (counts[item.name] || 0) + 1;
    }
  }
  return counts;
}

// ================= Настройки =================

// --- Чекбоксы инвентаря ---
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

// --- Дополнительные фильтры ---
function filterChecked(id) {
  return document.getElementById(id).checked;
}

// ================= Таймер =================
const timerDisplay = document.getElementById("timer-display");
const TIMER_PRESETS = [[30, "30 с"], [45, "45 с"], [60, "1 мин"], [90, "1,5 мин"], [120, "2 мин"]];
const REST_SECONDS = 45; // сколько даём на отдых по кнопке «⏱» у упражнения

const timer = {
  remain: 45,
  id: null,
  start: function (seconds) {
    this.remain = seconds;
    this.show();
    if (this.id) clearInterval(this.id);
    this.id = setInterval(this.tick.bind(this), 1000);
    document.getElementById("timer-start").textContent = "Пауза";
  },
  tick: function () {
    this.remain--;
    this.show();
    if (this.remain <= 0) {
      clearInterval(this.id);
      this.id = null;
      beep();
      document.getElementById("timer-start").textContent = "Старт";
    }
  },
  toggle: function () {
    if (this.id) { // идёт отсчёт — ставим на паузу
      clearInterval(this.id);
      this.id = null;
      document.getElementById("timer-start").textContent = "Продолжить";
    } else {
      this.id = setInterval(this.tick.bind(this), 1000);
      document.getElementById("timer-start").textContent = "Пауза";
    }
  },
  reset: function () {
    if (this.id) clearInterval(this.id);
    this.id = null;
    this.remain = 45;
    this.show();
    document.getElementById("timer-start").textContent = "Старт";
  },
  show: function () {
    const m = Math.floor(this.remain / 60);
    const s = this.remain % 60;
    timerDisplay.textContent =
      (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  },
};

// Сигнал «время вышло» — три коротких писка без внешних файлов
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 400, 800].forEach(function (delay) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.value = 0.2;
      osc.start(ctx.currentTime + delay / 1000);
      osc.stop(ctx.currentTime + delay / 1000 + 0.2);
    });
  } catch (e) { /* звук не критичен */ }
}

// Кнопки-пресеты таймера
const presetsBox = document.getElementById("timer-presets");
for (const [sec, label] of TIMER_PRESETS) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "secondary small";
  btn.textContent = label;
  btn.addEventListener("click", function () { timer.start(sec); });
  presetsBox.append(btn);
}
document.getElementById("timer-start").addEventListener("click", function () { timer.toggle(); });
document.getElementById("timer-reset").addEventListener("click", function () { timer.reset(); });

// ================= Сборка плана =================
let lastPlan = null;
const resultBox = document.getElementById("result");
const planBox = document.getElementById("plan");
const errorBox = document.getElementById("error");

document.getElementById("build").addEventListener("click", function () {
  const available = Array.from(document.querySelectorAll("#equipment input:checked"))
    .map(function (cb) { return cb.value; });
  const filters = {
    noFloor: filterChecked("floor-filter"),
    upperOnly: filterChecked("upper-filter"),
    noJump: filterChecked("jump-filter"),
    easyOnly: filterChecked("level-filter"),
  };
  const plan = buildWorkout(available, Number(minutesInput.value), goalKey, filters);

  lastPlan = plan;
  resultBox.classList.remove("hidden");
  errorBox.classList.add("hidden");

  if (!plan) {
    planBox.innerHTML = "";
    errorBox.classList.remove("hidden");
    return;
  }

  const counts = doneCounts();
  planBox.innerHTML =
    '<p class="ok">Готово! Примерно <b>' + plan.total + " минут</b> тренировки.</p>" +
    "<h3>🔥 Разминка — " + plan.warmTotal + " мин</h3>" +
    listHtml(plan.warm) +
    "<h3>💪 Основная часть — " + plan.mainTotal + " мин</h3>" +
    detailsHtml(plan.main, counts) +
    "<h3>🧘 Заминка — " + plan.stretchTotal + " мин</h3>" +
    listHtml(plan.stretch);
});

function listHtml(list) {
  return "<ul>" + list.map(function (ex) {
    return "<li><b>" + ex.name + "</b> — " + ex.scheme + "</li>";
  }).join("") + "</ul>";
}

function detailsHtml(list, counts) {
  return list.map(function (ex, i) {
    const doneInfo = counts[ex.name]
      ? "<b>Сделано раз:</b> " + counts[ex.name] + "<br>"
      : "";
    return "<details><summary>" + (i + 1) + ". " + ex.name + " — " + ex.scheme +
      " (~" + ex.dur + " мин)</summary>" +
      "<p>" + doneInfo + "<b>Группа мышц:</b> " + ex.group + ".<br><b>Как делать:</b> " + ex.tip + "</p></details>" +
      '<div class="done-row">' +
      '<label><input type="checkbox" class="done-cb" data-name="' + ex.name + '"> Выполнено</label>' +
      '<button type="button" class="secondary small rest-btn" data-sec="' + REST_SECONDS + '">⏱ Отдых ' + REST_SECONDS + ' с</button>' +
      "</div>";
  }).join("");
}

// Галочки «выполнено» и кнопки отдыха внутри плана — через делегирование
planBox.addEventListener("click", function (event) {
  if (event.target.classList.contains("rest-btn")) {
    timer.start(Number(event.target.dataset.sec));
  }
});

// ================= Сохранение в историю =================
document.getElementById("save").addEventListener("click", function () {
  if (!lastPlan) return;
  const doneMap = {};
  planBox.querySelectorAll(".done-cb").forEach(function (cb) {
    doneMap[cb.dataset.name] = cb.checked;
  });
  const entry = {
    date: new Date().toLocaleDateString("ru-RU"),
    time: new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    total: lastPlan.total,
    params: {
      minutes: Number(minutesInput.value),
      goal: GOALS[goalKey],
      available: Array.from(document.querySelectorAll("#equipment input:checked"))
        .map(function (cb) { return cb.value; }),
    },
    items: lastPlan.main.map(function (ex) {
      return { name: ex.name, done: !!doneMap[ex.name] };
    }),
  };
  const history = loadHistory();
  history.push(entry);
  saveHistory(history);
  renderHistory();
  document.getElementById("save-confirmation").classList.remove("hidden");
  setTimeout(function () {
    document.getElementById("save-confirmation").classList.add("hidden");
  }, 3000);
});

document.getElementById("download").addEventListener("click", function () {
  if (!lastPlan) return;
  const blob = new Blob([planToText(lastPlan)], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "trenirovka.txt";
  link.click();
  URL.revokeObjectURL(link.href);
});

// ================= История и прогресс =================
document.getElementById("clear-history").addEventListener("click", function () {
  if (confirm("Точно удалить всю историю тренировок?")) {
    saveHistory([]);
    renderHistory();
  }
});

// Удаление отдельной записи и клики по истории — делегирование
document.getElementById("history-list").addEventListener("click", function (event) {
  if (event.target.classList.contains("delete-entry")) {
    const idx = Number(event.target.dataset.idx);
    const history = loadHistory();
    history.splice(idx, 1);
    saveHistory(history);
    renderHistory();
  }
});

function renderHistory() {
  const box = document.getElementById("history-list");
  const history = loadHistory();
  const counts = doneCounts();

  // Прогресс: топ-5 упражнений по числу выполнений
  const top = Object.entries(counts).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
  let html = "";
  if (top.length > 0) {
    html += "<p class='progress-line'><b>Мой прогресс:</b> " + top.map(function (pair) {
      return pair[0] + " — " + pair[1] + " раз";
    }).join(" · ") + "</p>";
  }

  if (history.length === 0) {
    html += "<p class='muted'>Пока пусто. Собери тренировку и нажми «Сохранить в историю».</p>";
  } else {
    // Свежие тренировки сверху
    history.slice().reverse().forEach(function (entry, revIdx) {
      const idx = history.length - 1 - revIdx;
      const doneCount = entry.items.filter(function (i) { return i.done; }).length;
      html += "<details class='history-entry'>" +
        "<summary>" + entry.date + ", " + entry.time + " — " + entry.total + " мин (" +
        doneCount + "/" + entry.items.length + " выполнено)</summary>" +
        "<ul>" + entry.items.map(function (item) {
          return "<li>" + (item.done ? "✅ " : "⬜ ") + item.name + "</li>";
        }).join("") + "</ul>" +
        "<button type='button' class='secondary small delete-entry' data-idx='" + idx + "'>Удалить</button>" +
        "</details>";
    });
  }
  box.innerHTML = html;
}

renderHistory();
