import { toCyrillic } from "./translit";

/** uz = O'zbek (lotin), uzc = Ўзбек (кирилл), ru, en */
export type Lang = "uz" | "uzc" | "ru" | "en";
export const LANGS: Lang[] = ["uz", "uzc", "ru", "en"];
export const LANG_LABEL: Record<Lang, string> = { uz: "O'z", uzc: "Ўз", ru: "Ру", en: "En" };
export const LANG_FULL: Record<Lang, string> = { uz: "O'zbekcha (lotin)", uzc: "Ўзбекча (кирилл)", ru: "Русский", en: "English" };
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as string[]).includes(v);

/** 770000000 -> "770 000 000 so'm" */
export function som(n: number, lang: Lang = "uz") {
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${s} ${lang === "ru" ? "сум" : lang === "en" ? "UZS" : lang === "uzc" ? "сўм" : "so'm"}`;
}

/** 770000000 -> "770 mln" */
export function somShort(n: number, lang: Lang = "uz") {
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  const mln = lang === "ru" || lang === "uzc" ? "млн" : lang === "en" ? "M" : "mln";
  const mlrd = lang === "ru" || lang === "uzc" ? "млрд" : lang === "en" ? "B" : "mlrd";
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2).replace(/\.?0+$/, "")} ${mlrd}`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1).replace(/\.0$/, "")} ${mln}`;
  if (abs >= 1e3) return `${sign}${Math.round(abs / 1e3)} ${lang === "ru" ? "тыс" : lang === "uzc" ? "минг" : "k"}`;
  return `${sign}${abs}`;
}

const MONTHS: Record<Lang, string[]> = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  uzc: ["январ", "феврал", "март", "апрел", "май", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"],
  ru: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

/** "2026-12" -> "dekabr 2026" */
export function monthLabel(ym: string, lang: Lang = "uz") {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[lang][m - 1]} ${y}`;
}

export function fmtDate(iso: string, lang: Lang = "uz") {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000); // Tashkent
  const m = MONTHS[lang][d.getUTCMonth()];
  return `${d.getUTCDate()} ${lang === "en" ? m.slice(0, 3) : m.slice(0, 3)}. ${d.getUTCFullYear()}`;
}

