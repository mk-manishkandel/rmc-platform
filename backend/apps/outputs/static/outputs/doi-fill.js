/* "Fill in from DOI" on the admin page for student & faculty publications. See admin.py. */
(function () {
  "use strict";

  var FIELDS = ["kind", "title", "authors", "venue", "year", "volume", "issue", "pages", "doi", "abstract", "keywords"];

  function lookupUrl() {
    // /admin/outputs/publication/add/ or /admin/outputs/publication/12/change/
    var path = window.location.pathname;
    return path.slice(0, path.indexOf("/publication/") + "/publication/".length) + "doi-lookup/";
  }

  function setValue(el, value) {
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function init() {
    var doi = document.getElementById("id_doi");
    if (!doi || document.getElementById("doi-fill")) return;

    var box = document.createElement("div");
    box.id = "doi-fill";
    box.style.cssText = "display:flex;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap";
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "Fill in from DOI";
    button.style.cssText =
      "padding:4px 12px;border-radius:6px;font-size:13px;font-weight:500;" +
      "background:#2b3990;color:#fff;border:0;cursor:pointer";
    var note = document.createElement("span");
    note.style.cssText = "font-size:12px;color:#64748b";
    note.textContent = "Fills in the title, authors, journal, year, volume, issue, pages and abstract from Crossref.";
    box.appendChild(button);
    box.appendChild(note);
    doi.parentNode.appendChild(box);

    function say(text, colour) {
      note.textContent = text;
      note.style.color = colour || "#64748b";
    }

    button.addEventListener("click", function () {
      var value = doi.value.trim();
      if (!value) return say("Type or paste the DOI first.", "#b91c1c");
      button.disabled = true;
      button.style.opacity = "0.6";
      say("Looking up…");
      fetch(lookupUrl() + "?doi=" + encodeURIComponent(value), {
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      })
        .then(function (r) {
          return r.json().then(function (data) { return { ok: r.ok, data: data }; });
        })
        .then(function (res) {
          if (!res.ok) return say(res.data.detail || "The lookup failed.", "#b91c1c");
          var found = res.data;
          var replacing = FIELDS.filter(function (k) {
            var el = document.getElementById("id_" + k);
            var v = found[k] == null ? "" : String(found[k]);
            return el && v && el.value.trim() && el.value.trim() !== v && k !== "doi";
          });
          var overwrite =
            !replacing.length ||
            window.confirm(
              "Replace what is already filled in (" + replacing.join(", ") + ") with Crossref's details?\n\n" +
              "OK replaces them; Cancel fills in only the empty fields."
            );
          var filled = 0;
          FIELDS.forEach(function (k) {
            var el = document.getElementById("id_" + k);
            var v = found[k] == null ? "" : String(found[k]);
            if (!el || !v) return;
            if (el.value.trim() && !overwrite) return;
            if (el.value !== v) {
              setValue(el, v);
              filled++;
            }
          });
          say(
            filled
              ? "Filled in from Crossref (" + filled + " field" + (filled === 1 ? "" : "s") + "). Please check before saving."
              : "Crossref had nothing new to add.",
            filled ? "#047857" : "#64748b"
          );
        })
        .catch(function () {
          say("The lookup service did not answer. Please try again.", "#b91c1c");
        })
        .finally(function () {
          button.disabled = false;
          button.style.opacity = "1";
        });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
