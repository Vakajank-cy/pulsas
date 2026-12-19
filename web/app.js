/* Pulsas: phone health check. Battery health and wear, storage, memory, heat, how much the phone is used,
   and tests for the screen, touch, speaker, microphone, vibration, flashlight, sensors and buttons.
   On Android and iPhone the app gives real numbers through a small bridge; in a browser it shows what the browser knows. */
'use strict';
const VERSION = '1.0.0';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('pulsas.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pulsas.' + k, JSON.stringify(v)); } catch {} },
};

// ---------- talking to the phone ----------
const Native = {
  kind: window.PulsasAndroid ? 'android' : window.webkit?.messageHandlers?.pulsas ? 'ios' : 'web',
  n: 0, wait: {},
  call(cmd, arg) {
    if (this.kind === 'android') {
      try { const f = window.PulsasAndroid[cmd]; if (!f) return Promise.resolve(null); const r = arg === undefined ? f.call(window.PulsasAndroid) : f.call(window.PulsasAndroid, String(arg)); return Promise.resolve(typeof r === 'string' && /^[[{]/.test(r) ? JSON.parse(r) : r); } catch (e) { return Promise.resolve(null); }
    }
    if (this.kind === 'ios') {
      const id = ++this.n;
      return new Promise((res) => { this.wait[id] = res; window.webkit.messageHandlers.pulsas.postMessage({ id, cmd, arg: arg ?? null }); setTimeout(() => { if (this.wait[id]) { delete this.wait[id]; res(null); } }, 5000); });
    }
    return Promise.resolve(null);
  },
};
window.__pulsas = (id, json) => { const f = Native.wait[id]; if (f) { delete Native.wait[id]; try { f(typeof json === 'string' ? JSON.parse(json) : json); } catch { f(null); } } };
window.__pulsasKey = (k) => { const el = $('#keyLog'); if (el) { el.insertAdjacentHTML('afterbegin', `<div class="kv"><span>${new Date().toLocaleTimeString()}</span><b>${esc(k)}</b></div>`); } };

async function webInfo() {
  const info = { platform: 'web', device: { model: navigator.userAgentData?.platform || navigator.platform || '', os: navigator.userAgent }, cpu: { cores: navigator.hardwareConcurrency || null }, memory: {}, battery: {}, display: {} };
  if (navigator.deviceMemory) info.memory.total = navigator.deviceMemory * 1073741824;
  try { const b = await navigator.getBattery(); info.battery = { level: Math.round(b.level * 100), status: b.charging ? 'charging' : 'discharging' }; } catch {}
  info.display = { w: Math.round(screen.width * devicePixelRatio), h: Math.round(screen.height * devicePixelRatio), dpr: devicePixelRatio };
  return info;
}
async function getInfo() { return Native.kind === 'web' ? webInfo() : (await Native.call('info')) || webInfo(); }

// ---------- words ----------
const T = {
  lt: {
    overview: 'Apžvalga', battery: 'Baterija', storage: 'Atmintis', usage: 'Naudojimas', tests: 'Testai', info: 'Info',
    score: 'Telefono sveikata', great: 'Puiki būklė', good: 'Gera būklė', fair: 'Vidutinė būklė', bad: 'Reikia dėmesio', todo: 'Ką verta padaryti', allGood: 'Viskas gerai! Nieko daryti nereikia.',
    level: 'Įkrova', status: 'Būsena', charging: 'Kraunasi', discharging: 'Išsikrauna', full: 'Pilna', notCharging: 'Nekraunama', unknown: 'Nežinoma',
    health: 'Baterijos būklė', healthEst: 'Talpa (apytiksliai)', design: 'Gamyklinė talpa', now: 'Dabartinė talpa', cycles: 'Įkrovimo ciklai', temp: 'Temperatūra', voltage: 'Įtampa', tech: 'Technologija', current: 'Srovė', source: 'Kroviklis',
    hGood: 'Gera', hOver: 'Perkaitusi', hDead: 'Sugedusi', hOverV: 'Per didelė įtampa', hCold: 'Per šalta', hFail: 'Gedimas',
    plugAC: 'Tinklo kroviklis', plugUSB: 'USB', plugWireless: 'Belaidis', plugDock: 'Stovas', none: '–',
    history: 'Įkrovos istorija (kol programa atidaryta)', capHistory: 'Talpos įvertinimai',
    estNote: 'Talpa apskaičiuojama iš telefono pateikiamų skaičių. Tiksliausia, kai baterija beveik pilna. Kai kurie telefonai šių skaičių nepateikia.',
    iosBattery: 'iPhone baterijos būklę rasi: Nustatymai → Baterija → Baterijos būklė ir įkrovimas.',
    tipsBattery: 'Kad baterija tarnautų ilgiau', btips: ['Laikyk įkrovą tarp 20 % ir 80 %.', 'Nekrauk karštoje vietoje ir nežaisk kraudamas.', 'Naudok gerą kroviklį ir kabelį.', 'Ilgam padėdamas, palik apie 50 % įkrovos.'],
    internal: 'Vidinė atmintis', used: 'Užimta', free: 'Laisva', total: 'Iš viso', ram: 'Operatyvioji atmintis (RAM)', apps: 'Programos', data: 'Duomenys', cache: 'Talpykla (cache)', appCount: 'Įdiegtų programų',
    screenTime: 'Ekrano laikas šiandien', unlocks: 'Atrakinta kartų', topApps: 'Daugiausia naudotos šiandien', week: 'Ekrano laikas per savaitę', needAccess: 'Kad matytum, kiek ir kokias programas naudoji, leisk Pulsas matyti naudojimo duomenis.', grant: 'Leisti', onlyAndroid: 'Šie duomenys yra tik Android telefonuose. iPhone: Nustatymai → Ekrano laikas.',
    uptime: 'Veikia be perkrovimo', model: 'Modelis', maker: 'Gamintojas', android: 'Android versija', ios: 'iOS versija', patch: 'Saugumo atnaujinimas', built: 'Sistemos data', cpu: 'Procesorius', cores: 'Branduoliai', display: 'Ekranas', refresh: 'Atnaujinimo dažnis', sensors: 'Jutikliai', thermal: 'Įkaitimas', lowPower: 'Energijos taupymas', network: 'Ryšys', copy: 'Kopijuoti ataskaitą', copied: 'Nukopijuota',
    th: ['Vėsus', 'Šiltas', 'Šiltokas', 'Karštas', 'Labai karštas', 'Kritinis', 'Išsijungs'],
    tScreen: 'Ekranas', tScreenD: 'Spalvos, negyvi taškai', tTouch: 'Lietimas', tTouchD: 'Perbrauk visus langelius', tSpeaker: 'Garsiakalbis', tSpeakerD: 'Kairė, dešinė', tMic: 'Mikrofonas', tMicD: 'Pasakyk ką nors', tVib: 'Vibracija', tVibD: 'Ar jauti?', tTorch: 'Žibintuvėlis', tTorchD: 'Įjungti / išjungti', tSensor: 'Jutikliai', tSensorD: 'Pakreipk telefoną', tKeys: 'Mygtukai', tKeysD: 'Garso mygtukai', tMulti: 'Keli pirštai', tMultiD: 'Kiek pirštų mato',
    works: 'Veikia', broken: 'Neveikia', tapNext: 'Paliesk – kita spalva. Ieškok taškų, kurie nesikeičia.', touchHint: 'Perbrauk pirštu per visus langelius. Uždaryk – du kartus paliesk viršuje.', done: 'Baigta', left: 'Kairė', right: 'Dešinė', both: 'Abu', speak: 'Kalbėk…', fingers: 'pirštai', pressKeys: 'Spausk garso mygtukus', tilt: 'Pakreipk telefoną', noSensor: 'Jutiklių duomenų nėra', close: 'Uždaryti', notHere: 'Šiame įrenginyje neveikia',
    rRestart: 'Perkrauk telefoną', rRestartD: (d) => `Telefonas veikia jau ${d} d. be perkrovimo. Perkrovimas atlaisvina atmintį ir pagreitina.`,
    rStorage: 'Atlaisvink vietos', rStorageD: (p) => `Liko tik ${p}% laisvos vietos. Ištrink nereikalingus vaizdo įrašus, programas ir talpyklą.`,
    rBattery: 'Baterija susidėvėjusi', rBatteryD: (p) => `Talpa apie ${p}% gamyklinės. Jei telefonas greitai išsikrauna, verta pakeisti bateriją.`,
    rCycles: 'Daug įkrovimo ciklų', rCyclesD: (n) => `${n} ciklų. Dauguma baterijų pradeda silpti po 500–800 ciklų.`,
    rHot: 'Telefonas įkaitęs', rHotD: 'Uždaryk sunkias programas, nekrauk ir padėk į vėsesnę vietą.',
    rPatch: 'Senas saugumo atnaujinimas', rPatchD: (m) => `Paskutinis saugumo atnaujinimas prieš ${m} mėn. Patikrink: Nustatymai → Sistemos naujinimai.`,
    rRam: 'Mažai laisvos RAM', rRamD: 'Uždaryk programas, kurių nenaudoji.',
    rScreen: 'Daug ekrano laiko', rScreenD: (h) => `Šiandien ekranas įjungtas ${h}. Padaryk pertrauką akims.`,
    webNote: 'Naršyklėje matosi tik dalis duomenų. Įsidiek Pulsas programėlę telefone, kad matytum viską.',
    days: 'd.', hours: 'val.', min: 'min.', refresh: 'Atnaujinti', about: 'Pulsas – nemokama atviro kodo programa. Duomenys niekur nesiunčiami.',
  },
  en: {
    overview: 'Overview', battery: 'Battery', storage: 'Storage', usage: 'Usage', tests: 'Tests', info: 'Info',
    score: 'Phone health', great: 'Great condition', good: 'Good condition', fair: 'Fair condition', bad: 'Needs attention', todo: 'Worth doing', allGood: 'All good! Nothing to do.',
    level: 'Charge', status: 'Status', charging: 'Charging', discharging: 'Discharging', full: 'Full', notCharging: 'Not charging', unknown: 'Unknown',
    health: 'Battery condition', healthEst: 'Capacity (estimate)', design: 'Design capacity', now: 'Capacity now', cycles: 'Charge cycles', temp: 'Temperature', voltage: 'Voltage', tech: 'Technology', current: 'Current', source: 'Charger',
    hGood: 'Good', hOver: 'Overheated', hDead: 'Dead', hOverV: 'Over voltage', hCold: 'Too cold', hFail: 'Failure',
    plugAC: 'Wall charger', plugUSB: 'USB', plugWireless: 'Wireless', plugDock: 'Dock', none: '–',
    history: 'Charge history (while the app is open)', capHistory: 'Capacity estimates',
    estNote: 'Capacity is worked out from numbers the phone reports. It is most accurate when the battery is nearly full. Some phones do not report these numbers.',
    iosBattery: 'On iPhone, see Settings → Battery → Battery Health & Charging.',
    tipsBattery: 'Make the battery last longer', btips: ['Keep the charge between 20% and 80%.', 'Do not charge in a hot place or play while charging.', 'Use a good charger and cable.', 'When storing the phone, leave it at about 50%.'],
    internal: 'Internal storage', used: 'Used', free: 'Free', total: 'Total', ram: 'Memory (RAM)', apps: 'Apps', data: 'Data', cache: 'Cache', appCount: 'Installed apps',
    screenTime: 'Screen time today', unlocks: 'Unlocks', topApps: 'Most used today', week: 'Screen time this week', needAccess: 'To see how much and which apps you use, allow Pulsas to see usage data.', grant: 'Allow', onlyAndroid: 'This is only on Android. On iPhone: Settings → Screen Time.',
    uptime: 'Running without restart', model: 'Model', maker: 'Maker', android: 'Android version', ios: 'iOS version', patch: 'Security update', built: 'System date', cpu: 'Processor', cores: 'Cores', display: 'Screen', refresh: 'Refresh rate', sensors: 'Sensors', thermal: 'Heat', lowPower: 'Low power mode', network: 'Network', copy: 'Copy report', copied: 'Copied',
    th: ['Cool', 'Warm', 'Quite warm', 'Hot', 'Very hot', 'Critical', 'Shutting down'],
    tScreen: 'Screen', tScreenD: 'Colours, dead pixels', tTouch: 'Touch', tTouchD: 'Swipe over every cell', tSpeaker: 'Speaker', tSpeakerD: 'Left, right', tMic: 'Microphone', tMicD: 'Say something', tVib: 'Vibration', tVibD: 'Can you feel it?', tTorch: 'Flashlight', tTorchD: 'On / off', tSensor: 'Sensors', tSensorD: 'Tilt the phone', tKeys: 'Buttons', tKeysD: 'Volume buttons', tMulti: 'Multi-touch', tMultiD: 'How many fingers',
    works: 'Works', broken: 'Broken', tapNext: 'Tap for the next colour. Look for dots that do not change.', touchHint: 'Swipe over every cell. To close, double-tap the top.', done: 'Done', left: 'Left', right: 'Right', both: 'Both', speak: 'Speak…', fingers: 'fingers', pressKeys: 'Press the volume buttons', tilt: 'Tilt the phone', noSensor: 'No sensor data', close: 'Close', notHere: 'Not available on this device',
    rRestart: 'Restart your phone', rRestartD: (d) => `The phone has run for ${d} days without a restart. A restart frees memory and speeds it up.`,
    rStorage: 'Free up space', rStorageD: (p) => `Only ${p}% of storage is free. Delete videos, apps and cache you do not need.`,
    rBattery: 'Battery is worn', rBatteryD: (p) => `Capacity is about ${p}% of new. If the phone runs out fast, a new battery is worth it.`,
    rCycles: 'Many charge cycles', rCyclesD: (n) => `${n} cycles. Most batteries start to weaken after 500–800 cycles.`,
    rHot: 'Phone is hot', rHotD: 'Close heavy apps, stop charging and put it somewhere cooler.',
    rPatch: 'Old security update', rPatchD: (m) => `The last security update is ${m} months old. Check Settings → System updates.`,
    rRam: 'Little free RAM', rRamD: 'Close apps you are not using.',
    rScreen: 'Lots of screen time', rScreenD: (h) => `The screen has been on for ${h} today. Give your eyes a break.`,
    webNote: 'A browser shows only part of the data. Install the Pulsas app on your phone to see everything.',
    days: 'd', hours: 'h', min: 'min', refresh: 'Refresh', about: 'Pulsas is a free, open-source app. Nothing is sent anywhere.',
  },
  ru: {
    overview: 'Обзор', battery: 'Батарея', storage: 'Память', usage: 'Использование', tests: 'Тесты', info: 'Инфо',
    score: 'Здоровье телефона', great: 'Отличное состояние', good: 'Хорошее состояние', fair: 'Среднее состояние', bad: 'Нужно внимание', todo: 'Что стоит сделать', allGood: 'Всё хорошо! Ничего делать не нужно.',
    level: 'Заряд', status: 'Состояние', charging: 'Заряжается', discharging: 'Разряжается', full: 'Полностью', notCharging: 'Не заряжается', unknown: 'Неизвестно',
    health: 'Состояние батареи', healthEst: 'Ёмкость (примерно)', design: 'Заводская ёмкость', now: 'Текущая ёмкость', cycles: 'Циклы зарядки', temp: 'Температура', voltage: 'Напряжение', tech: 'Технология', current: 'Ток', source: 'Зарядка',
    hGood: 'Хорошее', hOver: 'Перегрев', hDead: 'Неисправна', hOverV: 'Перенапряжение', hCold: 'Слишком холодно', hFail: 'Сбой',
    plugAC: 'Сетевая зарядка', plugUSB: 'USB', plugWireless: 'Беспроводная', plugDock: 'Док', none: '–',
    history: 'История заряда (пока приложение открыто)', capHistory: 'Оценки ёмкости',
    estNote: 'Ёмкость считается по данным, которые сообщает телефон. Точнее всего, когда батарея почти полная. Некоторые телефоны этих данных не дают.',
    iosBattery: 'На iPhone: Настройки → Аккумулятор → Состояние аккумулятора и зарядка.',
    tipsBattery: 'Чтобы батарея служила дольше', btips: ['Держи заряд между 20% и 80%.', 'Не заряжай в жарком месте и не играй во время зарядки.', 'Используй хорошую зарядку и кабель.', 'Для хранения оставь около 50%.'],
    internal: 'Внутренняя память', used: 'Занято', free: 'Свободно', total: 'Всего', ram: 'Оперативная память (RAM)', apps: 'Приложения', data: 'Данные', cache: 'Кэш', appCount: 'Установлено приложений',
    screenTime: 'Время экрана сегодня', unlocks: 'Разблокировок', topApps: 'Больше всего сегодня', week: 'Время экрана за неделю', needAccess: 'Чтобы видеть, сколько и какими приложениями пользуешься, разреши Pulsas доступ к данным использования.', grant: 'Разрешить', onlyAndroid: 'Это только на Android. На iPhone: Настройки → Экранное время.',
    uptime: 'Работает без перезагрузки', model: 'Модель', maker: 'Производитель', android: 'Версия Android', ios: 'Версия iOS', patch: 'Обновление безопасности', built: 'Дата системы', cpu: 'Процессор', cores: 'Ядра', display: 'Экран', refresh: 'Частота обновления', sensors: 'Датчики', thermal: 'Нагрев', lowPower: 'Энергосбережение', network: 'Сеть', copy: 'Скопировать отчёт', copied: 'Скопировано',
    th: ['Холодный', 'Тёплый', 'Довольно тёплый', 'Горячий', 'Очень горячий', 'Критично', 'Выключается'],
    tScreen: 'Экран', tScreenD: 'Цвета, битые пиксели', tTouch: 'Касания', tTouchD: 'Проведи по всем клеткам', tSpeaker: 'Динамик', tSpeakerD: 'Левый, правый', tMic: 'Микрофон', tMicD: 'Скажи что-нибудь', tVib: 'Вибрация', tVibD: 'Чувствуешь?', tTorch: 'Фонарик', tTorchD: 'Вкл. / выкл.', tSensor: 'Датчики', tSensorD: 'Наклони телефон', tKeys: 'Кнопки', tKeysD: 'Кнопки громкости', tMulti: 'Мультитач', tMultiD: 'Сколько пальцев',
    works: 'Работает', broken: 'Не работает', tapNext: 'Нажми — следующий цвет. Ищи точки, которые не меняются.', touchHint: 'Проведи пальцем по всем клеткам. Закрыть — двойное касание сверху.', done: 'Готово', left: 'Левый', right: 'Правый', both: 'Оба', speak: 'Говори…', fingers: 'пальцев', pressKeys: 'Нажимай кнопки громкости', tilt: 'Наклони телефон', noSensor: 'Нет данных датчиков', close: 'Закрыть', notHere: 'Недоступно на этом устройстве',
    rRestart: 'Перезагрузи телефон', rRestartD: (d) => `Телефон работает ${d} дн. без перезагрузки. Перезагрузка освобождает память и ускоряет его.`,
    rStorage: 'Освободи место', rStorageD: (p) => `Свободно только ${p}% памяти. Удали ненужные видео, приложения и кэш.`,
    rBattery: 'Батарея изношена', rBatteryD: (p) => `Ёмкость около ${p}% от новой. Если телефон быстро садится, стоит заменить батарею.`,
    rCycles: 'Много циклов зарядки', rCyclesD: (n) => `${n} циклов. Большинство батарей слабеют после 500–800 циклов.`,
    rHot: 'Телефон горячий', rHotD: 'Закрой тяжёлые приложения, отключи зарядку и положи в прохладное место.',
    rPatch: 'Старое обновление безопасности', rPatchD: (m) => `Последнему обновлению безопасности ${m} мес. Проверь: Настройки → Обновление системы.`,
    rRam: 'Мало свободной RAM', rRamD: 'Закрой приложения, которыми не пользуешься.',
    rScreen: 'Много экранного времени', rScreenD: (h) => `Сегодня экран включён ${h}. Дай глазам отдохнуть.`,
    webNote: 'В браузере видна только часть данных. Установи приложение Pulsas на телефон, чтобы видеть всё.',
    days: 'дн.', hours: 'ч', min: 'мин', refresh: 'Обновить', about: 'Pulsas — бесплатное приложение с открытым кодом. Данные никуда не отправляются.',
  },
};
const LOCALE = { lt: 'lt-LT', en: 'en-GB', ru: 'ru-RU' };
let LANG = store.get('lang', null) || (/^ru|^uk|^be/i.test(navigator.language) ? 'ru' : /^lt/i.test(navigator.language) ? 'lt' : 'en');
const t = (k) => T[LANG][k] ?? T.en[k] ?? k;
const nf = (v, d = 0) => (v == null || isNaN(v) ? '–' : Number(v).toLocaleString(LOCALE[LANG], { maximumFractionDigits: d }));
const gb = (b) => (b == null ? '–' : b >= 1e9 ? nf(b / 1073741824, b >= 1e11 ? 0 : 1) + ' GB' : nf(b / 1048576, 0) + ' MB');
const dur = (ms) => { const m = Math.round(ms / 60000), h = Math.floor(m / 60); if (h >= 48) return `${Math.floor(h / 24)} ${t('days')} ${h % 24} ${t('hours')}`; return h ? `${h} ${t('hours')} ${m % 60} ${t('min')}` : `${m} ${t('min')}`; };
const col = (s) => (s >= 80 ? 'var(--good)' : s >= 60 ? '#7cc04b' : s >= 40 ? 'var(--mid)' : 'var(--bad)');

// ---------- health score ----------
let INFO = null, USAGE = null;
function batteryHealthPct(b) {
  const caps = store.get('caps', []);
  if (!caps.length) return b?.healthPct || null;
  const s = caps.map((c) => c.v).sort((a, c) => a - c);
  return Math.round(s[Math.floor(s.length / 2)]);
}
function scoreParts(i) {
  const parts = [], tips = [];
  const b = i.battery || {};
  const hp = batteryHealthPct(b);
  if (hp) { parts.push([35, hp >= 90 ? 100 : hp >= 80 ? 80 : hp >= 70 ? 55 : hp >= 60 ? 35 : 20]); if (hp < 80) tips.push(['🔋', 'rBattery', t('rBatteryD')(hp), 'var(--bad)']); }
  else if (b.cycles > 0) parts.push([35, b.cycles < 300 ? 95 : b.cycles < 500 ? 80 : b.cycles < 800 ? 60 : 40]);
  if (b.cycles >= 500) tips.push(['🔁', 'rCycles', t('rCyclesD')(b.cycles), 'var(--mid)']);
  const s = i.storage;
  if (s?.total) { const fp = (s.free / s.total) * 100; parts.push([20, fp >= 25 ? 100 : fp >= 15 ? 80 : fp >= 10 ? 60 : fp >= 5 ? 30 : 10]); if (fp < 15) tips.push(['💾', 'rStorage', t('rStorageD')(Math.round(fp)), fp < 8 ? 'var(--bad)' : 'var(--mid)']); }
  const m = i.memory;
  if (m?.total && m.avail != null) { const ap = (m.avail / m.total) * 100; parts.push([10, ap >= 30 ? 100 : ap >= 20 ? 80 : ap >= 10 ? 50 : 30]); if (ap < 15 || m.low) tips.push(['🧠', 'rRam', t('rRamD'), 'var(--mid)']); }
  const th = i.thermal?.status ?? null;
  const hot = (b.tempC ?? 0) >= 42 || (th ?? 0) >= 3;
  if (th != null || b.tempC != null) { const sc = th >= 3 || b.tempC >= 45 ? 25 : th === 2 || b.tempC >= 40 ? 55 : th === 1 || b.tempC >= 37 ? 80 : 100; parts.push([10, sc]); }
  if (hot) tips.push(['🔥', 'rHot', t('rHotD'), 'var(--bad)']);
  const up = i.device?.uptimeMs;
  if (up) { const d = up / 864e5; parts.push([10, d < 3 ? 100 : d < 7 ? 85 : d < 14 ? 65 : 45]); if (d >= 7) tips.push(['🔄', 'rRestart', t('rRestartD')(Math.floor(d)), 'var(--mid)']); }
  if (i.device?.patch) {
    const months = Math.max(0, Math.round((Date.now() - new Date(i.device.patch)) / (30.4 * 864e5)));
    if (!isNaN(months)) { parts.push([15, months < 3 ? 100 : months < 6 ? 85 : months < 12 ? 65 : months < 24 ? 45 : 25]); if (months >= 6) tips.push(['🛡️', 'rPatch', t('rPatchD')(months), months >= 12 ? 'var(--bad)' : 'var(--mid)']); }
  }
  if (USAGE?.todayMs > 5 * 3600e3) tips.push(['👀', 'rScreen', t('rScreenD')(dur(USAGE.todayMs)), 'var(--mid)']);
  const w = parts.reduce((a, p) => a + p[0], 0);
  const score = w ? Math.round(parts.reduce((a, p) => a + p[0] * p[1], 0) / w) : null;
  return { score, tips };
}
function ring(s, size = 132) {
  const r = 54, c = 2 * Math.PI * r, v = s ?? 0;
  return `<svg class="ring" viewBox="0 0 132 132" style="width:${size}px;height:${size}px"><circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--line)" stroke-width="12"/>
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="${col(v)}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(c * v) / 100} ${c}" transform="rotate(-90 66 66)"/>
    <text x="66" y="76" text-anchor="middle" font-size="34" font-weight="800" fill="currentColor">${s ?? '–'}</text></svg>`;
}

// ---------- screens ----------
const TABS = [
  ['overview', '<path d="M3 12h4l3-8 4 16 3-8h4"/>'],
  ['battery', '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M6 10v4M9 10v4"/>'],
  ['storage', '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'],
  ['usage', '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'],
  ['tests', '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/>'],
  ['info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'],
];
let TAB = store.get('tab', 'overview');
function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, p]) => `<button data-tab="${k}" aria-current="${k === TAB}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>${esc(t(k))}</button>`).join('');
  $$('#tabs button').forEach((b) => (b.onclick = () => { TAB = b.dataset.tab; store.set('tab', TAB); render(); scrollTo(0, 0); }));
  $$('#lang button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.l === LANG));
  document.documentElement.lang = LANG;
}
async function render() {
  renderTabs();
  if (!INFO) INFO = await getInfo();
  ({ overview: renderOverview, battery: renderBattery, storage: renderStorage, usage: renderUsage, tests: renderTests, info: renderInfo })[TAB]();
}
const kv = (k, v) => (v == null || v === '' || v === '–' ? '' : `<div class="kv"><span>${esc(k)}</span><b>${v}</b></div>`);

