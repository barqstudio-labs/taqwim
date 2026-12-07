/* تقويم — منطق التقويم الهجري/الميلادي — Taqwim contributors
   يعتمد على moment.js و moment-hijri (كلاهما MIT) بدون تعديل. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory; // يُستدعى بالـ moment
  else root.TaqwimCore = factory(root.moment);
}(typeof self !== 'undefined' ? self : this, function (moment) {
  'use strict';

  // يحوّل الأرقام العربية أو اللاتينية إلى عدد صحيح (يرجع NaN لو مش رقم)
  function toInt(v) {
    if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
    var s = String(v === null || v === undefined ? '' : v)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[\u066C\u060C\s,]/g, '')
      .replace(/\u066B/g, '.');
    if (!/^[0-9]+$/.test(s)) return NaN;
    return parseInt(s, 10);
  }

  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var WEEKDAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  var GREG_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var OCCASIONS = [
    { m: 1, d: 1, name: 'أول السنة الهجرية' },
    { m: 1, d: 10, name: 'يوم عاشوراء' },
    { m: 7, d: 27, name: 'ليلة الإسراء والمعراج' },
    { m: 8, d: 15, name: 'ليلة النصف من شعبان' },
    { m: 9, d: 1, name: 'أول رمضان' },
    { m: 10, d: 1, name: 'عيد الفطر' },
    { m: 12, d: 9, name: 'يوم عرفة' },
    { m: 12, d: 10, name: 'عيد الأضحى' }
  ];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function isoOf(m) { return m.format('YYYY-MM-DD'); }

  function parseISO(iso) {
    var mm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!mm) return null;
    var t = moment(iso, 'YYYY-MM-DD', true);
    return t.isValid() ? t : null;
  }

  function today() { return isoOf(moment()); }

  function hijriOf(iso) {
    var t = parseISO(iso);
    if (!t) return null;
    return { y: t.iYear(), m: t.iMonth() + 1, d: t.iDate() };
  }

  function gregorianOf(h) {
    if (!h || !Number.isInteger(h.y) || !Number.isInteger(h.m) || !Number.isInteger(h.d)) return null;
    if (h.m < 1 || h.m > 12 || h.d < 1 || h.d > 30) return null;
    var t = moment().iYear(h.y).iMonth(h.m - 1).iDate(h.d);
    if (!t.isValid()) return null;
    if (t.iYear() !== h.y || t.iMonth() + 1 !== h.m || t.iDate() !== h.d) return null;
    return isoOf(t);
  }

  function daysInHijriMonth(y, m) {
    if (m < 1 || m > 12) return 0;
    return moment().iYear(y).iMonth(m - 1).iDaysInMonth();
  }

  function daysInGregMonth(y, m) {
    if (m < 1 || m > 12) return 0;
    return new Date(y, m, 0).getDate();
  }

  function formatHijri(h) {
    if (!h) return '';
    return h.d + ' ' + HIJRI_MONTHS[h.m - 1] + ' ' + h.y;
  }

  function formatGreg(iso) {
    var t = parseISO(iso);
    if (!t) return '';
    return t.date() + ' ' + GREG_MONTHS[t.month()] + ' ' + t.year();
  }

  // شبكة الشهر: أسبوع يبدأ بالأحد، ٧ أعمدة، مع أيام الشهر السابق واللاحق
  function monthGrid(year, month, system) {
    system = system === 'hijri' ? 'hijri' : 'greg';
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
    if (system === 'hijri' ? (year < 1300 || year > 1600) : (year < 1900 || year > 2200)) return null;
    var first, len;
    if (system === 'hijri') {
      first = moment().iYear(year).iMonth(month - 1).iDate(1);
      len = daysInHijriMonth(year, month);
    } else {
      first = moment([year, month - 1, 1]);
      len = daysInGregMonth(year, month);
    }
    if (!first.isValid() || !len) return null;
    var startCol = first.day(); // 0 = الأحد
    var cursor = first.clone().subtract(startCol, 'day');
    var weeks = [], cells = [], total = Math.ceil((startCol + len) / 7) * 7;
    for (var i = 0; i < total; i++) {
      var iso = isoOf(cursor);
      var h = hijriOf(iso);
      cells.push({
        iso: iso,
        day: system === 'hijri' ? h.d : cursor.date(),
        hd: h.d, hm: h.m, hy: h.y,
        inMonth: system === 'hijri' ? (h.m === month && h.y === year) : (cursor.month() + 1 === month && cursor.year() === year),
        hijri: h,
        greg: { y: cursor.year(), m: cursor.month() + 1, d: cursor.date() }
      });
      cursor = cursor.clone().add(1, 'day');
    }
    for (var w = 0; w < cells.length; w += 7) weeks.push(cells.slice(w, w + 7));
    return {
      system: system,
      year: year,
      month: month,
      title: system === 'hijri' ? HIJRI_MONTHS[month - 1] + ' ' + year : GREG_MONTHS[month - 1] + ' ' + year,
      weeks: weeks
    };
  }

  function shiftMonth(year, month, system, delta) {
    if (system === 'hijri') {
      var total = (year * 12 + (month - 1)) + delta;
      return { year: Math.floor(total / 12), month: (total % 12) + 1 };
    }
    var idx = (year * 12 + (month - 1)) + delta;
    return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
  }

  function occasions(year) {
    var out = [];
    OCCASIONS.forEach(function (o) {
      var iso = gregorianOf({ y: year, m: o.m, d: o.d });
      if (iso) out.push({ name: o.name, hijri: { y: year, m: o.m, d: o.d }, iso: iso });
    });
    out.sort(function (a, b) { return a.iso < b.iso ? -1 : 1; });
    return out;
  }

  function nextOccasion(fromIso) {
    var from = fromIso || today();
    var hy = (hijriOf(from) || { y: 1448 }).y;
    var all = occasions(hy).concat(occasions(hy + 1));
    for (var i = 0; i < all.length; i++) if (all[i].iso >= from) return all[i];
    return null;
  }

  function daysBetween(a, b) {
    var x = parseISO(a), y = parseISO(b);
    if (!x || !y) return null;
    return Math.round((y.valueOf() - x.valueOf()) / 86400000);
  }

  return {
    toInt: toInt, HIJRI_MONTHS: HIJRI_MONTHS, GREG_MONTHS: GREG_MONTHS, WEEKDAYS: WEEKDAYS, WEEKDAYS_SHORT: WEEKDAYS_SHORT, OCCASIONS: OCCASIONS,
    isoOf: isoOf, parseISO: parseISO, today: today,
    hijriOf: hijriOf, gregorianOf: gregorianOf,
    daysInHijriMonth: daysInHijriMonth, daysInGregMonth: daysInGregMonth,
    formatHijri: formatHijri, formatGreg: formatGreg,
    monthGrid: monthGrid, shiftMonth: shiftMonth,
    occasions: occasions, nextOccasion: nextOccasion, daysBetween: daysBetween
  };
}));