const uz = {
  appName: "Kuaf Hisobchi AI",
  tagline: "Pulingiz qayerdan kelib, qayerga ketayotganini ko'ring",
  nav_dashboard: "Bosh sahifa",
  nav_income: "Daromadlar",
  nav_funds: "Budjetlar",
  nav_expenses: "Xarajatlar",
  nav_import: "Bank ko'chirmasi",
  nav_ai: "AI yordamchi",
  nav_reports: "Hisobot va reja",
  nav_security: "Xavfsizlik",
  logout: "Chiqish",
  login: "Kirish",
  email: "Email",
  password: "Parol",
  code2fa: "Authenticator kodi (6 raqam)",
  verify: "Tasdiqlash",
  month: "Oy",
  income_month: "Oy daromadi",
  spent_month: "Oy xarajati",
  total_balance: "Jami qoldiq",
  pending: "Kutilayotgan so'rovlar",
  money_flow: "Pul oqimi: manba → budjet → xarajat",
  funds: "Budjetlar (fondlar)",
  sources: "Daromad manbalari",
  plan: "Reja",
  spent: "Sarflandi",
  balance: "Qoldiq",
  allocated: "Ajratildi",
  remaining: "Qoldi",
  income: "Daromad",
  amount: "Summa",
  source: "Manba",
  fund: "Budjet",
  date: "Sana",
  counterparty: "Kontragent",
  description: "Izoh",
  category: "Kategoriya",
  save: "Saqlash",
  cancel: "Bekor qilish",
  add_income: "Daromad qo'shish",
  auto_split: "Avtomatik taqsimot",
  new_request: "Yangi xarajat so'rovi",
  approve: "Tasdiqlash",
  reject: "Rad etish",
  approved: "Tasdiqlangan",
  rejected: "Rad etilgan",
  status_pending: "Kutilmoqda",
  trace: "Qaysi pul to'ladi?",
  funded_by: "Moliyalashtirildi",
  balance_before: "Oldingi qoldiq",
  balance_after: "Keyingi qoldiq",
  requested_by: "So'radi",
  approved_by: "Tasdiqladi",
  scan_receipt: "Chek/faktura rasmini yuklang — AI to'ldiradi",
  ai_placeholder: "Savol bering: masalan, \"25 mln tadbir xarajati qaysi budjetdan ketdi?\"",
  ask: "So'rash",
  thinking: "AI o'ylayapti…",
  rules: "Taqsimot qoidalari",
  rules_hint: "Har bir manba tushumi budjetlarga qanday foizda bo'linadi (jami 100%)",
  whatif: "Agar sarflasak…? (simulyator)",
  simulate: "Hisoblash",
  monthly_report: "Oylik AI hisobot",
  generate: "Yaratish",
  budget_draft: "Keyingi oy uchun AI budjet taklifi",
  integrity: "Ma'lumotlar yaxlitligi",
  verify_now: "Hozir tekshirish",
  chain_ok: "Zanjir butun — hech qanday yozuv o'zgartirilmagan",
  chain_broken: "DIQQAT! Yozuv o'zgartirilgan",
  audit_log: "Audit jurnali",
  twofa: "Ikki bosqichli himoya (2FA)",
  enable: "Yoqish",
  disable: "O'chirish",
  telegram: "Telegram",
  connect_telegram: "Telegramni ulash",
  connected: "Ulangan",
  upload: "Fayl yuklash",
  import_commit: "Tanlanganlarni import qilish",
  confidence: "Ishonch",
  needs_review: "Tekshiring",
  all_funds: "Barcha budjetlar",
  role_director: "Direktor",
  role_accountant: "Buxgalter",
  role_head: "Bo'lim rahbari",
  no_data: "Ma'lumot yo'q",
  usage: "Ijro",
  alerts: "Ogohlantirishlar",
  open_app: "Ilovani ochish",
  flag_unusually_large: "Odatdagidan {times} barobar katta (o'rtacha {avg})",
  flag_possible_duplicate: "Ehtimoliy takroriy to'lov: shu kontragentga shu summa {date} da to'langan",
  flag_duplicate_pending: "Xuddi shunday so'rov kutilmoqda",
  flag_insufficient_balance: "Budjetda mablag' yetarli emas (qoldiq {balance})",
  flag_over_monthly_plan: "Oylik rejadan oshadi ({usage}%)",
  flag_below_reserve: "Qoldiq zaxira chegarasidan pastga tushadi ({floor})",
  flag_short_runway: "Shu sur'atda budjet {days} kunga yetadi",
};

type Dict = typeof uz;

