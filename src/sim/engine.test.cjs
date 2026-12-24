'use strict';
// Run from this directory with: node engine.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('./engine.js');
const copy = s => JSON.parse(JSON.stringify(s));
const get = (s,id) => s.nodes.find(n => n.id === id);
const day = 86400;
const ids = 'gpt claude gemini ds doubao kimi minimax grok qwen glm llama mistral apple'.split(' ');
const check = s => assert.ok(E.validate(s), 'invalid save at ' + s.t + ' seed ' + s.seed);

const raw = fs.readFileSync(path.join(__dirname,'engine.js'));
const source = new TextDecoder('utf-8', {fatal:true}).decode(raw);
assert.deepEqual(Buffer.from(source,'utf8'),raw);
assert.ok(source.includes('英伟达') && !source.includes('\ufffd'));
const browser = {};
vm.runInNewContext(source,browser);
assert.equal(globalThis.Ecology,E);
assert.equal(JSON.stringify(browser.Ecology.create(59)),JSON.stringify(E.create(59)));
for (const invalid of [null,{},1,[],undefined,NaN,Infinity]) assert.equal(E.validate(invalid),false);
for (const invalid of [-1,0,1.2,'2',NaN,Infinity]) assert.throws(() => E.create(invalid), /正整数/);
assert.throws(() => E.advance(E.create(1),.5), /非负整数/);
const initial = E.create(2026);
assert.deepEqual(initial.systems.map(x=>x.name),['英伟达','蓝移','赤螺','极昼']);
assert.deepEqual(initial.nodes.map(n=>n.id),ids);
assert.equal(get(initial,'doubao').name,'豆包');
check(initial);
console.log('UTF-8',raw.length,'bytes, browser + Node:',initial.systems.map(x=>x.name).join('、'));

// First interactions have to occur on the same rules that operate later.
let earliest = 90, latest = 0;
const starts = new Set();
for (let seed=1; seed<=96; seed++) {
  const s = E.create(seed);
  E.advance(s,5);
  assert.ok(s.events.some(e=>e.kind==='share'));
  E.advance(s,15);
  assert.ok(s.stats.transfers && s.stats.launches && s.stats.releases);
  E.advance(s,70);
  check(s);
  const birth = s.events.find(e=>e.kind==='birth');
  assert.ok(birth && birth.t >= 30 && birth.t <= 90);
  const child = get(s,birth.to), parent = get(s,birth.from);
  assert.equal(child.brand,parent.brand);
  assert.equal(child.generation,parent.generation+1);
  assert.notDeepEqual(child.traits,parent.traits);
  assert.equal(child.parentId,parent.id);
  starts.add(child.brand);
  earliest = Math.min(earliest,birth.t); latest = Math.max(latest,birth.t);
}
assert.ok(starts.size>=6);
console.log('96 starts: first birth',earliest,latest,'seconds, distinct pioneers',starts.size);

// An input must change the live economy, not merely insert a log message.
for (const type of ['pulse','open','seed']) {
  const s = E.create(423), control = copy(s);
  const n = get(s,'gpt'), before = copy(n);
  assert.ok(E.canAct(s,type,'gpt').ok);
  assert.deepEqual(s,control);
  assert.ok(E.act(s,type,'gpt').ok);
  if(type==='pulse') {
    assert.equal(n.energy,Math.min(100,before.energy+35));
    assert.ok(Math.abs((control.systems[0].power-s.systems[0].power)*5-(n.energy-before.energy))<1e-9);
  } else if(type==='open') {
    assert.equal(n.energy,before.energy-12);
    assert.equal(s.stats.transfers,0);
    assert.ok(s.flights.some(f=>f.kind==='share' && f.from===n.id));
  } else {
    assert.equal(n.energy,before.energy-32);
    assert.equal(s.stats.births,0);
  }
  const after = copy(s);
  for (const [action,id] of [[type,'gpt'],['bad','gpt'],['seed','missing']]) {
    assert.equal(E.act(s,action,id).ok,false);
    assert.deepEqual(s,after);
  }
  E.advance(s,3600); E.advance(control,3600);
  check(s);
  assert.notDeepEqual(s.nodes,control.nodes);
  assert.notDeepEqual(s.nodes.map(a=>a.id),control.nodes.map(a=>a.id));
}

