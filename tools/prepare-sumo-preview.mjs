import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const upstream = path.join(root, 'third-party/sumo-bumpers');
const output = path.join(root, 'apps/web/public/tangram-source/sumo');
let html = (await readFile(path.join(upstream, 'index.html'), 'utf8')).replace(/\r\n/g, '\n');
function replace(before, after) {
  if (!html.includes(before)) throw new Error(`Sumo upstream changed: ${before.slice(0, 80)}`);
  html = html.replace(before, after);
}

// Keep the upstream rendering, movement and collision rules. M1 uses a local room.
replace('<script src="https://cdn.multiplayeragent.com/sdk/mp.global.js"></script>', '');
replace('<script type="importmap">{ "imports": { "three": "./libs/three.module.min.js" } }</script>', '');
replace('import * as THREE from "three";', 'import * as THREE from "./libs/three.module.min.js";');
replace('  seats: 6,', '  seats: 30,');
replace('  edges: [13, 11, 9, 7, 5, 3],', '  edges: [26, 22, 18, 14, 10, 6],');
replace('async function connect() {', 'async function connect() {\n  return localRoom(); /* Offline preview: no external account or network service. */\n}\nasync function connectUpstream() {');
replace('"Gnocchi", "Muffin", "Tater", "Waffles"', '"Gnocchi", "Muffin", "Tater", "Waffles", "Boba", "Pancake", "Taco", "Cookie", "Pepper", "Churro", "Pretzel", "Nugget", "Popcorn", "Coconut", "Peanut", "Kiwi", "Mango", "Cherry", "Panda"');
replace('const COLORS = [', 'const COLORS = Array.from({ length: 30 }, (_, i) => `hsl(${Math.round(i * 137.508) % 360}, 78%, ${i % 2 ? 64 : 52}%)`);\nconst UPSTREAM_COLORS = [');
replace('Math.cos(a) * 7.5, z: Math.sin(a) * 7.5', 'Math.cos(a) * 17, z: Math.sin(a) * 17');
replace('scene.fog = new THREE.Fog("#f39a78", 70, 190);', 'scene.fog = new THREE.Fog("#f39a78", 170, 450);');
const framing = 'const halfFov = Math.min(camera.fov * Math.PI / 360, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect)); const distance = CONFIG.edges[0] * 1.18 / Math.sin(halfFov);';
replace('function fit() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }', `function fit() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); ${framing} camera.position.set(0, distance * 0.8, distance * 0.6); camera.lookAt(0, -1, 0); }`);
replace('    const tall = camera.aspect < 1, far = tall ? CONFIG.camPortrait / Math.max(0.4, camera.aspect) : CONFIG.camFar, f = amIn(g) ? 0.2 : 0;\n    camPos.set(me.x * f, 18 * far, me.z * f + 16 * far * (tall ? 0.6 : 1) + 2.5); camLook.set(me.x * f, -1, me.z * f + 2.5);', `    ${framing}\n    const f = amIn(g) ? 0.08 : 0;\n    camPos.set(me.x * f, distance * 0.8, me.z * f + distance * 0.6); camLook.set(me.x * f, -1, me.z * f);`);

