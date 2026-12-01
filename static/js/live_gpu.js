// Made by Jiyeop Kim
window.LiveGPU = (() => {
    const COL = [ 118 / 255, 185 / 255, 0 ];
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const num = x => {
        const s = Number(x).toPrecision(8);
        return /[.e]/.test(s) ? s : s + ".0";
    };
    function wgsl(T) {
        const fns = [];
        let n = 0, L = 1;
        function body(name, b) {
            const tau = num(clamp(b.tau, .01, 1)), sc = clamp(b.scale, .1, 10), K = b.normals.length;
            L = Math.max(L, sc);
            const d = b.normals.map(((v, k) => {
                const l = Math.hypot(...v) + 1e-8;
                return `d[${k}]=dot(p,vec3f(${num(v[0] / l)},${num(v[1] / l)},${num(v[2] / l)}))-(${num(b.offsets[k])});`;
            }));
            fns.push(`fn ${name}(p:vec3f)->f32{var d:array<f32,${K}>;${d.join("")}var m=d[0];for(var i=1;i<${K};i++){m=max(m,d[i]);}` + `var s=0.0;for(var i=0;i<${K};i++){s+=exp((d[i]-m)/${tau});}return ${num(sc)}*(m+${tau}*log(s));}`);
        }
        T.solids.forEach(((b, i) => body(`s${i}`, b)));
        T.voids.forEach(((b, i) => body(`v${i}`, b)));
        function node(t) {
            if ("solid" in t) return `s${t.solid}`;
            if ("void" in t) return `v${t.void}`;
            const kids = t.children.map(node), name = `n${n++}`, K = kids.length, tau = num(clamp(t.tau, .01, 1));
            const sgn = t.op === "union" ? "-" : "";
            const a = kids.map(((k, i) => `a[${i}]=${t.op === "difference" && i === 1 ? "-" : sgn}${k}(p);`));
            fns.push(`fn ${name}(p:vec3f)->f32{var a:array<f32,${K}>;${a.join("")}var m=a[0];for(var i=1;i<${K};i++){m=max(m,a[i]);}` + `var s=0.0;for(var i=0;i<${K};i++){s+=exp((a[i]-m)/${tau});}return ${sgn}(m+${tau}*log(s));}`);
            return name;
        }
        const top = node(T.tree);
        return {
            code: fns.join("\n") + `\nfn dash(p:vec3f)->f32{return ${top}(p);}\n`,
            L: L
        };
    }
    const SHADER = sdf => `\nstruct U { res:vec4f, eye:vec4f, right:vec4f, up:vec4f, fwd:vec4f, r0:vec4f, r1:vec4f, r2:vec4f,\n           c:vec4f, bc:vec4f, col:vec4f, misc:vec4f };\n@group(0) @binding(0) var<uniform> u:U;\n${sdf}\nfn S(q:vec3f)->f32{ return dash(u.r0.xyz*q.x + u.r1.xyz*q.y + u.r2.xyz*q.z + u.c.xyz); }\nfn nrm(q:vec3f)->vec3f{ let h=1e-3;\n  return normalize(vec3f(1,-1,-1)*S(q+vec3f(1,-1,-1)*h) + vec3f(-1,-1,1)*S(q+vec3f(-1,-1,1)*h)\n                 + vec3f(-1,1,-1)*S(q+vec3f(-1,1,-1)*h) + vec3f(1,1,1)*S(q+vec3f(1,1,1)*h)); }\n@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{\n  let xy = array<vec2f,3>(vec2f(-1,-1), vec2f(3,-1), vec2f(-1,3));\n  return vec4f(xy[i], 0, 1); }\n@fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f{\n  let res = u.res.xy;\n  let uv = (2.0*vec2f(pos.x, res.y - pos.y) - res) / res.y;\n  let rd = normalize(u.fwd.xyz + u.misc.x*(uv.x*u.right.xyz + uv.y*u.up.xyz));\n  let oc = u.eye.xyz - u.bc.xyz; let b = dot(oc, rd); let cc = dot(oc, oc) - 3.5*3.5; var h = b*b - cc;\n  if (h < 0.0) { return vec4f(0); }\n  h = sqrt(h); var t = max(-b - h, 0.0); let t1 = -b + h;\n  var hit = false;\n\n\n  for (var i = 0; i < 1024; i++) {\n    if (f32(i) >= u.misc.z) { break; }\n    let s = S(u.eye.xyz + rd*t);\n    if (s < 4e-4 * t) { hit = true; break; }\n    t += s / u.misc.y;\n    if (t > t1) { break; }\n  }\n  if (!hit) { return vec4f(0); }\n  let p = u.eye.xyz + rd*t; let n = nrm(p);\n  var ao = 0.0; var w = 1.0;\n  for (var i = 1; i <= 4; i++) { let s = 0.06*f32(i); ao += w*(s - S(p + n*s)); w *= 0.6; }\n  ao = clamp(1.0 - 2.2*ao, 0.0, 1.0);\n  let l = normalize(-0.35*u.right.xyz + 0.8*u.up.xyz - 0.5*u.fwd.xyz);\n  let dif = max(dot(n, l), 0.0); let hemi = 0.5 + 0.5*dot(n, u.up.xyz); let fr = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);\n  let col = u.col.xyz * (0.50 + 0.22*hemi + 0.38*dif) * (0.72 + 0.28*ao) + 0.06*fr;\n  return vec4f(min(col, vec3f(1)), 1.0); }`;
    const device = () => (navigator.gpu ? navigator.gpu.requestAdapter() : Promise.resolve(null)).then((a => a ? a.requestDevice() : null)).catch((() => null));
    function view(canvas, dev, opts = {}) {
        const state = {
            theta: 0,
            phi: Math.PI / 2,
            radius: 5,
            fov: 30,
            pipe: null,
            F: null,
            low: false,
            ms: {},
            steps: 300,
            loading: false
        };
        const frames = fetch("static/live/frames.json", {
            cache: "no-cache"
        }).then((r => r.json()));
        const ctx = canvas.getContext("webgpu");
        const format = navigator.gpu.getPreferredCanvasFormat();
        ctx.configure({
            device: dev,
            format: format,
            alphaMode: "premultiplied"
        });
        const G = {
            device: dev,
            ubuf: dev.createBuffer({
                size: 12 * 16,
                usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
            })
        };
        const ready = Promise.resolve(G);
        let raf = 0, idle = 0, loads = 0;
        function draw() {
            raf = 0;
            if (!G || !state.pipe || !canvas.clientWidth) return;
            const F = state.F, dev = G.device;
            const dpr = Math.min(2, window.devicePixelRatio || 1) * (state.low ? .5 : 1);
            const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            const st = Math.sin(state.theta), ct = Math.cos(state.theta), sp = Math.sin(state.phi), cp = Math.cos(state.phi);
            const eye = [ state.radius * sp * st, state.radius * cp, state.radius * sp * ct ];
            const fwd = eye.map((v => -v / state.radius));
            const right = [ ct, 0, -st ];
            const up = [ right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0] ];
            const bc = F.R.map((r => -(r[0] * F.c[0] + r[1] * F.c[1] + r[2] * F.c[2])));
            const v4 = a => [ a[0], a[1], a[2], 0 ];
            dev.queue.writeBuffer(G.ubuf, 0, new Float32Array([ w, h, 0, 0, ...v4(eye), ...v4(right), ...v4(up), ...v4(fwd), ...v4(F.R[0]), ...v4(F.R[1]), ...v4(F.R[2]), ...v4(F.c), ...v4(bc), ...v4(COL), Math.tan(state.fov * Math.PI / 360), state.pipe.L, state.steps, 0 ]));
            const enc = dev.createCommandEncoder();
            const pass = enc.beginRenderPass({
                colorAttachments: [ {
                    view: ctx.getCurrentTexture().createView(),
                    clearValue: {
                        r: 0,
                        g: 0,
                        b: 0,
                        a: 0
                    },
                    loadOp: "clear",
                    storeOp: "store"
                } ]
            });
            pass.setPipeline(state.pipe.pipeline);
            pass.setBindGroup(0, state.pipe.group);
            pass.draw(3);
            pass.end();
            const t0 = performance.now(), low = state.low;
            dev.queue.submit([ enc.finish() ]);
            dev.queue.onSubmittedWorkDone().then((() => {
                state.ms[low ? "low" : "full"] = performance.now() - t0;
                opts.onframe?.(state);
            }));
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
                }).then((r => r.json())), frames, ready ]).then((([T, Fs, g]) => {
                    const s = wgsl(T), module = g.device.createShaderModule({
                        code: SHADER(s.code)
                    });
                    return g.device.createRenderPipelineAsync({
                        layout: "auto",
                        vertex: {
                            module: module,
                            entryPoint: "vs"
                        },
                        fragment: {
                            module: module,
                            entryPoint: "fs",
                            targets: [ {
                                format: format
                            } ]
                        },
                        primitive: {
                            topology: "triangle-list"
                        }
                    }).then((pipeline => {
                        if (tok !== loads) return;
                        const group = g.device.createBindGroup({
                            layout: pipeline.getBindGroupLayout(0),
                            entries: [ {
                                binding: 0,
                                resource: {
                                    buffer: g.ubuf
                                }
                            } ]
                        });
                        state.pipe = {
                            pipeline: pipeline,
                            group: group,
                            L: s.L
                        };
                        state.F = Fs[obj];
                        state.loading = false;
                        opts.onloading?.(false);
                        request(false);
                    }));
                })).catch((e => {
                    if (tok === loads) {
                        state.loading = false;
                        state.obj = null;
                        opts.onloading?.(false);
                    }
                    console.error("GPU live (WebGPU):", e);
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
        view: view,
        device: device
    };
})();