// Direct the first seed ship, then retire that child *during* a second trip.
// Both endpoint coordinates must remain available until arrival.
{
  const s = E.create(123);
  assert.ok(E.act(s,'seed','kimi').ok);
  const f = s.flights[0];
  E.advance(s,f.end-1);
  assert.ok(!s.nodes.some(n=>n.home===f.home && n.slot===f.slot));
  const parent = get(s,'kimi'), beforeCredit = parent.policy.values[f.trace];
  assert.ok(parent.policy.start > f.start); // the launch decision has already closed
  E.advance(s,1);
  const child = s.nodes.find(n=>n.home===f.home && n.slot===f.slot);
  assert.equal(child.parentId,'kimi');
  assert.ok(parent.policy.values[f.trace] > beforeCredit);
  assert.notEqual(child.policy.values,parent.policy.values);
  assert.deepEqual(child.policy.values,parent.policy.values.map(v=>Math.round(.55*v)));
  assert.equal(E.insight(child).rounds,0);
  E.advance(s,Math.max(0,s.cooldowns.seed-s.t));
  assert.ok(E.act(s,'seed',child.id).ok);
  const leg = s.flights.find(x=>x.from===child.id && x.kind==='seed');
  child.wear = child.lifespan-.1;
  E.advance(s,leg.end-s.t-1);
  check(s);
  assert.equal(get(s,child.id),child);
  E.advance(s,1);
  assert.ok(!get(s,child.id));
  const heir = s.nodes.find(n=>n.parentId===child.id);
  assert.equal(heir.parentName,child.name);
  assert.equal(heir.generation,2);
  assert.equal(heir.slot,leg.slot);
  assert.equal(heir.home,leg.home);
  check(s);
}

// Arrival affects training only at the end of a journey, even after a save.
{
  const s = E.create(32);
  assert.ok(E.act(s,'open','ds').ok);
  const f = s.flights[0];
  E.advance(s,f.end-1);
  assert.equal(s.stats.transfers,0);
  const next = copy(s);
  const peer = get(next,f.to);
  peer.progress = 99;
  peer.cooling = peer.charging = false;
  peer.energy = 43; peer.publishingUntil = 0;
  E.advance(next,1);
  assert.equal(next.stats.transfers,1);
  assert.ok(next.events.some(e=>e.kind==='release' && e.from===peer.id && e.text.includes('助力')));
  assert.equal(peer.progress,0);
  check(next);
}

// Broken saves fail closed without throwing, including plausible-looking
// timestamps, aliases, duplicate orbits and invalid references.
{
  const s = E.create(37);
  E.act(s,'seed','gpt'); E.act(s,'open','qwen');
  check(s);
  for (const mutate of [
    a=>a.nodes.pop(), a=>a.nodes[0].name='伪造名称', a=>a.nodes[1].slot=0,
    a=>a.systems[0].power=101, a=>a.nodes[1].energy=NaN, a=>a.nodes[3].traits.open=-.1,
    a=>a.flights[0].from='missing', a=>a.flights[0].end++, a=>a.flights[1].to='missing',
    a=>a.events[0].text='\ufffd', a=>a.events[0].text='<script>', a=>a.events[1].id=1,
    a=>a.rng=0, a=>a.nodes[3].share=99, a=>a.cooldowns.seed=5000, a=>a.stats.launches++,
    a=>a.t=-1, a=>a.nodes[0].bonus=Infinity, a=>a.events.push(null), a=>a.version=0,
    a=>a.nodes[1].unknown=true, a=>delete a.nodes[0].mode,
    a=>delete a.nodes[1].policy, a=>a.nodes[0].policy.arm=-1, a=>a.nodes[0].policy.reason=4,
    a=>a.nodes[0].policy.values.length=11, a=>a.nodes[0].policy.values[10]=1001,
    a=>a.nodes[0].policy.context=3, a=>a.nodes[0].policy.rounds=12, a=>a.nodes[0].policy.lastReward=1.1,
    a=>a.nodes[0].policy.score=Infinity, a=>a.nodes[0].policy.next=300, a=>a.flights[1].trace=12
  ]) {
    const x = copy(s);
    mutate(x);
    assert.equal(E.validate(x),false,String(mutate));
  }
}

// Same PRNG, peers, resources and decision window. Forget only the action
// estimates for one agent, then observe the choice and physical consequences.
{
  const experienced = E.create(42);
  E.advance(experienced,605);
  const blank = copy(experienced);
  const a = get(experienced,'minimax'), b = get(blank,'minimax');
  assert.deepEqual(a,b);
  b.policy.values.fill(0);
  check(blank);
  E.advance(experienced,1); E.advance(blank,1);
  assert.equal(experienced.rng,blank.rng);
  const choice = [E.insight(a),E.insight(b)];
  assert.equal(choice[0].strategy,'互助共享');
  assert.equal(choice[1].strategy,'冲刺训练');
  assert.equal(choice[0].lastReward,choice[1].lastReward);
  assert.equal(choice[0].rounds,choice[1].rounds);
  E.advance(experienced,12); E.advance(blank,12);
  const energy = [a.energy,b.energy], heat = [a.heat,b.heat];
  assert.ok(a.energy>b.energy && a.heat<b.heat && a.progress<b.progress);
  E.advance(experienced,3600); E.advance(blank,3600);
  assert.notDeepEqual(experienced.nodes.map(n=>n.id),blank.nodes.map(n=>n.id));
  check(experienced); check(blank);
  console.log('memory contrast',JSON.stringify({choice,energy,heat,outcomes:[experienced.stats,blank.stats]}));
}

