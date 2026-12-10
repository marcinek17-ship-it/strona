const iconSvg = path => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;
const thumbPath = '<path d="M7 10v12H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h3ZM7 10l5-8a3 3 0 0 1 2 3v3h5a3 3 0 0 1 3 3l-1 8a3 3 0 0 1-3 3H7"/>';
const icons = {
  like:iconSvg(thumbPath),
  dislike:iconSvg(`<g transform="rotate(180 12 12)">${thumbPath}</g>`),
  heart:iconSvg('<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l7.78-7.78a5.5 5.5 0 0 0 0-7.78Z"/>'),
  heartFilled:iconSvg('<path fill="currentColor" d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l7.78-7.78a5.5 5.5 0 0 0 0-7.78Z"/>'),
  fullscreen:iconSvg('<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3"/>'),
  exitFullscreen:iconSvg('<path d="M8 3v5H3M16 3v5h5M3 16h5v5M21 16h-5v5"/>')
};

document.querySelectorAll('[data-fullscreen]').forEach(button=>{
  const stage=document.getElementById(button.getAttribute('data-fullscreen'));
  if(!stage || !stage.requestFullscreen){button.hidden=true;return}
  const frame=stage.querySelector('iframe');
  button.classList.add('icon-button');
  button.innerHTML=icons.fullscreen;
  button.setAttribute('aria-label','Pełny ekran');
  button.title='Pełny ekran';
  button.addEventListener('click',async()=>{
    try{
      if(document.fullscreenElement===stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    }catch(error){console.warn('Pełny ekran jest niedostępny',error)}
  });
  document.addEventListener('fullscreenchange',()=>{
    const active=document.fullscreenElement===stage;
    const label=active?'Zamknij pełny ekran':'Pełny ekran';
    button.innerHTML=active?icons.exitFullscreen:icons.fullscreen;
    button.setAttribute('aria-label',label);
    button.title=label;
    button.setAttribute('aria-pressed',String(active));
    frame?.contentWindow?.postMessage({type:'gierki:fullscreen',active},'*');
  });
});

const gameCatalog = [
  {id:'fruit',slug:'fruit-fusion',name:'Fruit Fusion',kind:'Logiczna',thumbnail:'fruit-fusion-thumbnail.svg'},
  {id:'core',slug:'core-breaker',name:'Core Breaker',kind:'Zręcznościowa',thumbnail:'core-breaker-thumbnail.svg'},
  {id:'blocks',slug:'kolorowe-bloki',name:'Kolorowe Bloki',kind:'Logiczna',thumbnail:'kolorowe-bloki-thumbnail.svg'},
  {id:'warehouse',slug:'warehouse-company',name:'Warehouse Company',kind:'Symulacja',thumbnail:'warehouse-company-thumbnail.svg'},
  {id:'tower',slug:'tower-stack',name:'Tower Stack',kind:'Zręcznościowa',thumbnail:'tower-stack-thumbnail.svg'},
  {id:'2048',slug:'2048-nexus',name:'2048 Nexus',kind:'Logiczna',thumbnail:'2048-nexus-thumbnail.svg'},
  {id:'mines',slug:'minesweeper-pro',name:'Minesweeper',kind:'Logiczna',thumbnail:'minesweeper-thumbnail.svg'},
  {id:'ludo',slug:'ludo',name:'Ludo',kind:'Planszowa',thumbnail:'ludo-thumbnail.svg'},
  {id:'tic',slug:'kolko-i-krzyzyk',name:'Kółko i krzyżyk',kind:'Logiczna',thumbnail:'kolko-i-krzyzyk-thumbnail.svg'},
  {id:'bird',slug:'ptasi-lot',name:'Ptasi Lot',kind:'Zręcznościowa',thumbnail:'ptasi-lot-thumbnail.svg'},
  {id:'down-ball',slug:'kulka-w-dol',name:'Kulka w Dół',kind:'Zręcznościowa',thumbnail:'kulka-w-dol-preview-thumbnail.svg'},
  {id:'orbit',slug:'orbit-hop',name:'Orbit Hop',kind:'Zręcznościowa',thumbnail:'orbit-hop-thumbnail.svg'},
  {id:'prism',slug:'prism-breaker',name:'Prism Breaker',kind:'Zręcznościowa',thumbnail:'prism-breaker-thumbnail.svg'},
  {id:'water-sort',slug:'water-sort-puzzle',name:'Water Sort Puzzle',kind:'Logiczna',thumbnail:'water-sort-puzzle-thumbnail.svg'},
  {id:'golf',slug:'one-shot-golf',name:'One Shot Golf',kind:'Zręcznościowa',thumbnail:'one-shot-golf-thumbnail.svg'},
  {id:'snake',slug:'neon-viper',name:'Neon Viper',kind:'Zręcznościowa',thumbnail:'neon-viper-thumbnail.svg'}
];

function shuffledGames(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  
// Recommendation policy: currently random. Later, similar genres can be ranked here.
function selectRecommendations(catalog, activeId) {
  return shuffledGames(catalog.filter(game => game.id !== activeId));
}

const pageLayout = document.querySelector('.page-layout');
const gameColumn = pageLayout?.querySelector('.game-column');
const rightRecommendations = pageLayout?.querySelector('.recommendations');
const currentGameId = document.querySelector('.game-stage')?.dataset.game;
const currentGame = gameCatalog.find(game => game.id === currentGameId);

const stageActions = document.querySelector('.stage-actions');
if (stageActions && currentGame) {
  const preferenceKey = `gierki-game-preference-${currentGameId}`;
  const preference = {favorite:false, reaction:null};
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey));
    if (saved && typeof saved.favorite === 'boolean') preference.favorite = saved.favorite;
    if (saved && ['up', 'down'].includes(saved.reaction)) preference.reaction = saved.reaction;
  } catch (_) { /* Przyciski działają także bez dostępu do zapisu. */ }

  function makeReactionButton(icon, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stage-button icon-button reaction-button';
    button.innerHTML = icon;
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
  }

  const likeButton = makeReactionButton(icons.like, 'Lubię');
  const dislikeButton = makeReactionButton(icons.dislike, 'Nie lubię');
  const favoriteButton = makeReactionButton(icons.heart, 'Dodaj do ulubionych');
  stageActions.prepend(likeButton, dislikeButton, favoriteButton);

  function renderPreference() {
    likeButton.setAttribute('aria-pressed', String(preference.reaction === 'up'));
    dislikeButton.setAttribute('aria-pressed', String(preference.reaction === 'down'));
    favoriteButton.setAttribute('aria-pressed', String(preference.favorite));
    favoriteButton.innerHTML = preference.favorite ? icons.heartFilled : icons.heart;
    const favoriteLabel = preference.favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych';
    favoriteButton.setAttribute('aria-label', favoriteLabel);
    favoriteButton.title = favoriteLabel;
  }

  function savePreference() {
    try { localStorage.setItem(preferenceKey, JSON.stringify(preference)); }
    catch (_) { /* Brak zapisu nie blokuje wyboru. */ }
    renderPreference();
  }

  likeButton.addEventListener('click', () => {
    preference.reaction = preference.reaction === 'up' ? null : 'up';
    savePreference();
  });
  dislikeButton.addEventListener('click', () => {
    preference.reaction = preference.reaction === 'down' ? null : 'down';
    savePreference();
  });
  favoriteButton.addEventListener('click', () => {
    preference.favorite = !preference.favorite;
    savePreference();
  });
  renderPreference();
}

