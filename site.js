const rss = document.querySelector('.rss');
const rssLabel = rss.querySelector('span');
const player = document.querySelector('#player');
const audio = player.querySelector('audio');
const speed = player.querySelector('select');
const errorMessage = document.querySelector('#audio-error');
const dialog = document.querySelector('dialog');
const detailsButton = document.querySelector('#play-details');
const videos = document.querySelector('.videos iframe');
const playlists = document.querySelectorAll('.lists a');
let current;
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
function showPlaylist(link, autoplay) {
  audio.pause();
  for (const option of playlists) {
    if (option === link) option.setAttribute('aria-current', 'true');
    else option.removeAttribute('aria-current');
  }
  const url = new URL(videos.src);
  url.searchParams.set('list', new URL(link.href).searchParams.get('list'));
  url.searchParams.set('autoplay', autoplay ? '1' : '0');
  videos.title = link.textContent + ' de G33kTeam';
  videos.src = url;
  document.querySelector('#youtube').href = link.href;
}
for (const link of playlists) {
  link.addEventListener('click', event => {
    event.preventDefault();
    showPlaylist(link, false);
  });
}
document.querySelector('#latest').addEventListener('click', () => {
  showPlaylist(playlists[0], true);
});

// Older titles in the feed contain only the show name and episode number.
const topics = {
  eZgX9FmCEZ4: 'NimboxAI Studio, Git MCP y Codex',
  uSh9T5QTXNw: 'Agentes de voz, LiveKit y Windsurf',
  zcobSThCfHk: 'Lynx, Java y automatización del navegador',
  i3DIIoTF1f4: 'TypeScript en Go, Gemini y Gemma 3',
  L_i6fZx4gHU: 'Kaiban JS, modelos de difusión y Zen Browser',
};

function mediaURL(value) {
  if (!value) return null;
  let url;
  try {
    url = new URL(value, document.baseURI);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(url.protocol)) return null;
  // Use the checked-out MP3s on local previews as well as on the public site.
  if (url.hostname === 'podcast.g33k.team' && url.pathname.startsWith('/videos/')) {
    return new URL('.' + url.pathname, document.baseURI);
  }
  return url;
}

function readItem(item) {
  const field = name => item.getElementsByTagName(name)[0]?.textContent.trim() || '';
  const file = item.querySelector('enclosure');
  const src = mediaURL(file?.getAttribute('url'));
  const video = mediaURL(field('link'));
  const id = video?.searchParams.get('v');
  const date = new Date(field('pubDate'));
  const size = Number(file?.getAttribute('length'));
  return {
    src, video,
    title: topics[id] || field('title'),
    feedTitle: field('title'),
    description: field('description'),
    meta: [
      Number.isFinite(date.getTime()) && date.toLocaleDateString('es-ES', { dateStyle: 'medium' }),
      field('itunes:duration'),
      size > 0 && Math.round(size / 1e6) + ' MB',
    ].filter(Boolean),
  };
}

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

function openDetails(episode) {
  dialog.querySelector('h2').textContent = episode.title;
  const metadata = episode.row.querySelector('.meta').textContent;
  dialog.querySelector('.meta').textContent = episode.title === episode.feedTitle
    ? metadata : episode.feedTitle + ' · ' + metadata;
  addDescription(episode.description);
  detailsButton.textContent = episode.src ? 'Escuchar episodio' : 'Ver en YouTube';
  detailsButton.onclick = () => {
    dialog.close();
    if (episode.src) play(episode);
    else location.assign(episode.video.href);
  };
  dialog.showModal();
}
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const { top, bottom, left, right } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    dialog.close();
  }
});

function updateControls() {
  const playing = !audio.paused;
  document.body.classList.toggle('playing', playing);
  if (!current?.src) return;
  const button = current.row.querySelector('.toggle');
  button.classList.toggle('active', playing);
  button.setAttribute('aria-label', (playing ? 'Pausar ' : 'Reproducir ') + current.title);
  button.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
}

function play(episode) {
  if (episode !== current) {
    audio.pause();
    updateControls();
    current = episode;
    player.hidden = false;
    player.querySelector('strong').textContent = episode.title;
    player.querySelector('[download]').href = episode.src.href;
    audio.src = episode.src.href;
  }
  errorMessage.hidden = true;
  audio.play().catch(error => {
    if (error.name !== 'AbortError' && current === episode) reportAudioError();
  });
}

function reportAudioError() {
  if (!current) return;
  errorMessage.hidden = false;
  const fallback = errorMessage.querySelector('a');
  fallback.hidden = !current.video;
  if (current.video) fallback.href = current.video.href;
}

speed.onchange = () => {
  audio.defaultPlaybackRate = audio.playbackRate = Number(speed.value);
};
audio.addEventListener('ratechange', () => {
  speed.value = String(audio.playbackRate);
});
audio.addEventListener('error', reportAudioError);
audio.addEventListener('play', () => {
  videos.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), new URL(videos.src).origin);
  updateControls();
});
audio.addEventListener('pause', updateControls);
player.querySelector('.close').addEventListener('click', () => {
  audio.pause();
  updateControls();
  current.row.querySelector('.toggle').focus();
  player.hidden = true;
  current = null;
  audio.removeAttribute('src');
  audio.load();
});

function renderEpisode(episode) {
  const row = document.querySelector('#row').content.firstElementChild.cloneNode(true);
  episode.row = row;
  row.querySelector('h3').textContent = episode.title;
  const meta = row.querySelector('.meta');
  meta.textContent = episode.meta.join(' · ');
  const notes = row.querySelector('.notes');
  notes.setAttribute('aria-label', 'Detalles de ' + episode.title);
  notes.onclick = () => openDetails(episode);
  const toggle = row.querySelector('.toggle');
  toggle.setAttribute('aria-label', 'Reproducir ' + episode.title);
  toggle.onclick = () => {
    if (!episode.src) location.assign(episode.video.href);
    else if (current === episode && !audio.paused) audio.pause();
    else play(episode);
  };
  return row;
}

async function loadArchive() {
  const response = await fetch('feed.rss');
  if (!response.ok) throw Error('RSS');
  const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
  const episodes = Array.from(xml.querySelectorAll('item'), readItem).filter(item => item.src || item.video);
  if (!episodes.length) throw Error('RSS');
  document.querySelector('#episodes').replaceChildren(...episodes.map(renderEpisode));

  // Some feed entries have an enclosure but no corresponding MP3 on the host.
  for (const episode of episodes) {
    if (!episode.video) continue;
    if (!episode.src) videoOnly(episode);
    else if (episode.src.origin === location.origin) {
      fetch(episode.src, { method: 'HEAD' }).then(check => {
        if (check.status === 404 || check.status === 410) videoOnly(episode);
      }).catch(() => { /* Keep playback available if HEAD is unsupported. */ });
    }
  }
}

function videoOnly(episode) {
  episode.src = null;
  episode.row.querySelector('.meta').textContent = episode.meta[0] + ' · Solo vídeo';
  const toggle = episode.row.querySelector('.toggle');
  toggle.setAttribute('aria-label', 'Ver en YouTube: ' + episode.title);
  toggle.querySelector('use').setAttribute('href', '#arrow');
}

loadArchive().catch(() => {
  document.querySelector('#episodes p').prepend('No se pudo cargar el archivo. ');
});
