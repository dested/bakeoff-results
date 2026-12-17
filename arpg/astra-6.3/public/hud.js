import {
  relic,
  vigils,
  tollNames,
  blessings,
  kits,
  classes,
  tints,
  beasts,
  colors,
  grades,
  stats,
  slots,
  zones,
  zone,
  need,
  clamp,
  road,
  dist,
  leaders,
} from './shared.js'
import { icon } from './icons.js'
import { sound, regionSound } from './sound.js'
const $ = (id) => document.getElementById(id)
const html = (id, s) => {
  if ($(id)._html !== s) {
    $(id).innerHTML = s
    $(id)._html = s
  }
}
const row = (a, b) => '<div class="row">' + a + b + '</div>'
const label = (s) => '<div class="label">' + s + '</div>'
const track = (v) => '<div class="track"><div style="width:' + clamp(100 * v, 0, 100) + '%"></div></div>'
const chip = (act, name, id = '', disabled = false) =>
  '<button class="chip" data-act="' +
  act +
  '" data-id="' +
  id +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  name +
  '</button>'
const line = (name, txt, button = '', ico = '') =>
  '<div class="line">' +
  ico +
  '<div><strong>' +
  name +
  '</strong><small>' +
  txt +
  '</small></div>' +
  button +
  '</div>'
const icons = ['blade', 'mantle', 'crown', 'band', 'boots']
const title = (i) => i.name + (i.up ? ' +' + i.up : '')
const attrs = (i) =>
  Object.keys(i.a)
    .map((k) => '+' + i.a[k] + ' ' + stats[k])
    .join('  ·  ') + (i.r === 4 ? '<br><span class="coinText">' + relic[i.s] + '</span>' : '')
