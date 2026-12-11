const { spawn } = require("child_process");
const CHROME = "/home/hatch/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell";
const URL = "file:///home/hatch/workspace/skillwizard/timing-tool-vercel/index.html";
const PORT = 9333;

async function main() {
  const proc = spawn(CHROME, ["--headless", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + PORT, "--window-size=420,1100", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    try { const r = await fetch("http://127.0.0.1:" + PORT + "/json/list"); const j = await r.json(); target = j.find(t => t.type === "page"); } catch (e) {}
    if (!target) await new Promise(r => setTimeout(r, 200));
  }
  if (!target) throw new Error("no page target");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener("open", r, { once: true }));
  let id = 0; const pending = new Map();
  ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const evl = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result.result.value; };
  await send("Page.enable"); await send("Runtime.enable");
  await send("Page.navigate", { url: URL });
  await new Promise(r => setTimeout(r, 1200));
  const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x: Math.round(x), y: Math.round(y), button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  async function drag(x1, y1, x2, y2) {
    await mouse("mousePressed", x1, y1);
    const steps = 10;
    for (let s = 1; s <= steps; s++) { await mouse("mouseMoved", x1 + (x2 - x1) * s / steps, y1 + (y2 - y1) * s / steps); await new Promise(r => setTimeout(r, 30)); }
    await mouse("mouseReleased", x2, y2);
    await new Promise(r => setTimeout(r, 250));
  }
  const geom = () => evl("(() => { const b = document.querySelector('.block'); const br = b.getBoundingClientRect(); return { bl: br.left, br: br.right, bt: br.top, bw: br.width, bh: br.height }; })()");
  const state = () => evl("blocks.map(b => ({ d: b.drawing, start: b.start, end: b.end }))");
  const reset = () => evl("blocks[0].start = 8; blocks[0].end = 13; selectedId = null; renderAll(); 'ok'");

  console.log("initial:", JSON.stringify(await state()));
  let g = await geom(); const ymid = g.bt + g.bh / 2;
  await drag(g.bl + 4, ymid, g.bl + 4 - 33, ymid);
  console.log("TEST1 left-edge drag left 33px (start should drop ~5s):", JSON.stringify(await state()));
  await reset();
  g = await geom();
  await drag(g.bl + g.bw / 2, ymid, g.bl + g.bw / 2 + 33, ymid);
  console.log("TEST2 body drag right 33px (start should rise ~5s):", JSON.stringify(await state()));
  await reset();
  g = await geom();
  await drag(g.br - 4, ymid, g.br - 4 + 33, ymid);
  console.log("TEST3 right-edge drag right 33px (end should rise ~5s):", JSON.stringify(await state()));
  const lib = await evl("(() => { const l = document.querySelector('.lib'); const t = document.querySelector('#track'); const lr = l.getBoundingClientRect(); const tr = t.getBoundingClientRect(); return { lx: lr.left + lr.width / 2, ly: lr.top + lr.height / 2, tx: tr.left + tr.width * 0.7, ty: tr.top + tr.height / 2, n: blocks.length }; })()");
  await drag(lib.lx, lib.ly, lib.tx, lib.ty);
  console.log("TEST4 library drag onto track (count " + lib.n + " -> should grow by 1):", JSON.stringify(await state()));
  ws.close(); proc.kill();
  process.exit(0);
}
main().catch(e => { console.error("ERR", e.message); process.exit(1); });
