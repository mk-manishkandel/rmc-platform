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

  function grow(ta) {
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

    var table = document.createElement("table");
    table.className = "rows-table";
    var head = "<thead><tr><th></th>";
    cfg.columns.forEach(function (c) {
      head += "<th" + (c.width ? ' style="width:' + c.width + '"' : "") + ">" + c.label + "</th>";
    });
    table.innerHTML = head + "<th></th></tr></thead><tbody></tbody>";
    var body = table.querySelector("tbody");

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
      body.innerHTML = "";
      rows.forEach(function (r, i) {
        var tr = document.createElement("tr");
        var num = document.createElement("td");
        num.className = "rows-num";
        num.textContent = i + 1;
        tr.appendChild(num);
        r.forEach(function (cell, j) {
          var td = document.createElement("td");
          var choices = cfg.columns[j].choices;
          if (choices) {
            var sel = document.createElement("select");
            sel.setAttribute("aria-label", cfg.columns[j].label + " " + (i + 1));
            var opts = [""].concat(choices);
            // Keep a value that is not in the list rather than losing it.
            if (cell && opts.indexOf(cell) === -1) opts.splice(1, 0, cell);
            opts.forEach(function (o) {
              var op = document.createElement("option");
              op.value = o;
              op.textContent = o || cfg.columns[j].placeholder || "";
              if (/^─+$/.test(o)) op.disabled = true;
              if (o === cell) op.selected = true;
              sel.appendChild(op);
            });
            sel.addEventListener("change", function () {
              rows[i][j] = sel.value;
              save();
            });
            td.appendChild(sel);
            tr.appendChild(td);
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
          tr.appendChild(td);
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
        body.appendChild(tr);
      });
      body.querySelectorAll("textarea").forEach(grow);
      if (focus) {
        var last = body.lastElementChild;
        if (last) last.querySelector("textarea, select").focus();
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
    // Inputs inside hidden tabs have no height until shown: size them when they appear.
    new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) body.querySelectorAll("textarea").forEach(grow);
    }).observe(root);
  }

  function scan() {
    document.querySelectorAll(".rows-widget").forEach(init);
  }
  document.addEventListener("DOMContentLoaded", scan);
  // New inline forms ("Add another session") are added later.
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
