// This module body is inserted beside the upstream renderer by prepare-sumo-online.mjs.
// All authoritative positions, eliminations and scores originate on the server.
let networkLatest = null, networkReceived = 0, networkConnected = false;
let networkSelf = '', networkSequence = 0, networkPending = [], networkHistory = [];
let networkPredicted = null, networkFloor = null, networkKey = '', networkEventId = 0;
let networkAccumulator = 0, networkLast = performance.now(), networkSimTime = 0;

const selfRing = new THREE.Mesh(
  new THREE.RingGeometry(R * 1.08, R * 1.32, 48),
  new THREE.MeshBasicMaterial({ color: '#25e2f5', side: THREE.DoubleSide, depthWrite: false }),
);
selfRing.name = 'sumo-self-ring';
selfRing.rotation.x = -Math.PI / 2;
selfRing.visible = false;
scene.add(selfRing);

function networkPost(type, data) {
  parent.postMessage({ type, ...data }, location.origin);
}
function arenaTime() {
  if (!networkLatest) return -1;
  if (networkLatest.phase === 'waiting') return -1;
  if (['over', 'results'].includes(networkLatest.phase)) return (networkLatest.endsAt - SUMO.overMs - networkLatest.startsAt) / 1000;
  const elapsed = ['countdown', 'fight'].includes(networkLatest.phase)
    ? Math.min(200, performance.now() - networkReceived) : 0;
  return (networkLatest.timeMs + elapsed - networkLatest.startsAt) / 1000;
}
function remoteOf(id) {
  if (!networkLatest) return null;
  const target = networkLatest.timeMs + Math.min(200, performance.now() - networkReceived) - 100;
  let before = networkHistory[0], after = networkHistory.at(-1);
  for (const item of networkHistory) {
    if (item.timeMs <= target) before = item;
    if (item.timeMs >= target) { after = item; break; }
  }
  const a = before?.players.find(p => p.id === id), b = after?.players.find(p => p.id === id);
  if (!a || !b) return null;
  const f = before === after || before.timeMs === after.timeMs ? 1 : Math.max(0, Math.min(1, (target - before.timeMs) / (after.timeMs - before.timeMs)));
  const mix = k => a.body[k] + (b.body[k] - a.body[k]) * f;
  return { at: performance.now(), p: { k: networkKey, x: mix('x'), y: mix('y'), z: mix('z'),
    vx: b.body.vx, vz: b.body.vz, h: b.body.h, d: b.body.dashT > 0 ? 1 : 0 } };
}
function networkReceive(snapshot) {
  if (networkLatest && snapshot.tick < networkLatest.tick) return;
  const key = `${snapshot.matchId}:${snapshot.round}`;
  const changed = key !== networkKey || snapshot.inputEpoch !== networkLatest?.inputEpoch;
  networkLatest = snapshot; networkReceived = performance.now();
  networkHistory = changed ? [snapshot] : [...networkHistory, snapshot].slice(-8);
  networkKey = key;
  const self = snapshot.players.find(p => p.id === networkSelf);
  const entities = Object.fromEntries(snapshot.players.map(p => [p.id, { n: p.name, c: p.color, hb: snapshot.tick }]));
  const gameState = { id: snapshot.matchId, round: snapshot.round,
    phase: snapshot.phase === 'countdown' ? 'fight' : snapshot.phase,
    seed: snapshot.seed, startAt: snapshot.startsAt,
    endedAt: ['over', 'results'].includes(snapshot.phase) ? snapshot.endsAt - SUMO.overMs : 0,
    endsAt: snapshot.endsAt, fastAt: 0, inRound: snapshot.activeIds,
    out: snapshot.players.filter(p => p.out).map(p => p.id),
    wins: Object.fromEntries(snapshot.players.map(p => [p.id, p.score])),
    roster: snapshot.players.map(p => [p.id, p.name, p.color]), rw: snapshot.roundWinner, win: snapshot.winner };
  S = { entities: { players: entities }, shared: { game: JSON.stringify(gameState), bots: '[]' } };
  if (changed) {
    local.key = key; ring.setup(snapshot.seed); networkFloor = createFloor(snapshot.seed);
    networkPending = []; networkAccumulator = 0;
    for (const v of [...views.values(), me.view]) if (v) { v.fresh = true; v.splashed = false; }
    $('over').hidden = true;
  }
  if (self) {
    myName = self.name; myColor = self.color;
    networkSequence = Math.max(networkSequence, self.lastSeq);
    networkPending = networkPending.filter(input => input.seq > self.lastSeq);
    networkPredicted = { ...self.body }; networkSimTime = snapshot.timeMs;
    if (snapshot.phase === 'fight' && !self.out && networkConnected) {
      for (const input of networkPending) {
        networkSimTime += SUMO.step * 1000;
        stepSumoBody(networkPredicted, input.mx, input.mz, input.dash, SUMO.step,
          (networkSimTime - snapshot.startsAt) / 1000, networkFloor);
      }
    } else networkPending = [];
    Object.assign(me, networkPredicted, { outKey: self.out ? key : '' });
    if (me.view) recolor(me.view, myColor);
  }
}
function networkSendNeutral() {
  if (!networkLatest || !networkConnected || networkLatest.phase !== 'fight') return;
  networkSendInput({ mx: 0, mz: 0, dash: false });
}
function networkSendInput(input) {
  const command = { matchId: networkLatest.matchId, round: networkLatest.round, inputEpoch: networkLatest.inputEpoch,
    seq: ++networkSequence, mx: input.mx, mz: input.mz, dash: input.dash };
  networkPending.push(command);
  if (networkPending.length > 30) networkPending.shift();
  networkPost('sumo.input', { input: command });
  return command;
}
addEventListener('blur', networkSendNeutral);
document.addEventListener('visibilitychange', () => { if (document.hidden) networkSendNeutral(); });
addEventListener('message', ({ origin, source, data }) => {
  if (origin !== location.origin || source !== parent || !data || typeof data !== 'object') return;
  if (data.type === 'sumo.state') {
    networkSelf = data.playerId; net.sessionId = networkSelf;
    networkConnected = data.connected;
    if (!networkConnected) { releaseInput(); networkPending = []; }
    if (data.snapshot) networkReceive(data.snapshot);
  }
  if (data.type === 'sumo.event' && data.event.id > networkEventId
    && data.event.matchId === networkLatest?.matchId && data.event.round === networkLatest?.round) {
    networkEventId = data.event.id;
    if (data.event.type === 'bump' && data.event.bump) bumpFx(data.event.bump);
    if (data.event.type === 'out' && data.event.playerId === networkSelf) bigText('SPLASH!', 1800);
  }
});
$('again').hidden = true;
function networkFrame(now) {
  requestAnimationFrame(networkFrame);
  const dt = Math.max(0, Math.min(0.05, (now - networkLast) / 1000)); networkLast = now;
  if (!networkLatest) { $('net').textContent = 'Đang kết nối máy chủ…'; return; }
  const self = networkLatest.players.find(p => p.id === networkSelf);
  const fresh = now - networkReceived < 1000;
  networkAccumulator = Math.min(0.15, networkAccumulator + dt);
  while (networkAccumulator >= SUMO.step) {
    networkAccumulator -= SUMO.step;
    if (self && !self.out && networkConnected && fresh && networkLatest.phase === 'fight') {
      const input = networkSendInput(readInput());
      networkSimTime += SUMO.step * 1000;
      const wasDashing = networkPredicted.dashT > 0;
      stepSumoBody(networkPredicted, input.mx, input.mz, input.dash, SUMO.step,
        (networkSimTime - networkLatest.startsAt) / 1000, networkFloor);
      if (!wasDashing && networkPredicted.dashT > 0) sfx('dash');
    }
  }
  if (networkPredicted) Object.assign(me, networkPredicted);
  const g = game();
  drawWorld(dt, g, now);
  selfRing.visible = Boolean(me.view?.g.visible && me.view.shadow.visible && !self?.out);
  if (selfRing.visible) selfRing.position.set(me.view.x, 0.06, me.view.z);
  drawScenery(dt, now); renderer.render(scene, camera);
  if (networkLatest.phase === 'waiting') {
    $('round').textContent = `Phòng ${networkLatest.room} · Ai đạt 3 điểm trước thắng`;
    $('msg').textContent = 'Chờ ít nhất 2 người và chủ phòng bắt đầu trận.';
    $('ranks').innerHTML = networkLatest.players.map(p => `<div><i style="background:${esc(p.color)}"></i>${esc(p.name)}<b>${p.score}</b></div>`).join('');
    $('big').textContent = ''; $('over').hidden = true;
  } else hud(g);
  if (['countdown', 'fight', 'over'].includes(networkLatest.phase)) $('round').innerHTML = `Lượt ${networkLatest.round} · Đạt 3 điểm được AN TOÀN<small>Đã đủ ${networkLatest.qualifiedIds.length}/${networkLatest.qualifyingSlots} suất · ${networkLatest.activeIds.filter(id => !networkLatest.players.find(p => p.id === id)?.out).length} người đang đấu</small>`;
  const safe = networkLatest.qualifiedIds?.includes(networkSelf);
  if (networkLatest.phase !== 'waiting') {
    const rank = id => { const i = networkLatest.qualifiedIds.indexOf(id); return i < 0 ? 1000 : i; };
    const order = [...networkLatest.players].sort((a, b) => rank(a.id) - rank(b.id) || b.score - a.score);
    $('ranks').innerHTML = order.map(p => `<div class="${p.out && !networkLatest.qualifiedIds.includes(p.id) ? 'out' : ''}"><i style="background:${esc(p.color)}"></i>${esc(p.id === networkSelf ? 'Bạn' : p.name)}<b>${networkLatest.qualifiedIds.includes(p.id) ? '✓' : p.score + '/3'}</b></div>`).join('');
    if (networkLatest.phase === 'results') $('results').innerHTML = order.slice(0, 10).map(p => `<li class="${p.id === networkSelf ? 'me' : ''}">${esc(p.id === networkSelf ? 'Bạn' : p.name)}<span>${networkLatest.qualifiedIds.includes(p.id) ? 'AN TOÀN' : p.score + '/3'}</span></li>`).join('');
  }
  if (safe && networkLatest.phase !== 'results') {
    $('msg').textContent = 'AN TOÀN · Bạn đã đạt 3 điểm và đang xem những người còn lại thi đấu.';
  }
  if (networkLatest.phase === 'paused') $('msg').textContent = 'Tạm dừng · chờ host gia hạn thời gian.';
  if (networkLatest.phase === 'results') {
    $('title').textContent = safe ? 'AN TOÀN' : 'BỊ LOẠI';
    $('next').textContent = `Đã đủ ${networkLatest.qualifyingSlots} suất đi tiếp · chờ host chốt vòng.`;
  }
  $('net').textContent = !networkConnected || !fresh ? 'Mất kết nối · đang đồng bộ lại…'
    : `Trực tuyến · ${networkLatest.players.filter(p => p.connected).length} người`;
  $('again').hidden = true;
  db.classList.toggle('wait', !self || self.out || me.dashCd > 0 || !networkConnected);
}
net = { sessionId: '', offline: false };
networkPost('sumo.ready', {});
requestAnimationFrame(networkFrame);
