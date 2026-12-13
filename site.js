const rss = document.querySelector('.rss');
const rssLabel = rss.querySelector('span');
const dialog = document.querySelector('dialog');
const videos = document.querySelector('.videos iframe');
const playlists = document.querySelectorAll('.lists a');
let copyTimeout;

if (navigator.clipboard) {
  rssLabel.textContent = 'Copiar RSS';
  rss.addEventListener('click', async event => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(rss.href);
      rssLabel.textContent = '¡Copiado!';
      rss.classList.add('done');
      clearTimeout(copyTimeout);
      copyTimeout = setTimeout(() => {
        rssLabel.textContent = 'Copiar RSS';
        rss.classList.remove('done');
      }, 2200);
    } catch {
      window.prompt('Copia la dirección del feed RSS', rss.href);
    }
  });
}

// The channel uploads playlist stays current without a YouTube API key.
function showPlaylist(link) {
  for (const option of playlists) {
    if (option === link) option.setAttribute('aria-current', 'true');
    else option.removeAttribute('aria-current');
  }
  const url = new URL(videos.src);
  url.searchParams.set('list', new URL(link.href).searchParams.get('list'));
  videos.title = link.textContent + ' de G33kTeam';
  videos.src = url;
  document.querySelector('#youtube').href = link.href;
}
for (const link of playlists) {
  link.addEventListener('click', event => {
    event.preventDefault();
    showPlaylist(link);
  });
}

// Older directories use different episode numbers. Only link verified matches by video ID.
const episodeLinks = {
  uSh9T5QTXNw: {
    spotify: 'https://open.spotify.com/episode/28eNfCOejEuLDWMXkuULf1',
    apple: 'https://podcasts.apple.com/es/podcast/id1804046217?i=1000702333038',
    ivoox: 'https://www.ivoox.com/g33k-team-capitulo-6-temporada-1-audios-mp3_rf_144478399_1.html',
  },
  zcobSThCfHk: {
    spotify: 'https://open.spotify.com/episode/1JKLM6mTwHlNmsjnZzHtZd',
    apple: 'https://podcasts.apple.com/es/podcast/id1804046217?i=1000701401287',
    ivoox: 'https://www.ivoox.com/g33k-team-capitulo-5-temporada-1-audios-mp3_rf_144053095_1.html',
  },
};

const preference = document.querySelector('#platform');
const latest = document.querySelector('#latest');
const archive = document.querySelector('#episodes');
const more = document.querySelector('#more');
const storageKey = 'g33kteam.platform';
const platforms = new Map(Array.from(document.querySelectorAll('[data-platform]'),
  link => [link.dataset.platform, link]));

for (const [key, link] of platforms) {
  preference.add(new Option(link.textContent, key));
}
try {
  const saved = localStorage.getItem(storageKey);
  if (platforms.has(saved)) preference.value = saved;
} catch {
  // The selector still works when storage is disabled.
}

function destination(episode, key) {
  const url = key === 'youtube' ? episode.url : episodeLinks[episode.id]?.[key];
  const platform = platforms.get(key);
  return {
    href: url || platform.href,
    label: url ? 'Abrir episodio' : 'Abrir programa',
    name: platform.textContent,
  };
}

function saveChoice(key) {
  preference.value = key;
  try {
    if (key) localStorage.setItem(storageKey, key);
    else localStorage.removeItem(storageKey);
  } catch {
    // Keep the choice in this tab.
  }
  updateLinks();
}

preference.onchange = () => saveChoice(preference.value);

function addDescription(description) {
  const content = document.querySelector('#description');
  content.replaceChildren();
  for (const part of description.split(/(https?:\/\/[^\s<>]+)/g)) {
    if (/^https?:\/\//.test(part)) {
      const link = document.createElement('a');
      link.href = part;
      link.textContent = part;
      content.append(link);
    } else {
      content.append(part);
    }
  }
}

function choose(episode, showNotes = false) {
  dialog.querySelector('h2').textContent = episode.title;
  dialog.querySelector('.meta').textContent = episode.date;
  const destinations = dialog.querySelector('#destinations');
  const remember = dialog.querySelector('#remember');
  remember.checked = !preference.value;
  destinations.replaceChildren();
  for (const key of ['youtube', 'spotify', 'apple', 'amazon', 'ivoox']) {
    const target = destination(episode, key);
    const link = platforms.get(key).cloneNode(true);
    link.href = target.href;
    const label = document.createElement('small');
    label.textContent = target.label;
    label.append(document.querySelector('.telegram svg').cloneNode(true));
    link.append(label);
    link.onclick = () => {
      if (remember.checked) saveChoice(key);
      dialog.close();
    };
    destinations.append(link);
  }
  const notes = dialog.querySelector('details');
  notes.hidden = !episode.description;
  notes.open = showNotes && !notes.hidden;
  addDescription(episode.description);
  dialog.showModal();
  dialog.scrollTop = 0;
}

dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const { top, bottom, left, right } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    dialog.close();
  }
});

const search = document.querySelector('.search input');
const seasons = document.querySelector('#seasons');
const empty = document.querySelector('#empty');
let episodes = [];
let season = '';
let filtered = [];
let shown = 0;