const gameDetails = gameColumn?.querySelector('.game-details');
if (gameDetails && currentGame) {
  const descriptionNodes = [...gameDetails.children].filter(element => element.tagName !== 'H1' && !element.hasAttribute('data-how-to-play'));
  const howToPlayNodes = [...gameDetails.children].filter(element => element.hasAttribute('data-how-to-play'));
  const stageTitle = gameColumn.querySelector('.stage-bar .stage-title');
  const stageInfo = document.createElement('div');
  stageInfo.className = 'stage-info';
  const heading = document.createElement('h1');
  heading.className = 'stage-title';
  heading.id = 'game-title';
  heading.textContent = stageTitle?.textContent || currentGame.name;
  const controls = document.createElement('div');
  controls.className = 'info-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Informacje o grze');
  const panel = document.createElement('div');
  panel.className = 'info-panel';
  panel.id = 'info-panel';
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-hidden', 'true');
  panel.inert = true;
  const inner = document.createElement('div');
  inner.className = 'info-panel-inner';
  const body = document.createElement('div');
  body.className = 'info-panel-body';
  inner.appendChild(body);
  panel.appendChild(inner);
  let openKey = null;

  [['description', 'Opis'], ['how-to-play', 'Jak grać']].forEach(([key, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'info-toggle';
    button.id = `info-toggle-${key}`;
    button.textContent = label;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', panel.id);
    controls.appendChild(button);

    button.addEventListener('click', () => {
      openKey = openKey === key ? null : key;
      controls.querySelectorAll('.info-toggle').forEach(toggle => {
        toggle.setAttribute('aria-expanded', String(toggle === button && openKey !== null));
      });
      if (openKey === 'description') body.replaceChildren(...descriptionNodes);
      else if (openKey === 'how-to-play') body.replaceChildren(...howToPlayNodes);
      panel.classList.toggle('is-open', openKey !== null);
      gameDetails.classList.toggle('is-open', openKey !== null);
      panel.setAttribute('aria-hidden', String(openKey === null));
      panel.inert = openKey === null;
      if (openKey !== null) panel.setAttribute('aria-labelledby', button.id);
      else panel.removeAttribute('aria-labelledby');
    });
  });

  stageInfo.append(heading, controls);
  stageTitle?.replaceWith(stageInfo);
  gameDetails.removeAttribute('aria-label');
  gameDetails.setAttribute('aria-labelledby', heading.id);
  gameDetails.replaceChildren(panel);
}

