/**
 * <image-slot> — localStorage-backed version for deployed sites (Netlify etc.)
 * Drop-in replacement for the omelette-sidecar version: same attributes,
 * same custom element name. Stores resized WebP data URLs in localStorage
 * (per browser), so each viewer has their own photo set.
 *
 * Attributes: id, shape, radius, mask, fit, placeholder
 */
(() => {
  const NS = "sydney_img_v1:";
  const MAX_DIM = 1200;
  const ACCEPT = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"];

  function loadAll() {
    try {
      const o = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(NS)) {
          try { o[k.slice(NS.length)] = localStorage.getItem(k); } catch {}
        }
      }
      return o;
    } catch { return {}; }
  }
  let cache = loadAll();
  const subs = new Set();
  function get(id){ return id ? cache[id] || null : null; }
  function set(id, val) {
    if (!id) return;
    try {
      if (val) { localStorage.setItem(NS + id, val); cache[id] = val; }
      else { localStorage.removeItem(NS + id); delete cache[id]; }
      subs.forEach(fn => fn());
    } catch (e) {
      console.warn("image-slot: localStorage write failed (quota?)", e);
      alert("照片儲存失敗 — 瀏覽器空間可能已滿。請先移除幾張照片再試。");
    }
  }
  // Sync across tabs
  window.addEventListener("storage", (e) => {
    if (!e.key || !e.key.startsWith(NS)) return;
    cache = loadAll();
    subs.forEach(fn => fn());
  });

  async function toDataUrl(file, targetW) {
    const bitmap = await createImageBitmap(file);
    try {
      const cap = Math.min(MAX_DIM, Math.max(1, Math.round((targetW || 600) * 2)) || MAX_DIM);
      const scale = Math.min(1, cap / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
      return canvas.toDataURL("image/webp", 0.82);
    } finally { bitmap.close && bitmap.close(); }
  }

  const css = `
:host{display:inline-block;position:relative;width:240px;height:160px;
  font:13px/1.3 -apple-system,BlinkMacSystemFont,"Noto Sans TC",system-ui,sans-serif;
  color:rgba(0,0,0,.55)}
.frame{position:absolute;inset:0;overflow:hidden;background:rgba(14,165,233,.08)}
.frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;-webkit-user-drag:none;user-select:none}
.empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:6px;text-align:center;padding:10px;box-sizing:border-box;
  cursor:pointer;user-select:none}
.empty svg{opacity:.55;color:#0EA5E9}
.empty .cap{max-width:92%;font-weight:500;font-size:12px;color:#0369A1;line-height:1.4}
.empty .sub{font-size:10px;opacity:.75;color:#0284C7}
.empty .sub u{text-underline-offset:2px}
:host([data-over]) .frame{outline:3px solid #FBBF24;outline-offset:-3px;background:rgba(251,191,36,.18)}
.ring{position:absolute;inset:0;pointer-events:none;border:1.5px dashed rgba(14,165,233,.4)}
:host([data-over]) .ring{border-color:#FBBF24}
:host([data-filled]) .ring{display:none}
.ctl{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;pointer-events:none;
  transition:opacity .15s;z-index:2}
:host([data-filled]:hover) .ctl{opacity:1;pointer-events:auto}
.ctl button{appearance:none;border:0;border-radius:6px;padding:4px 8px;cursor:pointer;
  background:rgba(0,0,0,.65);color:#fff;font:11px/1 system-ui,sans-serif;backdrop-filter:blur(6px)}
.ctl button:hover{background:rgba(0,0,0,.85)}
.err{position:absolute;left:8px;right:8px;bottom:8px;color:#b3261e;font-size:11px;
  background:rgba(255,255,255,.9);padding:4px 6px;border-radius:5px;pointer-events:none}
`;
  const icon = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>';

  class ImageSlot extends HTMLElement {
    static get observedAttributes(){ return ["shape","radius","mask","placeholder","id"]; }
    constructor() {
      super();
      const root = this.attachShadow({ mode: "open" });
      root.innerHTML = `<style>${css}</style>
<div class="frame" part="frame">
  <img part="image" alt="" draggable="false"/>
  <div class="empty"><div>${icon}</div><div class="cap"></div><div class="sub">或 <u>點此選檔</u></div></div>
  <div class="ring"></div>
</div>
<div class="ctl">
  <button data-act="replace" title="換照片">更換</button>
  <button data-act="clear" title="移除">移除</button>
</div>
<input type="file" accept="${ACCEPT.join(',')}" hidden/>`;
      this._frame = root.querySelector(".frame");
      this._ring = root.querySelector(".ring");
      this._img = root.querySelector("img");
      this._empty = root.querySelector(".empty");
      this._cap = root.querySelector(".cap");
      this._input = root.querySelector("input");
      this._depth = 0;
      this._err = null;
      this._sub = () => this._render();

      this._empty.addEventListener("click", () => this._input.click());
      root.addEventListener("click", (e) => {
        const a = e.target && e.target.getAttribute && e.target.getAttribute("data-act");
        if (a === "replace") this._input.click();
        if (a === "clear") { if (this.id) set(this.id, null); }
      });
      this._input.addEventListener("change", () => {
        const f = this._input.files && this._input.files[0];
        if (f) this._ingest(f);
        this._input.value = "";
      });
    }
    connectedCallback() {
      this.addEventListener("dragenter", this);
      this.addEventListener("dragover", this);
      this.addEventListener("dragleave", this);
      this.addEventListener("drop", this);
      subs.add(this._sub);
      this._render();
    }
    disconnectedCallback() {
      subs.delete(this._sub);
      this.removeEventListener("dragenter", this);
      this.removeEventListener("dragover", this);
      this.removeEventListener("dragleave", this);
      this.removeEventListener("drop", this);
    }
    attributeChangedCallback(){ if (this.shadowRoot) this._render(); }
    handleEvent(e) {
      if (e.type === "dragenter" || e.type === "dragover") {
        e.preventDefault(); e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        if (e.type === "dragenter") this._depth++;
        this.setAttribute("data-over","");
      } else if (e.type === "dragleave") {
        if (--this._depth <= 0) { this._depth = 0; this.removeAttribute("data-over"); }
      } else if (e.type === "drop") {
        e.preventDefault(); e.stopPropagation();
        this._depth = 0; this.removeAttribute("data-over");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) this._ingest(f);
      }
    }
    async _ingest(file) {
      this._setError(null);
      if (!file || ACCEPT.indexOf(file.type) < 0) {
        this._setError("請使用 PNG / JPEG / WebP 圖片");
        return;
      }
      try {
        const w = this.clientWidth || this.offsetWidth || 600;
        const url = await toDataUrl(file, w);
        set(this.id || "", url);
        if (!this.id) { this._local = url; this._render(); }
      } catch (err) {
        this._setError("無法讀取此圖片");
        console.warn("image-slot ingest failed:", err);
      }
    }
    _setError(msg) {
      if (this._err) { this._err.remove(); this._err = null; }
      if (!msg) return;
      const d = document.createElement("div");
      d.className = "err"; d.textContent = msg;
      this.shadowRoot.appendChild(d);
      this._err = d;
      setTimeout(() => { if (this._err === d) { d.remove(); this._err = null; } }, 3000);
    }
    _render() {
      const mask = this.getAttribute("mask");
      const shape = (this.getAttribute("shape") || "rounded").toLowerCase();
      let radius = "";
      if (shape === "circle") radius = "50%";
      else if (shape === "pill") radius = "9999px";
      else if (shape === "rounded") {
        const n = parseFloat(this.getAttribute("radius"));
        radius = (Number.isFinite(n) ? n : 12) + "px";
      } else if (shape === "rect") radius = "0";
      this._frame.style.borderRadius = mask ? "" : radius;
      this._frame.style.clipPath = mask || "";
      this._ring.style.borderRadius = mask ? "" : radius;
      this._ring.style.display = mask ? "none" : "";

      const url = (this.id && get(this.id)) || this._local || null;
      this._cap.textContent = this.getAttribute("placeholder") || "拖曳照片到這裡";
      if (url) {
        if (this._img.getAttribute("src") !== url) this._img.src = url;
        this._img.style.display = "block";
        this._empty.style.display = "none";
        this.setAttribute("data-filled","");
      } else {
        this._img.style.display = "none";
        this._img.removeAttribute("src");
        this._empty.style.display = "flex";
        this.removeAttribute("data-filled");
      }
    }
  }
  if (!customElements.get("image-slot")) {
    customElements.define("image-slot", ImageSlot);
  }
})();
