/* Table editor for "a | b | c" lines (conference papers, panellists). See widgets.py. */
(function () {
  "use strict";

  function parse(text, n, optionalFirst) {
    return text
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(Boolean)
      .map(function (line) {
        var parts = line.split("|").map(function (p) { return p.trim(); });
        if (optionalFirst && parts.length === n - 1) parts.unshift("");
        if (parts.length > n) parts = parts.slice(0, n - 1).concat([parts.slice(n - 1).join(" | ")]);
        while (parts.length < n) parts.push("");
        return parts;
      });
  }

  function serialise(rows, optionalFirst) {
    return rows
      .map(function (r) {
        // A "|" inside a cell (other than the last) would shift the columns.
        var cells = r.map(function (c, i) {
          c = c.replace(/\s*\n\s*/g, " ").trim();
          return i < r.length - 1 ? c.replace(/\|/g, "/") : c;
        });
        if (cells.every(function (c) { return !c; })) return null;
        if (optionalFirst && !cells[0]) cells = cells.slice(1);
        return cells.join(" | ");
      })
      .filter(Boolean)
      .join("\n");
  }

  /* Searchable picker, like the site's country field: type to filter, arrows and
     Enter to choose. One list element is shared by every picker on the page. */
  var pop = null;
  var popOwner = null;

  function fold(s) {
    return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  function closePop() {
    if (pop) pop.hidden = true;
    var owner = popOwner;
    popOwner = null;
    if (owner) owner.onClose();
  }

  function combo(choices, value, label, onPick) {
    var featured = [];
    var rest = choices.slice();
    var sep = choices.findIndex(function (c) { return /^─+$/.test(c); });
    if (sep >= 0) {
      featured = choices.slice(0, sep);
      rest = choices.slice(sep + 1);
    }
    var all = featured.concat(rest);

    var wrap = document.createElement("div");
    wrap.className = "rows-combo";
    var input = document.createElement("input");
    input.type = "text";
    input.autocomplete = "off";
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-label", label);
    input.placeholder = "Search…";
    input.value = value;
    wrap.appendChild(input);
    var chev = document.createElement("span");
    chev.className = "rows-combo-chev";
    chev.setAttribute("aria-hidden", "true");
    wrap.appendChild(chev);

    var items = [];
    var active = 0;
    var current = value;

    function isOpen() {
      return popOwner && popOwner.input === input;
    }

    // Best first: name starts with the text, then any word does ("kor" finds South Korea).
    function matches(q) {
      q = fold(q.trim());
      if (!q) {
        var list = featured.map(function (c) { return { v: c }; });
        if (featured.length) list.push({ divider: true });
        return list.concat(rest.map(function (c) { return { v: c }; }));
      }
      return all
        .map(function (c) {
          var n = fold(c);
          var r = n.indexOf(q) === 0 ? 0
            : n.split(/[\s\-(&.]+/).some(function (w) { return w.indexOf(q) === 0; }) ? 1 : -1;
          return { v: c, r: r };
        })
        .filter(function (m) { return m.r >= 0; })
        .sort(function (a, b) { return a.r - b.r; });
    }

    function place() {
      var r = input.getBoundingClientRect();
      var below = window.innerHeight - r.bottom;
      pop.style.left = r.left + "px";
      pop.style.width = Math.max(r.width, 220) + "px";
      if (below < 260 && r.top > below) {
        pop.style.top = "";
        pop.style.bottom = window.innerHeight - r.top + 4 + "px";
      } else {
        pop.style.bottom = "";
        pop.style.top = r.bottom + 4 + "px";
      }
    }

    function draw(q) {
      var found = matches(q);
      pop.innerHTML = "";
      if (current && !q) {
        var clear = document.createElement("li");
        clear.className = "rows-pop-clear";
        clear.textContent = "Clear";
        clear.onmousedown = function (e) { e.preventDefault(); pick(""); };
        pop.appendChild(clear);
      }
      items = [];
      found.forEach(function (m) {
        var li = document.createElement("li");
        if (m.divider) {
          li.className = "rows-pop-divider";
          li.setAttribute("role", "separator");
          pop.appendChild(li);
          return;
        }
        var idx = items.length;
        items.push(m);
        li.setAttribute("role", "option");
        li.dataset.index = idx;
        li.textContent = m.v;
        if (m.v === current) {
          li.setAttribute("aria-selected", "true");
          li.classList.add("is-selected");
        }
        li.onmousedown = function (e) { e.preventDefault(); pick(m.v); };
        li.onmouseenter = function () { setActive(idx); };
        pop.appendChild(li);
      });
      if (!items.length) {
        var none = document.createElement("li");
        none.className = "rows-pop-empty";
        none.textContent = "No country matches “" + q + "”";
        pop.appendChild(none);
      }
      setActive(Math.min(active, Math.max(items.length - 1, 0)));
    }

    function setActive(k) {
      active = k;
      pop.querySelectorAll("li[role=option]").forEach(function (li) {
        li.classList.toggle("is-active", Number(li.dataset.index) === k);
      });
      var el = pop.querySelector('li[data-index="' + k + '"]');
      if (el) el.scrollIntoView({ block: "nearest" });
    }

    function open() {
      if (isOpen()) return;
      closePop();
      if (!pop) {
        pop = document.createElement("ul");
        pop.className = "rows-pop";
        pop.setAttribute("role", "listbox");
        document.body.appendChild(pop);
        window.addEventListener("resize", closePop);
        // The list is fixed to the screen: close it when the page scrolls under it.
        document.addEventListener("scroll", function (e) {
          if (pop && !pop.hidden && !pop.contains(e.target)) closePop();
        }, true);
      }
      popOwner = {
        input: input,
        onClose: function () {
          input.setAttribute("aria-expanded", "false");
          input.value = current;
          input.placeholder = "Search…";
        },
      };
      input.setAttribute("aria-expanded", "true");
      input.value = "";
      input.placeholder = current || "Search…";
      pop.hidden = false;
      place();
      active = 0;
      draw("");
      var at = items.findIndex(function (m) { return m.v === current; });
      if (at >= 0) setActive(at);
    }

    function pick(v) {
      current = v;
      onPick(v);
      closePop();
    }

    input.addEventListener("focus", open);
    input.addEventListener("click", open);
    input.addEventListener("input", function () {
      var q = input.value;
      if (!isOpen()) {
        open(); // clears the field: put back what was typed
        input.value = q;
      }
      active = 0;
      draw(q);
    });
    input.addEventListener("blur", function () {
      if (isOpen()) closePop();
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!isOpen()) open();
        else setActive(Math.min(active + 1, items.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (isOpen()) setActive(Math.max(active - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault(); // never submit the admin form from here
        if (isOpen() && items[active]) pick(items[active].v);
      } else if (e.key === "Escape" && isOpen()) {
        e.preventDefault();
        closePop();
      }
    });
    return wrap;
  }

  function grow(ta) {
    if (!ta.offsetWidth) return; // in a hidden tab: measured when it is shown
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + 2 + "px";
  }

  function init(root) {
    if (root.dataset.ready) return;
    var source = root.querySelector("textarea");
    // The empty template Django clones for "Add another" is set up when it is cloned.
    if (!source || /__prefix__/.test(source.name)) return;
    root.dataset.ready = "1";
    var cfg = JSON.parse(root.dataset.rowsConfig);
    var n = cfg.columns.length;
    var rows = parse(source.value, n, cfg.optionalFirst);
    source.hidden = true;

    // wideLast: the last column (a paper's title) gets its own line under the
    // others, starting below the second column, so long text has room.
    var top = cfg.wideLast ? n - 1 : n;
    var table = document.createElement("table");
    table.className = "rows-table" + (cfg.wideLast ? " rows-two-line" : "");
    var head = "<thead><tr><th></th>";
    cfg.columns.slice(0, top).forEach(function (c) {
      head += "<th" + (c.width ? ' style="width:' + c.width + '"' : "") + ">" + c.label + "</th>";
    });
    table.innerHTML = head + "<th></th></tr></thead>";

    var foot = document.createElement("div");
    foot.className = "rows-foot";
    foot.innerHTML =
      '<button type="button" class="rows-add">+ Add ' + cfg.item + "</button>" +
      '<span class="rows-hint">Tip: copy rows from Excel and paste them into any cell.</span>' +
      '<span class="rows-count"></span>';
    root.appendChild(table);
    root.appendChild(foot);

    function save() {
      source.value = serialise(rows, cfg.optionalFirst);
      source.dispatchEvent(new Event("change", { bubbles: true }));
      var count = rows.filter(function (r) { return r.some(Boolean); }).length;
      foot.querySelector(".rows-count").textContent =
        count + " " + cfg.item + (count === 1 ? "" : "s");
    }

    function render(focus) {
      table.querySelectorAll("tbody").forEach(function (tb) { tb.remove(); });
      rows.forEach(function (r, i) {
        // One <tbody> per item, so its one or two lines hover and separate together.
        var item = document.createElement("tbody");
        item.className = "rows-item";
        var tr = document.createElement("tr");
        var num = document.createElement("td");
        num.className = "rows-num";
        num.textContent = i + 1;
        tr.appendChild(num);
        item.appendChild(tr);
        var tr2 = null;
        if (cfg.wideLast) {
          tr2 = document.createElement("tr");
          tr2.className = "rows-line2";
          tr2.innerHTML =
            '<td class="rows-num"></td><td class="rows-line2-label">' +
            cfg.columns[n - 1].label + "</td>";
          item.appendChild(tr2);
        }
        r.forEach(function (cell, j) {
          var td = document.createElement("td");
          var line = tr;
          if (j >= top) {
            line = tr2;
            td.colSpan = top - 1;
          }
          var choices = cfg.columns[j].choices;
          if (choices) {
            td.appendChild(
              combo(choices, cell, cfg.columns[j].label + " " + (i + 1), function (v) {
                rows[i][j] = v;
                save();
              })
            );
            line.appendChild(td);
            return;
          }
          var ta = document.createElement("textarea");
          ta.rows = 1;
          ta.value = cell;
          ta.placeholder = cfg.columns[j].placeholder || "";
          ta.setAttribute("aria-label", cfg.columns[j].label + " " + (i + 1));
          ta.addEventListener("input", function () {
            rows[i][j] = ta.value;
            grow(ta);
            save();
          });
          ta.addEventListener("keydown", function (e) {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault(); // one line per cell; Enter adds a row after the last one
              if (i === rows.length - 1 && j === n - 1) add();
            }
          });
          ta.addEventListener("paste", function (e) {
            var text = (e.clipboardData || window.clipboardData).getData("text");
            if (!/[\t\n]/.test(text.trim())) return;
            e.preventDefault();
            var pasted = text.replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); })
              .map(function (l) {
                var cells = l.split("\t").map(function (c) { return c.trim(); });
                // Pasted cells fill from the column pasted into.
                var row = rows[i] && !rows[i].some(Boolean) ? rows[i].slice() : new Array(n).fill("");
                cells.forEach(function (c, k) {
                  if (j + k < n) row[j + k] = c;
                  else row[n - 1] += " " + c;
                });
                return row;
              });
            var empty = !rows[i].some(Boolean);
            rows.splice.apply(rows, [empty ? i : i + 1, empty ? 1 : 0].concat(pasted));
            save();
            render();
          });
          td.appendChild(ta);
          line.appendChild(td);
        });
        var act = document.createElement("td");
        act.className = "rows-actions";
        act.innerHTML =
          '<button type="button" class="rows-btn" title="Move up">↑</button>' +
          '<button type="button" class="rows-btn" title="Move down">↓</button>' +
          '<button type="button" class="rows-btn rows-del" title="Remove">✕</button>';
        var b = act.querySelectorAll("button");
        b[0].disabled = i === 0;
        b[1].disabled = i === rows.length - 1;
        b[0].onclick = function () { rows.splice(i - 1, 0, rows.splice(i, 1)[0]); save(); render(); };
        b[1].onclick = function () { rows.splice(i + 1, 0, rows.splice(i, 1)[0]); save(); render(); };
        b[2].onclick = function () { rows.splice(i, 1); save(); render(); };
        tr.appendChild(act);
        if (tr2) tr2.appendChild(document.createElement("td"));
        table.appendChild(item);
      });
      table.querySelectorAll("textarea").forEach(grow);
      if (focus) {
        var last = table.lastElementChild;
        if (last) last.querySelector("textarea, input").focus();
      }
    }

    function add() {
      rows.push(new Array(n).fill(""));
      render(true);
      save();
    }
    foot.querySelector(".rows-add").onclick = add;

    if (!rows.length) rows.push(new Array(n).fill(""));
    render();
    save();
    // Cell heights depend on the table's width, which changes when a hidden tab
    // is shown or the window is resized: measure again then, so a cell sized
    // while narrow does not keep empty space below its text.
    var lastWidth = 0;
    var pending = false;
    new ResizeObserver(function (entries) {
      var w = Math.round(entries[0].contentRect.width);
      if (!w || w === lastWidth || pending) return;
      lastWidth = w;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        table.querySelectorAll("textarea").forEach(grow);
      });
    }).observe(table);
  }

  function scan() {
    document.querySelectorAll(".rows-widget").forEach(init);
  }
  document.addEventListener("DOMContentLoaded", scan);
  // New inline forms ("Add another session") are added later.
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
