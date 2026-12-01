// Made by Jiyeop Kim
(() => {
    const REFS = {
        hwang2024odc: {
            title: "Occupancy-Based Dual Contouring",
            author: "Jisung Hwang and Minhyuk Sung",
            venue: "ACM SIGGRAPH Asia 2024 Conference Papers",
            year: 2024
        },
        yang2026convex: {
            title: "Learning Convex Decomposition via Feature Fields",
            author: "Yuezhi Yang and Qixing Huang and Mikaela Angelina Uy and Nicholas Sharp",
            venue: "CVPR",
            year: 2026
        },
        mamou2016volumetric: {
            title: "Volumetric Hierarchical Approximate Convex Decomposition",
            author: "Khaled Mamou",
            venue: "Game Engine Gems 3",
            year: 2016
        },
        chao2021dexycb: {
            title: "DexYCB: A Benchmark for Capturing Hand Grasping of Objects",
            author: "Yu-Wei Chao and Wei Yang and Yu Xiang and Pavlo Molchanov and Ankur Handa and Jonathan Tremblay and " + "Yashraj S. Narang and Karl Van Wyk and Umar Iqbal and Stan Birchfield and Jan Kautz and Dieter Fox",
            venue: "CVPR",
            year: 2021
        },
        oakink: {
            title: "OakInk: A Large-scale Knowledge Repository for Understanding Hand-Object Interaction",
            author: "Lixin Yang and Kailin Li and Xinyu Zhan and Fei Wu and Anran Xu and Liu Liu and Cewu Lu",
            venue: "CVPR",
            year: 2022
        },
        oakink2: {
            title: "OakInk2: A Dataset of Bimanual Hands-Object Manipulation in Complex Task Completion",
            author: "Xinyu Zhan and Lixin Yang and Yifei Zhao and Kangrui Mao and Hanlin Xu and Zenan Lin and Kailin Li and Cewu Lu",
            venue: "CVPR",
            year: 2024
        },
        superfit: {
            title: "Residual Primitive Fitting of 3D Shapes with SuperFrusta",
            author: "Aditya Ganeshan and Matheus Gadelha and Thibault Groueix and Zhiqin Chen and Siddhartha Chaudhuri and " + "Vladimir G. Kim and Wang Yifan and Daniel Ritchie",
            venue: "CVPR",
            year: 2026
        },
        liu2023marching: {
            title: "Marching-Primitives: Shape Abstraction from Signed Distance Function",
            author: "Weixiao Liu and Yuwei Wu and Sipu Ruan and Gregory S. Chirikjian",
            venue: "CVPR",
            year: 2023
        },
        wei2022coacd: {
            title: "Approximate Convex Decomposition for 3D Meshes with Collision-Aware Concavity and Tree Search",
            author: "Xinyue Wei and Minghua Liu and Zhan Ling and Hao Su",
            venue: "ACM Trans. Graph. 41(4)",
            year: 2022
        },
        todorov2012mujoco: {
            title: "MuJoCo: A physics engine for model-based control",
            author: "Emanuel Todorov and Tom Erez and Yuval Tassa",
            venue: "IEEE/RSJ Int. Conf. Intell. Robots Syst.",
            year: 2012
        },
        takehi2026weightspace: {
            title: "Sparks of Weight-Space Programming: LLMs can natively read & write neural network weights",
            author: "Rikiya Takehi and Jayden Teoh and Alex Zhang and Omar Khattab",
            venue: "Blog post",
            year: 2026
        }
    };
    const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    function authors(s) {
        const names = s.split(" and ").map((n => {
            const w = n.trim().split(/\s+/);
            const last = w.pop();
            return [ ...w.map((x => x[0] + ".")), last ].join(" ");
        }));
        return names.length > 4 ? `${names.slice(0, 3).join(", ")} et al.` : names.join(", ");
    }
    const line = r => `${esc(authors(r.author).replace(/\.$/, ""))}. ${esc(r.title)}. ${esc(r.venue)}, ${r.year}.`;
    const order = [];
    const num = {};
    const spans = [ ...document.querySelectorAll(".cite[data-cite]") ];
    for (const s of spans) {
        for (const k of s.dataset.cite.split(",").map((x => x.trim()))) {
            if (!REFS[k]) {
                console.error(`cites.js: no reference for key "${k}"`);
                continue;
            }
            if (!(k in num)) {
                order.push(k);
                num[k] = order.length;
            }
        }
    }
    let card = null, hideTimer = null, current = null;
    function show(el, k) {
        clearTimeout(hideTimer);
        if (!card) {
            card = document.createElement("div");
            card.className = "cite-card";
            card.addEventListener("mouseenter", (() => clearTimeout(hideTimer)));
            card.addEventListener("mouseleave", hide);
            document.body.appendChild(card);
        }
        if (current) current.classList.remove("on");
        current = el;
        el.classList.add("on");
        const r = REFS[k];
        card.innerHTML = `<div class="cite-title">${esc(r.title)}</div><div>${esc(authors(r.author))}</div>` + `<div>${esc(r.venue)}, ${r.year}</div>`;
        card.hidden = false;
        const b = el.getBoundingClientRect(), w = card.offsetWidth;
        const left = Math.max(8, Math.min(b.left + b.width / 2 - w / 2, document.documentElement.clientWidth - w - 8));
        card.style.left = `${left + window.scrollX}px`;
        card.style.top = `${b.bottom + window.scrollY + 6}px`;
    }
    function hide() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout((() => {
            if (card) card.hidden = true;
            if (current) current.classList.remove("on");
            current = null;
        }), 250);
    }
    document.addEventListener("click", (e => {
        if (card && !card.contains(e.target) && !e.target.closest(".cn")) hide();
    }));
    for (const s of spans) {
        const keys = s.dataset.cite.split(",").map((x => x.trim())).filter((k => REFS[k]));
        s.textContent = "[";
        keys.forEach(((k, i) => {
            if (i) s.append(", ");
            const a = document.createElement("a");
            a.className = "cn";
            a.href = `#ref-${k}`;
            a.textContent = num[k];
            a.addEventListener("mouseenter", (() => show(a, k)));
            a.addEventListener("mouseleave", hide);
            a.addEventListener("click", (e => {
                if (window.matchMedia("(hover: none)").matches) {
                    e.preventDefault();
                    if (current === a && card && !card.hidden) hide(); else show(a, k);
                }
            }));
            s.appendChild(a);
        }));
        s.append("]");
    }
    const list = document.getElementById("refs");
    if (list) list.innerHTML = order.map((k => `<li id="ref-${k}">${line(REFS[k])}</li>`)).join("");
    const btn = document.getElementById("bibtex-copy");
    const pre = document.getElementById("bibtex");
    if (btn && pre) {
        btn.addEventListener("click", (() => {
            const done = () => {
                btn.textContent = "Copied";
                setTimeout((() => {
                    btn.textContent = "Copy";
                }), 1500);
            };
            Promise.resolve().then((() => navigator.clipboard.writeText(pre.textContent))).then(done, (() => {
                getSelection().selectAllChildren(pre);
            }));
        }));
    }
})();