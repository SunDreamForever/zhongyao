
const state = {
  items: [],
  meta: { categories: [] },
  currentView: 'home',
  selectedCategory: '',
  search: '',
  favorites: JSON.parse(localStorage.getItem('herb-favorites') || '[]'),
  recent: JSON.parse(localStorage.getItem('herb-recent') || '[]'),
  detailItem: null,
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const els = {
  pageTitle: $('#pageTitle'),
  searchInput: $('#searchInput'),
  clearSearch: $('#clearSearch'),
  quickCategories: $('#quickCategories'),
  categoryList: $('#categoryList'),
  recentList: $('#recentList'),
  favoritePreview: $('#favoritePreview'),
  searchGrid: $('#searchGrid'),
  searchEmpty: $('#searchEmpty'),
  searchCount: $('#searchCount'),
  searchSummary: $('#searchSummary'),
  activeFilters: $('#activeFilters'),
  favoritesGrid: $('#favoritesGrid'),
  favoritesEmpty: $('#favoritesEmpty'),
  statCount: $('#statCount'),
  statCat: $('#statCat'),
  statFav: $('#statFav'),
  detailDialog: $('#detailDialog'),
  detailBack: $('#detailBack'),
  detailImage: $('#detailImage'),
  detailName: $('#detailName'),
  detailCategory: $('#detailCategory'),
  detailTag: $('#detailTag'),
  detailSourceText: $('#detailSourceText'),
  detailSourceBtn: $('#detailSourceBtn'),
  detailNoteWrap: $('#detailNoteWrap'),
  detailNote: $('#detailNote'),
  detailFav: $('#detailFav'),
  themeToggle: $('#themeToggle'),
};

fetch('data.json').then(r => r.json()).then(data => {
  state.items = data.items || [];
  state.meta = data.meta || { categories: [] };
  els.statCount.textContent = state.items.length;
  els.statCat.textContent = state.meta.categories.length;
  renderHome();
  renderCategories();
  renderSearch();
  renderFavorites();
  updateFavoriteCount();
  const params = new URLSearchParams(location.search);
  const id = Number(params.get('id'));
  const view = params.get('view');
  if (view && ['home','categories','search','favorites'].includes(view)) switchView(view, false);
  if (id) {
    const item = state.items.find(x => x.id === id);
    if (item) openDetail(item, false);
  }
});

function saveLocal(){
  localStorage.setItem('herb-favorites', JSON.stringify(state.favorites));
  localStorage.setItem('herb-recent', JSON.stringify(state.recent.slice(0,24)));
}
function updateFavoriteCount(){ els.statFav.textContent = state.favorites.length; }
function simplifySource(source){
  if (!source) return '原始整理图';
  try { return new URL(source).hostname.replace(/^www\./,''); } catch { return source; }
}
function isFavorite(id){ return state.favorites.includes(id); }
function pushRecent(item){
  state.recent = [item.id, ...state.recent.filter(v => v !== item.id)].slice(0, 12);
  saveLocal();
  renderRecent();
}
function toggleFavorite(id){
  state.favorites = isFavorite(id) ? state.favorites.filter(v => v !== id) : [id, ...state.favorites];
  saveLocal();
  updateFavoriteCount();
  renderFavoritePreview();
  renderFavorites();
  if (state.detailItem && state.detailItem.id === id) syncDetailFavorite();
}
function switchView(view, push=true){
  state.currentView = view;
  $$('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  $$('.tab-btn').forEach(v => v.classList.toggle('active', v.dataset.view === view));
  const titleMap = { home:'首页', categories:'分类', search:'搜索', favorites:'收藏' };
  els.pageTitle.textContent = titleMap[view] || '中草药图鉴';
  if (push) {
    const q = new URLSearchParams(location.search);
    q.set('view', view);
    q.delete('id');
    history.pushState({}, '', `${location.pathname}?${q.toString()}`);
  }
}

function cardHTML(item, compact=false){
  return `
    <button class="${compact ? 'mini-herb' : 'result-card'}" type="button" data-id="${item.id}">
      <img src="${item.image}" alt="${item.name}" loading="lazy">
      <div class="${compact ? 'mini-info' : 'info'}">
        ${compact ? '' : `<div class="topline"><span class="muted">${item.category}</span>${item.note ? '<span class="small-tag">网络核对</span>' : ''}</div>`}
        <strong>${item.name}</strong>
        <span>${compact ? item.category : simplifySource(item.source)}</span>
      </div>
    </button>`;
}

function bindOpeners(scope=document){
  scope.querySelectorAll('[data-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.items.find(x => x.id === Number(btn.dataset.id));
      if (item) openDetail(item);
    });
  });
}

