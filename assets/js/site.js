/* MRE Student Site: fills the date-based sections from the data the page carries,
   so past items drop off on their own without anyone editing the site. */
(function () {
  "use strict";

  var DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    return /^(https?:|mailto:|\/|#)/i.test(u) ? u : "#";
  }
  // "2027-01-20" or "2027-01-20T00:00:00..." -> local Date at midnight
  function parseDate(v) {
    if (!v) return null;
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function sameDay(a, b) { return a && b && a.getTime() === b.getTime(); }
  function minutes(t) {
    var m = String(t || "").match(/(\d{1,2}):?(\d{2})?\s*(AM|PM)/i);
    if (!m) return -1;
    var h = +m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0);
    return h * 60 + (+m[2] || 0);
  }
  function byDateTime(a, b) {
    var da = parseDate(a.date), db = parseDate(b.date);
    if (!da && db) return -1;
    if (da && !db) return 1;
    if (da && db && da - db) return da - db;
    return minutes(a.time) - minutes(b.time);
  }
  function dateBlock(d) {
    return '<div class="mre-date"><b>' + DAYS[d.getDay()] + "</b><span>" + ("0" + d.getDate()).slice(-2) + "</span></div>";
  }

  var data = {};
  try { data = JSON.parse($("mre-data").textContent); } catch (e) { data = {}; }
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var monday = addDays(today, -((today.getDay() + 6) % 7));
  var sunday = addDays(monday, 6);

  /* Semester and week label on the home hero */
  var label = $("week-label");
  if (label && data.settings) {
    var s = data.settings, start = parseDate(s.semester_start), text = s.semester_name || "";
    var brk = (s.breaks || []).filter(function (b) {
      var bs = parseDate(b.start), be = parseDate(b.end);
      return bs && be && today >= bs && today <= be;
    })[0];
    if (brk) text += " · " + brk.label;
    else if (start && today >= start) text += " · Week " + (Math.floor((today - start) / 864e5 / 7) + 1);
    else if (start) text += " · Starts " + MONTHS[start.getMonth()] + " " + start.getDate();
    if (text) label.textContent = text;
  }

  /* Birthdays this week */
  var bday = $("bday");
  if (bday) {
    var names = (data.birthdays || []).map(function (b) {
      var d = new Date(today.getFullYear(), (+b.month || 1) - 1, +b.day || 1);
      if (d < monday) d = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate());
      return { name: b.name, d: d };
    }).filter(function (b) { return b.d >= monday && b.d <= sunday; })
      .sort(function (a, b) { return a.d - b.d; });
    if (names.length) {
      bday.innerHTML = '<span class="mre-bday__cake" aria-hidden="true">🎂</span><span class="mre-bday__title">Happy Birthday</span><div class="mre-bday__names">' +
        names.map(function (b) {
          var tag = sameDay(b.d, today) ? '<span class="mre-bday__today">Today</span>'
            : '<span class="mre-bday__when">' + DAYS[b.d.getDay()].charAt(0) + DAYS[b.d.getDay()].slice(1).toLowerCase() + ", " + MONTHS[b.d.getMonth()] + " " + b.d.getDate() + "</span>";
          return '<span class="mre-bday__name">' + esc(b.name) + " " + tag + "</span>";
        }).join("") + "</div>";
      bday.hidden = false;
    }
  }

  /* Announcements: up to 3 that haven't ended, soonest end first */
  var ann = $("ann");
  if (ann) {
    var list = (data.announcements || []).filter(function (a) {
      var s = parseDate(a.starts), e = parseDate(a.ends); return (!s || s <= today) && (!e || e >= today);
    }).sort(function (a, b) {
      var ea = parseDate(a.ends), eb = parseDate(b.ends);
      return (ea ? ea.getTime() : Infinity) - (eb ? eb.getTime() : Infinity);
    }).slice(0, 3);
    ann.innerHTML = list.map(function (a) {
      return '<div class="mre-ann__item">' + (a.label ? '<div class="mre-ann__label">' + esc(a.label) + "</div>" : "") + '<div class="mre-ann__title">' + esc(a.title) +
        "</div>" + (a.text ? "<p>" + esc(a.text) + "</p>" : "") +
        (a.link && a.link !== "#" ? '<a href="' + esc(safeUrl(a.link)) + '">' + esc(a.link_text || "Learn more") + " →</a>" : "") + "</div>";
    }).join("");
  }

  /* This Week: Monday to Sunday */
  var week = $("week");
  if (week) {
    var html = "";
    /* Outlook calendar events plus any dated point opportunities from the CMS (no duplicates) */
    function norm(s) { return String(s || "").toLowerCase().replace(/^(sample:\s*)?points opp:?\s*/, "").replace(/[^a-z0-9]/g, ""); }
    var weekItems = (data.events || []).slice();
    (data.points || []).forEach(function (p) {
      if (!parseDate(p.date)) return;
      var dup = weekItems.some(function (e) { return e.date === p.date && norm(e.name) === norm(p.name); });
      if (!dup) weekItems.push({ date: p.date, time: p.time, name: p.name, where: p.where && p.where.length < 60 ? p.where : "", points: true });
    });
    for (var i = 0; i < 7; i++) {
      var d = addDays(monday, i);
      var evs = weekItems.filter(function (e) { return sameDay(parseDate(e.date), d); }).sort(byDateTime);
      var cls = "mre-day" + (sameDay(d, today) ? " mre-day--today" : d < today ? " mre-day--past" : "");
      html += '<div class="' + cls + '"><div class="mre-day__hd"><b>' + DAYS[d.getDay()] + "</b><span>" + d.getDate() + "</span>" +
        (sameDay(d, today) ? '<span class="mre-day__today">Today</span>' : "") + "</div>" +
        (evs.length ? evs.map(function (e) {
          return '<div class="mre-ev"><div class="mre-ev__time">' + esc(e.time) + '</div><div class="mre-ev__name">' + esc(e.name) +
            '</div><div class="mre-ev__where">' + esc(e.where) + "</div>" + (e.points ? '<span class="mre-tag">Points</span>' : "") + "</div>";
        }).join("") : '<div class="mre-none">Nothing scheduled</div>') + "</div>";
    }
    week.innerHTML = html;
  }

  /* A list that shows the first few and can expand */
  function expandable(listEl, btn, rows, shown, emptyText, noun) {
    if (!listEl) return;
    if (!rows.length) { listEl.innerHTML = '<div class="mre-empty">' + emptyText + "</div>"; return; }
    listEl.innerHTML = rows.map(function (r, i) { return r.replace("<div class=\"mre-row", i >= shown ? '<div hidden data-more class="mre-row' : '<div class="mre-row'); }).join("");
    if (btn && rows.length > shown) {
      var open = false, all = "Show All " + rows.length + (noun ? " " + noun : "") + " →";
      btn.textContent = all; btn.hidden = false;
      btn.addEventListener("click", function () {
        open = !open;
        listEl.querySelectorAll("[data-more]").forEach(function (r) { r.hidden = !open; });
        btn.textContent = open ? "Show Fewer →" : all;
      });
    }
  }

  /* Point opportunities: any-time items from the CMS first, then upcoming calendar events that mention points */
  var anytime = (data.points || []).filter(function (p) { return !parseDate(p.date); });
  var fromCal = (data.events || []).filter(function (e) { var d = parseDate(e.date); return e.points && d && d >= today; }).sort(byDateTime);
  var seen = {};
  fromCal = fromCal.filter(function (e) { var k = e.name; if (seen[k]) return false; seen[k] = 1; return true; });
  var st = data.settings || {}, sheet = st.points_sheet && st.points_sheet !== "#" ? st.points_sheet : "";
  var pointRows = anytime.map(function (p) {
    var pts = +p.points || 0;
    return '<div class="mre-row mre-row--pinned"><div class="mre-date mre-date--pin"><b>ANY</b><span>TIME</span></div>' +
      '<div class="mre-row__main"><div class="mre-title">' + esc(p.name) + '</div><div class="mre-meta">' + esc(p.where) + "</div></div>" +
      (pts ? '<span class="mre-tag">' + pts + (pts === 1 ? " pt" : " pts") + "</span>" : "") +
      (p.link && p.link !== "#" ? '<a class="mre-btn" href="' + esc(safeUrl(p.link)) + '">' + esc(p.button || "Sign up") + "</a>" : "") + "</div>";
  }).concat(fromCal.map(function (e) {
    var link = e.link || sheet;
    return '<div class="mre-row">' + dateBlock(parseDate(e.date)) +
      '<div class="mre-row__main"><div class="mre-title">' + esc(e.name) + '</div><div class="mre-meta">' +
      esc([e.time, e.where].filter(Boolean).join(" · ")) + "</div>" + (e.note ? '<div class="mre-meta">' + esc(e.note) + "</div>" : "") + "</div>" +
      (link ? '<a class="mre-btn" href="' + esc(safeUrl(link)) + '">Sign up</a>' : "") + "</div>";
  }));
  expandable($("points-list"), $("points-more"), pointRows, 5, "No point opportunities posted right now. Check back soon.", "");

  /* Jobs: open and not past "show until", newest posting first */
  var jobs = (data.jobs || []).filter(function (j) {
    var u = parseDate(j.show_until); return j.status !== "Closed" && j.active !== false && (!u || u >= today);
  }).sort(function (a, b) {
    var pa = parseDate(a.posted), pb = parseDate(b.posted);
    return (pb ? pb.getTime() : 0) - (pa ? pa.getTime() : 0);
  });
  expandable($("jobs-list"), $("jobs-more"), jobs.map(function (j) {
    return '<div class="mre-row"><div class="mre-row__main"><div class="mre-title">' + esc(j.title) + '</div><div class="mre-meta">' +
      esc([j.company, j.location].filter(Boolean).join(" · ")) + "</div>" + (j.description ? '<div class="mre-meta">' + esc(j.description) + "</div>" : "") + "</div>" +
      (j.type ? '<span class="mre-tag">' + esc(j.type) + "</span>" : "") +
      (j.link && j.link !== "#" ? '<a class="mre-btn" href="' + esc(safeUrl(j.link)) + '" target="_blank" rel="noopener">Apply</a>' : "") + "</div>";
  }), 5, "No open postings right now. Check Mays Connect.", "");

  /* Speaker Series: comes from the Outlook calendar (any event with "Speaker" in the title).
     Lunch groups and liaisons live in the sign-up sheet, not on the site. */
  var spk = $("speakers");
  if (spk) {
    var st2 = data.settings || {}, lunch = st2.lunch_signup && st2.lunch_signup !== "#" ? st2.lunch_signup : "";
    var all = (data.events || []).filter(function (e) { return e.speaker && parseDate(e.date); }).sort(byDateTime);
    var next = all.filter(function (s) { return parseDate(s.date) >= today; })[0];
    spk.innerHTML = all.map(function (s) {
      var d = parseDate(s.date);
      var who = String(s.name || "").replace(/^\s*(MRE\s+)?speaker\s+series\s*[:\-–]?\s*/i, "") || "Speaker to be announced";
      return '<div class="mre-row' + (s === next ? " mre-row--now" : "") + '"' + (d < today ? ' style="opacity:.55"' : "") + ">" + dateBlock(d) +
        '<div class="mre-row__main"><div class="mre-title">' + esc(who) + '</div><div class="mre-meta">' +
        esc([s.time, s.where].filter(Boolean).join(" · ")) + "</div>" + (s.note ? '<div class="mre-meta">' + esc(s.note) + "</div>" : "") + "</div>" +
        (s === next && lunch ? '<a class="mre-btn" href="' + esc(safeUrl(lunch)) + '">Lunch + Liaisons</a>' : "") + "</div>";
    }).join("") || '<div class="mre-empty">The schedule is coming soon.</div>';
  }

  /* Simple dated lists: class sessions and club events */
  function datedList(el, items, row) {
    if (!el) return;
    var sorted = (items || []).filter(function (x) { return parseDate(x.date); }).sort(byDateTime);
    el.innerHTML = sorted.map(function (x) {
      var d = parseDate(x.date);
      return row(x, d).replace('<div class="mre-row"', '<div class="mre-row"' + (d < today ? ' style="opacity:.55"' : ""));
    }).join("") || '<div class="mre-empty">Dates are coming soon.</div>';
  }
  /* Class sessions and RE Club events both come from the Outlook calendar, sorted by keyword in the title */
  var evs = data.events || [];
  function calRow(x, d) {
    return '<div class="mre-row">' + dateBlock(d) + '<div class="mre-row__main"><div class="mre-title">' + esc(x.name) + '</div><div class="mre-meta">' +
      esc([x.time, x.where].filter(Boolean).join(" · ")) + "</div></div>" + (x.points ? '<span class="mre-tag">Points</span>' : "") + "</div>";
  }
  datedList($("sessions"), evs.filter(function (e) { return /argus|career|class|workshop/i.test(e.name) && !e.speaker; }), calRow);
  datedList($("club-events"), evs.filter(function (e) { return /aggie\s*re\b|re club|real estate club|aggie real estate/i.test(e.name); }), calRow);

  /* Copy the calendar link */
  var copy = $("copy-ics");
  if (copy) {
    copy.addEventListener("click", function () {
      var link = copy.getAttribute("data-ics");
      if (!link) { copy.textContent = "Link coming soon"; return; }
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
        copy.textContent = "Copied";
      }, function () { window.prompt("Copy this link:", link); });
    });
  }

  /* Phone menu */
  var menu = document.querySelector(".mre-menu"), nav = $("nav");
  if (menu && nav) {
    menu.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      menu.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
})();
