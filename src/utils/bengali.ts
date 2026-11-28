export type SupportedLanguage =
  | 'bn'
  | 'en'
  | 'zh'
  | 'es'
  | 'fr'
  | 'ar'
  | 'de'
  | 'ja'
  | 'pt'
  | 'ru'
  | 'hi'
  | 'id'
  | 'ur'
  | 'pcm';

export interface LanguageMeta {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  locale: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', locale: 'bn-BD' },
  { code: 'en', label: 'English', nativeLabel: 'English', locale: 'en-US' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', locale: 'hi-IN' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', locale: 'ur-PK' },
  { code: 'zh', label: 'Mandarin Chinese', nativeLabel: '中文', locale: 'zh-CN' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', locale: 'es-ES' },
  { code: 'fr', label: 'French', nativeLabel: 'Français', locale: 'fr-FR' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', locale: 'ar-SA' },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch', locale: 'de-DE' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語', locale: 'ja-JP' },
  { code: 'pt', label: 'Portuguese', nativeLabel: 'Português', locale: 'pt-BR' },
  { code: 'ru', label: 'Russian', nativeLabel: 'Русский', locale: 'ru-RU' },
  { code: 'id', label: 'Indonesian', nativeLabel: 'Indonesia', locale: 'id-ID' },
  { code: 'pcm', label: 'Nigerian Pidgin', nativeLabel: 'Naijá Pidgin', locale: 'en-NG' },
];

const VALID_LANG_SET = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isValidLanguage(code: string | null | undefined): code is SupportedLanguage {
  return Boolean(code && VALID_LANG_SET.has(code));
}

export function getLanguageMeta(code: SupportedLanguage): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}

export function getLangLocale(code: SupportedLanguage): string {
  return getLanguageMeta(code).locale;
}

let activeLanguage: SupportedLanguage = 'bn';

export function setActiveLanguage(lang: SupportedLanguage): void {
  activeLanguage = lang;
}

export function getActiveLanguage(): SupportedLanguage {
  return activeLanguage;
}

const BN_DIGITS: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const EN_FROM_BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toEnDigits(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '0';
  return val.toString().replace(/[০-৯]/g, (d) => EN_FROM_BN_DIGITS[d] || d);
}

export function toBn(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return activeLanguage !== 'bn' ? '0' : '০';
  if (activeLanguage !== 'bn') {
    return toEnDigits(val);
  }
  return val.toString().replace(/[0-9]/g, (d) => BN_DIGITS[d] || d);
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

const EN_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatBnDate(dateInput: string | Date, includeTime = false): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  if (activeLanguage !== 'bn') {
    if (activeLanguage === 'en' || activeLanguage === 'pcm') {
      const weekday = EN_WEEKDAYS[d.getDay()];
      const day = d.getDate();
      const month = EN_MONTHS[d.getMonth()];
      const year = d.getFullYear();
      if (!includeTime) {
        return `${weekday}, ${day} ${month} ${year}`;
      }
      let hours = d.getHours();
      const minutes = d.getMinutes().toString().padStart(2, '0');
      const period = hours >= 12 ? 'PM' : 'AM';
      if (hours > 12) hours -= 12;
      if (hours === 0) hours = 12;
      return `${weekday}, ${day} ${month} ${year}, ${hours}:${minutes} ${period}`;
    }

    try {
      const locale = getLangLocale(activeLanguage);
      const opts: Intl.DateTimeFormatOptions = {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      };
      const formatted = new Intl.DateTimeFormat(`${locale}-u-nu-latn`, opts).format(d);
      return toEnDigits(formatted);
    } catch {
      const weekday = EN_WEEKDAYS[d.getDay()];
      return `${weekday}, ${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    }
  }

  const weekday = BN_WEEKDAYS[d.getDay()];
  const day = toBn(d.getDate());
  const month = BN_MONTHS[d.getMonth()];
  const year = toBn(d.getFullYear());
  if (!includeTime) {
    return `${weekday}, ${day} ${month} ${year}`;
  }
  let hours = d.getHours();
  const minutes = toBn(d.getMinutes().toString().padStart(2, '0'));
  const period = hours >= 12 ? 'বিকাল/সন্ধ্যা' : 'সকাল';
  if (hours > 12) hours -= 12;
  if (hours === 0) hours = 12;
  return `${weekday}, ${day} ${month} ${year}, ${period} ${toBn(hours)}:${minutes}`;
}

export function formatRelativeBnTime(dateInput: string | Date): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return formatBnDate(d);
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (activeLanguage !== 'bn') {
    if (activeLanguage === 'pcm') {
      if (minutes < 1) return 'Just now';
      if (minutes < 60) return `${minutes} min ago`;
      if (hours < 24) return `${hours} hr ago`;
      if (days < 7) return `${days} day ago`;
      if (days < 30) return `${Math.floor(days / 7)} wk ago`;
      return formatBnDate(d);
    }
    if (activeLanguage === 'en') {
      if (minutes < 1) return 'Just now';
      if (minutes < 60) return `${minutes} min ago`;
      if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
      if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
      if (days < 30) {
        const w = Math.floor(days / 7);
        return `${w} week${w === 1 ? '' : 's'} ago`;
      }
      return formatBnDate(d);
    }
    try {
      const locale = getLangLocale(activeLanguage);
      const rtf = new Intl.RelativeTimeFormat(`${locale}-u-nu-latn`, { numeric: 'auto' });
      if (minutes < 1) return rtf.format(0, 'minute');
      if (minutes < 60) return toEnDigits(rtf.format(-minutes, 'minute'));
      if (hours < 24) return toEnDigits(rtf.format(-hours, 'hour'));
      if (days < 7) return toEnDigits(rtf.format(-days, 'day'));
      if (days < 30) return toEnDigits(rtf.format(-Math.floor(days / 7), 'week'));
      return formatBnDate(d);
    } catch {
      return formatBnDate(d);
    }
  }

  if (minutes < 1) return 'এইমাত্র';
  if (minutes < 60) return `${toBn(minutes)} মিনিট আগে`;
  if (hours < 24) return `${toBn(hours)} ঘণ্টা আগে`;
  if (days < 7) return `${toBn(days)} দিন আগে`;
  if (days < 30) return `${toBn(Math.floor(days / 7))} সপ্তাহ আগে`;
  return formatBnDate(d);
}

const BANGLA_MONTHS = [
  'বৈশাখ',
  'জ্যৈষ্ঠ',
  'আষাঢ়',
  'শ্রাবণ',
  'ভাদ্র',
  'আশ্বিন',
  'কার্তিক',
  'অগ্রহায়ণ',
  'পৌষ',
  'মাঘ',
  'ফাল্গুন',
  'চৈত্র',
];

const BANGLA_MONTHS_EN = [
  'Boishakh',
  'Joishtho',
  'Asharh',
  'Shrabon',
  'Bhadro',
  'Ashwin',
  'Kartik',
  'Agrahayan',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

export function getBanglaCalendarDate(dateInput?: string | Date): string {
  const t = dateInput ? new Date(dateInput) : new Date();
  const nonBn = activeLanguage !== 'bn';
  if (isNaN(t.getTime())) {
    return nonBn ? '21 Ashwin 1433 BS' : '২১ আশ্বিন ১৪৩৩ বঙ্গাব্দ';
  }

  const d = t.getDate();
  const m = t.getMonth();
  let bnYear = t.getFullYear() - 593;
  if (m < 3 || (m === 3 && d < 14)) {
    bnYear -= 1;
  }

  let monthIdx = 0;
  let bnDay = 1;

  if (m === 3 && d >= 14) { monthIdx = 0; bnDay = d - 13; }
  else if (m === 4 && d <= 14) { monthIdx = 0; bnDay = d + 17; }
  else if (m === 4 && d >= 15) { monthIdx = 1; bnDay = d - 14; }
  else if (m === 5 && d <= 14) { monthIdx = 1; bnDay = d + 17; }
  else if (m === 5 && d >= 15) { monthIdx = 2; bnDay = d - 14; }
  else if (m === 6 && d <= 15) { monthIdx = 2; bnDay = d + 16; }
  else if (m === 6 && d >= 16) { monthIdx = 3; bnDay = d - 15; }
  else if (m === 7 && d <= 15) { monthIdx = 3; bnDay = d + 16; }
  else if (m === 7 && d >= 16) { monthIdx = 4; bnDay = d - 15; }
  else if (m === 8 && d <= 15) { monthIdx = 4; bnDay = d + 16; }
  else if (m === 8 && d >= 16) { monthIdx = 5; bnDay = d - 15; }
  else if (m === 9 && d <= 16) { monthIdx = 5; bnDay = d + 15; }
  else if (m === 9 && d >= 17) { monthIdx = 6; bnDay = d - 16; }
  else if (m === 10 && d <= 15) { monthIdx = 6; bnDay = d + 14; }
  else if (m === 10 && d >= 16) { monthIdx = 7; bnDay = d - 15; }
  else if (m === 11 && d <= 15) { monthIdx = 7; bnDay = d + 15; }
  else if (m === 11 && d >= 16) { monthIdx = 8; bnDay = d - 15; }
  else if (m === 0 && d <= 14) { monthIdx = 8; bnDay = d + 16; }
  else if (m === 0 && d >= 15) { monthIdx = 9; bnDay = d - 14; }
  else if (m === 1 && d <= 13) { monthIdx = 9; bnDay = d + 17; }
  else if (m === 1 && d >= 14) { monthIdx = 10; bnDay = d - 13; }
  else if (m === 2 && d <= 14) { monthIdx = 10; bnDay = d + 15; }
  else if (m === 2 && d >= 15) { monthIdx = 11; bnDay = d - 14; }
  else if (m === 3 && d <= 13) { monthIdx = 11; bnDay = d + 17; }

  if (nonBn) {
    return `${bnDay} ${BANGLA_MONTHS_EN[monthIdx]} ${bnYear} BS`;
  }
  return `${toBn(bnDay)} ${BANGLA_MONTHS[monthIdx]} ${toBn(bnYear)} বঙ্গাব্দ`;
}

const HIJRI_MONTHS = [
  'মহররম',
  'সফর',
  'রবিউল আউয়াল',
  'রবিউস সানি',
  'জমাদিউল আউয়াল',
  'জমাদিউস সানি',
  'রজব',
  'শাবান',
  'রমজান',
  'শাওয়াল',
  'জিলকদ',
  'জিলহজ',
];

const HIJRI_MONTHS_EN = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Awwal',
  'Jumada al-Thani',
  'Rajab',
  'Shaban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qadah',
  'Dhu al-Hijjah',
];

export function getIslamicDate(dateInput?: string | Date): string {
  const nonBn = activeLanguage !== 'bn';
  try {
    const d = dateInput ? new Date(dateInput) : new Date();
    const day = d.getDate();
    let m = d.getMonth() + 1;
    let y = d.getFullYear();
    if (m < 3) {
      y -= 1;
      m += 12;
    }
    const a = Math.floor(y / 100);
    const b = 2 - a + Math.floor(a / 4);
    const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
    const hijriEpoch = 1948439.5;
    const daysSinceEpoch = Math.floor(jd - hijriEpoch);
    const hYear = Math.floor((30 * daysSinceEpoch + 10646) / 10631);
    const hMonth = Math.min(
      12,
      Math.ceil((daysSinceEpoch - (29 + Math.floor((10631 * hYear) / 30))) / 29.5) + 1
    );
    let hDay =
      Math.floor(
        daysSinceEpoch - Math.floor((hYear - 1) * 354.367) - Math.floor((hMonth - 1) * 29.5)
      ) + 1;
    if (hDay > 30) hDay = 30;
    if (hDay < 1) hDay = 1;
    const idx = (hMonth - 1 + 12) % 12;
    if (nonBn) {
      return `${hDay} ${HIJRI_MONTHS_EN[idx] || 'Rabi al-Thani'} ${hYear} AH`;
    }
    const monthName = HIJRI_MONTHS[idx] || 'রবিউস সানি';
    return `${toBn(hDay)} ${monthName} ${toBn(hYear)} হিজরি`;
  } catch {
    return nonBn ? '28 Rabi al-Thani 1448 AH' : '২৮ রবিউস সানি ১৪৪৮ হিজরি';
  }
}