const ru: Dict = {
  appName: "Kuaf Hisobchi AI",
  tagline: "Видно, откуда пришли деньги и куда ушли",
  nav_dashboard: "Главная",
  nav_income: "Доходы",
  nav_funds: "Бюджеты",
  nav_expenses: "Расходы",
  nav_import: "Банковская выписка",
  nav_ai: "AI помощник",
  nav_reports: "Отчёт и план",
  nav_security: "Безопасность",
  logout: "Выйти",
  login: "Войти",
  email: "Email",
  password: "Пароль",
  code2fa: "Код Authenticator (6 цифр)",
  verify: "Подтвердить",
  month: "Месяц",
  income_month: "Доход за месяц",
  spent_month: "Расход за месяц",
  total_balance: "Общий остаток",
  pending: "Ожидающие заявки",
  money_flow: "Поток денег: источник → бюджет → расход",
  funds: "Бюджеты (фонды)",
  sources: "Источники дохода",
  plan: "План",
  spent: "Потрачено",
  balance: "Остаток",
  allocated: "Выделено",
  remaining: "Осталось",
  income: "Доход",
  amount: "Сумма",
  source: "Источник",
  fund: "Бюджет",
  date: "Дата",
  counterparty: "Контрагент",
  description: "Описание",
  category: "Категория",
  save: "Сохранить",
  cancel: "Отмена",
  add_income: "Добавить доход",
  auto_split: "Автоматическое распределение",
  new_request: "Новая заявка на расход",
  approve: "Одобрить",
  reject: "Отклонить",
  approved: "Одобрено",
  rejected: "Отклонено",
  status_pending: "Ожидает",
  trace: "Какие деньги оплатили?",
  funded_by: "Профинансировано",
  balance_before: "Остаток до",
  balance_after: "Остаток после",
  requested_by: "Запросил",
  approved_by: "Одобрил",
  scan_receipt: "Загрузите фото чека/счёта — AI заполнит",
  ai_placeholder: "Спросите: например, «Из какого бюджета оплачено мероприятие на 25 млн?»",
  ask: "Спросить",
  thinking: "AI думает…",
  rules: "Правила распределения",
  rules_hint: "Как поступления каждого источника делятся между бюджетами (всего 100%)",
  whatif: "Что если потратить…? (симулятор)",
  simulate: "Рассчитать",
  monthly_report: "Ежемесячный AI отчёт",
  generate: "Создать",
  budget_draft: "AI предложение бюджета на следующий месяц",
  integrity: "Целостность данных",
  verify_now: "Проверить сейчас",
  chain_ok: "Цепочка цела — ни одна запись не изменена",
  chain_broken: "ВНИМАНИЕ! Запись изменена",
  audit_log: "Журнал аудита",
  twofa: "Двухфакторная защита (2FA)",
  enable: "Включить",
  disable: "Выключить",
  telegram: "Telegram",
  connect_telegram: "Подключить Telegram",
  connected: "Подключено",
  upload: "Загрузить файл",
  import_commit: "Импортировать выбранные",
  confidence: "Уверенность",
  needs_review: "Проверьте",
  all_funds: "Все бюджеты",
  role_director: "Директор",
  role_accountant: "Бухгалтер",
  role_head: "Руководитель отдела",
  no_data: "Нет данных",
  usage: "Исполнение",
  alerts: "Предупреждения",
  open_app: "Открыть приложение",
  flag_unusually_large: "В {times} раза больше обычного (в среднем {avg})",
  flag_possible_duplicate: "Возможный дубль: этому контрагенту эта сумма уже оплачена {date}",
  flag_duplicate_pending: "Такая же заявка уже ожидает",
  flag_insufficient_balance: "Недостаточно средств в бюджете (остаток {balance})",
  flag_over_monthly_plan: "Превышение месячного плана ({usage}%)",
  flag_below_reserve: "Остаток опустится ниже резерва ({floor})",
  flag_short_runway: "При таком темпе бюджета хватит на {days} дн.",
};