function batStatus(b) { return { charging: t('charging'), discharging: t('discharging'), full: t('full'), not: t('notCharging') }[b.status] || t('unknown'); }
function renderOverview() {
  const i = INFO, { score, tips } = scoreParts(i), b = i.battery || {}, s = i.storage, m = i.memory;
  const lbl = score == null ? '' : score >= 85 ? t('great') : score >= 65 ? t('good') : score >= 45 ? t('fair') : t('bad');
  const hp = batteryHealthPct(b);
  $('#main').innerHTML = `
    <div class="card"><div class="hero">${ring(score)}<div><p class="muted" style="margin:0">${esc(t('score'))}</p><p class="big" style="color:${col(score ?? 0)}">${esc(lbl)}</p>
      <p class="muted" style="margin:4px 0 0">${esc([i.device?.maker, i.device?.model].filter(Boolean).join(' '))}</p></div></div></div>
    <div class="grid2">
      <button class="tile" data-go="battery"><small>🔋 ${esc(t('battery'))}</small><b>${nf(b.level)}%</b><small>${hp ? esc(t('now')) + ' ~' + hp + '%' : esc(batStatus(b))}</small></button>
      <button class="tile" data-go="storage"><small>💾 ${esc(t('internal'))}</small><b>${s?.total ? nf(((s.total - s.free) / s.total) * 100) + '%' : '–'}</b><small>${s?.total ? esc(t('free')) + ' ' + gb(s.free) : ''}</small></button>
      <button class="tile" data-go="storage"><small>🧠 RAM</small><b>${m?.total ? gb(m.total) : '–'}</b><small>${m?.avail != null ? esc(t('free')) + ' ' + gb(m.avail) : ''}</small></button>
      <button class="tile" data-go="info"><small>🌡️ ${esc(t('thermal'))}</small><b>${b.tempC != null ? nf(b.tempC, 1) + '°' : i.thermal?.status != null ? esc(t('th')[i.thermal.status] || '') : '–'}</b><small>${i.device?.uptimeMs ? esc(t('uptime')) + ' ' + Math.floor(i.device.uptimeMs / 864e5) + ' ' + esc(t('days')) : ''}</small></button>
    </div>
    <div class="card"><h2>${esc(t('todo'))}</h2>${tips.map(([ic, k, d, c]) => `<div class="tip"><div class="ic" style="background:color-mix(in srgb,${c} 15%,transparent)">${ic}</div><div><b>${esc(t(k))}</b><span class="muted">${esc(d)}</span></div></div>`).join('') || `<p>✅ ${esc(t('allGood'))}</p>`}</div>
    ${i.platform === 'web' ? `<p class="note">${esc(t('webNote'))}</p>` : ''}
    <p class="muted" style="text-align:center">${esc(t('about'))}<br>Pulsas v${VERSION}</p>`;
  $$('[data-go]').forEach((el) => (el.onclick = () => { TAB = el.dataset.go; store.set('tab', TAB); render(); }));
}

