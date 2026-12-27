/* Pure, DOM-free helpers selectively adapted from upstream/main:report.js.
 * No localStorage, no DOM, no side effects.
 */

export const REPORT_CATEGORY_IDS = new Set([
  'meetings',
  'execution',
  'followup',
  'break',
  'other',
]);

const REPORT_NUM_WORDS = {
  یک: 1, یه: 1, ی: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, شیش: 6, هفت: 7, هشت: 8, نه: 9,
  ده: 10, یازده: 11, دوازده: 12, سیزده: 13, چهارده: 14, پانزده: 15, پونزده: 15,
  شانزده: 16, شونزده: 16, هفده: 17, هجده: 18, نوزده: 19,
  بیست: 20, سی: 30, چهل: 40, پنجاه: 50, شصت: 60, نود: 90,
};

const REPORT_NUM_PAT =
  '(?:بیست|سی|چهل|پنجاه)\\s+و\\s+(?:یک|یه|ی|دو|سه|چهار|پنج|شش|شیش|هفت|هشت|نه)|' +
  'یک|یه|ی|دو|سه|چهار|پنج|شش|شیش|هفت|هشت|نه|ده|یازده|دوازده|سیزده|چهارده|' +
  'پانزده|پونزده|شانزده|شونزده|هفده|هجده|نوزده|بیست|سی|چهل|پنجاه|شصت|نود|' +
  '\\d+(?:[.,٫]\\d+)?';

export function reportDigits(text) {
  return String(text || '').replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) % 16));
}

export function parseReportNumber(raw) {
  const s = reportDigits(raw).replace(/\s+/g, ' ').trim();
  if (!s) return NaN;
  if (/^\d+(?:[.,٫]\d+)?$/.test(s)) return Number(s.replace(/[.,٫]/g, '.'));
  if (Object.prototype.hasOwnProperty.call(REPORT_NUM_WORDS, s)) return REPORT_NUM_WORDS[s];
  const pair = s.match(/^(بیست|سی|چهل|پنجاه)\s+و\s+(یک|یه|ی|دو|سه|چهار|پنج|شش|شیش|هفت|هشت|نه)$/);
  if (pair) return REPORT_NUM_WORDS[pair[1]] + REPORT_NUM_WORDS[pair[2]];
  return NaN;
}

export function minutesToQuarterUnits(minutes) {
  const m = Number(minutes);
  if (!Number.isFinite(m) || m <= 0) return 1;
  return Math.max(1, Math.round(m / 15));
}

export function normalizeReportCategory(raw) {
  const id = String(raw || '').trim().toLowerCase();
  if (REPORT_CATEGORY_IDS.has(id)) return id;
  if (/جلس|میتینگ|meeting/.test(id)) return 'meetings';
  if (/پیگیری|تماس|follow|call/.test(id)) return 'followup';
  if (/استراحت|شخصی|break|personal/.test(id)) return 'break';
  if (/اجرا|کار|exec|work/.test(id)) return 'execution';
  return 'other';
}

export function inferReportCategory(title) {
  const t = String(title || '').replace(/[\u200c]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/جلسه|جلسات|میتینگ|اسکرام|مصاحبه|هماهنگی با|نشست|وبینار|گفت\s*و\s*گو|صحبت با|بحث با|مذاکره|ارائه به|دمو|پرزنت|بریف/.test(t)) return 'meetings';
  if (/تماس|زنگ|پیگیری|تلفن|پیام|ایمیل|واتساپ|تلگرام|ایتا|بله|پاسخ به|جواب دادن|چت با|ارجاع/.test(t)) return 'followup';
  if (/سیگار|ناهار|شام|صبحانه|عصرانه|چای|قهوه|استراحت|پیاده\s*روی|نماز|شخصی|خرید|ورزش|دوش|خواب|میوه|بریک|تایم آزاد/.test(t)) return 'break';
  if (/اصلاح|باگ|دیباگ|توسعه|آپدیت|به\s*روز\s*رسانی|پیاده\s*سازی|نوشتن|تنظیم|بررسی|طراحی|کد|ساخت|تست|گزارش|فایل|پروپوزال|اکسل|قرارداد|مالی|حسابداری|حساب|تراز|سند|فاکتور|بیمه|چک|مدیریت|برنامه\s*ریزی|ویرایش|آپلود|دیپلوی|سرور|دامنه|سایت|اپلیکیشن|سامانه|سیستم|پنل|داشبورد|ارائه|تحلیل|آماده\s*سازی|محتوا|تدوین|ادیت|تایپ|ثبت|مستند|تحقیق|مطالعه|پایش|پاسخ|پروژه|فروش|بازاریابی|تولید|آموزش|چیدمان|آماده|انجام|تکمیل|جمع\s*بندی|مرور|ارسال|تایید|کارهای|وظیفه|تسک|هماهنگی/.test(t)) return 'execution';
  return 'other';
}

