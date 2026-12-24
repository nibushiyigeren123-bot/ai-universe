// One tick is one simulated second. All clocks and the PRNG live in the save.
(function (root) {
  'use strict';
  const families = [
    // id, name, training speed, openness, efficiency, exploration
    ['gpt', 'GPT', .94, .29, .42, .77],
    ['claude', 'Claude', .83, .23, .73, .52],
    ['gemini', 'Gemini', .88, .46, .59, .7],
    ['ds', 'DeepSeek', .73, .93, .91, .62],
    ['doubao', '豆包', .52, .42, .87, .33],
    ['kimi', 'Kimi', .69, .74, .61, .93],
    ['minimax', 'MiniMax', .78, .57, .65, .88],
    ['grok', 'Grok', .92, .38, .32, .96],
    ['qwen', '千问', .66, .98, .84, .72],
    ['glm', 'GLM', .74, .85, .56, .77],
    ['llama', 'Llama', .61, .96, .43, .54],
    ['mistral', 'Mistral', .58, .83, .92, .66],
    ['apple', '苹果', .42, .12, .99, .26]
  ];
  const names = ['英伟达', '蓝移', '赤螺', '极昼'];
  const stars = [18, 9.4, 11, 8.7];
  const seats = 7;
  const limit = families.length + 3 * seats;
  const keys = ['speed', 'open', 'efficiency', 'explore'];
  const strategies = ['冲刺训练','节能蓄力','互助共享','星际开拓'];
  const contexts = ['资源充足','能源偏低','温度偏高'];
  const motives = ['试探其他策略','沿用亲代经验','参考过往收益'];
  const immediate = ['优先推进训练','减轻训练负担','同系伙伴可协作','外系仍有空轨'];
  const loadFactors = [1.24, .64, .92, .85];
  const bound = (x, min = 0, max = 100) => Math.min(max, Math.max(min, x));
  function random(s) {
    let x = s.rng;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    s.rng = x >>> 0;
    return s.rng / 4294967296;
  }
  const roll = (s, base, size) => base + Math.floor(random(s) * size);
  const find = (s, id) => s.nodes.find(n => n.id === id);
  function note(s, kind, from, to, home, text) {
    if (s.events.length >= 64) s.events.shift();
    s.events.push({ id: ++s.eventId, t: s.t, kind, from, to, home, text });
  }

  // Three contexts × four actions. Estimates use thousandths, which makes
  // the persisted table compact. A constant learning rate keeps it adaptive.
  function policy(parent) {
    return {
      values: parent ? parent.policy.values.map(v => Math.round(.55*v)) : Array(12).fill(0),
      arm: 0, context: 0, reason: 3, rounds: 0, lastReward: 0,
      start: 0, next: 0, energy: 0, heat: 0, share: 0, score: 0
    };
  }
  function insight(n) {
    const p = n.policy;
    return { strategy: strategies[p.arm], reason: contexts[p.context] + '，' + (motives[p.reason] || immediate[p.arm]),
      rounds: p.rounds, lastReward: p.lastReward };
  }
  function choose(s, n) {
    const p = n.policy, a = n.traits;
    const c = n.cooling || n.heat >= 62 ? 2 : n.charging || n.energy < 32 ? 1 : 0;
    const aid = n.energy >= 25 && !n.cooling && n.linkedUntil <= s.t && recipient(s,n);
    const canSend = n.energy >= 33 && !n.cooling && n.heat <= 76 && n.expeditionUntil <= s.t &&
      (!n.home || (s.t - n.born >= 42 && n.wear + 45 < n.lifespan)) && destination(s,n);
    const prior = [
      (c === 0 ? .16 : -.07) + .17*a.speed + .0016*n.progress,
      c === 0 ? .04 : .38 + .11*a.efficiency,
      aid ? .13 + .28*a.open + (n.openUntil > s.t ? .35 : 0) : -.7,
      canSend ? .05 + .3*a.explore + .001*n.energy : -.7
    ];
    let best = 0, baseline = 0;
    for (let i = 1; i < 4; i++) {
      if (prior[i] < -.5) continue;
      if (prior[i] > prior[baseline]) baseline = i;
      if (prior[i] + p.values[c*4+i]/1000 > prior[best] + p.values[c*4+best]/1000) best = i;
    }
    // Random trials never require issuing a physically impossible mission.
    const trial = roll(s,0,4);
    if (random(s) < .16 && prior[trial] > -.5 && trial !== best) {
      best = trial;
      p.reason = 0;
    } else {
      p.reason = best === baseline ? 3 : p.rounds === 0 && n.home ? 1 : 2;
    }
    p.arm = best;
    p.context = c;
    p.score = 0;
    p.energy = n.energy;
    p.heat = n.heat;
    p.share = n.share;
    p.start = s.t;
    p.next = s.t + roll(s,15,16);
  }
  function learn(s, n) {
    const p = n.policy;
    const reward = bound(p.score * 22/(s.t-p.start) + .009*(n.energy-p.energy) +
      .007*(p.heat-n.heat) + .11*(n.share-p.share), -1, 1);
    const k = 4*p.context + p.arm;
    p.values[k] = Math.round(.7*p.values[k] + 300*reward) || 0;
    p.rounds++;
    p.lastReward = Math.round(1000*reward)/1000 || 0;
    choose(s,n);
  }
  function delivered(n, f, value) {
    // A long voyage often outlives its decision window. Credit the policy
    // that sent it, never the unrelated policy active on the arrival tick.
    const p = n.policy;
    if (p.start <= f.start) p.score += value;
    else p.values[f.trace] += Math.round(.3 * value * (1000 - p.values[f.trace]));
  }

  function spawn(s, home, slot, parent) {
    const base = parent ? families.find(f => f[0] === parent.brand) : families[slot];
    const brand = base[0], traits = {};
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      // Inheritance with small mutations and weak regression toward the family.
      traits[key] = parent
        ? bound(.88 * parent.traits[key] + .12 * base[2+k] + .26 * (random(s) - .5), .05, 1)
        : base[2+k];
    }
    const serial = parent ? ++s.stats.births : 0;
    const n = {
      id: parent ? brand + '-' + serial : brand, policy: policy(parent),
      name: base[1] + (parent ? '·' + serial : ''), brand, home, slot, traits,
      parentId: parent ? parent.id : '', parentName: parent ? parent.name : '',
      generation: parent ? parent.generation + 1 : 0, born: s.t,
      energy: parent ? 33 : roll(s, 56, 33),
      heat: parent ? 16 : roll(s, 15, 52),
      share: parent ? 0 : 100 / families.length,
      progress: parent ? 9 * traits.efficiency : roll(s, 2, 83),
      level: parent ? 1 + Math.min(4, Math.floor(parent.level / 3)) : 1,
      mode: '训练', cooling: false, charging: false, publishingUntil: 0,
      bonus: 0, openUntil: 0, linkedUntil: 0, expeditionUntil: 0,
      lifespan: parent ? roll(s, 350, 291) : 0, wear: 0
    };
    s.nodes.push(n);
    if (parent) choose(s,n);
    return n;
  }
  function create(seed) {
    if (!Number.isSafeInteger(seed) || seed < 1) throw new RangeError('种子须为正整数');
    const s = {
      version: 2, seed, rng: ((seed >>> 0) ^ Math.floor(seed / 4294967296) ^ 0x9e3779b9) >>> 0 || 1,
      t: 0, nodes: [], flights: [], events: [], eventId: 0, flightId: 0,
      systems: names.map((name, id) => ({ id, name, power: 76, flux: 1, weatherAt: 0 })),
      stats: { births: 0, retired: 0, transfers: 0, launches: 0, releases: 0, overheats: 0 },
      cooldowns: { pulse: 0, open: 0, seed: 0 },
      nextShare: 0, nextSeed: 0, nextHeatNote: 0
    };
    for (let i = 0; i < families.length; i++) spawn(s, 0, i, null);
    s.nodes[roll(s, 0, families.length)].progress = 93;
    s.nextShare = roll(s, 1, 3);
    s.nextSeed = roll(s, 6, 9);
    for (const n of s.nodes) choose(s,n);
    return s;
  }

  // A departing ship reserves its own orbit until arrival.
  function destination(s, node) {
    let best = null, top = -Infinity;
    for (let home = 1; home <= 3; home++) {
      if (home === node.home) continue;
      let occupied = 0, count = 0, relatives = 0;
      for (const n of s.nodes) if (n.home === home) {
        occupied |= 1 << n.slot;
        count++;
        if (n.brand === node.brand) relatives++;
      }
      for (const f of s.flights) if (f.home === home && f.kind === 'seed') {
        occupied |= 1 << f.slot;
        count++;
      }
      if (count >= seats) continue;
      const sys = s.systems[home];
      const score = sys.power + sys.flux * 15 - 13 * count - 27 * relatives;
      if (score > top) {
        let slot = 0;
        while (occupied & (1 << slot)) slot++;
        best = { home, slot };
        top = score;
      }
    }
    return best;
  }
  function launch(s, n, dest) {
    const { home, slot } = dest;
    const start = s.t, end = start + roll(s, 27, 13);
    n.energy -= 32;
    n.heat = bound(n.heat + 9);
    n.expeditionUntil = end + 31;
    s.stats.launches++;
    s.flights.push({ id: ++s.flightId, from: n.id, to: '', kind: 'seed', home, slot, start, end,
      trace: 4*n.policy.context + n.policy.arm });
    note(s, 'seed', n.id, '', home, n.name + ' 向' + names[home] + '发射种子，预计 ' + (end-start) + ' 秒后抵达');
  }
  function explore(s) {
    s.nextSeed = s.t + roll(s, 15, 19);
    if (s.stats.launches - s.stats.retired >= seats * 3) return;
    let best, dest, top = -1;
    for (const n of s.nodes) {
      if (n.energy < 33 || n.cooling || n.heat > 76 || n.expeditionUntil > s.t ||
          (n.home && (n.wear + 45 >= n.lifespan || s.t - n.born < 42))) continue;
      // Close relatives compete for the same users. A rare lineage can fund
      // a viable expedition even when a large incumbent has more energy.
      let siblings = 0;
      for (const other of s.nodes) if (other.home && other.brand === n.brand) siblings++;
      const score = random(s) * (.4 + n.traits.explore) * (n.policy.arm === 3 ? 2.25 : 1) *
        Math.sqrt(n.energy + n.share * 3) / (1 + .68 * siblings);
      if (score <= top) continue;
      const d = destination(s, n);
      if (d) { best = n; dest = d; top = score; }
    }
    if (best) launch(s, best, dest);
    else s.nextSeed = s.t + 5;
  }
  function recipient(s, n) {
    let best, top = -Infinity;
    for (const other of s.nodes) {
      if (other.home !== n.home || other === n || other.linkedUntil > s.t || other.wear >= other.lifespan && other.home) continue;
      const score = (100 - other.energy) + (100 - other.progress) * .15 + (n.brand === other.brand ? 0 : 8);
      if (score > top) { best = other; top = score; }
    }
    return best;
  }
  function transmit(s, n, peer, manual) {
    const start = s.t, end = start + roll(s, 4, 5);
    n.energy -= 12;
    n.heat = bound(n.heat + 4);
    n.linkedUntil = end + 7;
    peer.linkedUntil = end;
    s.flights.push({ id: ++s.flightId, from: n.id, to: peer.id, home: n.home, trace: 4*n.policy.context + n.policy.arm,
      start, end, kind: 'share', gain: Math.round(6 + 7*n.traits.open + (manual ? 5 : 0)) });
    if (manual) n.openUntil = start + 45;
    if (manual || s.stats.transfers === 0)
      note(s, manual ? 'open' : 'share', n.id, peer.id, n.home, n.name + ' 向 ' + peer.name + ' 开放模型权重');
  }
  function cooperate(s) {
    s.nextShare = s.t + roll(s, 6, 6);
    let best, peer, top = -1;
    for (const n of s.nodes) {
      if (n.energy < 25 || n.cooling || n.linkedUntil > s.t || n.home && n.wear >= n.lifespan) continue;
      const score = (n.traits.open + (n.openUntil > s.t ? 1.4 : 0)) * random(s) * n.energy *
        (n.policy.arm === 2 ? 2.4 : 1);
      if (score <= top) continue;
      const other = recipient(s, n);
      if (other) { best = n; peer = other; top = score; }
    }
    if (best) transmit(s, best, peer, false);
  }
  function arrivals(s) {
    for (let i = s.flights.length - 1; i >= 0; --i) {
      const f = s.flights[i];
      if (s.t < f.end) continue;
      const n = find(s, f.from);
      if (f.kind === 'seed') {
        delivered(n,f,.74);
        const child = spawn(s, f.home, f.slot, n);
        n.bonus += .4;
        note(s, 'birth', n.id, child.id, f.home, n.name + ' 在' + names[f.home] + '孕育了第 ' + child.generation + ' 代分支 ' + child.name);
      } else {
        delivered(n,f,.39);
        const peer = find(s, f.to);
        const gain = Math.min(f.gain, 100 - peer.progress);
        peer.progress += gain;
        peer.energy = bound(peer.energy + 8);
        n.bonus += .54;
        s.stats.transfers++;
        note(s, 'share', n.id, peer.id, f.home, peer.name + ' 收到 ' + n.name + ' 的权重，' +
          (peer.progress >= 100 ? '训练完成' : '训练进度 +' + gain + '%'));
      }
      s.flights.splice(i, 1);
    }
  }

  function reportRelease(s, n) {
    // Only credit a delivered transfer when it contributed to this version.
    let helper = null;
    for (let i = s.events.length - 1; i >= 0; --i) {
      const e = s.events[i];
      if (s.t - e.t > 12 || (e.kind === 'release' && e.from === n.id)) break;
      if (e.kind === 'share' && e.to === n.id && e.text.includes('收到')) {
        helper = find(s, e.from);
        break;
      }
    }
    const version = n.name + ' 发布第 ' + n.level + ' 版';
    const text = helper ? helper.name + ' 的权重助力 ' + version :
      version + (n.heat >= 89 ? '，热量超限' : n.energy < 5 ? '，储能见底' : '，吸引新用户');
    note(s, 'release', n.id, '', n.home, text);
  }

  // Compute is limited by shared reserves. Demand spikes reduce all grants in
  // the same proportion. Attention is a global market, normalized every tick.
  function step(s, demand, grant) {
    s.t++;
    arrivals(s);
    demand.fill(0);
    for (const n of s.nodes) {
      const need = Math.min(100 - n.energy, 1.6 + (100 - n.energy) * .018 + n.share * .033);
      demand[n.home] += need;
    }
    for (const sys of s.systems) {
      const h = sys.id;
      if (sys.weatherAt <= s.t) {
        sys.flux = .54 + random(s) * .94;
        sys.weatherAt = s.t + roll(s, 16, 36);
      }
      const supply = stars[h] * sys.flux;
      const draw = Math.min(demand[h], supply * .57 + sys.power * .19);
      grant[h] = demand[h] ? draw / demand[h] : 0;
      sys.power = bound(sys.power + (supply - draw) / 5);
    }
    let audience = 0;
    for (let i = s.nodes.length - 1; i >= 0; --i) {
      const n = s.nodes[i], a = n.traits, h = n.home;
      if (h) {
        n.wear += 1 + n.heat * .0018 + (n.energy < 12 ? .8 : 0) - a.efficiency * .21 - Math.min(.18, n.share * .025);
        if (n.wear >= n.lifespan && !s.flights.some(f => f.from === n.id || f.to === n.id)) {
          const sys = s.systems[h];
          const recovered = Math.min(100 - sys.power, 4 + n.energy / 5);
          sys.power += recovered;
          s.stats.retired++;
          note(s, 'retire', n.id, '', h, n.name + ' 退役，' + names[h] + '收回轨位' + (recovered >= 1 ? '和 ' + Math.floor(recovered) + ' 点算力' : ''));
          s.nodes.splice(i, 1);
          continue;
        }
      }
      const need = Math.min(100 - n.energy, 1.6 + (100 - n.energy) * .018 + n.share * .033);
      n.energy = bound(n.energy + grant[h] * need);
      if (n.cooling && n.heat < 36) n.cooling = false;
      if (n.charging && n.energy >= 35) n.charging = false;
      if (n.energy < 4 && !n.charging) {
        n.policy.score -= .68;
        n.charging = true;
      }
      const service = .105 + Math.min(1.7, .068 * n.share) * (1.24 - .63*a.efficiency);
      const idle = n.cooling || n.charging || n.publishingUntil > s.t;
      if (idle) {
        n.energy = bound(n.energy - service * .3);
        n.heat = bound(n.heat - (n.cooling ? 2.3 + a.efficiency : .46 + .6*a.efficiency));
        n.mode = n.cooling ? '冷却' : n.charging ? '蓄能' : '发布';
      } else {
        const load = (.65 + .67 * a.speed) * loadFactors[n.policy.arm];
        n.energy = bound(n.energy - load * (1.72 - .71*a.efficiency) - service);
        n.heat = bound(n.heat + load * 1.15 + service * .75 - .86 - .84 * a.efficiency + (h === 2 ? .18 : h === 3 ? -.2 : 0));
        const work = Math.min(100-n.progress,load * (.61 + .29*a.efficiency) * (1 - n.heat * .0024));
        n.progress += work;
        n.policy.score += .021*work;
        n.mode = n.openUntil > s.t ? '开源' : '训练';
        if (n.progress >= 100) {
          n.progress = 0;
          n.level++;
          n.publishingUntil = s.t + 6;
          n.bonus += 2.6;
          n.policy.score += .47;
          n.energy = bound(n.energy - 6);
          n.heat = bound(n.heat + 12);
          n.mode = '发布';
          s.stats.releases++;
          reportRelease(s, n);
        }
        if (n.heat >= 89) {
          n.cooling = true;
          n.policy.score -= 1.32;
          n.mode = '冷却';
          s.stats.overheats++;
          if (s.t >= s.nextHeatNote) {
            note(s, 'heat', n.id, '', h, n.name + ' 温度过高，暂停训练散热');
            s.nextHeatNote = s.t + 14;
          }
        }
      }
      n.bonus *= .97;
      const appeal = (.42 + .43*a.speed + .27*a.open + .28*n.level/(n.level+4) + n.bonus) *
        (n.cooling ? .28 : n.charging ? .52 : 1) * (.82 + n.energy * .003);
      n.share = n.share * .91 + appeal * (9 / s.nodes.length);
      audience += n.share;
    }
    for (const n of s.nodes) n.share *= 100 / audience;
    for (const n of s.nodes) if (s.t >= n.policy.next) learn(s,n);
    if (s.t >= s.nextShare) cooperate(s);
    if (s.t >= s.nextSeed) explore(s);
  }
  function advance(s, count) {
    if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(s.t + count)) throw new RangeError('步数须为非负整数');
    const demand = [0,0,0,0], grant = [0,0,0,0];
    for (let k = 0; k < count; k++) step(s, demand, grant);
    return s;
  }

  const deny = message => ({ ok: false, message });
  const accept = message => ({ ok: true, message });
  function canAct(s, type, id) {
    const n = find(s, id);
    if (!n || n.home && n.wear >= n.lifespan) return deny('请选择活跃节点');
    if (type !== 'pulse' && type !== 'open' && type !== 'seed') return deny('未知干预');
    if (s.cooldowns[type] > s.t) return deny('还需冷却 ' + (s.cooldowns[type] - s.t) + ' 秒');
    if (type === 'pulse') {
      if (n.energy > 99) return deny('储能已满');
      if (s.systems[n.home].power < 1) return deny('恒星储备不足');
      return accept('从恒星调入最多 35 点能量');
    }
    if (n.cooling) return deny('节点正在散热');
    if (type === 'open') {
      if (n.energy < 12) return deny('至少需要 12 点能量');
      if (n.linkedUntil > s.t) return deny('正在传输，请等 ' + (n.linkedUntil - s.t) + ' 秒');
      if (!recipient(s, n)) return deny('本星系暂无空闲伙伴');
      return accept('消耗 12 点能量，向伙伴开放权重');
    }
    if (n.energy < 32) return deny('至少需要 32 点能量');
    if (n.expeditionUntil > s.t) return deny('发射准备还需 ' + (n.expeditionUntil - s.t) + ' 秒');
    const dest = destination(s, n);
    if (!dest) return deny('其他星系暂无空轨');
    return accept('消耗 32 点能量，向' + names[dest.home] + '开拓');
  }
  function act(s, type, id) {
    const result = canAct(s, type, id);
    if (!result.ok) return result;
    const n = find(s, id);
    if (type === 'pulse') {
      const sys = s.systems[n.home];
      const gain = Math.floor(Math.min(35, 100 - n.energy, sys.power * 5));
      n.energy += gain;
      sys.power -= gain / 5;
      s.cooldowns.pulse = s.t + 14;
      note(s, type, id, '', n.home, sys.name + ' 为 ' + n.name + ' 补给 ' + gain + ' 点能量');
    } else if (type === 'open') {
      transmit(s, n, recipient(s, n), true);
      s.cooldowns.open = s.t + 24;
    } else {
      launch(s, n, destination(s, n));
      s.cooldowns.seed = s.t + 35;
    }
    return accept(s.events[s.events.length - 1].text);
  }

  const int = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
  const scalar = (v, min = 0, max = 100) => Number.isFinite(v) && v >= min && v <= max;
  const label = v => typeof v === 'string' && v.length <= 128 && /^[a-zA-Z0-9 +%·，\u4e00-\u9fff]+$/.test(v);
  const clocks = (obj, fields) => fields.every(k => int(obj[k]));
  const shape = (obj, fields) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === fields.length && fields.every(k => Object.prototype.hasOwnProperty.call(obj, k));
  const stateFields = 'version seed rng t nodes flights events eventId flightId systems stats cooldowns nextShare nextSeed nextHeatNote'.split(' ');
  const nodeFields = 'id name brand home slot traits parentId parentName generation born energy heat share progress level mode cooling charging publishingUntil bonus openUntil linkedUntil expeditionUntil lifespan wear policy'.split(' ');
  const policyFields = 'values arm context reason rounds lastReward start next energy heat share score'.split(' ');
  const statFields = 'births retired transfers launches releases overheats'.split(' ');
  const actions = ['pulse','open','seed'];
  const flightFields = ['id','from','to','home','start','end','kind','trace'];
  const known = (id, births) => typeof id === 'string' &&
    /^(gpt|claude|gemini|ds|doubao|kimi|minimax|grok|qwen|glm|llama|mistral|apple)(-[1-9]\d{0,15})?$/.test(id) &&
    (!id.includes('-') || int(Number(id.split('-')[1]), 1, births));
  function display(id) {
    const [brand, serial] = id.split('-');
    return families.find(f => f[0] === brand)[1] + (serial ? '·' + serial : '');
  }
  function validPolicy(s,n) {
    const p = n.policy;
    if (!shape(p,policyFields) || !Array.isArray(p.values) || p.values.length !== 12 ||
        !int(p.arm,0,3) || !int(p.context,0,2) || !int(p.reason,0,3) ||
        !int(p.start,n.born,s.t) || !int(p.next,s.t+1,p.start+30) || p.next-p.start < 15 ||
        !int(p.rounds,Math.ceil((p.start-n.born)/30),Math.floor((p.start-n.born)/15)) ||
        !scalar(p.lastReward,-1,1) || (p.rounds === 0 && p.lastReward !== 0) ||
        !scalar(p.energy) || !scalar(p.heat) || !scalar(p.share) || !scalar(p.score,-8,8)) return false;
    for (let i=0; i<12; i++) if (!int(p.values[i],-1000,1000)) return false;
    return true;
  }
  function validate(s) {
    try {
      if (!shape(s, stateFields) || s.version !== 2 || !int(s.seed, 1) || !int(s.rng, 1, 0xffffffff) ||
          !clocks(s, ['t','eventId','flightId','nextShare','nextSeed','nextHeatNote']) ||
          !int(s.t,0,Math.floor(Number.MAX_SAFE_INTEGER/128)) || s.eventId > 128*(s.t+1) ||
          !int(s.nextShare,s.t,s.t+11) || !int(s.nextSeed,s.t,s.t+33) || s.nextHeatNote > s.t+14 ||
          !shape(s.cooldowns, actions) || !clocks(s.cooldowns, actions) ||
          s.cooldowns.pulse > s.t+14 || s.cooldowns.open > s.t+24 || s.cooldowns.seed > s.t+35 ||
          !shape(s.stats,statFields) || !clocks(s.stats, statFields) ||
          statFields.some(k => s.stats[k] > limit * (s.t+1)) ||
          !Array.isArray(s.nodes) || !int(s.nodes.length, families.length, limit) ||
          !Array.isArray(s.systems) || s.systems.length !== 4 ||
          !Array.isArray(s.flights) || s.flights.length > limit + 21 ||
          !Array.isArray(s.events) || s.events.length > 64 ||
          s.stats.births - s.stats.retired !== s.nodes.length - families.length) return false;
      for (let h = 0; h < names.length; h++) {
        const sys = s.systems[h];
        if (!shape(sys,['id','name','power','flux','weatherAt']) || sys.id !== h || sys.name !== names[h] ||
            !scalar(sys.power) || !scalar(sys.flux,.54,1.48) || !int(sys.weatherAt,s.t,s.t+51)) return false;
      }
      const ids = new Set(), slots = new Set();
      let total = 0, lastBirth = 0;
      for (let i = 0; i < s.nodes.length; i++) {
        const n = s.nodes[i], slot = n.home + '/' + n.slot;
        if (!shape(n,nodeFields) || !known(n.id,s.stats.births) || ids.has(n.id) ||
            !int(n.home, 0, 3) || !int(n.slot, 0, n.home ? seats-1 : families.length-1) ||
            slots.has(slot) || !int(n.generation,0,s.stats.births) || !int(n.born,0,s.t) || !int(n.level,1,s.t-n.born+5) ||
            n.name !== display(n.id) || !shape(n.traits,keys) || !validPolicy(s,n) ||
            !['训练','冷却','发布','蓄能','开源'].includes(n.mode) ||
            !['energy','heat','share','progress'].every(k => scalar(n[k])) ||
            !keys.every(k => scalar(n.traits[k],.05,1)) || !scalar(n.bonus) ||
            !clocks(n,['publishingUntil','openUntil','linkedUntil','expeditionUntil','lifespan']) ||
            n.publishingUntil > s.t+6 || n.openUntil > s.t+45 || n.linkedUntil > s.t+15 || n.expeditionUntil > s.t+70 ||
            !scalar(n.wear,0,800) || typeof n.cooling !== 'boolean' || typeof n.charging !== 'boolean') return false;
        if (i < families.length) {
          if (n.home || n.slot !== i || n.brand !== families[i][0] || n.id !== n.brand ||
              n.generation || n.born || n.parentId !== '' || n.parentName !== '' || n.lifespan || n.wear ||
              keys.some((k,j) => n.traits[k] !== families[i][j+2])) return false;
        } else {
          const serial = Number(n.id.split('-')[1]);
          if (!n.home || n.generation < 1 || !known(n.parentId,serial-1) || n.parentName !== display(n.parentId) ||
              (n.generation === 1) !== (n.parentId === n.brand) || n.born < 27*n.generation ||
              n.parentId.split('-')[0] !== n.brand || n.id.split('-')[0] !== n.brand ||
              !int(serial,lastBirth+1,s.stats.births) || !int(n.lifespan,350,640)) return false;
          const parent = find(s,n.parentId);
          if (parent && (parent.generation + 1 !== n.generation || parent.born >= n.born || parent.home === n.home)) return false;
          lastBirth = serial;
        }
        total += n.share;
        ids.add(n.id); slots.add(slot);
      }
      if (Math.abs(total - 100) > 1e-6) return false;
      let ships = 0, prior = 0;
      for (const f of s.flights) {
        const n = find(s, f.from);
        if (!n || !int(f.id, prior + 1, s.flightId) || !int(f.trace,0,11) || !int(f.home,0,3) || !int(f.start,n.born,s.t) ||
            !int(f.end,s.t + 1,f.start + 39)) return false;
        prior = f.id;
        if (f.kind === 'seed') {
          const slot = f.home + '/' + f.slot;
          if (!shape(f,[...flightFields,'slot']) || f.end - f.start < 27 || n.expeditionUntil !== f.end+31 ||
              !f.home || f.home === n.home || f.to !== '' || !int(f.slot,0,seats-1) || slots.has(slot)) return false;
          slots.add(slot); ships++;
        } else if (!shape(f,[...flightFields,'gain']) || f.kind !== 'share' || !ids.has(f.to) ||
                   f.from === f.to || f.home !== n.home || !int(f.end-f.start,4,8) || n.linkedUntil !== f.end+7 ||
                   find(s,f.to).linkedUntil !== f.end || find(s,f.to).home !== f.home || !int(f.gain,6,18)) return false;
      }
      if (ships !== s.stats.launches - s.stats.births || s.flightId !== s.stats.launches + s.stats.transfers + s.flights.length - ships) return false;
      if (s.events.length !== Math.min(s.eventId,64)) return false;
      prior = s.eventId - s.events.length;
      let time = 0;
      for (const e of s.events) {
        if (!shape(e,['id','t','kind','from','to','home','text']) || e.id !== prior+1 || !int(e.t,time,s.t) || !int(e.home,0,3) ||
            !['share','seed','birth','retire','release','heat','pulse','open'].includes(e.kind) ||
            !known(e.from,s.stats.births) || e.to !== '' && !known(e.to,s.stats.births) || !label(e.text)) return false;
        prior = e.id; time = e.t;
      }
      return prior === s.eventId;
    } catch (_) { return false; }
  }
  const api = Object.freeze({ create, advance, canAct, act, validate, insight });
  root.Ecology = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