function renderHome(){
  renderQuickCategories();
  renderRecent();
  renderFavoritePreview();
}

function categoryCounts(){
  const m = new Map();
  state.items.forEach(i => m.set(i.category, (m.get(i.category)||0)+1));
  return m;
}
function renderQuickCategories(){
  const counts = categoryCounts();
  els.quickCategories.innerHTML = state.meta.categories.slice(0,6).map(cat => `
    <button class="quick-card" type="button" data-cat="${cat}">
      <strong>${cat}</strong>
      <span>${counts.get(cat) || 0} 味药材</span>
    </button>`).join('');
  els.quickCategories.querySelectorAll('[data-cat]').forEach(btn => btn.addEventListener('click', () => {
    state.selectedCategory = btn.dataset.cat;
    state.search = '';
    els.searchInput.value = '';
    switchView('search');
    renderSearch();
  }));
  document.querySelectorAll('[data-switch]').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.switch)));
}
function renderCategories(){
  const counts = categoryCounts();
  els.categoryList.innerHTML = state.meta.categories.map(cat => `
    <button class="category-card" type="button" data-cat="${cat}">
      <div class="row"><strong>${cat}</strong><span class="badge">${counts.get(cat) || 0} 味</span></div>
      <p>点击查看这个分类下的全部药材</p>
    </button>`).join('');
  els.categoryList.querySelectorAll('[data-cat]').forEach(btn => btn.addEventListener('click', () => {
    state.selectedCategory = btn.dataset.cat;
    switchView('search');
    renderSearch();
  }));
}
function renderRecent(){
  const items = state.recent.map(id => state.items.find(x => x.id === id)).filter(Boolean);
  if (!items.length) {
    els.recentList.className = 'h-scroll cards-row empty-inline';
    els.recentList.textContent = '还没有浏览记录';
    return;
  }
  els.recentList.className = 'h-scroll cards-row';
  els.recentList.innerHTML = items.map(item => cardHTML(item, true)).join('');
  bindOpeners(els.recentList);
}
function renderFavoritePreview(){
  const items = state.favorites.slice(0,8).map(id => state.items.find(x => x.id === id)).filter(Boolean);
  if (!items.length) {
    els.favoritePreview.className = 'h-scroll cards-row empty-inline';
    els.favoritePreview.textContent = '还没有收藏';
    return;
  }
  els.favoritePreview.className = 'h-scroll cards-row';
  els.favoritePreview.innerHTML = items.map(item => cardHTML(item, true)).join('');
  bindOpeners(els.favoritePreview);
}

function filteredItems(){
  const keyword = state.search.trim().toLowerCase();
  return state.items.filter(item => {
    const catOk = !state.selectedCategory || item.category === state.selectedCategory;
    const keyOk = !keyword || item.name.toLowerCase().includes(keyword) || item.category.toLowerCase().includes(keyword);
    return catOk && keyOk;
  });
}
function renderSearch(){
  const items = filteredItems();
  els.searchSummary.textContent = state.selectedCategory || (state.search ? '搜索结果' : '全部药材');
  els.searchCount.textContent = `${items.length} 条`;
  const pills = [];
  if (state.selectedCategory) pills.push(`<span class="filter-pill">${state.selectedCategory}</span>`);
  if (state.search) pills.push(`<span class="filter-pill">关键词：${state.search}</span>`);
  els.activeFilters.innerHTML = pills.join('');
  els.searchGrid.innerHTML = items.map(item => cardHTML(item, false)).join('');
  bindOpeners(els.searchGrid);
  els.searchEmpty.classList.toggle('hidden', !!items.length);
}
function renderFavorites(){
  const items = state.favorites.map(id => state.items.find(x => x.id === id)).filter(Boolean);
  els.favoritesGrid.innerHTML = items.map(item => cardHTML(item, false)).join('');
  bindOpeners(els.favoritesGrid);
  els.favoritesEmpty.classList.toggle('hidden', !!items.length);
}

