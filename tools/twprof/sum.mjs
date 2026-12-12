// يلخّص ملف cpuprofile: أكثر الدوال استهلاكاً للوقت بذاتها
import { readFileSync, readdirSync } from "node:fs";
const f = readdirSync(".").find(n => n.endsWith(".cpuprofile")); const p = JSON.parse(readFileSync(f, "utf8"));
const self = new Map(); const dt = {}; for (let i = 0; i < p.samples.length; i++) dt[p.samples[i]] = (dt[p.samples[i]] || 0) + (p.timeDeltas[i] || 0);
let tot = 0; for (const n of p.nodes) { const t = (dt[n.id] || 0) / 1000; tot += t; const cf = n.callFrame; const k = (cf.functionName || "(anon)") + " " + cf.url.split("/").pop() + ":" + cf.lineNumber; self.set(k, (self.get(k) || 0) + t) }
console.log("PROF total ms", Math.round(tot));
[...self].sort((a, b) => b[1] - a[1]).slice(0, 30).forEach(([k, v]) => console.log("PROF", Math.round(v), (v / tot * 100).toFixed(1) + "%", k));
