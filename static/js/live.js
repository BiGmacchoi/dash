// Made by Jiyeop Kim
window.Live = (() => {
    const COL = [ 118 / 255, 185 / 255, 0 ];
    const PX = new Uint8Array(4);
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const num = x => {
        const s = Number(x).toPrecision(8);
        return /[.e]/.test(s) ? s : s + ".0";
    };
    function glsl(T) {
        const fns = [];
        let n = 0, L = 1;
        function body(name, b) {
            const tau = clamp(b.tau, .01, 1), sc = clamp(b.scale, .1, 10), K = b.normals.length;
            L = Math.max(L, sc);
            const d = b.normals.map(((v, k) => {
                const l = Math.hypot(...v) + 1e-8;
                return `d[${k}]=dot(p,vec3(${num(v[0] / l)},${num(v[1] / l)},${num(v[2] / l)}))-(${num(b.offsets[k])});`;
            }));
            fns.push(`float ${name}(vec3 p){float d[${K}];${d.join("")}float m=d[0];for(int i=1;i<${K};i++)m=max(m,d[i]);` + `float s=0.0;for(int i=0;i<${K};i++)s+=exp((d[i]-m)/${num(tau)});return ${num(sc)}*(m+${num(tau)}*log(s));}`);
        }
        T.solids.forEach(((b, i) => body(`s${i}`, b)));
        T.voids.forEach(((b, i) => body(`v${i}`, b)));
        function node(t) {
            if ("solid" in t) return `s${t.solid}`;
            if ("void" in t) return `v${t.void}`;
            const kids = t.children.map(node), name = `n${n++}`, K = kids.length, tau = num(clamp(t.tau, .01, 1));
            const sgn = t.op === "union" ? "-" : "";
            const a = kids.map(((k, i) => `a[${i}]=${t.op === "difference" && i === 1 ? "-" : sgn}${k}(p);`));
            fns.push(`float ${name}(vec3 p){float a[${K}];${a.join("")}float m=a[0];for(int i=1;i<${K};i++)m=max(m,a[i]);` + `float s=0.0;for(int i=0;i<${K};i++)s+=exp((a[i]-m)/${tau});return ${sgn}(m+${tau}*log(s));}`);
            return name;
        }
        const top = node(T.tree);
        return {
            code: fns.join("\n") + `\nfloat dash(vec3 p){return ${top}(p);}\n`,
            L: L
        };
    }
    const VS = `#version 300 es\nin vec2 q; void main(){ gl_Position = vec4(q, 0.0, 1.0); }`;
    const FS = sdf => `#version 300 es\nprecision highp float;\nuniform vec2 uRes; uniform vec3 uEye, uRight, uUp, uFwd; uniform float uTan;\nuniform mat3 uRt; uniform vec3 uC, uBC; uniform float uL; uniform vec3 uCol; uniform int uSteps;\nout vec4 outc;\n${sdf}\nfloat S(vec3 q){ return dash(uRt * q + uC); }\nvec3 nrm(vec3 q){ const vec2 k = vec2(1.0, -1.0); float h = 1e-3;\n  return normalize(k.xyy*S(q+k.xyy*h) + k.yyx*S(q+k.yyx*h) + k.yxy*S(q+k.yxy*h) + k.xxx*S(q+k.xxx*h)); }\nvoid main(){\n\n  vec2 uv = (2.0*gl_FragCoord.xy - uRes) / uRes.y;\n  vec3 rd = normalize(uFwd + uTan*(uv.x*uRight + uv.y*uUp));\n\n  vec3 oc = uEye - uBC; float b = dot(oc, rd), c = dot(oc, oc) - 3.5*3.5, h = b*b - c;\n  if (h < 0.0) { outc = vec4(0.0); return; }\n  h = sqrt(h); float t = max(-b - h, 0.0), t1 = -b + h;\n  bool hit = false;\n\n\n  for (int i = 0; i < 1024; i++) {\n    if (i >= uSteps) break;\n    float s = S(uEye + rd*t);\n    if (s < 4e-4 * t) { hit = true; break; }\n    t += s / uL;\n    if (t > t1) break;\n  }\n  if (!hit) { outc = vec4(0.0); return; }\n  vec3 p = uEye + rd*t, n = nrm(p);\n  float ao = 0.0, w = 1.0;\n  for (int i = 1; i <= 4; i++) { float s = 0.06*float(i); ao += w*(s - S(p + n*s)); w *= 0.6; }\n  ao = clamp(1.0 - 2.2*ao, 0.0, 1.0);\n  vec3 l = normalize(-0.35*uRight + 0.8*uUp - 0.5*uFwd);\n  float dif = max(dot(n, l), 0.0), hemi = 0.5 + 0.5*dot(n, uUp), fr = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);\n  vec3 col = uCol * (0.50 + 0.22*hemi + 0.38*dif) * (0.72 + 0.28*ao) + 0.06*fr;\n  outc = vec4(min(col, vec3(1.0)), 1.0);\n}`;
    function view(canvas, opts = {}) {
        const gl = canvas.getContext("webgl2", {
            antialias: false,
            premultipliedAlpha: false,
            alpha: true
        });
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([ -1, -1, 3, -1, -1, 3 ]), gl.STATIC_DRAW);
        const state = {
            theta: 0,
            phi: Math.PI / 2,
            radius: 5,
            fov: 30,
            prog: null,
            F: null,
            low: false,
            ms: {},
            steps: 300,
            loading: false
        };
        const frames = fetch("static/live/frames.json", {
            cache: "no-cache"
        }).then((r => r.json()));
        const par = gl.getExtension("KHR_parallel_shader_compile");
        const until = done => new Promise((res => {
            (function poll() {
                if (done()) res(); else requestAnimationFrame(poll);
            })();
        }));
        let loads = 0;
        function shader(type, src) {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        }
        function program(T) {
            const g = glsl(T), p = gl.createProgram();
            gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
            gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FS(g.code)));
            gl.bindAttribLocation(p, 0, "q");
            gl.linkProgram(p);
            return {
                p: p,
                L: g.L,
                u: n => gl.getUniformLocation(p, n)
            };
        }
        let raf = 0, idle = 0;
        function draw() {
            raf = 0;
            if (!state.prog || !canvas.clientWidth) return;
            const t0 = performance.now();
            render();
            if (state.loading) return;
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, PX);
            state.ms[state.low ? "low" : "full"] = performance.now() - t0;
            opts.onframe?.(state);
        }
        function render() {
            const F = state.F;
            const dpr = Math.min(2, window.devicePixelRatio || 1) * (state.low ? .5 : 1);
            const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            const {p: p, u: u} = state.prog;
            gl.viewport(0, 0, w, h);
            gl.useProgram(p);
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            const st = Math.sin(state.theta), ct = Math.cos(state.theta), sp = Math.sin(state.phi), cp = Math.cos(state.phi);
            const eye = [ state.radius * sp * st, state.radius * cp, state.radius * sp * ct ];
            const fwd = eye.map((v => -v / state.radius));
            const right = [ ct, 0, -st ];
            const up = [ right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0] ];
            gl.uniform2f(u("uRes"), w, h);
            gl.uniform3fv(u("uEye"), eye);
            gl.uniform3fv(u("uFwd"), fwd);
            gl.uniform3fv(u("uRight"), right);
            gl.uniform3fv(u("uUp"), up);
            gl.uniform1f(u("uTan"), Math.tan(state.fov * Math.PI / 360));
            gl.uniformMatrix3fv(u("uRt"), false, F.R.flat());
            gl.uniform3fv(u("uC"), F.c);
            gl.uniform3fv(u("uBC"), F.R.map((r => -(r[0] * F.c[0] + r[1] * F.c[1] + r[2] * F.c[2]))));
            gl.uniform1f(u("uL"), state.prog.L);
            gl.uniform1i(u("uSteps"), state.steps);
            gl.uniform3fv(u("uCol"), COL);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        function request(low) {
            state.low = low;
            if (!raf) raf = requestAnimationFrame(draw);
            clearTimeout(idle);
            if (low) idle = setTimeout((() => request(false)), 160);
        }
        let drag = null;
        canvas.addEventListener("pointerdown", (e => {
            drag = [ e.clientX, e.clientY ];
            canvas.setPointerCapture(e.pointerId);
        }));
        canvas.addEventListener("pointermove", (e => {
            if (!drag) return;
            const k = Math.PI / canvas.clientHeight;
            state.theta -= (e.clientX - drag[0]) * k;
            state.phi = Math.min(Math.PI - .01, Math.max(.01, state.phi - (e.clientY - drag[1]) * k));
            drag = [ e.clientX, e.clientY ];
            request(true);
            opts.oncamera?.(state);
        }));
        canvas.addEventListener("pointerup", (() => {
            drag = null;
        }));
        canvas.addEventListener("wheel", (e => {
            e.preventDefault();
            state.radius = Math.min(40, Math.max(.5, state.radius * Math.exp(e.deltaY * .001)));
            request(true);
            opts.oncamera?.(state);
        }), {
            passive: false
        });
        new ResizeObserver((() => request(false))).observe(canvas);
        return {
            state: state,
            load(obj) {
                if (obj === state.obj) {
                    request(false);
                    return Promise.resolve();
                }
                state.obj = obj;
                const tok = ++loads;
                state.loading = true;
                opts.onloading?.(true);
                return Promise.all([ fetch(`static/live/${obj}.json`, {
                    cache: "no-cache"
                }).then((r => r.json())), frames ]).then((([T, Fs]) => {
                    const prog = program(T);
                    return until((() => !par || gl.getProgramParameter(prog.p, par.COMPLETION_STATUS_KHR))).then((() => {
                        if (tok !== loads) {
                            gl.deleteProgram(prog.p);
                            return;
                        }
                        const old = state.prog;
                        state.prog = prog;
                        state.F = Fs[obj];
                        render();
                        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
                        gl.flush();
                        return until((() => gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED)).then((() => {
                            gl.deleteSync(sync);
                            if (old) gl.deleteProgram(old.p);
                            if (tok !== loads) return;
                            state.loading = false;
                            opts.onloading?.(false);
                            request(false);
                        }));
                    }));
                }));
            },
            setCamera(theta, phi, radius, fov) {
                Object.assign(state, {
                    theta: theta,
                    phi: phi,
                    radius: radius,
                    fov: fov
                });
                request(false);
            },
            setSteps(n) {
                state.steps = n;
                request(false);
            }
        };
    }
    return {
        view: view
    };
})();