const { spawn } = require("child_process");
const CHROME = "/home/hatch/.cache/puppeteer/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell";
const URL = "file:///home/hatch/workspace/skillwizard/timing-tool-vercel/index.html";
const PORT = 9334;

async function main() {
  const proc = spawn(CHROME, ["--headless", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + PORT, "--window-size=420,1100", "about:blank"], { stdio: "ignore" });
  let target = null;
  for (let i = 0; i < 50 && !target; i++) {
    try { const r = await fetch("http://127.0.0.1:" + PORT + "/json/list"); const j = await r.json(); target = j.find(t => t.type === "page"); } catch (e) {}
    if (!target) await new Promise(r => setTimeout(r, 200));
  }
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

  const g = await evl("(() => { const b = document.querySelector('.block'); const br = b.getBoundingClientRect(); return { bl: br.left, br: br.right, bt: br.top, bw: br.width, bh: br.height }; })()");
  const ymid = g.bt + g.bh / 2;
  console.log("block geom:", JSON.stringify(g));
  console.log("elementFromPoint at left+4:", await evl("document.elementFromPoint(" + Math.round(g.bl + 4) + ", " + Math.round(ymid) + ").className"));
  console.log("elementFromPoint at centre:", await evl("document.elementFromPoint(" + Math.round(g.bl + g.bw / 2) + ", " + Math.round(ymid) + ").className"));

  await mouse("mousePressed", g.bl + 4, ymid);
  await new Promise(r => setTimeout(r, 150));
  console.log("after press at left+4, blockDrag:", JSON.stringify(await evl("blockDrag ? { mode: blockDrag.mode, dx: blockDrag.dx } : null")));
  await mouse("mouseReleased", g.bl + 4, ymid);
  await new Promise(r => setTimeout(r, 150));
  await evl("selectedId = null; renderAll(); 'ok'");

  await mouse("mousePressed", g.bl + g.bw / 2, ymid);
  await new Promise(r => setTimeout(r, 150));
  console.log("after press at centre, blockDrag:", JSON.stringify(await evl("blockDrag ? { mode: blockDrag.mode, dx: blockDrag.dx } : null")));
  await mouse("mouseReleased", g.bl + g.bw / 2, ymid);
  ws.close(); proc.kill();
  process.exit(0);
}
main().catch(e => { console.error("ERR", e.message); process.exit(1); });