// Keep scores visible without covering the arena with thirty rows.
replace('  #ranks div {', '  #ranks { max-height: calc(100% - 160px); max-width: 160px; overflow-y: auto; pointer-events: auto; overscroll-behavior: contain; }\n  #ranks div {');
replace('font-size: 12px; } }', 'font-size: 12px; max-height: 120px; max-width: 115px; } }');
replace('  #big { inset: 0;', '  #big:empty { display: none; }\n  #big { inset: 0;');
replace('  <h3>Most matches won</h3><ol id="board">', '  <h3 hidden>Most matches won</h3><ol id="board" hidden>');
replace('let myName = "", myColor = COLORS[0];', 'let myName = "Bạn", myColor = COLORS[0];');
replace('try { myName = localStorage.getItem("mpa-name") || ""; } catch {}', '// The offline preview has one human player named Bạn.');
replace('`Round ${g.round} · first to ${CONFIG.winsToWin} wins<small>${left.length} of ${g.inRound.length} still on the ring</small>`', '`Lượt ${g.round} · Ai đạt ${CONFIG.winsToWin} điểm trước thắng<small>Còn ${left.length}/${g.inRound.length} trên sân</small>`');
replace('"You\'re in the sea · back in next round"', '"Bạn đã rơi · trở lại ở lượt tiếp theo"');
replace('"Watching · you\'re in the next round"', '"Đang xem · chờ lượt tiếp theo"');
replace('"Drag to roll · tap DASH · bump everyone off!"', '"Kéo để di chuyển · chạm DASH để lao tới"');
replace('"Roll with WASD · Space to dash · bump everyone off!"', '"WASD / phím mũi tên để di chuyển · Space để Dash"');
replace('net.offline ? "Offline: playing with bots"', 'net.offline ? "Chơi thử offline · 1 người + 29 bot"');
replace('you(id) ? "You" : rosterName(g, id)', 'you(id) ? "Bạn" : rosterName(g, id)');
replace('"You win the match! 🏆" : `${rosterName(g, g.win)} wins the match! 🏆`', '"Bạn thắng trận! 🏆" : `${rosterName(g, g.win)} thắng trận! 🏆`');
replace('id === net.sessionId ? "You" : rosterName(g, id)', 'id === net.sessionId ? "Bạn" : rosterName(g, id)');
replace('${g.wins[id] || 0} round${(g.wins[id] || 0) === 1 ? "" : "s"}', '${g.wins[id] || 0} điểm');
replace('`Next match in ${Math.max(0, Math.ceil((g.endsAt - now) / 1000))}s`', '`Ai đạt ${CONFIG.winsToWin} điểm trước thắng. Bấm Chơi lại để bắt đầu trận mới.`');
replace('>Play again</button>', '>Chơi lại</button>');
// Keep the final score until the player chooses a new match.
replace('else if (g.phase === "results" && now >= g.endsAt)', 'else if (g.phase === "results" && g.replay && now >= g.endsAt)');
replace('writeGame({ ...g, endsAt: Math.min(g.endsAt, Date.now() + 1200) })', 'writeGame({ ...g, replay: true, endsAt: Date.now() + 1200 })');

// Clear every held control when the iframe loses focus or a touch is interrupted.
replace('addEventListener("blur", () => keys.clear());', 'function releaseInput() { keys.clear(); dashAt = -Infinity; Object.assign(stick, { id: -1, mx: 0, mz: 0 }); $("stick").hidden = true; $("dash").classList.remove("on"); }\naddEventListener("blur", releaseInput);\ndocument.addEventListener("visibilitychange", () => { if (document.hidden) releaseInput(); });');
replace('  unlockAudio(); keys.add(e.key.toLowerCase());', '  unlockAudio(); keys.add(e.key.toLowerCase());\n  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();');
replace('for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener', 'for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) cv.addEventListener');
replace('e.preventDefault(); unlockAudio(); dashAt = performance.now(); db.classList.add("on");', 'e.preventDefault(); db.setPointerCapture(e.pointerId); unlockAudio(); dashAt = performance.now(); db.classList.add("on");');
replace('let dashAt = 0;', 'let dashAt = -Infinity;');

await mkdir(path.join(output, 'libs'), { recursive: true });
await writeFile(path.join(output, 'index.html'), html);
await copyFile(path.join(upstream, 'libs/three.module.min.js'), path.join(output, 'libs/three.module.min.js'));
await copyFile(path.join(upstream, 'LICENSE'), path.join(output, 'LICENSE'));
console.log('Prepared offline Sumo preview: 30 seats, expanded arena, first to 3 points.');
