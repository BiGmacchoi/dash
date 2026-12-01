// Made by Jiyeop Kim
(() => {
    const root = document.getElementById("teaser-int");
    if (!root) return;
    const MASK = 8;
    const MAX_ZOOM = 2;
    const R = 110, W = 60;
    const GAP = 16;
    const KH = 45, ZH = .85;
    const KD = 350, CC = 25;
    const KW = 120;
    const KZ = 170, ZZ = .9;
    const MAXD = 160;
    Promise.all([ fetch("static/teaser/layout.json", {
        cache: "no-cache"
    }).then((r => r.json())), fetch("static/teaser/hires.json", {
        cache: "no-cache"
    }).then((r => r.json())) ]).then((([L, HI]) => {
        root.style.aspectRatio = `${L.w} / ${L.h}`;
        const items = L.sprites.map((s => {
            const img = new Image;
            img.src = `static/teaser/${s.file}`;
            img.alt = "";
            img.draggable = false;
            Object.assign(img.style, {
                left: `${100 * s.x / L.w}%`,
                top: `${100 * s.y / L.h}%`,
                width: `${100 * s.w / L.w}%`,
                height: `${100 * s.h / L.h}%`
            });
            root.appendChild(img);
            const it = {
                ...s,
                img: img,
                cx: s.x + s.w / 2,
                cy: s.y + s.h / 2,
                sdf: null,
                disks: null,
                m: 1,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                z: 1,
                vz: 0,
                zt: 1,
                zoom: Math.min(MAX_ZOOM, HI[s.key]),
                hi: `static/teaser/hi/${s.file}`
            };
            img.addEventListener("load", (() => {
                const mw = Math.max(1, Math.round(s.w / MASK)), mh = Math.max(1, Math.round(s.h / MASK));
                const c = document.createElement("canvas");
                c.width = mw;
                c.height = mh;
                const g = c.getContext("2d", {
                    willReadFrequently: true
                });
                g.drawImage(img, 0, 0, mw, mh);
                try {
                    it.sdf = signedDistance(g.getImageData(0, 0, mw, mh).data, mw, mh);
                } catch (e) {
                    return;
                }
                it.disks = cover(it);
                ready();
            }), {
                once: true
            });
            return it;
        }));
        const N = items.length;
        function signedDistance(a, w, h) {
            const inside = new Uint8Array(w * h);
            for (let i = 0; i < w * h; i++) inside[i] = a[4 * i + 3] > 40 ? 1 : 0;
            const edt = from => {
                const d = new Float32Array(w * h);
                for (let i = 0; i < w * h; i++) d[i] = inside[i] === from ? 0 : 1e9;
                const S = Math.SQRT2, pass = (y0, y1, dy, x0, x1, dx) => {
                    for (let y = y0; y !== y1; y += dy) for (let x = x0; x !== x1; x += dx) {
                        const i = y * w + x, yy = y - dy;
                        let v = d[i];
                        if (x - dx >= 0 && x - dx < w) v = Math.min(v, d[i - dx] + 1);
                        if (yy >= 0 && yy < h) {
                            v = Math.min(v, d[yy * w + x] + 1);
                            if (x - dx >= 0 && x - dx < w) v = Math.min(v, d[yy * w + x - dx] + S);
                            if (x + dx >= 0 && x + dx < w) v = Math.min(v, d[yy * w + x + dx] + S);
                        }
                        d[i] = v;
                    }
                };
                pass(0, h, 1, 0, w, 1);
                pass(h - 1, -1, -1, w - 1, -1, -1);
                return d;
            };
            const out = edt(1), inn = edt(0), d = new Float32Array(w * h);
            for (let i = 0; i < w * h; i++) {
                const x = i % w, y = (i - x) / w, border = Math.min(x + 1, w - x, y + 1, h - y);
                d[i] = inside[i] ? -Math.min(inn[i], border) : out[i];
            }
            return {
                w: w,
                h: h,
                d: d
            };
        }
        function cover(it) {
            const {w: w, h: h, d: d} = it.sdf, cs = it.w / w, covered = new Uint8Array(w * h), disks = [];
            const order = [];
            for (let i = 0; i < w * h; i++) if (d[i] < 0) order.push(i);
            order.sort(((a, b) => d[a] - d[b]));
            let area = 0;
            for (const i of order) {
                if (covered[i]) continue;
                if (disks.length >= MAXD) break;
                const x = i % w, y = (i - x) / w, r = Math.max(.7, -d[i]);
                disks.push({
                    x: (x + .5) * cs - it.w / 2,
                    y: (y + .5) * cs - it.h / 2,
                    r: r * cs
                });
                area += Math.PI * (r * cs) ** 2;
                const ri = Math.ceil(r);
                for (let v = Math.max(0, y - ri); v <= Math.min(h - 1, y + ri); v++) for (let u = Math.max(0, x - ri); u <= Math.min(w - 1, x + ri); u++) if ((u - x) ** 2 + (v - y) ** 2 <= r * r) covered[v * w + u] = 1;
            }
            it.area = area;
            return disks;
        }
        let gap = null;
        function ready() {
            if (items.some((o => !o.disks))) return;
            const mean = items.reduce(((a, o) => a + o.area), 0) / N;
            for (const o of items) {
                o.m = Math.min(3, Math.max(.4, o.area / mean));
                o.ext = Math.max(...o.disks.map((k => Math.hypot(k.x, k.y) + k.r)));
                o.x0 = Math.min(0, ...o.disks.map((k => o.cx + k.x - k.r)));
                o.x1 = Math.max(L.w, ...o.disks.map((k => o.cx + k.x + k.r)));
                o.y0 = Math.min(0, ...o.disks.map((k => o.cy + k.y - k.r)));
                o.y1 = Math.max(L.h, ...o.disks.map((k => o.cy + k.y + k.r)));
            }
            gap = new Float32Array(N * N);
            for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
                const A = items[i], B = items[j];
                let g = GAP;
                if (Math.hypot(A.cx - B.cx, A.cy - B.cy) < A.ext + B.ext + GAP) {
                    for (const a of A.disks) g = Math.min(g, sdfAt(B, A.cx + a.x, A.cy + a.y) - a.r);
                    for (const b of B.disks) g = Math.min(g, sdfAt(A, B.cx + b.x, B.cy + b.y) - b.r);
                }
                gap[i * N + j] = gap[j * N + i] = g - 1;
            }
        }
        const NRM = [ 0, 0 ];
        function sdfAt(B, X, Y) {
            const {w: w, h: h, d: d} = B.sdf, cs = B.w / w;
            const u = (X - B.cx - B.x) / B.z + B.w / 2, v = (Y - B.cy - B.y) / B.z + B.h / 2;
            const cu = Math.min(Math.max(u, 0), B.w), cv = Math.min(Math.max(v, 0), B.h);
            const gx = Math.min(Math.max(cu / cs - .5, 0), w - 1), gy = Math.min(Math.max(cv / cs - .5, 0), h - 1);
            const i0 = Math.min(Math.floor(gx), w - 2 < 0 ? 0 : w - 2), j0 = Math.min(Math.floor(gy), h - 2 < 0 ? 0 : h - 2);
            const i1 = Math.min(i0 + 1, w - 1), j1 = Math.min(j0 + 1, h - 1), fx = gx - i0, fy = gy - j0;
            const d00 = d[j0 * w + i0], d10 = d[j0 * w + i1], d01 = d[j1 * w + i0], d11 = d[j1 * w + i1];
            let s = ((d00 * (1 - fx) + d10 * fx) * (1 - fy) + (d01 * (1 - fx) + d11 * fx) * fy) * cs;
            const ox = u - cu, oy = v - cv, off = Math.hypot(ox, oy);
            if (off > 0) {
                s += off;
                NRM[0] = ox / off;
                NRM[1] = oy / off;
            } else {
                const nx = (d10 - d00) * (1 - fy) + (d11 - d01) * fy, ny = (d01 - d00) * (1 - fx) + (d11 - d10) * fx;
                const n = Math.hypot(nx, ny) || 1;
                NRM[0] = nx / n;
                NRM[1] = ny / n;
            }
            return s * B.z;
        }
        function dist(k, X, Y) {
            const it = items[k];
            const u = X - it.cx + it.w / 2, v = Y - it.cy + it.h / 2;
            const cu = Math.min(Math.max(u, 0), it.w - 1e-6), cv = Math.min(Math.max(v, 0), it.h - 1e-6);
            const off = Math.hypot(u - cu, v - cv);
            if (!it.sdf) return off > 0 ? off : -1;
            const cs = it.w / it.sdf.w;
            return it.sdf.d[Math.floor(cv / cs) * it.sdf.w + Math.floor(cu / cs)] * cs + off;
        }
        const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
        function field(X, Y) {
            let k1 = -1, d1 = Infinity, d2 = Infinity;
            for (let k = 0; k < N; k++) {
                const d = dist(k, X, Y);
                if (d < d1) {
                    d2 = d1;
                    d1 = d;
                    k1 = k;
                } else if (d < d2) d2 = d;
            }
            return {
                k: k1,
                s: (1 - smooth(d1 / R)) * smooth((d2 - d1) / W)
            };
        }
        let lead = -1;
        const fx = new Float32Array(N), fy = new Float32Array(N);
        function substep(dt) {
            fx.fill(0);
            fy.fill(0);
            const ch = 2 * Math.sqrt(KH) * ZH;
            for (let i = 0; i < N; i++) {
                const o = items[i];
                fx[i] = -o.m * (KH * o.x + ch * o.vx);
                fy[i] = -o.m * (KH * o.y + ch * o.vy);
                if (gap) {
                    for (const k of o.disks) {
                        const X = o.cx + o.x + k.x * o.z, Y = o.cy + o.y + k.y * o.z, r = k.r * o.z;
                        if (X - r < o.x0) fx[i] += KW * (o.x0 - X + r); else if (X + r > o.x1) fx[i] -= KW * (X + r - o.x1);
                        if (Y - r < o.y0) fy[i] += KW * (o.y0 - Y + r); else if (Y + r > o.y1) fy[i] -= KW * (Y + r - o.y1);
                    }
                }
            }
            if (gap) for (let i = 0; i < N; i++) {
                const A = items[i];
                for (let j = i + 1; j < N; j++) {
                    const B = items[j], g = gap[i * N + j];
                    const ax = A.cx + A.x, ay = A.cy + A.y, bx = B.cx + B.x, by = B.cy + B.y;
                    if (Math.hypot(ax - bx, ay - by) > A.ext * A.z + B.ext * B.z + g) continue;
                    let Fx = 0, Fy = 0;
                    for (const a of A.disks) {
                        const p = a.r * A.z + g - sdfAt(B, ax + a.x * A.z, ay + a.y * A.z);
                        if (p > 0) {
                            Fx += p * NRM[0];
                            Fy += p * NRM[1];
                        }
                    }
                    for (const b of B.disks) {
                        const p = b.r * B.z + g - sdfAt(A, bx + b.x * B.z, by + b.y * B.z);
                        if (p > 0) {
                            Fx -= p * NRM[0];
                            Fy -= p * NRM[1];
                        }
                    }
                    let F = Math.hypot(Fx, Fy);
                    if (F < 1e-9) continue;
                    if (i === lead || j === lead) {
                        const rx = ax - bx, ry = ay - by, r = Math.hypot(rx, ry) || 1;
                        Fx += F * rx / r;
                        Fy += F * ry / r;
                        F = Math.hypot(Fx, Fy);
                    }
                    const nx = Fx / F, ny = Fy / F;
                    const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
                    const f = KD * F, d = CC * vn;
                    fx[i] += f * nx - d * nx;
                    fy[i] += f * ny - d * ny;
                    fx[j] -= f * nx - d * nx;
                    fy[j] -= f * ny - d * ny;
                }
            }
            const cz = 2 * Math.sqrt(KZ) * ZZ;
            let moving = false;
            for (let i = 0; i < N; i++) {
                const o = items[i];
                o.vz += (-KZ * (o.z - o.zt) - cz * o.vz) * dt;
                o.z += o.vz * dt;
                if (i === lead) {
                    o.vx = o.vy = 0;
                    o.x *= .9;
                    o.y *= .9;
                } else {
                    o.vx += fx[i] / o.m * dt;
                    o.vy += fy[i] / o.m * dt;
                    o.x += o.vx * dt;
                    o.y += o.vy * dt;
                }
                if (Math.abs(o.vx) + Math.abs(o.vy) > .5 || i !== lead && (Math.abs(fx[i]) + Math.abs(fy[i])) / o.m > 2 || Math.abs(o.vz) > .001 || Math.abs(o.z - o.zt) > .001) moving = true;
            }
            return moving;
        }
        function draw() {
            const px = root.getBoundingClientRect().width / L.w;
            for (const o of items) o.img.style.transform = Math.abs(o.x) > .05 || Math.abs(o.y) > .05 || Math.abs(o.z - 1) > 1e-4 ? `translate(${o.x * px}px, ${o.y * px}px) scale(${o.z})` : "";
        }
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let running = false, last = 0;
        const VSLOW = 900;
        const UP = .16, DOWN = .06, VTAU = .06;
        let P = null, Pprev = null, speed = 0, eng = 0, tapped = -1;
        function steer(dt) {
            if (P && Pprev) speed += (Math.hypot(P[0] - Pprev[0], P[1] - Pprev[1]) / dt - speed) * (1 - Math.exp(-dt / VTAU));
            Pprev = P && [ P[0], P[1] ];
            const want = tapped >= 0 ? 1 : P && speed < VSLOW ? 1 : 0;
            eng += (want - eng) * (1 - Math.exp(-dt / (want > eng ? UP : DOWN)));
            if (Math.abs(want - eng) < .001) eng = want;
            const f = !gap ? {
                k: -1,
                s: 0
            } : tapped >= 0 ? {
                k: tapped,
                s: 1
            } : P ? field(P[0], P[1]) : {
                k: -1,
                s: 0
            };
            const k = f.s * eng > .001 ? f.k : -1, s = k >= 0 ? f.s * eng : 0;
            if (k !== lead) {
                if (lead >= 0) items[lead].img.style.zIndex = "";
                if (k >= 0) {
                    const o = items[k];
                    o.img.style.zIndex = 10;
                    if (!o.hiLoading) {
                        o.hiLoading = true;
                        const im = new Image;
                        im.onload = () => {
                            o.img.src = o.hi;
                        };
                        im.src = o.hi;
                    }
                }
                lead = k;
            }
            items.forEach(((o, j) => {
                o.zt = j === k ? 1 + (o.zoom - 1) * s : 1;
            }));
            egg(k >= 0 && s > .5 ? items[k].key : null);
            return eng !== want || P && speed > 1;
        }
        const EGGS = {
            toys4k__crab: [ [ "static/teaser/crab.mp4", "video/mp4" ] ]
        };
        const eggs = {};
        let eggOn = null;
        let unlocked = false, typed = "";
        window.addEventListener("keydown", (e => {
            if (unlocked || e.target.closest?.("input, textarea, [contenteditable]")) return;
            typed = (typed + e.key.toLowerCase()).slice(-4);
            unlocked = typed === "dash";
        }));
        function egg(key) {
            key = unlocked && key in EGGS ? key : null;
            if (key === eggOn) return;
            if (eggOn) eggs[eggOn].forEach((v => {
                v.classList.remove("on");
                v.pause();
            }));
            eggOn = key;
            if (!key) return;
            eggs[key] = eggs[key] || [ "left", "right" ].map((side => {
                const v = document.createElement("video");
                Object.assign(v, {
                    muted: true,
                    loop: true,
                    playsInline: true
                });
                for (const [src, type] of EGGS[key]) {
                    const s = document.createElement("source");
                    Object.assign(s, {
                        src: src,
                        type: type
                    });
                    v.appendChild(s);
                }
                v.className = `egg ${side}`;
                root.appendChild(v);
                return v;
            }));
            eggs[key].forEach((v => {
                v.classList.add("on");
                v.play().catch((() => {}));
            }));
        }
        function frame(now) {
            const dt = Math.min(.033, Math.max(.001, (now - last) / 1e3));
            last = now;
            let moving = steer(dt);
            const n = Math.ceil(dt / (1 / 240));
            for (let s = 0; s < n; s++) moving = substep(dt / n) || moving;
            draw();
            if (moving) requestAnimationFrame(frame); else running = false;
        }
        function kick() {
            if (reduced) {
                eng = 1;
                speed = 0;
                steer(1);
                for (let s = 0; s < 1200 && substep(1 / 240); s++) ;
                draw();
                return;
            }
            if (!running) {
                running = true;
                last = performance.now();
                requestAnimationFrame(frame);
            }
        }
        function canvasPoint(e) {
            const b = root.getBoundingClientRect();
            return [ (e.clientX - b.left) / b.width * L.w, (e.clientY - b.top) / b.height * L.h ];
        }
        root.addEventListener("pointermove", (e => {
            if (e.pointerType !== "mouse") return;
            P = canvasPoint(e);
            kick();
        }));
        root.addEventListener("pointerleave", (e => {
            if (e.pointerType === "mouse") {
                P = Pprev = null;
                kick();
            }
        }));
        root.addEventListener("click", (e => {
            if (e.pointerType === "mouse") return;
            const f = field(...canvasPoint(e));
            tapped = f.s > .3 && f.k !== tapped ? f.k : -1;
            kick();
        }));
    })).catch((e => console.error("teaser data not loaded:", e)));
})();