let battTimer = null;
function renderBattery() {
  const draw = () => {
    if (TAB !== 'battery') return clearInterval(battTimer);
    const b = INFO.battery || {};
    const hp = batteryHealthPct(b);
    const hist = store.get('levels', []);
    const caps = store.get('caps', []);
    const plug = { ac: t('plugAC'), usb: t('plugUSB'), wireless: t('plugWireless'), dock: t('plugDock') }[b.plugged] || '';
    const health = { good: t('hGood'), overheat: t('hOver'), dead: t('hDead'), overvoltage: t('hOverV'), cold: t('hCold'), failure: t('hFail') }[b.health] || '';
    $('#main').innerHTML = `
      <div class="card"><div class="hero">${ring(b.level)}<div><p class="big">${esc(batStatus(b))}</p><p class="muted" style="margin:2px 0">${esc(plug)}</p>
        ${b.currentMa != null ? `<p style="margin:4px 0 0"><b>${b.currentMa > 0 ? '+' : ''}${nf(b.currentMa)} mA</b> <span class="muted">${esc(t('current'))}</span></p>` : ''}</div></div></div>
      <div class="card"><h2>${esc(t('health'))}</h2>
        ${hp ? `<div class="row"><b style="font-size:28px;color:${col(hp >= 85 ? 90 : hp >= 75 ? 65 : 40)}">~${hp}%</b><span class="muted">${esc(t('healthEst'))}</span></div><div class="bar"><i style="width:${Math.min(100, hp)}%;background:${col(hp >= 85 ? 90 : hp >= 75 ? 65 : 40)}"></i></div>` : ''}
        ${kv(t('health'), esc(health))}${kv(t('design'), b.designMah ? nf(b.designMah) + ' mAh' : null)}${kv(t('now'), b.estFullMah ? '~' + nf(b.estFullMah) + ' mAh' : null)}
        ${kv(t('cycles'), b.cycles > 0 ? nf(b.cycles) : null)}${kv(t('temp'), b.tempC != null ? nf(b.tempC, 1) + ' °C' : null)}${kv(t('voltage'), b.voltageMv ? nf(b.voltageMv / 1000, 2) + ' V' : null)}${kv(t('tech'), esc(b.tech))}${kv(t('lowPower'), b.lowPower != null ? (b.lowPower ? '✓' : '✕') : null)}
        <p class="note">${esc(INFO.platform === 'ios' ? t('iosBattery') : t('estNote'))}</p></div>
      ${hist.length > 2 ? `<div class="card"><h2>${esc(t('history'))}</h2>${lineChart(hist.map((h) => [h.t, h.v]), 0, 100, '%')}</div>` : ''}
      ${caps.length > 1 ? `<div class="card"><h2>${esc(t('capHistory'))}</h2>${lineChart(caps.map((h) => [h.t, h.v]), 50, 110, '%')}</div>` : ''}
      <div class="card"><h2>${esc(t('tipsBattery'))}</h2>${t('btips').map((x) => `<div class="tip"><div class="ic" style="background:var(--acc2)">💡</div><div>${esc(x)}</div></div>`).join('')}</div>`;
  };
  draw();
  clearInterval(battTimer);
  battTimer = setInterval(async () => { INFO = await getInfo(); recordSample(); draw(); }, 3000);
}
function lineChart(pts, lo, hi, unit) {
  if (pts.length < 2) return '';
  const w = 320, h = 120, t0 = pts[0][0], t1 = pts[pts.length - 1][0] || t0 + 1;
  const xy = pts.map(([x, y]) => [((x - t0) / Math.max(1, t1 - t0)) * w, h - 14 - ((Math.min(hi, Math.max(lo, y)) - lo) / (hi - lo)) * (h - 24)]);
  const d = xy.map((p, k) => (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const f = (x) => new Date(x).toLocaleString(LOCALE[LANG], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d} L${w} ${h} L0 ${h}Z" fill="var(--acc2)"/><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke"/>
    <text x="2" y="10" font-size="9" fill="var(--sub)">${hi}${unit}</text><text x="2" y="${h - 16}" font-size="9" fill="var(--sub)">${lo}${unit}</text></svg>
    <div class="row muted" style="justify-content:space-between"><span>${f(t0)}</span><span>${f(t1)}</span></div>`;
}
function recordSample() {
  const b = INFO?.battery; if (!b?.level) return;
  const h = store.get('levels', []);
  if (!h.length || Date.now() - h[h.length - 1].t > 5 * 60e3) { h.push({ t: Date.now(), v: b.level }); store.set('levels', h.slice(-600)); }
  // a capacity estimate is good only when the battery is quite full and the phone gave both numbers
  if (b.healthPct && b.level >= 70) {
    const c = store.get('caps', []);
    if (!c.length || Date.now() - c[c.length - 1].t > 6 * 3600e3) { c.push({ t: Date.now(), v: b.healthPct }); store.set('caps', c.slice(-120)); }
  }
}

async function renderStorage() {
  const s = INFO.storage, m = INFO.memory;
  const bd = Native.kind === 'android' ? await Native.call('storageStats') : null;
  const bar = (used, total, c) => `<div class="bar" style="height:14px"><i style="width:${total ? (used / total) * 100 : 0}%;background:${c}"></i></div>`;
  $('#main').innerHTML = `
    <div class="card"><h2>💾 ${esc(t('internal'))}</h2>${s?.total ? `<p class="big">${gb(s.total - s.free)} <span class="muted">/ ${gb(s.total)}</span></p>${bar(s.total - s.free, s.total, (s.free / s.total) < 0.12 ? 'var(--bad)' : 'var(--blue)')}
      ${kv(t('used'), gb(s.total - s.free))}${kv(t('free'), gb(s.free))}` : `<p class="muted">${esc(t('notHere'))}</p>`}
      ${bd?.ok ? kv(t('apps'), gb(bd.apps)) + kv(t('data'), gb(bd.data)) + kv(t('cache'), gb(bd.cache)) : ''}${kv(t('appCount'), bd?.appCount ? nf(bd.appCount) : null)}</div>
    <div class="card"><h2>🧠 ${esc(t('ram'))}</h2>${m?.total ? `<p class="big">${gb(m.total)}</p>${m.avail != null ? bar(m.total - m.avail, m.total, 'var(--acc)') + kv(t('used'), gb(m.total - m.avail)) + kv(t('free'), gb(m.avail)) : ''}` : `<p class="muted">${esc(t('notHere'))}</p>`}</div>
    ${Native.kind === 'android' && bd && !bd.ok ? `<div class="card"><p>${esc(t('needAccess'))}</p><button class="btn" id="grant">${esc(t('grant'))}</button></div>` : ''}`;
  if ($('#grant')) $('#grant').onclick = () => Native.call('openUsageAccess');
}

async function renderUsage() {
  if (Native.kind !== 'android') { $('#main').innerHTML = `<div class="card"><p>${esc(t('onlyAndroid'))}</p></div>`; return; }
  USAGE = await Native.call('usage');
  if (!USAGE || !USAGE.ok) { $('#main').innerHTML = `<div class="card"><h2>📱 ${esc(t('usage'))}</h2><p>${esc(t('needAccess'))}</p><button class="btn" id="grant">${esc(t('grant'))}</button></div>`; $('#grant').onclick = () => Native.call('openUsageAccess'); return; }
  const top = USAGE.apps.slice(0, 12), max = Math.max(1, ...top.map((a) => a.ms));
  const days = USAGE.week || [], dmax = Math.max(1, ...days.map((d) => d.ms));
  $('#main').innerHTML = `
    <div class="grid2"><div class="tile"><small>${esc(t('screenTime'))}</small><b>${dur(USAGE.todayMs)}</b></div><div class="tile"><small>${esc(t('unlocks'))}</small><b>${USAGE.unlocks ?? '–'}</b></div></div>
    <div class="card"><h2>${esc(t('week'))}</h2><div style="display:flex;align-items:flex-end;gap:6px;height:110px">${days.map((d) => `<div style="flex:1;text-align:center"><div style="height:${(d.ms / dmax) * 86}px;background:var(--acc);border-radius:6px 6px 0 0"></div><small class="muted">${esc(new Date(d.day).toLocaleDateString(LOCALE[LANG], { weekday: 'short' }))}</small></div>`).join('')}</div></div>
    <div class="card"><h2>${esc(t('topApps'))}</h2>${top.map((a) => `<div class="app"><span>${esc(a.name)}</span><div style="width:34%"><div class="bar" style="margin:0"><i style="width:${(a.ms / max) * 100}%;background:var(--acc)"></i></div></div><b style="width:72px;text-align:right">${dur(a.ms)}</b></div>`).join('')}</div>`;
}

// ---------- tests ----------
const TESTS = [['screen', '🌈'], ['touch', '👆'], ['multi', '🖐️'], ['speaker', '🔊'], ['mic', '🎤'], ['vib', '📳'], ['torch', '🔦'], ['sensor', '🧭'], ['keys', '🔘']];
const tKey = (k) => 't' + k[0].toUpperCase() + k.slice(1);
function renderTests() {
  const res = store.get('tests', {});
  $('#main').innerHTML = `<div class="tests">${TESTS.map(([k, ic]) => `<button class="test" data-test="${k}"><i>${ic}</i><b>${esc(t(tKey(k)))}</b><span class="muted">${esc(t(tKey(k) + 'D'))}</span>${res[k] ? `<br><span class="${res[k] === 'ok' ? 'ok' : 'fail'}">${res[k] === 'ok' ? '✓ ' + esc(t('works')) : '✕ ' + esc(t('broken'))}</span>` : ''}</button>`).join('')}</div>`;
  $$('[data-test]').forEach((el) => (el.onclick = () => runTest(el.dataset.test)));
}
function verdict(k) {
  return `<div class="row" style="margin-top:14px;justify-content:center"><button class="btn" data-v="ok">✓ ${esc(t('works'))}</button><button class="btn light" data-v="bad">✕ ${esc(t('broken'))}</button></div>`;
}
function overlay(html, k, bg = '#000', onClose) {
  const o = $('#overlay');
  o.innerHTML = `<div class="full" style="background:${bg}">${html}</div>`;
  const close = (v) => { if (v) { const r = store.get('tests', {}); r[k] = v; store.set('tests', r); } o.innerHTML = ''; onClose && onClose(); renderTests(); };
  $$('[data-v]', o).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); close(b.dataset.v); }));
  return { el: o.firstChild, close };
}
function panel(title, body, k, onClose) {
  const o = overlay(`<div class="card" style="width:min(420px,92vw);color:var(--text)"><h2>${esc(title)}</h2>${body}${verdict(k)}<div style="text-align:center;margin-top:10px"><button class="btn light" data-x>${esc(t('close'))}</button></div></div>`, k, 'rgba(0,0,0,.5)', onClose);
  $('[data-x]', o.el).onclick = () => o.close();
  return o;
}
async function runTest(k) {
  if (k === 'screen') {
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#000000', '#808080'];
    let n = 0;
    const o = overlay(`<div class="hint">${esc(t('tapNext'))}</div>`, k, colors[0]);
    o.el.onclick = () => { n++; if (n < colors.length) { o.el.style.background = colors[n]; o.el.innerHTML = ''; } else { o.close(); panel(t('tScreen'), '', k); } };
    return;
  }
  if (k === 'touch') {
    const cols = 6, rows = Math.max(8, Math.round((innerHeight / innerWidth) * 6));
    const o = overlay(`<div class="cells" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},1fr)">${'<div></div>'.repeat(cols * rows)}</div><div class="hint" style="position:relative;pointer-events:none">${esc(t('touchHint'))}</div>`, k, '#111');
    const cells = $$('.cells div', o.el); let hit = 0, lastTap = 0;
    const mark = (x, y) => { const el = document.elementFromPoint(x, y); if (el && el.parentElement?.classList.contains('cells') && !el.classList.contains('hit')) { el.classList.add('hit'); hit++; if (hit === cells.length) { o.close('ok'); } } };
    o.el.addEventListener('pointerdown', (e) => { if (e.clientY < 60) { if (Date.now() - lastTap < 400) { o.close(hit > cells.length * 0.98 ? 'ok' : null); } lastTap = Date.now(); } mark(e.clientX, e.clientY); });
    o.el.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') mark(e.clientX, e.clientY); });
    o.el.addEventListener('touchmove', (e) => { e.preventDefault(); for (const tt of e.touches) mark(tt.clientX, tt.clientY); }, { passive: false });
    return;
  }
  if (k === 'multi') {
    const o = panel(t('tMulti'), `<div id="mt" style="height:240px;border-radius:16px;background:var(--bg);display:grid;place-items:center;touch-action:none"><b id="mtn" style="font-size:56px">0</b></div><p class="muted" style="text-align:center">0 ${esc(t('fingers'))}</p>`, k);
    let best = 0;
    const upd = (e) => { e.preventDefault(); const n = e.touches.length; best = Math.max(best, n); $('#mtn').textContent = n; $('#mt').nextElementSibling.textContent = `max ${best} ${t('fingers')}`; };
    ['touchstart', 'touchmove', 'touchend'].forEach((ev) => $('#mt').addEventListener(ev, upd, { passive: false }));
    return;
  }
  if (k === 'speaker') {
    let ctx;
    const beep = (pan) => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); const osc = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; osc.frequency.value = 660; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9); osc.connect(g); if (p) { p.pan.value = pan; g.connect(p).connect(ctx.destination); } else g.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 1); };
    const o = panel(t('tSpeaker'), `<div class="row" style="justify-content:center"><button class="btn light" data-p="-1">◀ ${esc(t('left'))}</button><button class="btn light" data-p="0">${esc(t('both'))}</button><button class="btn light" data-p="1">${esc(t('right'))} ▶</button></div>`, k, () => ctx?.close());
    $$('[data-p]').forEach((b) => (b.onclick = () => beep(+b.dataset.p)));
    return;
  }
  if (k === 'mic') {
    let stream, raf;
    const o = panel(t('tMic'), `<p class="muted">${esc(t('speak'))}</p><div class="bar" style="height:22px"><i id="lvl" style="width:0;background:var(--good)"></i></div>`, k, () => { cancelAnimationFrame(raf); stream?.getTracks().forEach((x) => x.stop()); });
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(); ctx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => { an.getByteTimeDomainData(buf); let mx = 0; for (const v of buf) mx = Math.max(mx, Math.abs(v - 128)); const el = $('#lvl'); if (!el) return ctx.close(); el.style.width = Math.min(100, (mx / 128) * 160) + '%'; raf = requestAnimationFrame(loop); };
      loop();
    } catch { $('#lvl').parentElement.outerHTML = `<p class="fail">${esc(t('notHere'))}</p>`; }
    return;
  }
  if (k === 'vib') {
    const o = panel(t('tVib'), `<button class="btn wide" id="vb" style="width:100%">📳 ${esc(t('tVib'))}</button>`, k);
    $('#vb').onclick = () => { if (Native.kind !== 'web') Native.call('vibrate', 600); else if (navigator.vibrate) navigator.vibrate([300, 150, 300]); else toast(t('notHere')); };
    return;
  }
  if (k === 'torch') {
    let on = false;
    const o = panel(t('tTorch'), `<button class="btn" id="tb" style="width:100%">🔦 ${esc(t('tTorchD'))}</button><p class="muted" id="tm"></p>`, k, () => { if (on) Native.call('torch', 'false'); });
    $('#tb').onclick = async () => { if (Native.kind === 'web') return ($('#tm').textContent = t('notHere')); on = !on; const r = await Native.call('torch', String(on)); if (r === false || r === 'false') $('#tm').textContent = t('notHere'); };
    return;
  }
  if (k === 'sensor') {
    const o = panel(t('tSensor'), `<p class="muted">${esc(t('tilt'))}</p><div style="position:relative;height:200px;border-radius:50%;width:200px;margin:0 auto;background:var(--bg)"><div id="ball" style="position:absolute;width:34px;height:34px;border-radius:50%;background:var(--acc);left:83px;top:83px"></div></div><p class="muted" id="sv" style="text-align:center">${esc(t('noSensor'))}</p>`, k, () => removeEventListener('devicemotion', mv));
    function mv(e) { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; const x = Math.max(-1, Math.min(1, -a.x / 9.8)), y = Math.max(-1, Math.min(1, a.y / 9.8)); const b = $('#ball'); if (!b) return; b.style.left = 83 + x * 80 + 'px'; b.style.top = 83 + y * 80 + 'px'; $('#sv').textContent = `x ${a.x.toFixed(1)}  y ${a.y.toFixed(1)}  z ${(a.z || 0).toFixed(1)} m/s²`; }
    try { if (typeof DeviceMotionEvent?.requestPermission === 'function') await DeviceMotionEvent.requestPermission(); } catch {}
    addEventListener('devicemotion', mv);
    return;
  }
  if (k === 'keys') {
    const o = panel(t('tKeys'), `<p class="muted">${esc(t('pressKeys'))}</p><div id="keyLog" style="max-height:200px;overflow:auto"></div>`, k, () => { Native.call('keys', 'false'); removeEventListener('keydown', kd); });
    function kd(e) { window.__pulsasKey(e.key); }
    if (Native.kind === 'android') Native.call('keys', 'true'); else addEventListener('keydown', kd);
  }
}
function toast(m) { alert(m); }

