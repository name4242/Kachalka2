// Логика подбора тренировки: фильтр упражнений и сборка плана.
// Используется приложением (app.js), ничего не знает про интерфейс.

// Инвентарь, который можно отметить в интерфейсе
const EQUIPMENT = ["гантели", "гири", "резинки", "турник", "скакалка", "коврик", "стул", "фитбол", "утяжелители"];

// Цели тренировки: ключ -> подпись в интерфейсе
const GOALS = {
  "сила": "Мышцы и сила",
  "кардио": "Похудение и выносливость",
  "форма": "Общая форма и тонус",
};

const GROUPS = ["Ноги", "Грудь", "Спина", "Плечи", "Руки", "Пресс", "Кардио"];

// filters — необязательный объект с фильтрами:
//   noFloor: true   — исключить упражнения, которые делаются на полу
//   upperOnly: true — только верх тела (без ног и кардио)
//   noJump: true    — без прыжков (тихая тренировка)
//   easyOnly: true  — только простые упражнения (уровень «новичок»)
function filterExercises(available, goal, filters) {
  filters = filters || {};
  const avail = new Set(available);
  return EXERCISES.filter(function (ex) {
    // какого инвентаря не хватает — если хоть что-то, упражнение не подходит
    for (const item of ex.equipment) {
      if (!avail.has(item)) return false;
    }
    // при цели "форма" подходят все упражнения, иначе — по метке
    if (goal !== "форма" && !ex.goals.includes(goal)) return false;
    if (filters.noFloor && ex.floor) return false;
    if (filters.upperOnly && (ex.group === "Ноги" || ex.group === "Кардио")) return false;
    if (filters.noJump && ex.jump) return false;
    if (filters.easyOnly && ex.level !== "новичок") return false;
    return true;
  });
}

function buildWorkout(available, minutes, goal, filters) {
  // Собирает план: разминка -> основная часть -> заминка.
  const avail = new Set(available);
  // разминка и заминка тоже уважают фильтры (например, «без прыжков»)
  const warm = EXERCISES.filter(function (ex) {
    if (ex.group !== "Разминка") return false;
    if (!ex.equipment.every(function (i) { return avail.has(i); })) return false;
    if (filters && filters.noJump && ex.jump) return false;
    return true;
  });
  const stretch = EXERCISES.filter(function (ex) { return ex.group === "Заминка"; });
  const candidates = filterExercises(available, goal, filters).filter(function (ex) {
    return ex.group !== "Разминка" && ex.group !== "Заминка";
  });
  if (candidates.length === 0) return null;

  // На разминку и заминку уходит 8 минут, остальное — на основную часть
  const budget = Math.max(10, minutes - 8);

  const groups = GROUPS.filter(function (g) {
    return candidates.some(function (ex) { return ex.group === g; });
  });
  shuffle(groups);

  const used = new Set();
  const main = [];
  let total = 0;
  let idx = 0, misses = 0;
  while (total < budget - 1 && main.length < 12 && misses < groups.length * 2) {
    const group = groups[idx % groups.length];
    const pool = candidates.filter(function (ex) {
      return ex.group === group && !used.has(ex.name);
    });
    if (pool.length === 0) { idx++; misses++; continue; }
    const ex = pool[Math.floor(Math.random() * pool.length)];
    if (total + ex.dur <= budget) {
      main.push(ex);
      used.add(ex.name);
      total += ex.dur;
      misses = 0;
    } else {
      misses++;
    }
    idx++;
  }

  // Совсем мало — добираем что есть
  if (main.length < 2) {
    for (const ex of candidates) {
      if (!used.has(ex.name) && total + ex.dur <= budget + 3) {
        main.push(ex);
        used.add(ex.name);
        total += ex.dur;
      }
      if (main.length >= 2) break;
    }
  }

  function sum(list) { return list.reduce(function (s, ex) { return s + ex.dur; }, 0); }
  return {
    warm: warm,
    warmTotal: sum(warm),
    main: main,
    mainTotal: total,
    stretch: stretch,
    stretchTotal: sum(stretch),
    total: sum(warm) + total + sum(stretch),
  };
}

function shuffle(list) {
  // Перемешивание Фишера–Йетса
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
}

function planToText(plan) {
  // План тренировки в виде обычного текста (для скачивания)
  const lines = ["ТВОЯ ТРЕНИРОВКА (~" + plan.total + " минут)", ""];
  lines.push("Разминка (" + plan.warmTotal + " мин):");
  for (const ex of plan.warm) lines.push("  - " + ex.name + " (" + ex.scheme + ")");
  lines.push("");
  lines.push("Основная часть (" + plan.mainTotal + " мин):");
  plan.main.forEach(function (ex, i) {
    lines.push("  " + (i + 1) + ". " + ex.name + " — " + ex.scheme + " (~" + ex.dur + " мин)");
  });
  lines.push("");
  lines.push("Заминка (" + plan.stretchTotal + " мин):");
  for (const ex of plan.stretch) lines.push("  - " + ex.name + " (" + ex.scheme + ")");
  lines.push("");
  lines.push("Собрано на сайте «Домашняя тренировка»");
  return lines.join("\n");
}
