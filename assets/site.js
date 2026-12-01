(() => {
  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  const results = document.getElementById('search-results');
  const count = document.getElementById('result-count');
  if (!form || !input || !results || !count) return;
  const locale = results.dataset.locale;
  const indexUrl = results.dataset.index;
  const noResults = locale === 'zh' ? '没有找到匹配作品，换一个关键词试试。' : 'No matching works. Try another term.';
  const resultWord = locale === 'zh' ? '件匹配作品' : 'matching works';
  let data = [];
  const params = new URLSearchParams(location.search);
  if (params.get('q')) input.value = params.get('q');
  const style = params.get('style') || '';
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const render = () => {
    const query = input.value.trim().toLocaleLowerCase();
    const items = data.filter(item => {
      const matchesQuery = !query || item.search.toLocaleLowerCase().includes(query);
      const matchesStyle = !style || item.style === style;
      return matchesQuery && matchesStyle;
    }).slice(0, 100);
    count.textContent = String(items.length) + ' ' + resultWord;
    results.innerHTML = items.length ? items.map(item => '<article class="search-result"><a href="' + item.url + '"><img src="' + item.thumb + '" alt="' + esc(item.title) + '" loading="lazy"><div><p class="eyebrow">' + esc(item.style) + ' · ' + esc(item.date) + '</p><h2>' + esc(item.title) + '</h2><p>' + esc(item.artist) + '</p><p class="search-blurb">' + esc(item.blurb) + '</p></div></a></article>').join('') : '<p>' + esc(noResults) + '</p>';
  };
  fetch(indexUrl).then(r => r.json()).then(payload => { data = payload; render(); }).catch(() => { count.textContent = noResults; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = new URL(location.href);
    if (input.value.trim()) next.searchParams.set('q', input.value.trim());
    else next.searchParams.delete('q');
    history.replaceState({}, '', next);
    render();
  });
  input.addEventListener('input', render);
})();