// Apply a heat shock just after a sprint starts; the penalty must reach that
// same context/arm, independent of which strategy the agent chooses next.
{
  const cool = E.create(4);
  const n = cool.nodes[0];
  n.progress=20; n.policy.arm=0; n.policy.context=0; n.heat=n.policy.heat=58;
  const hot = copy(cool), m = hot.nodes[0];
  m.heat=89;
  E.advance(cool,n.policy.next); E.advance(hot,m.policy.next);
  assert.ok(hot.stats.overheats>cool.stats.overheats);
  assert.ok(m.policy.values[0] < n.policy.values[0]);
  assert.ok(E.insight(m).lastReward < 0);
  assert.equal(E.insight(m).strategy,'节能蓄力');
  console.log('thermal shock: sprint estimates',n.policy.values[0],m.policy.values[0]);
}

// Long deterministic replay with irregular frame batches, interrupted mid-flight.
{
  const single = E.create(83791);
  E.advance(single,day);
  let resumed = E.create(83791);
  const batches = [1,13,1209,4,27,711,2,18,71];
  for (let i=0; resumed.t<day; i++) {
    E.advance(resumed,Math.min(day-resumed.t,batches[i%batches.length]));
    if (i%4===0) resumed = copy(resumed);
    check(resumed);
  }
  assert.deepEqual(resumed,single);
  const other = E.create(83792);
  E.advance(other,day);
  assert.notDeepEqual(other.nodes,single.nodes);
}

// Repeated intervention while tracking real, live flights and stable slots.
{
  const s = E.create(77);
  const active = new Map();
  const strategies = new Set(), reasons = new Set();
  let peak = 0;
  for (let i=0;i<7200;i++) {
    if (i%3===0) for (const action of ['open','seed','pulse']) E.act(s,action,s.nodes[(31*i)%s.nodes.length].id);
    E.advance(s,1);
    check(s);
    for (const n of s.nodes) {
      if (n.policy.start===s.t) {
        strategies.add(E.insight(n).strategy); reasons.add(n.policy.reason);
      }
      const address = n.home + '/' + n.slot;
      if (active.has(n.id)) assert.equal(active.get(n.id),address);
      else active.set(n.id,address);
    }
    for (const f of s.flights) {
      assert.ok(get(s,f.from));
      if (f.to) assert.ok(get(s,f.to));
    }
    peak = Math.max(peak,s.flights.length);
  }
  assert.equal(active.size,ids.length+s.stats.births);
  assert.equal(strategies.size,4);
  assert.equal(reasons.size,4);
  console.log('7200 intervention ticks: peak flights',peak,'births',s.stats.births,'retired',s.stats.retired);
}

// Measure serialized simulation state, not process RSS (which includes test
// fixtures and VM heap). The only growing values are bounded-width counters.
for (const seed of [1,2,3,42,20261224,Number.MAX_SAFE_INTEGER]) {
  const s = E.create(seed);
  const days = seed===42 ? 7 : 2;
  let maxBytes=0, minFamilies=13, peakNodes=0, elapsed=0;
  for(let i=0;i<days*24;i++) {
    const before=copy(s.stats);
    const begin=performance.now();
    E.advance(s,3600);
    elapsed+=performance.now()-begin;
    check(s);
    for(const k of Object.keys(s.stats)) assert.ok(s.stats[k]>before[k],k);
    assert.equal(s.events.length,64);
    assert.deepEqual(s.nodes.slice(0,13).map(n=>n.id),ids);
    assert.ok(s.nodes.length<=34 && s.nodes.length>=16);
    const branches = s.nodes.filter(n=>n.home);
    for(const home of [1,2,3]) assert.ok(branches.some(n=>n.home===home));
    minFamilies=Math.min(minFamilies,new Set(branches.map(n=>n.brand)).size);
    peakNodes=Math.max(peakNodes,s.nodes.length);
    maxBytes=Math.max(maxBytes,Buffer.byteLength(JSON.stringify(s),'utf8'));
  }
  assert.ok(maxBytes<50000 && minFamilies>=2);
  console.log(JSON.stringify({seed,days,ms:Math.round(elapsed),maxBytes,minFamilies,peakNodes,...s.stats}));
}
console.log('PASS: autonomous economy, causal delivery, retirement, bounded saves, replay and forks');
