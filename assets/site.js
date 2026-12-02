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
  const matchPrefix = locale === 'zh' ? '匹配' : 'Match';
  const matchLabels = locale === 'zh'
    ? { title: '标题', artist: '艺术家', style: '风格', date: '日期', body: '画面内容' }
    : { title: 'title', artist: 'artist', style: 'style', date: 'date', body: 'content' };

  let data = [];
  const params = new URLSearchParams(location.search);
  if (params.get('q')) input.value = params.get('q');
  const styleFilter = params.get('style') || '';

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const fieldsFor = (item) => item.fields || {
    title: item.title,
    artist: item.artist,
    style: item.style,
    date: item.date,
    body: item.search || ''
  };

  const scoreItem = (item, tokens) => {
    const fields = fieldsFor(item);
    let score = 0;
    const matched = new Set();

    for (const token of tokens) {
      let tokenScore = 0;
      if (normalize(fields.style).includes(token)) {
        tokenScore += 100;
        matched.add('style');
      }
      if (normalize(fields.title).includes(token)) {
        tokenScore += 80;
        matched.add('title');
      }
      if (normalize(fields.artist).includes(token)) {
        tokenScore += 50;
        matched.add('artist');
      }
      if (normalize(fields.date).includes(token)) {
        tokenScore += 30;
        matched.add('date');
      }
      if (normalize(fields.body).includes(token)) {
        tokenScore += 10;
        matched.add('body');
      }
      if (!tokenScore) return null;
      score += tokenScore;
    }

    return {
      item,
      score,
      matches: [...matched].map(key => matchLabels[key]).filter(Boolean)
    };
  };

  const render = () => {
    const normalizedQuery = normalize(input.value);
    const tokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
    const knownStyles = new Set(data.map(item => normalize(item.style)));
    const exactStyleQuery = tokens.length === 1 && knownStyles.has(tokens[0]);

    let scored = data
      .filter(item => !styleFilter || item.style === styleFilter)
      .map(item => {
        if (exactStyleQuery) {
          return normalize(item.style) === tokens[0]
            ? { item, score: 100, matches: [matchLabels.style] }
            : null;
        }
        if (!tokens.length) return { item, score: 0, matches: [] };
        return scoreItem(item, tokens);
      })
      .filter(Boolean);

    scored.sort((a, b) =>
      b.score - a.score ||
      b.item.date.localeCompare(a.item.date) ||
      a.item.id.localeCompare(b.item.id)
    );

    const items = scored.slice(0, 100);
    count.textContent = String(items.length) + ' ' + resultWord;
    results.innerHTML = items.length ? items.map(({ item, matches }) => {
      const matchText = matches.length ? `<p class="search-match">${esc(matchPrefix)}：${esc(matches.join(' · '))}</p>` : '';
      return '<article class="search-result"><a href="' + item.url + '"><img src="' + item.thumb + '" alt="' + esc(item.title) + '" loading="lazy"><div><p class="eyebrow">' + esc(item.style) + ' · ' + esc(item.date) + '</p><h2>' + esc(item.title) + '</h2><p>' + esc(item.artist) + '</p>' + matchText + '<p class="search-blurb">' + esc(item.blurb) + '</p></div></a></article>';
    }).join('') : '<p>' + esc(noResults) + '</p>';
  };

  fetch(indexUrl)
    .then(response => response.json())
    .then(payload => {
      data = payload;
      render();
    })
    .catch(() => { count.textContent = noResults; });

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