function syncDetailFavorite(){
  els.detailFav.textContent = isFavorite(state.detailItem.id) ? '已收藏' : '收藏';
}
function openDetail(item, push=true){
  state.detailItem = item;
  els.detailImage.src = item.image;
  els.detailImage.alt = item.name;
  els.detailName.textContent = item.name;
  els.detailCategory.textContent = item.category;
  els.detailSourceText.textContent = simplifySource(item.source);
  els.detailTag.classList.toggle('hidden', !item.note);
  els.detailNoteWrap.classList.toggle('hidden', !item.note);
  els.detailNote.textContent = item.note || '';
  if (item.source && /^https?:\/\//i.test(item.source)) {
    els.detailSourceBtn.classList.remove('hidden');
    els.detailSourceBtn.onclick = () => window.open(item.source, '_blank', 'noopener');
  } else {
    els.detailSourceBtn.classList.add('hidden');
    els.detailSourceBtn.onclick = null;
  }
  syncDetailFavorite();
  if (!els.detailDialog.open) els.detailDialog.showModal();
  pushRecent(item);
  if (push) {
    const q = new URLSearchParams(location.search);
    q.set('view', state.currentView);
    q.set('id', item.id);
    history.pushState({}, '', `${location.pathname}?${q.toString()}`);
  }
}
function closeDetail(fromPop=false){
  if (els.detailDialog.open) els.detailDialog.close();
  if (!fromPop) {
    const q = new URLSearchParams(location.search);
    q.delete('id');
    if (!q.get('view')) q.set('view', state.currentView);
    history.pushState({}, '', `${location.pathname}?${q.toString()}`);
  }
}

$$('.tab-btn').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
els.searchInput.addEventListener('input', e => {
  state.search = e.target.value;
  if (state.currentView !== 'search') switchView('search');
  renderSearch();
});
els.clearSearch.addEventListener('click', () => {
  state.search = '';
  els.searchInput.value = '';
  renderSearch();
  els.searchInput.focus();
});
$('#clearRecent').addEventListener('click', () => { state.recent = []; saveLocal(); renderRecent(); });
$('#clearFavorites').addEventListener('click', () => { state.favorites = []; saveLocal(); updateFavoriteCount(); renderFavoritePreview(); renderFavorites(); if (state.detailItem) syncDetailFavorite(); });
els.detailBack.addEventListener('click', () => closeDetail());
els.detailDialog.addEventListener('click', (e) => { if (e.target === els.detailDialog) closeDetail(); });
els.detailFav.addEventListener('click', () => { if (state.detailItem) toggleFavorite(state.detailItem.id); });
window.addEventListener('popstate', () => {
  const params = new URLSearchParams(location.search);
  const view = params.get('view') || 'home';
  switchView(view, false);
  const id = Number(params.get('id'));
  if (id) {
    const item = state.items.find(x => x.id === id);
    if (item) openDetail(item, false);
  } else {
    closeDetail(true);
  }
});

els.themeToggle.addEventListener('click', () => {
  document.documentElement.classList.toggle('dark');
  const dark = document.documentElement.classList.contains('dark');
  localStorage.setItem('herb-theme-app', dark ? 'dark' : 'light');
  els.themeToggle.textContent = dark ? '☀️' : '🌙';
});
(() => {
  const theme = localStorage.getItem('herb-theme-app');
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
    els.themeToggle.textContent = '☀️';
  }
})();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