function parseClockMinutes(hRaw, mRaw) {
  const h = parseReportNumber(hRaw);
  const m = mRaw ? (mRaw === 'نیم' ? 30 : mRaw === 'ربع' ? 15 : parseReportNumber(mRaw)) : 0;
  if (!Number.isFinite(h) || h < 0 || h > 23) return NaN;
  if (!Number.isFinite(m) || m < 0 || m > 59) return NaN;
  return h * 60 + m;
}

export function scanAllDurationSpans(rawText) {
  const norm = reportDigits(rawText).replace(/[\u200c]/g, ' ');
  const combined = new RegExp([
    `(?<range>از\\s+(?:ساعت\\s+)?(?<r1h>\\d{1,2}|${REPORT_NUM_PAT})(?:\\s*(?::|و)\\s*(?<r1m>\\d{1,2}|نیم|ربع))?\\s+تا\\s+(?:ساعت\\s+)?(?<r2h>\\d{1,2}|${REPORT_NUM_PAT})(?:\\s*(?::|و)\\s*(?<r2m>\\d{1,2}|نیم|ربع))?)`,
    `(?<unit>(?<uVal>${REPORT_NUM_PAT})\\s*واحد(?:\\s*(?:ربع\\s*ساعته|15\\s*دقیقه(?:\\s*ای)?))?)`,
    `(?<hourPlus>(?<hpVal>${REPORT_NUM_PAT})\\s*ساعت\\s+و\\s+(?<hpTail>نیم|سه\\s*ربع|(?:یک|یه|ی)?\\s*ربع|(?<hpMin>${REPORT_NUM_PAT})\\s*(?:دقیقه|دقه)))`,
    `(?<numFracHour>(?<nfhVal>${REPORT_NUM_PAT})\\s+و\\s+(?<nfhTail>نیم|سه\\s*ربع|ربع)\\s*ساعت)`,
    `(?<hour>(?<hVal>${REPORT_NUM_PAT})\\s*ساعت)`,
    `(?<min>(?<mVal>${REPORT_NUM_PAT})\\s*(?:دقیقه|دقه))`,
    `(?<frac>سه\\s*ربع(?:\\s*ساعت)?|نیم\\s*ساعت|(?:یک|یه|ی)\\s*ربع(?:\\s*ساعت)?|ربع\\s*ساعت)`,
  ].join('|'), 'g');

  const spans = [];
  let m;
  while ((m = combined.exec(norm)) !== null) {
    const prevCh = m.index > 0 ? norm[m.index - 1] : '';
    if (prevCh && /[آ-یa-zA-Z0-9]/.test(prevCh)) continue;
    const g = m.groups || {};
    let units = 0;
    if (g.range) {
      let s1 = parseClockMinutes(g.r1h, g.r1m);
      let s2 = parseClockMinutes(g.r2h, g.r2m);
      if (Number.isFinite(s1) && Number.isFinite(s2)) {
        if (s2 <= s1 && s2 < 12 * 60) s2 += 12 * 60;
        const diff = s2 - s1;
        if (diff > 0 && diff <= 16 * 60) units = minutesToQuarterUnits(diff);
      }
    } else if (g.unit) {
      const val = parseReportNumber(g.uVal);
      if (Number.isFinite(val) && val > 0) units = Math.max(1, Math.round(val));
    } else if (g.hourPlus) {
      const hrs = parseReportNumber(g.hpVal);
      let extra = 0;
      if (/نیم/.test(g.hpTail)) extra = 30;
      else if (/سه\s*ربع/.test(g.hpTail)) extra = 45;
      else if (/ربع/.test(g.hpTail)) extra = 15;
      else extra = parseReportNumber(g.hpMin) || 0;
      if (Number.isFinite(hrs) && hrs > 0) units = minutesToQuarterUnits(hrs * 60 + extra);
    } else if (g.numFracHour) {
      const hrs = parseReportNumber(g.nfhVal);
      const extra = /نیم/.test(g.nfhTail) ? 30 : (/سه/.test(g.nfhTail) ? 45 : 15);
      if (Number.isFinite(hrs) && hrs > 0) units = minutesToQuarterUnits(hrs * 60 + extra);
    } else if (g.hour) {
      const hrs = parseReportNumber(g.hVal);
      const after = norm.slice(m.index + m[0].length);
      if (!/^\s*(?:قبل|پیش|بعد|دیگه)/.test(after) && Number.isFinite(hrs) && hrs > 0 && hrs <= 24) {
        units = minutesToQuarterUnits(hrs * 60);
      }
    } else if (g.min) {
      const mins = parseReportNumber(g.mVal);
      if (Number.isFinite(mins) && mins > 0) units = minutesToQuarterUnits(mins);
    } else if (g.frac) {
      const mins = /سه/.test(g.frac) ? 45 : (/نیم/.test(g.frac) ? 30 : 15);
      units = minutesToQuarterUnits(mins);
    }
    if (units > 0) {
      spans.push({ start: m.index, end: m.index + m[0].length, units, text: m[0] });
    }
  }
  return spans;
}
