/* اختبارات تقويم — node test.js */
import { readFileSync } from 'fs';
import vm from 'vm';
import { createRequire } from 'module';

const ctx = { console };
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./moment.min.js', import.meta.url), 'utf8'), ctx);
vm.runInContext(readFileSync(new URL('./moment-hijri.js', import.meta.url), 'utf8'), ctx);
const require = createRequire(import.meta.url);
const C = require('./taqwim-core.js')(ctx.moment);

let pass = 0, fail = 0; const fails = [];
const ok = (c, m) => { if (c) pass++; else { fail++; fails.push(m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (got ' + JSON.stringify(a) + ' want ' + JSON.stringify(b) + ')');

// ثوابت
eq(C.HIJRI_MONTHS.length, 12, '١٢ شهر هجري');
eq(C.HIJRI_MONTHS[8], 'رمضان', 'الشهر التاسع رمضان');
eq(C.HIJRI_MONTHS[11], 'ذو الحجة', 'الشهر الثاني عشر');
eq(C.WEEKDAYS.length, 7, '٧ أيام');
eq(C.WEEKDAYS[5], 'الجمعة', 'الجمعة');
eq(C.WEEKDAYS_SHORT.length, 7, '٧ أسماء قصيرة');
eq(C.WEEKDAYS_SHORT[3], 'أربعاء', 'اسم قصير للأربعاء');
eq(C.GREG_MONTHS[1], 'فبراير', 'فبراير');
eq(C.OCCASIONS.length, 8, '٨ مناسبات');

// تحويل هجري <-> ميلادي (مراجع معروفة)
eq(C.hijriOf('2026-02-18'), { y: 1447, m: 9, d: 1 }, '١٨ فبراير ٢٠٢٦ = ١ رمضان ١٤٤٧');
eq(C.hijriOf('2025-03-01'), { y: 1446, m: 9, d: 1 }, '١ مارس ٢٠٢٥ = ١ رمضان ١٤٤٦');
eq(C.hijriOf('2024-04-10'), { y: 1445, m: 10, d: 1 }, '١٠ أبريل ٢٠٢٤ = ١ شوال ١٤٤٥');
eq(C.gregorianOf({ y: 1447, m: 9, d: 1 }), '2026-02-18', '١ رمضان ١٤٤٧ = ١٨ فبراير ٢٠٢٦');
eq(C.gregorianOf({ y: 1445, m: 10, d: 1 }), '2024-04-10', '١ شوال ١٤٤٥ = ١٠ أبريل ٢٠٢٤');
eq(C.hijriOf('bad'), null, 'تاريخ غلط');
eq(C.gregorianOf({ y: 1447, m: 13, d: 1 }), null, 'شهر ١٣ مرفوض');
eq(C.gregorianOf({ y: 1447, m: 9, d: 31 }), null, 'يوم ٣١ مرفوض');
eq(C.gregorianOf(null), null, 'null مرفوض');

// ذهاب وعودة على مدى سنتين
let rt = 0;
for (let i = 0; i < 400; i++) {
  const d = new Date(2025, 0, 1 + i);
  const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const h = C.hijriOf(iso);
  if (C.gregorianOf(h) === iso) rt++;
}
eq(rt, 400, 'ذهاب وعودة ٤٠٠ يوم');

// أطوال الشهور
const len29 = C.daysInHijriMonth(1447, 9);
ok(len29 === 29 || len29 === 30, 'طول رمضان ٢٩ أو ٣٠ (فعليًا ' + len29 + ')');
eq(C.daysInGregMonth(2026, 2), 28, 'فبراير ٢٠٢٦ ٢٨ يوم');
eq(C.daysInGregMonth(2024, 2), 29, 'فبراير ٢٠٢٤ ٢٩ يوم');
eq(C.daysInGregMonth(2026, 4), 30, 'أبريل ٣٠');
eq(C.daysInGregMonth(2026, 13), 0, 'شهر ١٣ ميلادي');
eq(C.monthGrid(1448, 5, 'greg'), null, 'سنة ميلادية غلط مرفوضة');
eq(C.monthGrid(2026, 12, 'hijri'), null, 'سنة هجرية غلط مرفوضة');
eq(C.monthGrid(2026, 0, 'greg'), null, 'شهر ٠ مرفوض');

// تنسيق
eq(C.formatHijri({ y: 1448, m: 6, d: 27 }), '27 جمادى الآخرة 1448', 'تنسيق هجري');
eq(C.formatGreg('2026-12-07'), '7 ديسمبر 2026', 'تنسيق ميلادي');
eq(C.formatHijri(null), '', 'تنسيق فاضي');

// شبكة الشهر الميلادي
const g = C.monthGrid(2026, 12, 'greg');
ok(g !== null, 'شبكة ديسمبر ٢٠٢٦');
eq(g.title, 'ديسمبر 2026', 'عنوان الشهر');
eq(g.weeks.every(w => w.length === 7), true, 'كل أسبوع ٧ أيام');
const flat = g.weeks.flat();
eq(flat.filter(c => c.inMonth).length, 31, 'ديسمبر ٣١ يوم داخل الشهر');
eq(flat[0].iso, '2026-11-29', 'الشبكة تبدأ بالأحد ٢٩ نوفمبر');
eq(flat.find(c => c.inMonth).iso, '2026-12-01', 'أول ديسمبر موجود');
ok(flat.every(c => c.hijri && c.hijri.y > 1400), 'كل خلية لها تاريخ هجري');

// شبكة الشهر الهجري
const hg = C.monthGrid(1447, 9, 'hijri');
ok(hg !== null, 'شبكة رمضان ١٤٤٧');
eq(hg.title, 'رمضان 1447', 'عنوان رمضان');
const hflat = hg.weeks.flat();
const inRam = hflat.filter(c => c.inMonth);
eq(inRam.length, len29, 'عدد أيام رمضان في الشبكة');
eq(inRam[0].iso, '2026-02-18', 'أول رمضان ١٨ فبراير');
ok(hflat.every(c => c.day >= 1 && c.day <= 30), 'أرقام الأيام منطقية');

// تنقّل الشهور
eq(C.shiftMonth(1447, 12, 'hijri', 1), { year: 1448, month: 1 }, 'بعد ذو الحجة محرم');
eq(C.shiftMonth(1447, 1, 'hijri', -1), { year: 1446, month: 12 }, 'قبل محرم ذو الحجة');
eq(C.shiftMonth(2026, 12, 'greg', 1), { year: 2027, month: 1 }, 'بعد ديسمبر يناير');
eq(C.shiftMonth(2026, 1, 'greg', -1), { year: 2025, month: 12 }, 'قبل يناير ديسمبر');
eq(C.shiftMonth(1447, 6, 'hijri', 12), { year: 1448, month: 6 }, 'سنة كاملة هجرية');

// المناسبات
const occ = C.occasions(1447);
eq(occ.length, 8, '٨ مناسبات لسنة ١٤٤٧');
eq(occ[0].name, 'أول السنة الهجرية', 'الترتيب يبدأ بأول السنة');
const ram = occ.find(o => o.name === 'أول رمضان');
eq(ram.iso, '2026-02-18', 'رمضان ١٤٤٧ = ١٨ فبراير ٢٠٢٦');
const adha = occ.find(o => o.name === 'عيد الأضحى');
ok(adha.iso > ram.iso, 'الأضحى بعد رمضان');
eq(C.nextOccasion('2026-02-01').name, 'ليلة النصف من شعبان', 'القادم من ١ فبراير نصف شعبان (٣ فبراير)');
eq(C.nextOccasion('2026-02-05').name, 'أول رمضان', 'القادم من ٥ فبراير رمضان (١٨ فبراير)');
eq(C.nextOccasion('2026-02-18').name, 'أول رمضان', 'نفس اليوم يعتبر قادم');
ok(C.nextOccasion('2026-12-07') !== null, 'فيه مناسبة قادمة');

// فروق الأيام
eq(C.daysBetween('2026-12-01', '2026-12-07'), 6, 'فرق ٦ أيام');
eq(C.daysBetween('2026-12-07', '2026-12-01'), -6, 'فرق سالب');
eq(C.daysBetween('bad', '2026-12-01'), null, 'فرق بتاريخ غلط');
eq(C.daysBetween('2026-02-18', '2026-03-20'), 30, 'رمضان ٣٠ يوم');

eq(C.toInt('١٤٤٨'), 1448, 'السنة العربية بتتحول');
eq(C.toInt('12'), 12, 'اللاتيني بيتحول');
ok(isNaN(C.toInt('abc')), 'النص مش رقم');

console.log(pass + ' passed, ' + fail + ' failed');
if (fail) { console.log(fails.join('\n')); process.exit(1); }
