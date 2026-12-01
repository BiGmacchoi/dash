// Made by Jiyeop Kim
const OBJS = [ [ "Hand1", {
    SuperFit: 254,
    MP: 253,
    LCD: 33027,
    CoACD: 38265,
    DASH: 610
} ], [ "sword", {
    SuperFit: 134,
    MP: 99,
    LCD: 24474,
    CoACD: 15396,
    DASH: 374
} ], [ "casting", {
    SuperFit: 359,
    MP: 891,
    LCD: 19062,
    CoACD: 8796,
    DASH: 997
} ], [ "contactpose_fryingpan", {
    SuperFit: 134,
    MP: 33,
    LCD: 21480,
    CoACD: 10386,
    DASH: 606
} ], [ "dancer2", {
    SuperFit: 149,
    MP: 77,
    LCD: 26442,
    CoACD: 17151,
    DASH: 682
} ], [ "venus", {
    SuperFit: 194,
    MP: 231,
    LCD: 14226,
    CoACD: 3759,
    DASH: 598
} ], [ "Teapot", {
    SuperFit: 284,
    MP: 660,
    LCD: 63675,
    CoACD: 39513,
    DASH: 1274
} ], [ "stanley_pincer", {
    SuperFit: 164,
    MP: 154,
    LCD: 101550,
    CoACD: 93915,
    DASH: 450
} ], [ "contactpose_binoculars", {
    SuperFit: 224,
    MP: 330,
    LCD: 34836,
    CoACD: 28470,
    DASH: 685
} ], [ "dispenser9", {
    SuperFit: 59,
    MP: 132,
    LCD: 58005,
    CoACD: 46377,
    DASH: 194
} ], [ "O02_0048_00001", {
    SuperFit: 224,
    MP: 319,
    LCD: 17112,
    CoACD: 6561,
    DASH: 760
} ] ];

const METHODS = [ [ "SuperFit", "SuperFit" ], [ "MP", "MP" ], [ "LCD", "LCD" ], [ "CoACD", "CoACD" ], [ "DASH", "DASH<br>(Ours)" ], [ "GT", "GT" ] ];

const COLOR = {
    gt: [ .8, .8, .8, 1 ],
    dash: [ .36, .62, .86, 1 ]
};

const fmt = n => n.toLocaleString("en-US");