const en: Dict = {
  appName: "Kuaf Hisobchi AI",
  tagline: "See where your money comes from and where it goes",
  nav_dashboard: "Dashboard",
  nav_income: "Income",
  nav_funds: "Budgets",
  nav_expenses: "Expenses",
  nav_import: "Bank statement",
  nav_ai: "AI assistant",
  nav_reports: "Reports & plan",
  nav_security: "Security",
  logout: "Log out",
  login: "Log in",
  email: "Email",
  password: "Password",
  code2fa: "Authenticator code (6 digits)",
  verify: "Verify",
  month: "Month",
  income_month: "Income this month",
  spent_month: "Spent this month",
  total_balance: "Total balance",
  pending: "Pending requests",
  money_flow: "Money flow: source → budget → expense",
  funds: "Budgets (funds)",
  sources: "Income sources",
  plan: "Plan",
  spent: "Spent",
  balance: "Balance",
  allocated: "Allocated",
  remaining: "Remaining",
  income: "Income",
  amount: "Amount",
  source: "Source",
  fund: "Budget",
  date: "Date",
  counterparty: "Counterparty",
  description: "Description",
  category: "Category",
  save: "Save",
  cancel: "Cancel",
  add_income: "Add income",
  auto_split: "Automatic split",
  new_request: "New expense request",
  approve: "Approve",
  reject: "Reject",
  approved: "Approved",
  rejected: "Rejected",
  status_pending: "Pending",
  trace: "Which money paid?",
  funded_by: "Funded by",
  balance_before: "Balance before",
  balance_after: "Balance after",
  requested_by: "Requested by",
  approved_by: "Approved by",
  scan_receipt: "Upload a receipt/invoice photo — AI fills the form",
  ai_placeholder: "Ask: e.g. \"Which budget paid for the 25M event?\"",
  ask: "Ask",
  thinking: "AI is thinking…",
  rules: "Allocation rules",
  rules_hint: "How each source's income is split across budgets (100% total)",
  whatif: "What if we spend…? (simulator)",
  simulate: "Calculate",
  monthly_report: "Monthly AI report",
  generate: "Generate",
  budget_draft: "AI budget proposal for next month",
  integrity: "Data integrity",
  verify_now: "Verify now",
  chain_ok: "Chain intact — no record has been changed",
  chain_broken: "WARNING! A record was changed",
  audit_log: "Audit log",
  twofa: "Two-factor authentication (2FA)",
  enable: "Enable",
  disable: "Disable",
  telegram: "Telegram",
  connect_telegram: "Connect Telegram",
  connected: "Connected",
  upload: "Upload file",
  import_commit: "Import selected",
  confidence: "Confidence",
  needs_review: "Review",
  all_funds: "All budgets",
  role_director: "Director",
  role_accountant: "Accountant",
  role_head: "Department head",
  no_data: "No data",
  usage: "Execution",
  alerts: "Alerts",
  open_app: "Open app",
  flag_unusually_large: "{times}× larger than usual (avg {avg})",
  flag_possible_duplicate: "Possible duplicate: same amount paid to this counterparty on {date}",
  flag_duplicate_pending: "An identical request is already pending",
  flag_insufficient_balance: "Not enough money in this budget (balance {balance})",
  flag_over_monthly_plan: "Exceeds the monthly plan ({usage}%)",
  flag_below_reserve: "Balance drops below the reserve floor ({floor})",
  flag_short_runway: "At this pace the budget lasts {days} days",
};

const uzc = Object.fromEntries(Object.entries(uz).map(([k, v]) => [k, toCyrillic(v)])) as Dict;

export const DICTS: Record<Lang, Dict> = { uz, uzc, ru, en };
export type TKey = keyof Dict;

export function t(lang: Lang, key: TKey, vars?: Record<string, string | number>) {
  let s = (DICTS[lang] ?? uz)[key] ?? uz[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

export function flagText(lang: Lang, f: { code: string; data: Record<string, unknown> }) {
  const data: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(f.data ?? {})) {
    data[k] = typeof v === "number" && ["avg", "balance", "floor"].includes(k) ? somShort(v, lang) : String(v);
  }
  const key = `flag_${f.code}` as TKey;
  return key in uz ? t(lang, key, data) : f.code;
}

/** How the AI and the app address the user: director & accountant -> "Boy ota", department heads -> "Xo'jayin". */
export function honorific(role: string, lang: Lang = "uz") {
  const boss = role === "director" || role === "accountant";
  if (lang === "ru" || lang === "uzc") return boss ? "Бой ота" : "Хўжайин";
  return boss ? "Boy ota" : "Xo'jayin";
}

export function greeting(lang: Lang = "uz", hour = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Tashkent", hour: "numeric", hour12: false }))) {
  if (lang === "ru") return hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
  if (lang === "en") return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return hour < 12 ? "Xayrli tong" : hour < 18 ? "Assalomu alaykum" : "Xayrli kech";
}
