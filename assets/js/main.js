/* ==========================================================================
   Barrier Buddy — site behaviour
   ========================================================================== */

/*
 * QUOTE FORM DELIVERY
 * Quote and contact requests are sent to Formspree (https://formspree.io),
 * which emails them to the address set up in the Formspree account.
 * The thank-you message only appears when Formspree confirms receipt.
 */
window.BB_CONFIG = window.BB_CONFIG || {
  email: "info@barrierbuddy.ca",
  quoteEndpoint: "https://formspree.io/f/mdegryaq"
};

(function () {
  "use strict";

  var STORAGE_KEY = "bb-configuration";

  /* ---------- Header: mobile nav + scrolled state ---------- */
  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
      document.body.style.overflow = !open ? "hidden" : "";
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        document.body.style.overflow = "";
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle.click();
        toggle.focus();
      }
    });
  }

  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- Reveal on scroll ---------- */
  var reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
  }

  /* ---------- Quote forms ---------- */
  var params = new URLSearchParams(window.location.search);

  function readSavedConfig() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (e) { return null; }
  }

  document.querySelectorAll("form[data-quote-form]").forEach(function (form) {
    // Preselect product from ?product=fence|gate|both
    var PRODUCTS = { fence: "Privacy fence", gate: "Gate", both: "Fence + gate" };
    var product = PRODUCTS[params.get("product")];
    if (product) {
      var radio = form.querySelector('input[name="product_interest"][value="' + product + '"]');
      if (radio) radio.checked = true;
    }

    // Attach configuration from the "Build Your Fence" page
    var holder = form.querySelector("[data-config-attached]");
    var saved = readSavedConfig();
    if (holder && saved && saved.summary) {
      holder.hidden = false;
      holder.querySelector("pre").textContent = saved.summary;
      var hidden = form.querySelector('textarea[name="fence_design"]');
      var linkField = form.querySelector('input[name="design_link"]');
      if (hidden) hidden.value = saved.summary;
      if (linkField) linkField.value = saved.link || "";
      var both = form.querySelector('input[name="product_interest"][value="' + (saved.hasGate ? PRODUCTS.both : PRODUCTS.fence) + '"]');
      if (both && !product) both.checked = true;
      var len = form.querySelector('input[name="fence_length_ft"]');
      if (len && !len.value && saved.lengthFt) len.value = saved.lengthFt;
      var hSel = form.querySelector('select[name="preferred_height"]');
      if (hSel && saved.heightFt) {
        var match = Array.prototype.find.call(hSel.options, function (o) { return o.text === saved.heightFt + " ft"; });
        hSel.value = match ? match.value : "Custom";
      }
      var rm = holder.querySelector("[data-config-remove]");
      if (rm) rm.addEventListener("click", function () {
        holder.hidden = true;
        if (hidden) hidden.value = "";
        if (linkField) linkField.value = "";
        try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validate(form)) return;

      var btn = form.querySelector('button[type="submit"]');
      var status = form.querySelector(".form-status");
      var endpoint = (window.BB_CONFIG && window.BB_CONFIG.quoteEndpoint) || "";
      var data = new FormData(form);
      data.append("submitted_from_page", window.location.href.split("#")[0]);

      if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.textContent = "Sending…"; }

      var done = function () {
        var success = form.parentElement.querySelector(".form-success");
        form.hidden = true;
        if (success) { success.hidden = false; success.setAttribute("tabindex", "-1"); success.focus(); }
        try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
      };
      var fail = function () {
        if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
        if (status) status.innerHTML = 'Something went wrong sending your request. Please try again, call us at <a href="tel:+15149290404">514-929-0404</a>, or email us at <a href="mailto:info@barrierbuddy.ca">info@barrierbuddy.ca</a>.';
      };

      if (status) status.textContent = "";
      if (!endpoint) { fail(); return; }

      // Only show the thank-you message once Formspree confirms receipt (2xx).
      fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) { if (r.ok) done(); else fail(); })
        .catch(fail);
    });
  });

  function validate(form) {
    var ok = true;
    var first = null;
    form.querySelectorAll("[required]").forEach(function (input) {
      var err = form.querySelector('[data-error-for="' + input.name + '"]');
      var valid = input.type === "checkbox" ? input.checked : input.value.trim() !== "";
      if (valid && input.type === "email") valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      input.setAttribute("aria-invalid", valid ? "false" : "true");
      if (err) err.textContent = valid ? "" : (input.dataset.error || "This field is required.");
      if (!valid) { ok = false; if (!first) first = input; }
    });
    if (first) first.focus();
    return ok;
  }

  /* ---------- Expose storage key for the configurator ---------- */
  window.BarrierBuddy = window.BarrierBuddy || {};
  window.BarrierBuddy.STORAGE_KEY = STORAGE_KEY;
})();
