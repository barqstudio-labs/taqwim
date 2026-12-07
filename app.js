/* تقويم — الواجهة — Taqwim contributors */
(function () {
  'use strict';
  var C = window.TaqwimCore;
  var AR_D = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR_D[+d]; }); }

  var todayIso = C.today();
  var todayH = C.hijriOf(todayIso);
  var view = 'cal';
  var system = 'hijri';
  function curFor(sys, iso) {
    if (sys === 'hijri') { var hh = C.hijriOf(iso) || todayH; return { year: hh.y, month: hh.m }; }
    var d = new Date(iso + 'T00:00:00');
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }
  var cur = curFor(system, todayIso);
  var selected = todayIso;
  var occYear = todayH.y;

  function h(tag, props, kids) {
    var el = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') el.textContent = props[k];
      else if (k === 'class') el.className = props[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), props[k]);
      else if (props[k] !== null && props[k] !== undefined) el.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }

  function render() {
    var app = document.getElementById('app');
    app.textContent = '';
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].getAttribute('data-go') === view);
    if (view === 'cal') app.appendChild(viewCal());
    else if (view === 'conv') app.appendChild(viewConv());
    else app.appendChild(viewOcc());
  }

  function switchSystem(sys) {
    if (system === sys) return;
    system = sys;
    cur = curFor(sys, selected);
    render();
  }

  function viewCal() {
    var wrap = h('section', {}, []);
    var grid = C.monthGrid(cur.year, cur.month, system);
    var seg = h('div', { class: 'seg' }, [
      h('button', { type: 'button', class: system === 'hijri' ? 'on' : '', id: 'sysHijri', text: 'هجري', onclick: function () { switchSystem('hijri'); } }),
      h('button', { type: 'button', class: system === 'greg' ? 'on' : '', id: 'sysGreg', text: 'ميلادي', onclick: function () { switchSystem('greg'); } })
    ]);
    var head = h('div', { class: 'calhead' }, [
      h('button', { class: 'nav', type: 'button', id: 'prev', 'aria-label': 'الشهر السابق', text: '›', onclick: function () { cur = C.shiftMonth(cur.year, cur.month, system, -1); render(); } }),
      h('div', { class: 'cal-title' }, [
        h('b', { id: 'calTitle', text: ar(grid.title) }),
        h('div', { class: 'muted small', id: 'calSub', text: subTitle() })
      ]),
      h('button', { class: 'nav', type: 'button', id: 'next', 'aria-label': 'الشهر التالي', text: '‹', onclick: function () { cur = C.shiftMonth(cur.year, cur.month, system, 1); render(); } })
    ]);
    var wd = h('div', { class: 'weekdays' }, C.WEEKDAYS_SHORT.map(function (w) { return h('span', { text: w }); }));
    var rows = h('div', { class: 'days' }, []);
    grid.weeks.forEach(function (week) {
      week.forEach(function (cell) {
        var cls = 'day' + (cell.inMonth ? '' : ' out') + (cell.iso === todayIso ? ' today' : '') + (cell.iso === selected ? ' sel' : '');
        rows.appendChild(h('button', { class: cls, type: 'button', 'data-iso': cell.iso, onclick: function () { selected = cell.iso; render(); } }, [
          h('span', { class: 'd-num', text: ar(cell.day) }),
          h('span', { class: 'd-sub', text: system === 'hijri' ? ar(cell.greg.d) : ar(cell.hd) })
        ]));
      });
    });
    wrap.appendChild(h('div', { class: 'card' }, [
      seg,
      head,
      wd,
      rows
    ]));
    wrap.appendChild(dayPanel());
    return wrap;
  }

  function subTitle() {
    if (system === 'hijri') {
      var g = C.gregorianOf({ y: cur.year, m: cur.month, d: 1 });
      return g ? 'يبدأ ' + ar(C.formatGreg(g)) : '';
    }
    var hh = C.hijriOf(cur.year + '-' + String(cur.month).padStart(2, '0') + '-01');
    return hh ? 'يوافق ' + ar(C.formatHijri(hh)) : '';
  }

  function dayPanel() {
    var hh = C.hijriOf(selected);
    var g = new Date(selected + 'T00:00:00');
    var wdName = C.WEEKDAYS[g.getDay()];
    var diff = C.daysBetween(todayIso, selected);
    var rel = diff === 0 ? 'النهاردة' : (diff > 0 ? 'بعد ' + ar(diff) + ' يوم' : 'قبل ' + ar(-diff) + ' يوم');
    var nextOcc = C.nextOccasion(todayIso);
    return h('div', { class: 'card detail', id: 'dayPanel' }, [
      h('div', { class: 'row between' }, [
        h('div', {}, [
          h('div', { class: 'd-hijri', id: 'dpHijri', text: ar(C.formatHijri(hh)) }),
          h('div', { class: 'muted', id: 'dpGreg', text: wdName + ' — ' + ar(C.formatGreg(selected)) })
        ]),
        h('span', { class: 'pill', text: rel })
      ]),
      nextOcc ? h('div', { class: 'muted small', id: 'dpNext', text: 'أقرب مناسبة: ' + nextOcc.name + ' — ' + ar(C.formatGreg(nextOcc.iso)) + ' (بعد ' + ar(C.daysBetween(todayIso, nextOcc.iso)) + ' يوم)' }) : null
    ]);
  }

  function viewConv() {
    var wrap = h('section', {}, []);
    var hYear = h('input', { class: 'input', type: 'number', id: 'cHY', value: String(todayH.y), min: '1300', max: '1600' });
    var hMonth = h('select', { class: 'input', id: 'cHM' }, C.HIJRI_MONTHS.map(function (n, i) { return h('option', { value: String(i + 1), text: n }); }));
    hMonth.value = String(todayH.m);
    var hDay = h('input', { class: 'input', type: 'number', id: 'cHD', value: String(todayH.d), min: '1', max: '30' });
    var out1 = h('div', { class: 'out', id: 'cOut1', text: '' });
    var gIn = h('input', { class: 'input', type: 'date', id: 'cG', value: todayIso });
    var out2 = h('div', { class: 'out', id: 'cOut2', text: '' });

    function fromHijri() {
      var iso = C.gregorianOf({ y: +hYear.value, m: +hMonth.value, d: +hDay.value });
      out1.textContent = iso ? ar(C.formatGreg(iso)) + ' — ' + C.WEEKDAYS[new Date(iso + 'T00:00:00').getDay()] : 'تاريخ هجري غير صحيح.';
      out1.className = 'out' + (iso ? '' : ' err');
    }
    function fromGreg() {
      var hh = C.hijriOf(gIn.value);
      out2.textContent = hh ? ar(C.formatHijri(hh)) + ' — ' + C.WEEKDAYS[new Date(gIn.value + 'T00:00:00').getDay()] : 'تاريخ ميلادي غير صحيح.';
      out2.className = 'out' + (hh ? '' : ' err');
    }
    [hYear, hMonth, hDay].forEach(function (el) { el.addEventListener('change', fromHijri); el.addEventListener('input', fromHijri); });
    gIn.addEventListener('change', fromGreg); gIn.addEventListener('input', fromGreg);
    fromHijri(); fromGreg();

    wrap.appendChild(h('div', { class: 'card' }, [
      h('h3', { class: 'h3', text: 'من هجري إلى ميلادي' }),
      h('div', { class: 'three' }, [hYear, hMonth, hDay]),
      out1
    ]));
    wrap.appendChild(h('div', { class: 'card' }, [
      h('h3', { class: 'h3', text: 'من ميلادي إلى هجري' }),
      gIn,
      out2
    ]));
    wrap.appendChild(h('p', { class: 'muted small', text: 'التحويل على تقويم أم القرى، وهو المعتمد في السعودية ويقارب الرؤية في مصر.' }));
    return wrap;
  }

  function viewOcc() {
    var wrap = h('section', {}, []);
    var list = C.occasions(occYear);
    wrap.appendChild(h('div', { class: 'calhead card' }, [
      h('button', { class: 'nav', type: 'button', id: 'occPrev', text: '›', onclick: function () { occYear -= 1; render(); } }),
      h('div', { class: 'cal-title' }, [h('b', { id: 'occTitle', text: 'مناسبات سنة ' + ar(occYear) + ' هـ' })]),
      h('button', { class: 'nav', type: 'button', id: 'occNext', text: '‹', onclick: function () { occYear += 1; render(); } })
    ]));
    var ul = h('div', { class: 'list' }, []);
    list.forEach(function (o) {
      var diff = C.daysBetween(todayIso, o.iso);
      ul.appendChild(h('div', { class: 'item' + (o.iso === todayIso ? ' now' : '') }, [
        h('div', { class: 'grow' }, [
          h('div', { class: 'item-t', text: o.name }),
          h('div', { class: 'muted small', text: ar(C.formatHijri(o.hijri)) + ' — ' + ar(C.formatGreg(o.iso)) })
        ]),
        h('span', { class: 'pill' + (diff < 0 ? ' past' : ''), text: diff === 0 ? 'النهاردة' : (diff > 0 ? 'بعد ' + ar(diff) + ' يوم' : 'فات') })
      ]));
    });
    wrap.appendChild(ul);
    return wrap;
  }

  document.getElementById('tabs').addEventListener('click', function (ev) {
    var b = ev.target.closest('.tab');
    if (!b) return;
    view = b.getAttribute('data-go');
    render();
  });

  window.__taqwim = {
    core: C, today: todayIso,
    setView: function (v) { view = v; render(); },
    setSystem: function (s) { switchSystem(s); },
    month: function () { return C.monthGrid(cur.year, cur.month, system); },
    select: function (iso) { selected = iso; render(); },
    cur: function () { return cur; }
  };

  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