// ---------- info ----------
function renderInfo() {
  const i = INFO, d = i.device || {}, c = i.cpu || {}, ds = i.display || {};
  const rows = [
    [t('maker'), d.maker], [t('model'), d.model], [i.platform === 'ios' ? t('ios') : t('android'), d.os ? esc(d.os) + (d.sdk ? ` (API ${d.sdk})` : '') : null], [t('patch'), d.patch],
    [t('built'), d.buildTime ? new Date(d.buildTime).toLocaleDateString(LOCALE[LANG]) : null], [t('uptime'), d.uptimeMs ? dur(d.uptimeMs) : null],
    [t('cpu'), c.name], [t('cores'), c.cores], ['ABI', c.abi], [t('cpu') + ' MHz', c.maxMhz?.length ? Math.max(...c.maxMhz) + ' MHz' : null],
    [t('display'), ds.w ? `${ds.w} × ${ds.h}${ds.dpi ? ` · ${ds.dpi} dpi` : ''}` : null], [t('refresh'), ds.hz ? Math.round(ds.hz) + ' Hz' : null],
    [t('thermal'), i.thermal?.status != null ? t('th')[i.thermal.status] : null], [t('network'), i.net?.type], [t('sensors'), i.sensors?.length || null],
  ];
  $('#main').innerHTML = `<div class="card">${rows.map(([k, v]) => kv(k, v == null ? null : esc(String(v)))).join('')}</div>
    ${i.sensors?.length ? `<div class="card"><h2>${esc(t('sensors'))}</h2>${i.sensors.map((s) => `<div class="kv"><span>${esc(s)}</span></div>`).join('')}</div>` : ''}
    <div class="row" style="justify-content:center;margin:12px 0"><button class="btn" id="copy">📋 ${esc(t('copy'))}</button><button class="btn light" id="ref">↻ ${esc(t('refresh'))}</button></div>`;
  $('#copy').onclick = async () => {
    const { score } = scoreParts(i), b = i.battery || {};
    const text = [`Pulsas ${VERSION} – ${new Date().toLocaleString(LOCALE[LANG])}`, `${t('score')}: ${score ?? '–'}/100`, ...rows.filter((r) => r[1] != null).map(([k, v]) => `${k}: ${v}`),
      `${t('battery')}: ${b.level ?? '–'}%, ${t('healthEst')}: ${batteryHealthPct(b) ?? '–'}%, ${t('cycles')}: ${b.cycles ?? '–'}`,
      i.storage?.total ? `${t('internal')}: ${gb(i.storage.total - i.storage.free)} / ${gb(i.storage.total)}` : '', i.memory?.total ? `RAM: ${gb(i.memory.total)}` : ''].filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(text); $('#copy').textContent = '✓ ' + t('copied'); } catch { if (Native.kind !== 'web') Native.call('share', text); }
  };
  $('#ref').onclick = async () => { INFO = await getInfo(); recordSample(); renderInfo(); };
}

// ---------- start ----------
$$('#lang button').forEach((b) => (b.onclick = () => { LANG = b.dataset.l; store.set('lang', LANG); render(); }));
(async () => {
  INFO = await getInfo();
  recordSample();
  if (Native.kind === 'android') USAGE = await Native.call('usage');
  render();
})();
document.addEventListener('visibilitychange', async () => { if (!document.hidden) { INFO = await getInfo(); recordSample(); if (Native.kind === 'android') USAGE = await Native.call('usage'); if (TAB !== 'tests') render(); } });
