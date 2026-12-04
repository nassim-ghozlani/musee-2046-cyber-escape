// Musée des réussites de l'Humanité (2006–2046). Single-page app, no framework, no dependency.
// Routes: #/ · #/salles · #/salle/:id · #/objet/:id · #/visites · #/visite/:id/:step · #/frise · #/insolites · #/accessibilite
'use strict';
{
  const view = document.getElementById('view');
  const TODAY = 2026;
  let DB = { rooms: [], tours: [], items: [] };

  // Everything from the data file is escaped before it joins an HTML string.
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byYear = (a, b) => a.year - b.year || a.title.localeCompare(b.title, 'fr');
  const room = (id) => DB.rooms.find((r) => r.id === id);
  const item = (id) => DB.items.find((i) => i.id === id);
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  // ---------- Line drawings, one per room ----------
  const ICONS = {
    sante: '<path d="M30 8c0 22 40 26 40 48s-40 26-40 48M70 8c0 22-40 26-40 48s40 26 40 48"/><path d="M36 22h28M33 40h34M36 72h28M33 90h34"/>',
    cosmos: '<circle cx="50" cy="56" r="24"/><ellipse cx="50" cy="56" rx="46" ry="12" transform="rotate(-18 50 56)"/><circle cx="84" cy="16" r="4"/><circle cx="14" cy="100" r="3"/>',
    planete: '<path d="M50 108V44"/><circle cx="50" cy="40" r="5"/><path d="M50 40 48 6M50 40l30 18M50 40 22 60"/><path d="M34 108h32"/>',
    savoir: '<path d="M50 30C38 20 20 20 8 24v70c12-4 30-4 42 6 12-10 30-10 42-6V24c-12-4-30-4-42 6z"/><path d="M50 30v70"/><path d="M18 40h22M18 52h22M60 40h22M60 52h22"/>',
    ensemble: '<circle cx="32" cy="34" r="12"/><circle cx="68" cy="34" r="12"/><path d="M12 100c0-22 9-36 20-36s20 14 20 36M48 100c0-22 9-36 20-36s20 14 20 36"/>',
  };
  const icon = (roomId, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 100 114" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[roomId] || ''}</svg>`;

  // ---------- Pixel-art trophy for the home page (original sprite, drawn as SVG squares) ----------
  const TROPHY = [
    '..KKKKKKKKKKKK..',
    '.KWYYYYYYYYYOOK.',
    'KKWYYYYYYYYYOOKK',
    'KYKWYYYYYYYYOKYK',
    'KYKWYYYYYYYYOKYK',
    'KKKYWYYYYYYYOKKK',
    '..KYYYYYYYYYOK..',
    '...KYYYYYYYOK...',
    '....KKYYYYKK....',
    '......KYOK......',
    '......KYOK......',
    '.....KYYYOK.....',
    '....KKKKKKKK....',
    '....KVVVVVVK....',
    '....KVVCCVVK....',
    '....KKKKKKKK....',
  ];
  const PIXEL = { K: '#000', Y: '#ffd23f', O: '#e8a317', W: '#fff6c9', V: '#9b6bff', C: '#3df2ff' };
  const SPARKS = [[-5, 2], [20, 5], [19, 15], [-4, 13]];
  function trophy() {
    const px = TROPHY.flatMap((row, y) => [...row].map((ch, x) => (PIXEL[ch] ? `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${PIXEL[ch]}"/>` : ''))).join('');
    const spark = ([x, y], k) => `<g class="spark spark-${k + 1}"><rect x="${x}" y="${y - 1}" width="1" height="3"/><rect x="${x - 1}" y="${y}" width="3" height="1"/></g>`;
    return `<svg viewBox="-7 -4 30 24" role="img" aria-label="Trophée en pixels"><g class="sprite">${px}</g>${SPARKS.map(spark).join('')}</svg>`;
  }

  const tag = (it) => it.fiction
    ? '<span class="tag tag-fiction">Souvenir du futur · fiction</span>'
    : '<span class="tag">Réel</span>';

  const card = (it) => `
    <li><a class="piece" data-room="${esc(it.room)}" href="#/objet/${esc(it.id)}">
      <span class="piece-year">${esc(it.year)}</span>
      <span class="piece-title">${esc(it.title)}</span>
      <span class="piece-who">${esc(it.who)}</span>
      ${tag(it)}
    </a></li>`;

  // ---------- Read aloud (Web Speech API, works offline on most systems) ----------
  const canSpeak = 'speechSynthesis' in window;
  function speakButton(text) {
    if (!canSpeak) return '';
    return `<button class="btn btn-listen" type="button" data-say="${esc(text)}" aria-pressed="false">Écouter</button>`;
  }
  view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-say]');
    if (!b) return;
    if (speechSynthesis.speaking) {
      speechSynthesis.cancel();
      document.querySelectorAll('[data-say]').forEach((x) => { x.textContent = 'Écouter'; x.setAttribute('aria-pressed', 'false'); });
      if (b.getAttribute('aria-pressed') === 'true') return;
    }
    const u = new SpeechSynthesisUtterance(b.dataset.say);
    u.lang = 'fr-FR'; u.rate = 0.95;
    u.onend = () => { b.textContent = 'Écouter'; b.setAttribute('aria-pressed', 'false'); };
    b.textContent = 'Arrêter la lecture'; b.setAttribute('aria-pressed', 'true');
    speechSynthesis.speak(u);
  });

  // ---------- Timeline drawing (home page picture) ----------
  function drawTimeline(box) {
    const draw = () => {
      const W = box.clientWidth, H = box.clientHeight;
      if (!W) return;
      const m = W < 520 ? 16 : 28, base = H - 46;
      const x = (y) => m + ((y - 2006) / 40) * (W - 2 * m);
      // Stack dots that would touch: each level keeps the x of its last dot.
      const r = W < 520 ? 5 : 7, gap = 2 * r + 3, levels = [];
      const dots = [...DB.items].sort(byYear).map((it) => {
        const cx = x(it.year);
        let k = levels.findIndex((lx) => cx - lx >= gap);
        if (k < 0) k = levels.length;
        levels[k] = cx;
        const cy = base - r - 6 - k * (gap + 1);
        const shape = `<circle cx="${cx}" cy="${cy}" r="${r}" class="dot dot-${esc(it.room)}${it.fiction ? ' dot-fiction' : ''}"/>`;
        return `<a href="#/objet/${esc(it.id)}" aria-label="${esc(it.year)}, ${esc(it.title)}"><title>${esc(it.year)}, ${esc(it.title)}</title>${shape}</a>`;
      }).join('');
      const step = W < 520 ? 10 : 5;
      const ticks = [];
      for (let y = 2006; y <= 2046; y += 1) {
        if ((y - 2006) % step && y !== 2046) continue;
        ticks.push(`<line x1="${x(y)}" x2="${x(y)}" y1="${base}" y2="${base + 8}" class="tick"/><text x="${x(y)}" y="${base + 26}" text-anchor="middle" class="tick-label">${y}</text>`);
      }
      const tx = x(TODAY);
      box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Frise des ${DB.items.length} pièces du musée, de 2006 à 2046">
        <defs><pattern id="fade" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" class="fade-line"/></pattern></defs>
        <rect x="${tx}" y="8" width="${W - m - tx}" height="${base - 8}" fill="url(#fade)"/>
        ${W < 700 ? '' : `<text x="${W - m}" y="26" text-anchor="end" class="zone-label">Souvenirs du futur, en train de s'effacer</text>`}
        <line x1="${m}" x2="${W - m}" y1="${base}" y2="${base}" class="axis"/>
        ${ticks.join('')}
        <line x1="${tx}" x2="${tx}" y1="8" y2="${base}" class="today"/>
        <text x="${tx - 8}" y="26" text-anchor="end" class="today-label">${TODAY}, aujourd'hui</text>
        ${dots}
      </svg>`;
      // First drawing only: dots pop in one after another, then stay still on resize.
      if (!box.dataset.drawn) {
        box.querySelectorAll('.dot').forEach((d, k) => d.style.setProperty('--d', `${k * 35}ms`));
        setTimeout(() => { box.dataset.drawn = '1'; }, 1600);
      }
    };
    const ro = new ResizeObserver(draw);
    ro.observe(box);
    draw();
  }

  // ---------- Pages ----------
  const pages = {
    home() {
      const real = DB.items.filter((i) => !i.fiction).length;
      const insolites = DB.items.filter((i) => i.insolite).sort(byYear);
      return {
        title: 'Musée des réussites de l\'Humanité',
        html: `
        <section class="home-head">
          <div>
            <p class="kicker">De 2006 à 2046 · Retour du futur</p>
            <h1>Le musée des <span class="hl">réussites</span> de l'Humanité</h1>
            <p class="lead">Nous revenons de 2046. Là-bas, nous avons vu ce que l'Humanité a inventé, découvert et réparé en quarante ans. Nos souvenirs du futur commencent à s'effacer : nous les avons exposés ici, à côté des vraies réussites de 2006 à aujourd'hui, pour vous donner envie de construire la suite.</p>
            <div class="actions">
              <a class="btn btn-primary" href="#/visite/express/1">Commencer la visite express</a>
              <a class="btn" href="#/frise">Parcourir la frise</a>
            </div>
          </div>
          <div class="hero-art" aria-hidden="true">
            ${trophy()}
          </div>
        </section>

        <dl class="figures">
          <div><dt>Pièces exposées</dt><dd data-count="${DB.items.length}">${DB.items.length}</dd></div>
          <div><dt>Réussites réelles</dt><dd data-count="${real}">${real}</dd></div>
          <div><dt>Souvenirs du futur</dt><dd data-count="${DB.items.length - real}">${DB.items.length - real}</dd></div>
          <div><dt>Salles</dt><dd data-count="${DB.rooms.length}">${DB.rooms.length}</dd></div>
        </dl>

        <div class="ticker" aria-hidden="true"><div class="ticker-track">${[0, 1].map(() => [...DB.items].sort(byYear).map((i) => `<span data-room="${esc(i.room)}"><b>${esc(i.year)}</b> ${esc(i.title)}</span>`).join('')).join('')}</div></div>

        <section class="band-timeline" aria-labelledby="t-frise">
          <h2 id="t-frise" class="sr-only">Frise du musée</h2>
          <div class="fig timeline" id="timeline"></div>
          <p class="legend"><span><span class="lg lg-real"></span> Réussite réelle</span><span><span class="lg lg-fiction"></span> Souvenir du futur (fiction), en train de s'effacer</span><span>Cliquez un point pour voir la pièce.</span></p>
        </section>

        <section aria-labelledby="t-salles">
          <div class="sec-head"><h2 id="t-salles">Cinq salles thématiques</h2><a href="#/salles">Toutes les salles</a></div>
          <ul class="rooms-grid">
            ${DB.rooms.map((r) => `<li><a class="room-tile" data-room="${esc(r.id)}" href="#/salle/${esc(r.id)}">${icon(r.id)}<span class="room-name">${esc(r.name)}</span><span class="room-count">${plural(DB.items.filter((i) => i.room === r.id).length, 'pièce', 'pièces')}</span></a></li>`).join('')}
          </ul>
        </section>

        <section class="two-col">
          <div aria-labelledby="t-visites">
            <div class="sec-head"><h2 id="t-visites">Visites guidées</h2></div>
            <ul class="tour-list">
              ${DB.tours.map((t) => `<li><a href="#/visite/${esc(t.id)}/1"><strong>${esc(t.name)}</strong><span>${esc(t.for)}. ${plural(t.items.length, 'étape', 'étapes')}.</span></a></li>`).join('')}
            </ul>
          </div>
          <div aria-labelledby="t-expos">
            <div class="sec-head"><h2 id="t-expos">Expositions</h2></div>
            <div class="expo">
              <p class="expo-kind">Exposition permanente</p>
              <p class="expo-title"><a href="#/frise">Quarante ans de réussites, 2006–2046</a></p>
              <p>Toute la collection, dans l'ordre du temps.</p>
            </div>
            <div class="expo expo-temp">
              <p class="expo-kind">Exposition temporaire, jusqu'à ce que nos souvenirs s'effacent</p>
              <p class="expo-title"><a href="#/visite/futur/1">Souvenirs du futur</a></p>
              <p>Ce que nous avons vu en 2046. Rien de tout cela n'existe encore.</p>
            </div>
          </div>
        </section>

        <section class="alert" aria-labelledby="t-alert">
          <div>
            <h2 id="t-alert">Alerte : les archives du musée ont été piratées</h2>
            <p>Un groupe appelé OBLIVION a verrouillé trois vitrines de la galerie des archives et veut effacer la mémoire du musée avant minuit. Le poste de sécurité a besoin de vous.</p>
          </div>
          <a class="btn btn-primary" href="/cyber-escape/">Entrer dans le Cyber Escape Challenge</a>
        </section>

        <section aria-labelledby="t-insolites">
          <div class="sec-head"><h2 id="t-insolites">Collection insolite</h2><a href="#/insolites">Voir tout</a></div>
          <ul class="pieces">${insolites.map(card).join('')}</ul>
        </section>`,
        after() { drawTimeline(document.getElementById('timeline')); },
      };
    },

    salles() {
      return {
        title: 'Les salles',
        html: `<h1>Les salles</h1><p class="lead">Le musée est organisé en cinq salles. Chacune suit son domaine de 2006 à 2046.</p>
          <ul class="rooms-list">${DB.rooms.map((r) => {
            const its = DB.items.filter((i) => i.room === r.id).sort(byYear);
            return `<li><a class="room-row" data-room="${esc(r.id)}" href="#/salle/${esc(r.id)}">${icon(r.id)}<span><span class="room-name">${esc(r.name)}</span><span class="room-intro">${esc(r.intro)}</span><span class="room-count">${plural(its.length, 'pièce', 'pièces')}, de ${its[0].year} à ${its[its.length - 1].year}</span></span></a></li>`;
          }).join('')}</ul>`,
      };
    },

    salle(id) {
      const r = room(id);
      if (!r) return pages.notFound();
      const its = DB.items.filter((i) => i.room === id).sort(byYear);
      return {
        title: r.name,
        html: `<a class="back" href="#/salles">Toutes les salles</a>
          <div class="room-head" data-room="${esc(r.id)}">${icon(r.id, 'ico-xl')}<div><h1>${esc(r.name)}</h1><p class="lead">${esc(r.intro)}</p></div></div>
          <ul class="pieces">${its.map(card).join('')}</ul>`,
      };
    },

    objet(id) {
      const it = item(id);
      if (!it) return pages.notFound();
      const r = room(it.room);
      const all = [...DB.items].sort(byYear);
      const i = all.indexOf(it);
      const prev = all[i - 1], next = all[i + 1];
      return {
        title: it.title,
        html: `<a class="back" href="#/salle/${esc(r.id)}">${esc(r.name)}</a>
          <article class="object">
            <div class="object-art${it.fiction ? ' is-fiction' : ''}" data-room="${esc(r.id)}">
              ${icon(r.id, 'ico-xl')}
              <p class="object-year">${esc(it.year)}</p>
              <p class="object-inv">Inv. ${esc(it.year)}.${String(i + 1).padStart(3, '0')}</p>
            </div>
            <div class="object-text">
              ${tag(it)}
              <h1>${esc(it.title)}</h1>
              <p class="object-who">${esc(it.who)}</p>
              <p class="object-body" id="obj-text">${esc(it.text)}</p>
              <p class="object-simple" id="obj-simple" hidden>${esc(it.simple)}</p>
              <div class="actions">
                ${speakButton(`${it.year}. ${it.title}. ${it.text}`)}
                <button class="btn" type="button" id="toggle-simple" aria-pressed="false">Version facile à lire</button>
              </div>
              ${it.fiction ? '<p class="note">Cette pièce est un souvenir de notre voyage en 2046. Elle n\'existe pas encore : c\'est à nous de la construire.</p>' : ''}
            </div>
          </article>
          <nav class="pager" aria-label="Pièces voisines dans le temps">
            ${prev ? `<a href="#/objet/${esc(prev.id)}"><span>Pièce précédente</span>${esc(prev.year)}, ${esc(prev.title)}</a>` : '<span></span>'}
            ${next ? `<a class="next" href="#/objet/${esc(next.id)}"><span>Pièce suivante</span>${esc(next.year)}, ${esc(next.title)}</a>` : '<span></span>'}
          </nav>`,
        after() {
          const b = document.getElementById('toggle-simple');
          b.addEventListener('click', () => {
            const on = b.getAttribute('aria-pressed') !== 'true';
            b.setAttribute('aria-pressed', String(on));
            document.getElementById('obj-text').hidden = on;
            document.getElementById('obj-simple').hidden = !on;
            b.textContent = on ? 'Version complète' : 'Version facile à lire';
            const say = view.querySelector('[data-say]');
            if (say) say.dataset.say = `${it.year}. ${it.title}. ${on ? it.simple : it.text}`;
          });
        },
      };
    },

    visites() {
      return {
        title: 'Visites guidées',
        html: `<h1>Visites guidées</h1><p class="lead">Choisissez un parcours. Chaque étape peut être lue à voix haute.</p>
          <ul class="tour-cards">${DB.tours.map((t) => `<li><a href="#/visite/${esc(t.id)}/1">
            <span class="tour-name">${esc(t.name)}</span><span class="tour-for">${esc(t.for)}</span><span>${esc(t.desc)}</span>
            <span class="tour-steps">${t.items.map((id) => `<span data-room="${esc(item(id).room)}" title="${esc(item(id).title)}">${esc(item(id).year)}</span>`).join('')}</span></a></li>`).join('')}</ul>`,
      };
    },

    visite(id, n) {
      const t = DB.tours.find((x) => x.id === id);
      if (!t) return pages.notFound();
      const step = Math.max(1, Math.min(Number(n) || 1, t.items.length + 1));
      if (step > t.items.length) {
        return { title: `${t.name}, fin`, html: `<a class="back" href="#/visites">Toutes les visites</a>
          <h1>Fin de la visite</h1><p class="lead">Vous avez vu ${plural(t.items.length, 'pièce', 'pièces')}. Merci de votre visite.</p>
          <div class="actions"><a class="btn btn-primary" href="#/visites">Une autre visite</a><a class="btn" href="#/frise">Toute la frise</a><a class="btn" href="/cyber-escape/">Le Cyber Escape Challenge</a></div>` };
      }
      const it = item(t.items[step - 1]);
      const easy = t.id === 'facile';
      const body = easy ? it.simple : it.text;
      return {
        title: `${t.name}, étape ${step}`,
        html: `<a class="back" href="#/visites">Toutes les visites</a>
          <p class="tour-progress-label">${esc(t.name)}. Étape ${step} sur ${t.items.length}</p>
          <div class="tour-progress" role="progressbar" aria-valuemin="1" aria-valuemax="${t.items.length}" aria-valuenow="${step}" aria-label="Progression de la visite">${t.items.map((_, k) => `<span class="${k < step ? 'on' : ''}"></span>`).join('')}</div>
          <article class="object">
            <div class="object-art${it.fiction ? ' is-fiction' : ''}" data-room="${esc(it.room)}">${icon(it.room, 'ico-xl')}<p class="object-year">${esc(it.year)}</p><p class="object-inv">${esc(room(it.room).name)}</p></div>
            <div class="object-text">
              ${tag(it)}
              <h1>${esc(it.title)}</h1>
              <p class="${easy ? 'object-simple' : 'object-body'}">${esc(body)}</p>
              <div class="actions">${speakButton(`${it.year}. ${it.title}. ${body}`)}<a class="btn" href="#/objet/${esc(it.id)}">Fiche complète</a></div>
            </div>
          </article>
          <nav class="pager" aria-label="Étapes de la visite">
            ${step > 1 ? `<a href="#/visite/${esc(t.id)}/${step - 1}"><span>Étape précédente</span>${esc(item(t.items[step - 2]).title)}</a>` : '<span></span>'}
            <a class="next" href="#/visite/${esc(t.id)}/${step + 1}"><span>${step === t.items.length ? 'Terminer' : 'Étape suivante'}</span>${step === t.items.length ? 'Fin de la visite' : esc(item(t.items[step]).title)}</a>
          </nav>`,
      };
    },

    frise() {
      return {
        title: 'Frise 2006–2046',
        html: `<h1>Quarante ans de réussites</h1><p class="lead">Exposition permanente. Toute la collection dans l'ordre du temps, de 2006 à 2046.</p>
          <form class="filters" id="filters">
            <label>Salle <select id="f-room"><option value="">Toutes les salles</option>${DB.rooms.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></label>
            <label>Type <select id="f-kind"><option value="">Tout</option><option value="real">Réussites réelles</option><option value="fiction">Souvenirs du futur</option></select></label>
            <p class="filter-count" id="f-count" aria-live="polite"></p>
          </form>
          <ol class="years" id="years"></ol>`,
        after() {
          const render = () => {
            const rf = document.getElementById('f-room').value, kf = document.getElementById('f-kind').value;
            const its = DB.items.filter((i) => (!rf || i.room === rf) && (!kf || (kf === 'fiction') === !!i.fiction)).sort(byYear);
            const years = [...new Set(its.map((i) => i.year))];
            let todayDone = false;
            const rows = [];
            for (const y of years) {
              if (!todayDone && y > TODAY) { rows.push(`<li class="today-row"><span class="y">${TODAY}</span><span>Aujourd'hui. Notre retour du futur. Tout ce qui suit reste à construire.</span></li>`); todayDone = true; }
              rows.push(`<li class="${y > TODAY ? 'future' : ''}"><span class="y">${y}</span><ul class="pieces pieces-row">${its.filter((i) => i.year === y).map(card).join('')}</ul></li>`);
            }
            document.getElementById('years').innerHTML = rows.join('') || '<li class="empty">Aucune pièce pour ce choix.</li>';
            document.getElementById('f-count').textContent = plural(its.length, 'pièce', 'pièces');
          };
          document.getElementById('filters').addEventListener('change', render);
          render();
        },
      };
    },

    insolites() {
      return {
        title: 'Collection insolite',
        html: `<h1>Collection insolite</h1><p class="lead">Les pièces qui font sourire, ou qui surprennent les visiteurs de 2046.</p>
          <ul class="pieces">${DB.items.filter((i) => i.insolite).sort(byYear).map(card).join('')}</ul>`,
      };
    },

    accessibilite() {
      const p = prefs();
      return {
        title: 'Accessibilité',
        html: `<h1>Accessibilité</h1><p class="lead">Un musée ouvert à toutes et à tous. Réglez l'affichage comme il vous convient : vos choix sont gardés sur cet appareil et s'appliquent aussi au Cyber Escape Challenge.</p>
          <form class="a11y" id="a11y">
            <fieldset><legend>Taille du texte</legend>
              ${['Normale', 'Grande', 'Très grande'].map((l, k) => `<label class="opt"><input type="radio" name="size" value="${k}" ${p.size === k || (!p.size && k === 0) ? 'checked' : ''}> ${l}</label>`).join('')}
            </fieldset>
            <fieldset><legend>Affichage</legend>
              <label class="opt"><input type="checkbox" name="contrast" ${p.contrast ? 'checked' : ''}> Contraste élevé (noir sur blanc)</label>
              <label class="opt"><input type="checkbox" name="readable" ${p.readable ? 'checked' : ''}> Texte plus lisible (plus d'espace, sans capitales)</label>
              <label class="opt"><input type="checkbox" name="still" ${p.still ? 'checked' : ''}> Réduire les animations</label>
            </fieldset>
          </form>
          <h2 class="h-sub">Ce que le musée fait aussi pour vous</h2>
          <ul class="list">
            <li>Chaque pièce a une <strong>version facile à lire</strong>, en phrases courtes.</li>
            <li>Le bouton <strong>Écouter</strong> lit les textes à voix haute${canSpeak ? '' : ' (non disponible dans ce navigateur)'}.</li>
            <li>Tout le site se parcourt au <strong>clavier</strong> : Tab pour avancer, Entrée pour ouvrir. Le lien « Aller au contenu » saute le menu.</li>
            <li>Les images et dessins ont une description pour les lecteurs d'écran.</li>
            <li>La <strong>visite facile à lire</strong> regroupe les textes simplifiés en un seul parcours.</li>
          </ul>`,
        after() {
          document.getElementById('a11y').addEventListener('change', (e) => {
            const f = e.currentTarget;
            const next = { size: Number(f.size.value), contrast: f.contrast.checked, readable: f.readable.checked, still: f.still.checked };
            localStorage.setItem('musee-a11y', JSON.stringify(next));
            applyPrefs(next);
          });
        },
      };
    },

    notFound() {
      return { title: 'Introuvable', html: '<h1>Cette salle n\'existe pas</h1><p class="lead">Peut-être un souvenir déjà effacé.</p><div class="actions"><a class="btn btn-primary" href="#/">Retour à l\'accueil</a></div>' };
    },
  };

  // ---------- Accessibility settings ----------
  function prefs() { try { return JSON.parse(localStorage.getItem('musee-a11y')) || {}; } catch { return {}; } }
  function applyPrefs(p) {
    const h = document.documentElement;
    h.classList.toggle('fs1', p.size === 1);
    h.classList.toggle('fs2', p.size === 2);
    h.classList.toggle('readable', !!p.readable);
    h.classList.toggle('still', !!p.still);
    h.classList.toggle('hc', !!p.contrast);
    document.getElementById('theme').disabled = !!p.contrast;
    setMotion();
    if (document.getElementById('timeline')) document.getElementById('timeline').dispatchEvent(new Event('redraw'));
    if (window.museeA11y) window.museeA11y.sync();
  }

  // ---------- Motion (off with "Réduire les animations" or the system setting) ----------
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionOn = () => !reduceQuery.matches && !document.documentElement.classList.contains('still');
  function setMotion() { document.documentElement.classList.toggle('motion', motionOn()); }
  setMotion();
  reduceQuery.addEventListener('change', setMotion);

  let observer = null;
  function animatePage() {
    if (observer) observer.disconnect();
    view.classList.remove('enter');
    if (!motionOn()) return;
    void view.offsetWidth; // restart the entrance animation
    view.classList.add('enter');
    // Blocks rise into view as you scroll; cards in a list follow one another.
    const blocks = view.querySelectorAll('section, .pieces > li, .rooms-grid > li, .rooms-list > li, .tour-cards > li, .years > li, .tour-list > li, .expo, .pager, .a11y fieldset');
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); observer.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    blocks.forEach((b) => {
      const list = b.parentElement;
      if (b.tagName === 'LI') b.style.setProperty('--d', `${Math.min([...list.children].indexOf(b), 8) * 60}ms`);
      b.classList.add('reveal');
      observer.observe(b);
    });
    // Figures count up from zero.
    view.querySelectorAll('[data-count]').forEach((el) => {
      const end = Number(el.dataset.count), t0 = performance.now();
      const tick = (t) => { const k = Math.min(1, (t - t0) / 900); el.textContent = String(Math.round(end * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }

  // ---------- Router ----------
  let first = true;
  function route() {
    if (canSpeak) speechSynthesis.cancel();
    const [name = '', a, b] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    const fn = { '': pages.home, salles: pages.salles, salle: pages.salle, objet: pages.objet, visites: pages.visites, visite: pages.visite, frise: pages.frise, insolites: pages.insolites, accessibilite: pages.accessibilite }[name] || pages.notFound;
    const page = fn(a, b);
    view.innerHTML = page.html;
    document.title = `${page.title} · Musée 2046`;
    const section = name === 'salle' || name === 'objet' ? 'salles' : name === 'visite' ? 'visites' : name;
    document.querySelectorAll('[data-nav]').forEach((l) => { if (l.dataset.nav === section) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current'); });
    if (page.after) page.after();
    animatePage();
    if (!first) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
    first = false;
  }

  fetch('/data/collection.json')
    .then((r) => r.json())
    .then((data) => {
      DB = data;
      window.addEventListener('hashchange', route);
      // The header's "Lecture facile" button changed the settings: refresh motion, the timeline, and the settings form
      window.addEventListener('musee-a11y', () => {
        setMotion();
        const p = prefs(), form = document.getElementById('a11y');
        if (form) { form.contrast.checked = !!p.contrast; form.readable.checked = !!p.readable; form.size.value = String(p.size || 0); }
        if (document.getElementById('timeline')) document.getElementById('timeline').dispatchEvent(new Event('redraw'));
      });
      route();
    })
    .catch(() => { view.innerHTML = '<h1>Le musée est momentanément fermé</h1><p class="lead">La collection n\'a pas pu être chargée. Réessayez dans un instant.</p>'; });
}