function normalize(text) {
  return text.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase();
}

function setEpisodeLink(link, episode) {
  const key = preference.value;
  const target = key && destination(episode, key);
  link.href = target ? target.href : episode.url;
  if (target) link.removeAttribute('aria-haspopup');
  else link.setAttribute('aria-haspopup', 'dialog');
  link.onclick = event => {
    if (!key && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      event.preventDefault();
      choose(episode);
    }
  };
  return target;
}

function updateLinks() {
  const first = episodes[0];
  const target = setEpisodeLink(latest, first);
  const channelOnly = target && target.href === platforms.get(preference.value).href;
  latest.querySelector('span').textContent = channelOnly ? 'Abrir programa' : 'Último episodio';
  latest.title = channelOnly ? target.name : first.title;
  showResults();
}

function drawSleeve(row, episode) {
  const number = row.querySelector('.number');
  const cover = row.querySelector('.cover');
  if (!episode.number) {
    cover.classList.add('special');
    return;
  }
  for (const digit of episode.number.padStart(2, '0')) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 160');
    svg.setAttribute('preserveAspectRatio', 'none');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('width', '100');
    use.setAttribute('height', '160');
    use.setAttribute('href', 'assets/numeros.svg#n' + digit);
    svg.append(use);
    number.append(svg);
  }
  cover.dataset.ink = episode.variant;
}

function renderEpisode(episode) {
  const row = document.querySelector('#row').content.firstElementChild.cloneNode(true);
  row.querySelector('h3').textContent = episode.title;
  drawSleeve(row, episode);
  const target = setEpisodeLink(row.querySelector('.episode'), episode);
  row.querySelector('.meta').textContent = target
    ? episode.date + ' · ' + target.label + ' en ' + target.name
    : episode.date;
  const notes = row.querySelector('.notes');
  notes.textContent = episode.description ? 'Detalles' : 'Plataformas';
  notes.setAttribute('aria-label', notes.textContent + ' de ' + episode.title);
  notes.setAttribute('aria-haspopup', 'dialog');
  notes.onclick = () => choose(episode, true);
  return row;
}

function showResults() {
  archive.replaceChildren(...filtered.slice(0, shown).map(renderEpisode));
  empty.hidden = filtered.length !== 0;
  more.hidden = shown >= filtered.length;
}

function filterArchive() {
  const terms = normalize(search.value).trim().split(/\s+/);
  filtered = episodes.filter(ep =>
    (!season || ep.season === season) && terms.every(term => ep.searchable.includes(term))
  );
  shown = 10;
  showResults();
}

function selectSeason(value) {
  season = value;
  for (const button of seasons.children) {
    button.setAttribute('aria-pressed', String(button.value === season));
  }
  filterArchive();
}

function readEpisode(item, index) {
  const field = name => item.querySelector(name)?.textContent.trim() || '';
  const id = field('guid').match(/^yt:video:([\w-]{11})$/)?.[1];
  const title = field('title');
  const date = new Date(field('pubDate'));
  if (!id || !title || !Number.isFinite(date.getTime())) return null;
  const description = field('description');
  const match = title.match(/\bS(\d+)E(\d+)\b/i);
  const formatted = date.toLocaleDateString('es-ES', { dateStyle: 'medium' });
  return {
    id, title, description,
    url: 'https://www.youtube.com/watch?v=' + id,
    date: formatted,
    season: match?.[1],
    number: match?.[2],
    variant: index % 3,
    searchable: normalize([title, formatted, description].join(' ')),
  };
}

async function loadArchive() {
  const response = await fetch('feed.xml');
  if (!response.ok) throw Error('RSS');
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  episodes = Array.from(xml.querySelectorAll('channel > item'), readEpisode).filter(Boolean);
  if (!episodes.length) throw Error('RSS');

  for (const value of new Set(episodes.map(ep => ep.season).filter(Boolean))) {
    const tab = document.createElement('button');
    tab.value = value;
    tab.textContent = 'T' + value;
    tab.setAttribute('aria-label', 'Temporada ' + value);
    tab.setAttribute('aria-pressed', 'false');
    seasons.append(tab);
  }
  seasons.onclick = event => {
    if (event.target.matches('button')) selectSeason(event.target.value);
  };
  search.oninput = filterArchive;
  empty.querySelector('button').onclick = () => {
    search.value = '';
    selectSeason('');
    search.focus();
  };
  more.onclick = () => {
    const start = shown;
    shown += 10;
    archive.append(...filtered.slice(start, shown).map(renderEpisode));
    more.hidden = shown >= filtered.length;
    archive.children[start].querySelector('a').focus({ preventScroll: true });
  };
  const random = document.querySelector('#random');
  random.querySelector('span').textContent = 'Al azar';
  random.setAttribute('aria-haspopup', 'dialog');
  random.onclick = event => {
    event.preventDefault();
    choose(episodes[Math.floor(Math.random() * episodes.length)]);
  };
  document.querySelector('#preference').hidden = false;
  document.querySelector('.tools').hidden = false;
  filtered = episodes;
  shown = 10;
  updateLinks();
}

loadArchive().catch(() => {
  archive.querySelector('p').prepend('No se pudo cargar el archivo. ');
});