const itemName = (i) => '<span style="color:' + colors[i.r] + '">' + title(i) + '</span>'
const panels = {
  i: ['bag', 'Pack & forge'],
  k: ['book', 'Skills'],
  p: ['party', 'Company'],
  j: ['bell', 'Bell journal'],
  h: ['help', 'Field guide'],
  t: ['gold', 'Trade'],
  look: ['crown', 'Inspect hero'],
  shop: ['gold', 'Dusk market'],
}
const extras = [
  ['Dodge', 0, 2.6, 0, 'Move quickly and evade damage for a moment.', 'dash'],
  ['Flask', 0, 15, 0, 'Restore 57% of your health. Refills over time.', 'flask'],
]
export function toast(text, color = '#ffe4ae') {
  const el = document.createElement('div')
  el.className = 'toast'
  el.textContent = text
  el.style.color = color
  $('toasts').append(el)
  if ($('toasts').children.length > 3) $('toasts').firstElementChild.remove()
  setTimeout(() => el.remove(), 2600)
}
export function addLine(name, text, party = false) {
  const el = document.createElement('div'),
    who = document.createElement('span')
  who.textContent = name ? name + '  ' : ''
  if (party) who.style.color = '#71efc8'
  el.append(who, document.createTextNode(text))
  $('lines').append(el)
  if ($('lines').children.length > 6) $('lines').firstElementChild.remove()
  setTimeout(() => {
    if ($('say').hidden) el.remove()
  }, 18000)
}
function drawMap(s, p) {
  const ctx = $('radar').getContext('2d')
  ctx.clearRect(0, 0, 342, 342)
  ctx.save()
  ctx.translate(171, 171)
  ctx.rotate(-0.176)
  const x = (q) => (q - p.x) * 6.73,
    y = (q) => (q - p.y) * 6.73
  const disk = (a, b, r, c) => {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x(a), y(b), r, 0, 7)
    ctx.fill()
  }
  ctx.lineCap = 'round'
  ctx.fillStyle = '#e0b66d1a'
  ctx.fillRect(x(-8), y(-12), 18 * 6.73, 24 * 6.73)
  for (let v of [-1, 1]) {
    ctx.strokeStyle = '#b29661'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(x(10), y(road(10) + 2.5 * v))
    ctx.lineTo(x(10), y(22 * v))
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(x(0), y(0))
  for (let a = 0; a <= 113; a++) ctx.lineTo(x(a), y(road(a)))
  ctx.strokeStyle = '#bfa4794a'
  ctx.lineWidth = 22
  ctx.stroke()
  ctx.strokeStyle = '#c0aa8077'
  ctx.lineWidth = 2
  ctx.stroke()
  for (let [i, [u, v]] of vigils.entries()) {
    let [sec, wave] = s.trials[i]
    disk(u, v, 9, wave ? '#83ffff' : sec ? '#746270' : '#ffe991')
    disk(u, v, 4, '#111528')
  }
  for (const m of s.monsters) disk(m.x, m.y, m.b ? 8 : 4, m.b ? '#ffb340' : '#f96361')
  for (const a of s.drops) disk(a.x, a.y, 4.2, colors[a.item.r])
  for (const a of s.people)
    if (a.id !== p.id) disk(a.x, a.y, 5, a.party && a.party === p.party ? '#75fdb1' : '#80e3ff')
  ctx.rotate(-p.f)
  ctx.fillStyle = '#ffefb6'
  ctx.beginPath()
  ctx.moveTo(0, 16)
  ctx.lineTo(10, -10)
  ctx.lineTo(0, -7)
  ctx.lineTo(-10, -10)
  ctx.fill()
  ctx.restore()
}
export function hud(g, send, cast) {
  let view,
    panel = '',
    selected = '',
    trade = null,
    invitation = null,
    skills = [],
    previous = -1,
    invitedAt = 0,
    lastParty = '',
    lastTown = false
  const keyItems = () => [...g.d.bag, ...g.d.eq.filter(Boolean)]
  const get = (id) => keyItems().find((a) => a.id === id)
  function item(i, index = -1) {
    if (!i) return '<div class="blank">' + (index >= 0 ? icon(icons[index]) : '') + '</div>'
    return (
      '<button data-item="' +
      i.id +
      '" class="item ' +
      (selected === i.id ? 'pick' : '') +
      '" style="color:' +
      colors[i.r] +
      '">' +
      icon(i.s ? icons[i.s] : skills[0][5]) +
      '<b>' +
      (i.up ? '+' + i.up : '') +
      '</b></button>'
    )
  }
  function bag(d) {
    return '<div class="grid">' + Array.from({ length: 24 }, (_, i) => item(d.bag[i])).join('') + '</div>'
  }
  function display() {
    const { d, s, p } = g
    $('panel').hidden = !panel
    if (!panel || !s) return
    let v =
      '<header><h2>' + panels[panel][1] + '</h2><button class="close" data-act="close">×</button></header>'
    const town = p.x < 10
    const money = '<span class="coinText">◈ ' + d.gold + ' gold</span>'
    if (panel === 'i') {
      v += row(label('Equipped'), money) + '<div class="grid worn">' + d.eq.map(item).join('') + '</div>'
      v += row(
        '<small>' + s.power + ' power  ·  ' + p.max + ' life  ·  ' + s.a[2] + ' armor</small>',
        '<small>' + s.a[3] + '% crit  ·  ' + s.a[4] + '% haste</small>'
      )
      v +=
        '<p></p>' +
        row(
          label('Pack'),
          (town && d.bag.some((i) => i.r < 2 && !i.up) ? chip('sellWorn', 'Sell white + green') : '') +
            '<small>' +
            d.bag.length +
            ' / 24</small>'
        ) +
        bag(d)
      const q = get(selected)
      if (q) {
        const worn = d.eq[q.s],
          equipped = q === worn
        v +=
          '<div class="detail">' +
          row(itemName(q), '<small>' + grades[q.r] + ' ' + slots[q.s] + '</small>') +
          '<div class="info">' +
          attrs(q) +
          '</div>'
        if (!equipped && worn)
          v += '<div class="info">Wearing ' + itemName(worn) + '<br>' + attrs(worn) + '</div>'
        v +=
          '<div class="row">' +
          (equipped
            ? chip('strip', 'Unequip', q.id)
            : chip('equip', 'Equip', q.id) +
              (town && q.up < 5 ? chip('forge', 'Forge · ' + q.value * (q.up + 1) + 'g', q.id) : '') +
              chip(
                'sell',
                town ? 'Sell · ' + q.value + 'g' : 'Salvage · ' + Math.ceil(q.value * 0.35) + 'g',
                q.id
              )) +
          '</div></div>'
      } else
        v +=
          '<p>Select an item to compare or equip it. ' +
          (town
            ? 'Forge packed gear to raise all its stats, up to five times.'
            : 'Return to town for full sale prices and forging.') +
          '</p>'
      if (town) v += '<p></p>' + chip('shop', 'Visit Dusk market  ›')
    } else if (panel === 'shop') {
      v +=
        row(label('The quartermaster'), money) +
        '<p>“When the last bell cracked, we packed our worldly goods and followed the lanterns. The best steel came with us.”</p>'
      v +=
        '<p>Commission a rare piece at your level. Each has three rolled stats. ' +
        (town ? '' : 'Return to town to place an order.') +
        '</p>'
      for (let i = 0; i < 5; i++) {
        v += line(
          slots[i],
          'Rare  ·  Lv ' + d.l,
          chip('buy', 'Order  ·  ' + (40 + d.l * 6) + 'g', i, !town || d.gold < 40 + d.l * 6),
          icon(i ? icons[i] : skills[0][5])
        )
      }
      v += chip('pack', 'View pack  ›')
    } else if (panel === 'k') {
      v += row(label(classes[d.c] + ' · Lv ' + d.l), '<span class="coinText">' + d.points + ' points</span>')
      v +=
        '<p>Earn a point each level. Each rank adds 19% damage and cuts special cooldowns by 3.3%. Support ranks improve healing or duration.</p>'
      for (let i = 0; i < 5; i++) {
        const [name, cost, cd, , info, ic] = skills[i]
        v += line(
          name + '  ·  ' + d.ranks[i] + '/5',
          info + '<br>' + cost + ' focus  ·  ' + cd + 's base',
          chip('rank', '+', i, !d.points || d.ranks[i] === 5),
          icon(ic)
        )
      }
      if (town && d.ranks.some((v) => v)) v += chip('respec', 'Reset ranks · 45g', '', d.gold < 45)
      v +=
        '<h3>Bell blessings</h3><p>Each awakened bell offers a choice. Change blessings freely in town.</p>'
      for (let i = 0; i < 3; i++) {
        v += label(zones[i + 1])
        if (!(d.marks & (1 << i))) v += '<p>Defeat the ' + beasts[leaders[i]][0] + '.</p>'
        else
          for (let j = 0; j < 2; j++) {
            const [name, txt] = blessings[i][j],
              chosen = d.seals[i] === j
            v += line(name, txt, chosen ? '◆' : chip('seal', 'Choose', i * 2 + j))
          }
      }
    } else if (panel === 'j') {
      v +=
        label('The last bells of dusk') +
        '<p>Veyr swallowed the sun. Hunt the three crowned keepers along the eastern road to wake their bells. When you are ready, go beyond the abbey and bring back daylight.</p>'
      for (const [i, k] of leaders.entries()) {
        const won = d.hunts[d.depth] & (1 << i)
        v += line(
          (won ? '◆ ' : '◇ ') + zones[i + 1],
          beasts[k][0] + '  ·  Lv ' + [2, 5, 8, 10][i],
          i === 3 ? '' : chip('travel', 'Travel', i + 1, !town || !(d.marks & (1 << i)))
        )
      }
      v +=
        '<p>Travel from town to any awakened bell. Press T to channel your return. Keepers also roam north and south of the road.</p>'
      v +=
        label('Toll ' + d.depth + ' · ' + tollNames[d.depth]) +
        '<p>Clear all four hunts to unlock a harder toll. Choose your own risk from town. Companions can play on different tolls.</p>'
      v +=
        '<div class="row">' +
        tollNames.map((n, i) => (i <= d.best ? chip('depth', i, i, d.depth === i || !town) : '')).join('') +
        '</div>'
      v +=
        '<p>Deal ' +
        Math.round(100 * 0.69 ** d.depth) +
        '% damage · Take ' +
        (100 + d.depth * 29) +
        '%<br>+' +
        d.depth * 3 +
        ' gear levels · +' +
        d.depth * 25 +
        '% XP</p>'
      v +=
        label('Lantern vigils') +
        '<p>Look for gold rings on the map, north and south of each road. Press F by a lantern and defeat three waves in 47 seconds. Stay inside the circle to claim your prize. Each abbey vigil gives a relic on first completion.</p>'
      for (let i = 0; i < 6; i += 2)
        v += line(
          zones[1 + i / 2],
          (d.vigils & (1 << i) ? '◆ ' : '◇ ') +
            vigils[i][2] +
            '  ·  ' +
            (d.vigils & (1 << (i + 1)) ? '◆ ' : '◇ ') +
            vigils[i + 1][2]
        )
      v +=
        label('Chronicle') +
        '<p>' +
        d.kills +
        ' slain  ·  ' +
        d.deaths +
        ' falls  ·  ' +
        d.boss +
        ' suns freed</p>'
    } else if (panel === 'p') {
      v += row(label(s.people.length + ' online'), p.party ? chip('leave', 'Leave company') : '')
      v +=
        '<p>Share kills and gain 25% extra experience together. Select a name to inspect gear. Trade in town. Use /p in chat for company messages.</p>'
      for (const a of [...s.people].sort((a, b) => dist(p, a) - dist(p, b))) {
        let member = p.party && a.party === p.party
        v += line(
          (member ? '◆ ' : '') +
            '<button class="inspect" data-act="inspect" data-id="' +
            a.id +
            '">' +
            a.name +
            '</button>',
          'Lv ' + a.l + ' ' + classes[a.c] + ' · ' + zones[zone(a.x)],
          p.id === a.id
            ? '<small>You</small>'
            : (a.party ? '' : chip('invite', 'Invite', a.id)) +
                chip('trade', 'Trade', a.id, !town || a.x >= 10)
        )
      }
    } else if (panel === 'look' && view) {
      const a = view,
        b = s.people.find((u) => u.id === a.id)
      v += row('<h2>' + a.name + '</h2>', label('Lv ' + a.l + ' ' + classes[a.c]))
      v +=
        '<p>' +
        a.power +
        ' power  ·  ' +
        a.max +
        ' life  ·  ' +
        a.kills +
        ' slain  ·  ' +
        a.boss +
        ' suns freed</p>'
      v += label('Toll ' + a.depth + '  ·  ' + tollNames[a.depth])
      for (let i = 0; i < 5; i++) {
        const q = a.eq[i]
        v += line(
          q ? itemName(q) : slots[i],
          q ? attrs(q) : 'Empty',
          '',
          icon(i ? icons[i] : kits[a.c][0][5])
        )
      }
      v += row(
        chip('roster', '‹ Company'),
        a.id === p.id || !b
          ? ''
          : (b.party ? '' : chip('invite', 'Invite', a.id)) + chip('trade', 'Trade', a.id, !town || b.x >= 10)
      )
    } else if (panel === 't' && trade) {
      const [a] = trade
      v += row(label('Your pack'), money) + bag(d)
      v +=
        '<div class="row"><input id="gold" type="number" min="0" max="' +
        d.gold +
        '" value="' +
        a.gold +
        '">' +
        chip('offer', 'Offer selection') +
        '</div><p>Choose one packed item and any gold. Changing an offer cancels both confirmations.</p>'
      for (const u of trade)
        v += line(
          (s.people.find((p) => p.id === u.id)?.name || 'Trader') + ' · ' + u.gold + 'g',
          u.item ? itemName(u.item) + '<br>' + attrs(u.item) : 'No gear',
          u.ok ? '✓' : '…'
        )
      v += row(chip('cancel', 'Cancel trade'), chip('agree', a.ok ? 'Confirmed' : 'Confirm trade', '', a.ok))
    } else if (panel === 'h') {
      v +=
        label('Into Honeywood') +
        '<p>Go right through the twin towers. Follow the road to find crowned leaders. Orange circles warn of incoming attacks.</p>'
      for (let [a, b] of [
        ['WASD', 'Move  ·  Click ground to walk'],
        ['Hold left click', 'Attack or pursue a foe'],
        ['Hold E', 'Attack nearest'],
        ['1 – 4', 'Skills at cursor  ·  Right click for 1'],
        ['Space / Q', 'Dodge / Restore health'],
        ['F', 'Pick up  ·  Also automatic nearby'],
        ['T / J', 'Return to town / Travel'],
        ['I / K', 'Equipment / Spend points'],
        ['P / Enter', 'Company & trade / Chat'],
        ['Wheel / H', 'Zoom / Field guide'],
      ])
        v += line(a, b)
      v += chip('switch', 'Return to character selection')
    }
    const scroll = $('panel').scrollTop
    $('panel').innerHTML = v
    $('panel').scrollTop = scroll
  }
  function open(k) {
    if (trade && k !== 't') {
      send({ op: 'cancel' })
      trade = null
    }
    panel = panel === k ? '' : k
    selected = ''
    display()
    $('tooltip').hidden = true
    $('panel').scrollTop = 0
  }
  function init() {
    skills = [...kits[g.d.c], ...extras]
    const shades = [
      [0, 0, 2, 1, 0],
      [1, 1, 0, 2, 1],
      [2, 2, 3, 1, 2],
    ][g.d.c]
    const orb = (id) => '<div class="orb" id="' + id + '"><b></b><span></span></div>'
    $('bar').innerHTML =
      orb('hp') +
      '<div id="skills">' +
      skills
        .map(
          (sk, i) =>
            '<button class="skill" data-skill="' +
            i +
            '" style="--tone:' +
            [tints[shades[i]] || '#8addff', '#d5e7ff', '#ff877b'][i < 5 ? 0 : i - 4] +
            '">' +
            icon(sk[5]) +
            '<small hidden></small><span>' +
            ['LMB', '1', '2', '3', '4', 'SPACE', 'Q'][i] +
            '</span></button>'
        )
        .join('') +
      '</div>' +
      orb('mp')
    $('actions').innerHTML = ['i', 'k', 'j', 'p', 'h']
      .map(
        (k) =>
          '<button id="btn' +
          k +
          '" class="round" data-panel="' +
          k +
          '">' +
          icon(panels[k][0]) +
          '<span>' +
          k.toUpperCase() +
          '</span></button>'
      )
      .join('')
    $('profile').dataset.panel = 'k'
  }
  $('game').addEventListener('click', (e) => {
    const el = e.target.closest('button,[data-panel]')
    if (!el || !g.p) return
    const { panel: k, item: id, act, skill, id: v } = el.dataset
    if (skill != null) return cast(+skill, true)
    sound('click')
    if (k) return open(k)
    $('tooltip').hidden = true
    if (id) {
      const gold = $('gold')?.value
      selected = id === selected ? '' : id
      display()
      if (gold) $('gold').value = gold
    }
    if (!act) return
    if (act === 'roster') open('p')
    else if (act === 'pack') open('i')
    else if (act === 'shop') open('shop')
    else if (act === 'buy') send({ op: act, i: +v })
    else if (act === 'close' || act === 'cancel') open('')
    else if (act === 'switch') location.reload()
    else if (act === 'seal') send({ op: act, i: Math.floor(+v / 2), choice: +v % 2 })
    else if (act === 'depth') send({ op: act, i: +v })
    else if (act === 'rank' || act === 'travel') {
      send({ op: act, i: +v })
      if (act === 'travel') open('')
    } else if (['equip', 'sell', 'forge'].includes(act)) send({ op: 'gear', id: v, action: act })
    else if (act === 'strip') send({ op: act, id: v })
    else if (act === 'accept' || act === 'decline') {
      if (act === 'accept' && invitation)
        send({ op: act, id: invitation.invite, bartering: invitation.bartering })
      $('invitation').hidden = true
    } else if (act === 'agree') send({ op: act, rev: trade[0].rev })
    else if (act === 'offer') send({ op: act, item: selected, gold: +$('gold').value })
    else send({ op: act, id: +v })
  })
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest('[data-skill],[data-item],[data-panel]')
    let s = ''
    if (el && g.p) {
      const { panel, item, skill } = el.dataset
      if (panel) s = panels[panel][1] + '  [' + panel.toUpperCase() + ']'
      if (item && get(item)) {
        const i = get(item)
        s = itemName(i) + '  ·  ' + grades[i.r] + ' ' + slots[i.s] + '<br>' + attrs(i)
      }
      if (skill != null) {
        const [name, cost, cd, r, text] = skills[+skill]
        s =
          '<b>' +
          name +
          '</b><br>' +
          text +
          '<br><i>' +
          cost +
          ' focus  ·  ' +
          cd +
          's base' +
          (r ? '  ·  ' + r + ' range' : '') +
          '</i>'
      }
    }
    const tip = $('tooltip')
    tip.hidden = !s
    if (s) {
      tip.innerHTML = s
      tip.style.left = clamp(e.clientX + 12, 5, innerWidth - tip.offsetWidth - 10) + 'px'
      tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 17) + 'px'
    }
  })
  function receive(m) {
    if (m.inspect && !trade) {
      view = m.inspect
      panel = 'look'
      display()
      $('panel').scrollTop = 0
    }
    if (m.msg) toast(m.msg)
    if (m.line) addLine(m.name, m.line, m.party)
    if (m.loot) {
      toast('+  ' + m.loot.name, colors[m.loot.r])
      sound('loot')
    }
    if (m.invite) {
      invitation = m
      invitedAt = performance.now()
      $('invitation').innerHTML =
        m.from +
        (m.bartering ? ' proposes a trade' : ' invites you to a company') +
        '<p></p>' +
        row(chip('decline', 'Decline'), chip('accept', 'Accept'))
      $('invitation').hidden = false
    }
    if ('trade' in m) {
      trade = m.trade
      panel = trade ? 't' : ''
      selected = trade?.[0].item?.id || ''
      display()
    }
    if (m.welcome) {
      init()
      panel = ''
      trade = null
      $('panel').hidden = true
      $('invitation').hidden = true
    }
    if (!m.t || !g.p) return
    const { s, p, d } = g,
      k = zone(p.x)
    if (k !== previous) {
      previous = k
      regionSound(k)
      html('region', zones[k])
    }
    html(
      'profile',
      '<div class="coin" style="color:' +
        tints[d.c] +
        '">' +
        icon(skills[0][5]) +
        '<b>' +
        d.l +
        '</b></div><div><h2>' +
        d.name +
        '</h2><span class="label">' +
        classes[d.c] +
        ' · ' +
        (d.l === 25 ? 'Max' : d.xp + ' / ' + need(d.l) + ' XP') +
        '</span>' +
        track(d.l === 25 ? 1 : d.xp / need(d.l)) +
        '</div>'
    )
    html(
      'company',
      s.people
        .filter((a) => a.party && a.party === p.party && a.id !== p.id)
        .map((a) => '<div><small>' + a.name + '</small>' + track(a.hp / a.max) + '</div>')
        .join('')
    )
    drawMap(s, p)
    let quest = leaders.findIndex((_, i) => !(d.hunts[d.depth] & (1 << i)))
    let task =
      d.kills === 0 && !k
        ? 'Take the eastern gate  ›'
        : quest < 0
          ? d.depth < d.best
            ? 'Choose a higher toll  ·  J'
            : 'Hunt Veyr again'
          : beasts[leaders[quest]][0] + '  ·  ' + zones[quest + 1]
    html(
      'objective',
      '<button data-panel="j"><span class="label">' +
        (quest < 0 ? 'Daylight restored' : '◇  The silent bells') +
        '</span>' +
        task +
        '</button>'
    )
    $('btnk').classList.toggle('alert', !!d.points || d.seals.some((v, i) => v === -1 && d.marks & (1 << i)))
    const boss = s.monsters.find((a) => a.k === 15 && dist(a, p) < 14)
    const lamp = vigils.findIndex(([x, y], i) => s.trials[i][1] && dist(p, { x, y }) < 12)
    $('boss').hidden = !boss && lamp === -1
    if (!boss && lamp !== -1) {
      const [sec, wave] = s.trials[lamp]
      html(
        'boss',
        '<h2>' +
          vigils[lamp][2] +
          '</h2>' +
          track(sec / 47) +
          label('Wave ' + Math.max(1, wave - 1) + ' / 3  ·  ' + sec + 's')
      )
    }
    if (boss)
      html(
        'boss',
        '<h2>' +
          beasts[15][0] +
          '</h2>' +
          track(boss.hp / boss.max) +
          label(
            boss.ward
              ? 'Shielded  ·  Evade the wave'
              : ['', 'I   •   Toll', 'II   •   Eclipse', 'III   •   The dying light'][boss.phase]
          )
      )
    for (let [id, n, max] of [
      ['hp', p.hp, p.max],
      ['mp', s.mp, 100],
    ]) {
      const o = $(id)
      o.style.setProperty('--empty', 100 - (n / max) * 100 + '%')
      o.children[0].textContent = n
      o.children[1].textContent = '/ ' + max
    }
    for (let [i, b] of [...$('skills').children].entries()) {
      let cd = s.cd[i],
        el = b.querySelector('small')
      el.hidden = !cd
      el.style.height = clamp((cd / skills[i][2]) * 100, 41, 100) + '%'
      el.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1)
      b.classList.toggle('ready', !cd && s.mp >= skills[i][1])
    }
    if (performance.now() - invitedAt > 23500) $('invitation').hidden = true
    const party = s.people.map((a) => a.id + '-' + a.party + '-' + zone(a.x)).join()
    if (
      panel &&
      ((panel === 'p' && party !== lastParty) ||
        (panel !== 't' && (m.d || lastTown !== !k)) ||
        (s.d && panel === 't' && document.activeElement !== $('gold')))
    )
      display()
    lastParty = party
    lastTown = !k
  }
  return { receive, open }
}