if (pageLayout && gameColumn && rightRecommendations && currentGame) {
  const leftRecommendations = document.createElement('aside');
  leftRecommendations.className = 'recommendations recommendations-left';
  leftRecommendations.setAttribute('aria-label', 'Inne gry po lewej');
  rightRecommendations.classList.add('recommendations-right');
  rightRecommendations.setAttribute('aria-label', 'Inne gry po prawej');

  function makeRecommendation(game) {
    const link = document.createElement('a');
    link.className = 'recommendation';
    link.href = `../${game.slug}/index.html`;
    const art = document.createElement('span');
    art.className = 'recommendation-art';
    const image = document.createElement('img');
    image.src = `../../assets/${game.thumbnail}`;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    art.appendChild(image);
    const name = document.createElement('span');
    name.className = 'recommendation-name';
    name.textContent = game.name;
    const info = document.createElement('span');
    info.className = 'recommendation-info';
    info.append(name);
    link.setAttribute('aria-label', game.name);
    link.append(art, info);
    return link;
  }

  function fillRecommendations(side, title, games) {
    side.replaceChildren();
    const heading = document.createElement('h2');
    heading.textContent = title;
    const list = document.createElement('div');
    list.className = 'recommendation-list';
    games.forEach(game => list.appendChild(makeRecommendation(game)));
    side.append(heading, list);
  }

  let previousIds = [];
  function renderRecommendations() {
    const otherGames = selectRecommendations(gameCatalog, currentGameId);
    if (otherGames.length > 1 && otherGames.every((game, i) => game.id === previousIds[i])) otherGames.push(otherGames.shift());
    previousIds = otherGames.map(game => game.id);
    fillRecommendations(leftRecommendations, 'Inne gry', otherGames.slice(0, 3));
    fillRecommendations(rightRecommendations, 'Graj dalej', otherGames.slice(3));
  }
  pageLayout.insertBefore(leftRecommendations, gameColumn);
  renderRecommendations();
  window.addEventListener('pageshow', event => {
    if (event.persisted) renderRecommendations();
  });
}

const footerInner = document.querySelector('.site-footer .shell');
if (footerInner) {
  const links = document.createElement('nav');
  links.setAttribute('aria-label', 'Informacje o stronie');
  [['O stronie', '../../o-stronie.html'], ['Polityka prywatności', '../../polityka-prywatnosci.html'], ['Warunki korzystania', '../../regulamin.html'], ['Kontakt', '../../kontakt.html']].forEach(([label, href]) => {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    links.appendChild(link);
  });
  footerInner.appendChild(links);
}