function pageWidth() {
    const cs = getComputedStyle(document.querySelector("section.wrap"));
    return parseFloat(cs.maxWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
}

function fit(box) {
    const inner = box.firstElementChild;
    if (!inner) return;
    const page = box.dataset.fit === "page";
    inner.style.transform = "";
    inner.style.width = page ? `${pageWidth()}px` : "";
    inner.style.boxSizing = page ? "border-box" : "";
    inner.fitScale = 1;
    box.classList.remove("fitted");
    box.style.height = "";
    const need = inner.offsetWidth, have = box.clientWidth;
    if (!need || need <= have) return;
    const s = have / need;
    box.classList.add("fitted");
    inner.style.transform = `scale(${s})`;
    inner.fitScale = s;
    box.style.height = `${inner.offsetHeight * s}px`;
}

function paneScale(row) {
    const page = pageWidth(), n = row.children.length;
    const gap = parseFloat(getComputedStyle(row).getPropertyValue("--gap"));
    const full = (page - gap * (n - 1)) / n;
    row.style.setProperty("--s", String(Math.min(1, row.clientWidth / page)));
    for (const pane of row.children) pane.style.setProperty("--s", String(Math.min(1, pane.clientWidth / full)));
}

function fitLines(row) {
    const caps = [ ...row.querySelectorAll("figcaption") ];
    caps.forEach((c => {
        c.style.fontSize = "";
        c.style.whiteSpace = "";
        c.parentElement.style.minWidth = "";
    }));
    const have = caps.map((c => c.getBoundingClientRect().width));
    caps.forEach((c => {
        c.style.whiteSpace = "nowrap";
    }));
    const need = caps.map((c => {
        const r = document.createRange();
        r.selectNodeContents(c);
        return r.getBoundingClientRect().width;
    }));
    const r = Math.min(...caps.map(((c, i) => have[i] && need[i] ? have[i] / need[i] : 1)));
    if (!(r < 1)) {
        caps.forEach((c => {
            c.style.whiteSpace = "";
        }));
        return;
    }
    const size = Math.floor(parseFloat(getComputedStyle(caps[0]).fontSize) * r * 100) / 100;
    caps.forEach((c => {
        c.style.fontSize = `${size}px`;
        c.parentElement.style.minWidth = "0";
    }));
}

const fitAll = () => {
    document.querySelectorAll(".app-col .row4").forEach(fitLines);
    document.querySelectorAll(".viewers").forEach(paneScale);
    document.querySelectorAll("[data-fit]").forEach(fit);
};

window.addEventListener("resize", fitAll);

window.addEventListener("DOMContentLoaded", fitAll);

document.fonts.ready.then(fitAll);

function qgrid(set, centres) {
    const grid = document.createElement("div");
    grid.className = "qgrid";
    grid.style.gridTemplateColumns = `auto repeat(${set.length}, max-content)`;
    const cols = set.map((() => []));
    for (const [m, label] of METHODS) {
        const h = document.createElement("div");
        h.className = "qlabel" + (m === "DASH" ? " ours" : "");
        h.innerHTML = label;
        grid.appendChild(h);
        set.forEach(((it, k) => {
            const c = document.createElement("div");
            c.className = "qcell";
            c.innerHTML = `<img src="static/qual/${it.cells[m]}" alt="${it.obj} ${m}">` + (m === "GT" ? "" : `<span>${fmt(it.params[m])}</span>`);
            grid.appendChild(c);
            cols[k].push(c);
        }));
    }
    place(grid, cols, centres);
    const wrap = document.createElement("div");
    wrap.className = "table-scroll qset";
    wrap.dataset.fit = "page";
    wrap.appendChild(grid);
    return wrap;
}

function place(grid, cols, centres) {
    const IMG_H = 92;
    const imgs = cols.flat().map((c => c.querySelector("img")));
    Promise.all(imgs.map((im => im.decode().catch((() => null))))).then((() => {
        const cv = document.createElement("canvas");
        const g = cv.getContext("2d", {
            willReadFrequently: true
        });
        const ext = cols.map((cells => cells.map((c => {
            const im = c.querySelector("img");
            const w = im.naturalWidth, h = im.naturalHeight;
            if (!w || !h) return null;
            cv.width = w;
            cv.height = h;
            g.clearRect(0, 0, w, h);
            g.drawImage(im, 0, 0);
            const a = g.getImageData(0, 0, w, h).data;
            let lo = Infinity, hi = -Infinity;
            for (let x = 0; x < w; x++) {
                for (let y = 0; y < h; y++) {
                    if (a[4 * (y * w + x) + 3] > 8) {
                        lo = Math.min(lo, x);
                        hi = Math.max(hi, x + 1);
                        break;
                    }
                }
            }
            return isFinite(lo) ? [ lo * IMG_H / h, hi * IMG_H / h ] : null;
        }))));
        const n = cols.length;
        const mid = ext.map((e => {
            const v = e.filter(Boolean);
            return (Math.min(...v.map((x => x[0]))) + Math.max(...v.map((x => x[1])))) / 2;
        }));
        grid.qlayout = () => {
            if (grid.parentElement) fit(grid.parentElement);
            const label = grid.firstElementChild.getBoundingClientRect().width / (grid.fitScale || 1);
            const W = grid.clientWidth - label - parseFloat(getComputedStyle(grid).paddingRight);
            if (W <= 0) return;
            const c = centres.map((f => f * W));
            const b = [ 0, ...c.slice(1).map(((x, k) => (c[k] + x) / 2)), W ];
            cols.forEach(((cells, k) => {
                const w = b[k + 1] - b[k];
                for (const cell of cells) {
                    cell.style.width = `${w}px`;
                    cell.querySelector("img").style.marginLeft = `${c[k] - b[k] - mid[k]}px`;
                    const sp = cell.querySelector("span");
                    if (sp) Object.assign(sp.style, {
                        width: `${2 * (c[k] - b[k])}px`,
                        marginLeft: "0"
                    });
                }
            }));
            if (grid.parentElement) fit(grid.parentElement);
        };
        grid.qlayout();
    }));
}

fetch("static/qual/qual.json", {
    cache: "no-cache"
}).then((r => r.json())).then((Q => {
    const tabs = document.getElementById("qtabs");
    const panels = document.getElementById("qpanels");
    const buttons = Q.datasets.map(((ds, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.role = "tab";
        b.id = `qtab-${ds.key}`;
        b.setAttribute("aria-controls", `qpanel-${ds.key}`);
        b.textContent = ds.name;
        tabs.appendChild(b);
        const p = document.createElement("div");
        p.className = "qpanel";
        p.id = `qpanel-${ds.key}`;
        p.role = "tabpanel";
        p.setAttribute("aria-labelledby", b.id);
        p.ds = ds;
        panels.appendChild(p);
        return [ b, p ];
    }));
    let near = false, cur = 0;
    const build = p => {
        if (p.built || !near) return;
        p.built = true;
        p.ds.sets.forEach((set => p.appendChild(qgrid(set, p.ds.centres))));
    };
    const relayout = p => p.querySelectorAll(".qgrid").forEach((g => g.qlayout && g.qlayout()));
    const select = k => buttons.forEach((([b, p], j) => {
        b.setAttribute("aria-selected", j === k ? "true" : "false");
        b.tabIndex = j === k ? 0 : -1;
        p.hidden = j !== k;
        if (j === k) {
            cur = k;
            build(p);
            p.querySelectorAll("[data-fit]").forEach(fit);
            relayout(p);
        }
    }));
    new IntersectionObserver((([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        near = true;
        select(cur);
    }), {
        rootMargin: "800px 0px"
    }).observe(panels);
    window.addEventListener("resize", (() => buttons.forEach((([, p]) => {
        if (!p.hidden) relayout(p);
    }))));
    buttons.forEach((([b], k) => b.addEventListener("click", (() => select(k)))));
    tabs.addEventListener("keydown", (e => {
        const k = buttons.findIndex((([b]) => b === document.activeElement));
        if (k < 0 || ![ "ArrowLeft", "ArrowRight" ].includes(e.key)) return;
        const j = (k + (e.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length;
        select(j);
        buttons[j][0].focus();
    }));
    select(0);
})).catch((e => console.error("qual.json not loaded:", e)));

const gt = document.getElementById("mv-gt");

const dash = document.getElementById("mv-dash");

const base = document.getElementById("mv-base");

const thumbs = document.getElementById("thumbs");

function matchView(dst, src) {
    const o = src.getCameraOrbit();
    const w = Math.max(1, dst.getIdealAspect() / (dst.clientWidth / dst.clientHeight));
    const given = Math.atan(Math.tan(src.getFieldOfView() * Math.PI / 360) / w) * 360 / Math.PI;
    dst.cameraOrbit = `${o.theta}rad ${o.phi}rad ${o.radius}m`;
    dst.fieldOfView = `${given}deg`;
    dst.jumpCameraToGoal();
}

function paint(mv, rgba) {
    for (const mat of mv.model?.materials ?? []) {
        mat.pbrMetallicRoughness.setBaseColorFactor(rgba);
        mat.pbrMetallicRoughness.setMetallicFactor(0);
        mat.pbrMetallicRoughness.setRoughnessFactor(.6);
    }
}

gt.addEventListener("load", (() => paint(gt, COLOR.gt)));

dash.addEventListener("load", (() => paint(dash, COLOR.dash)));

base.addEventListener("load", (() => paint(base, COLOR.dash)));

const VIEWS = [ gt, dash, base ];

let CAMS = {};

for (const mv of VIEWS) {
    mv.cameraTarget = "0m 0m 0m";
    mv.maxFieldOfView = "60deg";
    mv.minCameraOrbit = "auto 0deg 0.5m";
    mv.maxCameraOrbit = "auto 180deg 40m";
}

const BASELINES = [ "SuperFit", "MP", "LCD", "CoACD" ];

let cur = 0, method = BASELINES[0];

function label() {
    const p = OBJS[cur][1];
    document.getElementById("dash-params").textContent = `· ${fmt(p.DASH)} params`;
    document.getElementById("base-name").textContent = method;
    document.getElementById("base-params").textContent = `· ${fmt(p[method])} params`;
}

function load(mv, o, m) {
    mv.src = `static/models/${o}_${m.toLowerCase()}.glb`;
}

function show(i) {
    cur = i;
    const o = OBJS[i][0];
    const c = CAMS[o];
    for (const mv of VIEWS) {
        if (c) {
            mv.cameraOrbit = `0deg 90deg ${c.dist}m`;
            mv.fieldOfView = `${c.fov}deg`;
        }
    }
    load(gt, o, "GT");
    load(dash, o, "DASH");
    load(base, o, method);
    for (const mv of VIEWS) mv.jumpCameraToGoal?.();
    if (liveOn) liveLoad();
    label();
    [ ...thumbs.children ].forEach(((t, j) => t.classList.toggle("active", j === i)));
}

const mtabs = document.getElementById("mtabs");

BASELINES.forEach((m => {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.textContent = m;
    b.dataset.method = m;
    b.setAttribute("aria-selected", String(m === method));
    b.addEventListener("click", (() => {
        if (m === method) return;
        method = m;
        [ ...mtabs.children ].forEach((t => t.setAttribute("aria-selected", String(t.dataset.method === m))));
        load(base, OBJS[cur][0], m);
        base.addEventListener("load", (() => matchView(base, gt)), {
            once: true
        });
        label();
    }));
    mtabs.appendChild(b);
}));

OBJS.forEach((([o], i) => {
    const b = document.createElement("button");
    b.className = "thumb";
    b.title = o;
    b.innerHTML = `<img src="static/img/compare/${o}_DASH.png" alt="${o}">`;
    b.addEventListener("click", (() => show(i)));
    thumbs.appendChild(b);
}));

let syncing = false;

for (const src of VIEWS) {
    src.addEventListener("camera-change", (e => {
        if (syncing || e.detail.source !== "user-interaction") return;
        syncing = true;
        for (const dst of VIEWS) if (dst !== src) matchView(dst, src);
        syncing = false;
    }));
}

const liveCanvases = {
    webgl2: document.getElementById("dash-live")
};

liveCanvases.webgpu = Object.assign(liveCanvases.webgl2.cloneNode(), {
    id: "dash-live-gpu"
});

liveCanvases.webgl2.after(liveCanvases.webgpu);

const liveBtn = document.getElementById("live-toggle");

const liveFps = document.getElementById("dash-fps");

const liveWait = document.getElementById("live-loading");

const liveSteps = document.getElementById("live-steps");

const liveCtl = document.getElementById("live-steps-box");

const liveBackend = document.getElementById("live-backend");

const liveViews = {};

let live = null, kind = null, liveOn = false, liveBusy = false, liveDev = null, liveReady = null;

liveSteps.addEventListener("input", (() => {
    if (live) live.setSteps(+liveSteps.value);
}));

function liveMark() {
    for (const [k, c] of Object.entries(liveCanvases)) {
        c.hidden = !(liveOn && k === kind);
        c.classList.toggle("loading", liveBusy);
    }
    liveWait.hidden = !(liveOn && liveBusy);
}

function liveFollow() {
    const o = gt.getCameraOrbit();
    live.setCamera(o.theta, o.phi, o.radius, gt.getFieldOfView());
}

function liveLoad() {
    liveReady.then((() => {
        liveFollow();
        live.load(OBJS[cur][0]);
    }));
}

gt.addEventListener("camera-change", (() => {
    if (liveOn && live) liveFollow();
}));

function liveOpts(k) {
    return {
        oncamera(s) {
            for (const mv of VIEWS) {
                mv.cameraOrbit = `${s.theta}rad ${s.phi}rad ${s.radius}m`;
                mv.jumpCameraToGoal();
            }
        },
        onframe(s) {
            if (k === kind) liveFps.textContent = `${Math.round(1e3 / (s.low ? s.ms.low : s.ms.full))} FPS`;
        },
        onloading(busy) {
            if (k !== kind) return;
            liveBusy = busy;
            if (busy) liveFps.textContent = "";
            liveMark();
        }
    };
}

function liveUse(k) {
    kind = k;
    liveBackend.value = k;
    liveViews[k] = liveViews[k] || (k === "webgpu" ? LiveGPU.view(liveCanvases.webgpu, liveDev, liveOpts(k)) : Live.view(liveCanvases.webgl2, liveOpts(k)));
    live = liveViews[k];
    live.setSteps(+liveSteps.value);
    liveBusy = live.state.loading;
    liveFps.textContent = "";
    liveMark();
    liveLoad();
}

liveBackend.addEventListener("change", (() => liveUse(liveBackend.value)));

const liveGL2ctx = document.createElement("canvas").getContext("webgl2");

const liveGL2 = !!liveGL2ctx;

const liveGL2info = liveGL2ctx && liveGL2ctx.getExtension("WEBGL_debug_renderer_info");

const liveGL2name = liveGL2info ? liveGL2ctx.getParameter(liveGL2info.UNMASKED_RENDERER_WEBGL) : "";

liveReady = LiveGPU.device().then((dev => {
    liveDev = dev;
    const gpuName = liveGL2name || (dev?.adapterInfo ? [ dev.adapterInfo.vendor, dev.adapterInfo.architecture, dev.adapterInfo.description ].filter(Boolean).join(" ") : "");
    liveBtn.title = `GPU: ${gpuName || "unknown"}`;
    liveBackend.querySelector('option[value="webgpu"]').disabled = !dev;
    liveBackend.querySelector('option[value="webgl2"]').disabled = !liveGL2;
    kind = dev ? "webgpu" : "webgl2";
    if (!dev && !liveGL2) {
        liveBtn.setAttribute("aria-disabled", "true");
        liveBtn.title = "This browser cannot render with the GPU";
    }
}));

const liveFire = (() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
    const wrap = document.createElement("span");
    wrap.className = "live-fire-wrap";
    liveBtn.replaceWith(wrap);
    wrap.appendChild(liveBtn);
    const cv = document.createElement("canvas");
    cv.className = "live-fire";
    cv.setAttribute("aria-hidden", "true");
    wrap.prepend(cv);
    const ctx = cv.getContext("2d");
    const W = 160, H = 90;
    let dpr = 1, parts = [], on = false, flare = 0, raf = 0, last = 0;
    function size() {
        dpr = Math.min(2, devicePixelRatio || 1);
        cv.width = W * dpr;
        cv.height = H * dpr;
        cv.style.width = `${W}px`;
        cv.style.height = `${H}px`;
    }
    size();
    function spawn(n, power) {
        const bw = liveBtn.offsetWidth, bh = liveBtn.offsetHeight;
        for (let i = 0; i < n; i++) {
            const u = (Math.random() + Math.random()) / 2 - .5;
            const x = W / 2 + u * bw * .9;
            parts.push({
                x: x,
                y: H - bh * (.55 + .4 * Math.random()),
                vx: (W / 2 - x) * .35 + (Math.random() - .5) * 8,
                vy: -(35 + 45 * Math.random()) * power,
                r: (6 + 5 * Math.random()) * Math.sqrt(power),
                life: 0,
                max: .3 + .35 * Math.random()
            });
        }
    }
    function frame(t) {
        const dt = Math.min(.05, (t - last) / 1e3 || .016);
        last = t;
        if (on) spawn(Math.round(220 * dt + Math.random()), 1);
        if (flare > 0) {
            spawn(Math.round(260 * dt), 1.6);
            flare -= dt;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.globalCompositeOperation = "lighter";
        parts = parts.filter((p => (p.life += dt) < p.max));
        for (const p of parts) {
            const k = p.life / p.max;
            p.x += (p.vx + Math.sin((p.y + t * .02) * .15) * 10) * dt;
            p.y += p.vy * dt;
            p.vy *= 1 - .8 * dt;
            const r = p.r * (1 - .7 * k);
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
            const a = (1 - k) * .4;
            g.addColorStop(0, `rgba(214, 255, 120, ${a})`);
            g.addColorStop(.45, `rgba(118, 185, 0, ${a * .8})`);
            g.addColorStop(1, "rgba(60, 110, 0, 0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
            ctx.fill();
        }
        raf = on || flare > 0 || parts.length ? requestAnimationFrame(frame) : 0;
    }
    return state => {
        on = state;
        flare = state ? .35 : .2;
        if (!raf) {
            size();
            last = performance.now();
            raf = requestAnimationFrame(frame);
        }
    };
})();

liveBtn.addEventListener("click", (() => {
    if (liveBtn.getAttribute("aria-disabled") === "true") return;
    liveOn = !liveOn;
    liveBtn.setAttribute("aria-pressed", String(liveOn));
    dash.hidden = liveOn;
    liveFps.hidden = !liveOn;
    liveCanvases.webgl2.parentElement.classList.toggle("live-on", liveOn);
    liveCtl.hidden = !liveOn;
    liveFire(liveOn);
    liveMark();
    if (!liveOn) return;
    liveReady.then((() => liveUse(kind)));
}));

function player(box, {chips: chips = [], step: step = 5, lazy: lazy = false, autoplay: autoplay = true} = {}) {
    const v = box.querySelector("video");
    const btn = box.querySelector(".vplay"), bar = box.querySelector(".vbar"), fill = box.querySelector(".vfill");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let held = still || !autoplay;
    const show = () => {
        box.classList.toggle("paused", v.paused);
        btn.setAttribute("aria-label", v.paused ? "Play" : "Pause");
        fill.style.width = `${100 * v.currentTime / (v.duration || 1)}%`;
        const k = chips.reduce(((a, c, i) => v.currentTime >= +c.dataset.t ? i : a), 0);
        chips.forEach(((c, i) => c.setAttribute("aria-current", String(i === k))));
    };
    [ "play", "pause", "timeupdate", "seeked", "loadedmetadata" ].forEach((e => v.addEventListener(e, show)));
    (function tick() {
        if (!v.paused) show();
        requestAnimationFrame(tick);
    })();
    btn.addEventListener("click", (() => {
        if (v.paused) {
            held = false;
            v.play();
        } else {
            held = true;
            v.pause();
        }
    }));
    v.addEventListener("click", (() => btn.click()));
    const seek = x => {
        const r = bar.getBoundingClientRect();
        v.currentTime = Math.min(1, Math.max(0, (x - r.left) / r.width)) * (v.duration || 0);
    };
    bar.addEventListener("pointerdown", (e => {
        seek(e.clientX);
        bar.setPointerCapture(e.pointerId);
        const move = m => seek(m.clientX);
        bar.addEventListener("pointermove", move);
        bar.addEventListener("pointerup", (() => bar.removeEventListener("pointermove", move)), {
            once: true
        });
    }));
    bar.addEventListener("keydown", (e => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") v.currentTime += e.key === "ArrowRight" ? step : -step;
    }));
    chips.forEach((c => c.addEventListener("click", (() => {
        v.currentTime = +c.dataset.t;
        held = false;
        v.play();
    }))));
    new IntersectionObserver((([e]) => {
        if (e.isIntersecting && !held) v.play().catch((() => {}));
        if (!e.isIntersecting) v.pause();
    }), {
        threshold: .5
    }).observe(box);
    if (lazy) {
        new IntersectionObserver((([e], o) => {
            if (!e.isIntersecting) return;
            o.disconnect();
            v.preload = "auto";
            if (v.networkState === HTMLMediaElement.NETWORK_EMPTY) v.load();
        }), {
            rootMargin: "800px 0px"
        }).observe(box);
    }
    show();
}

player(document.getElementById("vplayer"), {
    chips: [ ...document.querySelectorAll("#vchapters button") ]
});

document.querySelectorAll(".vplayer.sim").forEach((box => player(box, {
    step: 1,
    lazy: true,
    autoplay: box.dataset.autoplay !== "false"
})));

{
    const WOBJS = [ "mannequin", "mannequin-devil" ];
    const wviews = [ ...document.querySelectorAll("#wviews model-viewer") ];
    const wthumbs = document.getElementById("wthumbs");
    let wcams = {};
    for (const mv of wviews) {
        mv.cameraTarget = "0m 0m 0m";
        mv.maxFieldOfView = "60deg";
        mv.minCameraOrbit = "auto 0deg 0.5m";
        mv.maxCameraOrbit = "auto 180deg 40m";
        mv.addEventListener("load", (() => paint(mv, mv.dataset.k === "gt" ? COLOR.gt : COLOR.dash)));
    }
    const WZOOM = 1.6;
    function wshow(i) {
        const o = WOBJS[i], c = wcams[o];
        for (const mv of wviews) {
            if (c) {
                mv.cameraOrbit = `0deg 90deg ${c.dist / WZOOM}m`;
                mv.fieldOfView = `${c.fov}deg`;
            }
            mv.src = `static/wedit/models/${o}_${mv.dataset.k}.glb`;
            mv.jumpCameraToGoal?.();
        }
        [ ...wthumbs.children ].forEach(((t, j) => t.classList.toggle("active", j === i)));
    }
    WOBJS.forEach(((o, i) => {
        const b = document.createElement("button");
        b.className = "thumb";
        b.title = o;
        b.innerHTML = `<img src="static/wedit/thumbs/${o}.webp" alt="${o}">`;
        b.addEventListener("click", (() => wshow(i)));
        wthumbs.appendChild(b);
    }));
    let wsync = false;
    for (const src of wviews) {
        src.addEventListener("camera-change", (e => {
            if (wsync || e.detail.source !== "user-interaction") return;
            wsync = true;
            for (const dst of wviews) if (dst !== src) matchView(dst, src);
            wsync = false;
        }));
    }
    const wlog = document.getElementById("wlog");
    const wtabs = [ ...wlog.querySelectorAll(".wlog-tabs button") ];
    const wpanes = {
        log: document.getElementById("wlog-log"),
        prompt: document.getElementById("wlog-prompt"),
        code: document.getElementById("wlog-code"),
        report: document.getElementById("wlog-report")
    };
    const wsum = document.getElementById("wlog-sum");
    wtabs.forEach((b => b.addEventListener("click", (() => {
        wtabs.forEach((t => t.setAttribute("aria-selected", String(t === b))));
        for (const [k, p] of Object.entries(wpanes)) p.hidden = k !== b.dataset.tab;
        wsum.hidden = b.dataset.tab !== "log";
    }))));
    const hms = s => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    const PYKW = new Set([ "False", "None", "True", "and", "as", "assert", "break", "class", "continue", "def", "del", "elif", "else", "except", "finally", "for", "from", "if", "import", "in", "is", "lambda", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield" ]);
    const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    function pyHighlight(src) {
        const re = /(#[^\n]*)|('''[\s\S]*?'''|"""[\s\S]*?"""|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\b(\d+\.?\d*(?:e-?\d+)?)\b|\b([A-Za-z_]\w*)\b/g;
        let out = "", last = 0, m, afterDef = false;
        while (m = re.exec(src)) {
            out += esc(src.slice(last, m.index));
            last = re.lastIndex;
            const [t, com, str, num, word] = m;
            let cls = com ? "c" : str ? "s" : num ? "n" : null;
            if (word) cls = afterDef ? "f" : PYKW.has(word) ? "k" : null;
            afterDef = word === "def" || word === "class";
            out += cls ? `<span class="py-${cls}">${esc(t)}</span>` : esc(t);
        }
        return out + esc(src.slice(last));
    }
    new IntersectionObserver((([e], o) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        fetch("static/wedit/prompt.txt").then((r => r.text())).then((t => {
            wpanes.prompt.textContent = t;
        }));
        fetch("static/wedit/dash.py").then((r => r.text())).then((t => {
            wpanes.code.innerHTML = pyHighlight(t);
        }));
        fetch("static/wedit/report.html").then((r => r.text())).then((t => {
            wpanes.report.innerHTML = t;
        }));
        fetch("static/wedit/log.json").then((r => r.json())).then((({end: end, rows: rows}) => {
            const n = k => rows.filter((r => r.k === k)).length;
            wsum.textContent = `${hms(end)} · ${rows.length} steps · ${n("RENDER")} renders · ${n("EDIT")} edits`;
            const frag = document.createDocumentFragment();
            for (const r of rows) {
                const row = document.createElement("div");
                row.className = "wlog-row";
                const t = document.createElement("span"), k = document.createElement("span"), s = document.createElement("span");
                t.className = "wlog-t";
                t.textContent = hms(r.t);
                k.className = `wlog-k ${r.k}`;
                k.textContent = r.k;
                s.textContent = r.s;
                row.append(t, k, s);
                row.addEventListener("click", (() => row.classList.toggle("open")));
                frag.appendChild(row);
            }
            wpanes.log.appendChild(frag);
        }));
    }), {
        rootMargin: "800px 0px"
    }).observe(wlog);
    fetch("static/wedit/cameras.json").then((r => r.json())).then((c => {
        wcams = c;
    })).catch((e => console.error("wedit cameras.json not loaded:", e))).finally((() => wshow(0)));
}

fetch("static/models/cameras.json").then((r => r.json())).then((c => {
    CAMS = c;
})).catch((e => console.error("cameras.json not loaded:", e))).finally((() => show(0)));