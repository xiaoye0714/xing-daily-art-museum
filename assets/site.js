(() => {
  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  const results = document.getElementById('search-results');
  const count = document.getElementById('result-count');
  const pages = document.getElementById('search-pages');
  const pageSize = 12;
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
  let indexLoaded = false;
  let indexRequest;
  const params = new URLSearchParams(location.search);
  if (params.get('q')) input.value = params.get('q');
  const styleFilter = params.get('style') || '';
  const dateFilter = params.get('date') || '';
  let page = Number(params.get('page')) || 1;

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  const fieldsFor = (item) => item.fields || {
    title: item.title,
    artist: item.artist,
    style: item.style,
    date: item.date,
    body: item.search || ''
  };
  const prepareItem = (item) => {
    const fields = fieldsFor(item);
    return {
      ...item,
      _fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, normalize(value)]))
    };
  };

  const scoreItem = (item, tokens) => {
    const fields = item._fields;
    let score = 0;
    const matched = new Set();

    for (const token of tokens) {
      let tokenScore = 0;
      if (fields.style.includes(token)) {
        tokenScore += 100;
        matched.add('style');
      }
      if (fields.title.includes(token)) {
        tokenScore += 80;
        matched.add('title');
      }
      if (fields.artist.includes(token)) {
        tokenScore += 50;
        matched.add('artist');
      }
      if (fields.date.includes(token)) {
        tokenScore += 30;
        matched.add('date');
      }
      if (fields.body.includes(token)) {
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
    if (!indexLoaded) {
      count.textContent = locale === 'zh' ? '正在载入索引…' : 'Loading the collection…';
      return;
    }
    const normalizedQuery = normalize(input.value);
    const tokens = normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : [];
    const knownStyles = new Set(data.map(item => normalize(item.style)));
    const exactStyleQuery = tokens.length === 1 && knownStyles.has(tokens[0]);

    let scored = data
      .filter(item => (!styleFilter || normalize(item.style) === normalize(styleFilter)) && (!dateFilter || item.date === dateFilter))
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

    // Rank the full index first, then display one page of matches.
    const totalPages = Math.max(1, Math.ceil(scored.length / pageSize));
    page = Math.max(1, Math.min(totalPages, Math.floor(page)));
    const offset = (page - 1) * pageSize;
    const items = scored.slice(offset, offset + pageSize);
    count.textContent = scored.length + ' ' + resultWord;
    if (pages) {
      pages.hidden = totalPages === 1;
      const first = Math.max(1, Math.min(page - 3, totalPages - 6));
      const last = Math.min(totalPages, first + 6);
      const urlForPage = number => {
        const url = new URL(location.href);
        if (input.value.trim()) url.searchParams.set('q', input.value.trim());
        else url.searchParams.delete('q');
        if (number > 1) url.searchParams.set('page', number);
        else url.searchParams.delete('page');
        return url.href;
      };
      const link = (number, label, name) => '<a href="' + esc(urlForPage(number)) + '" data-page="' + number + '"' + (name ? ' aria-label="' + esc(name) + '"' : '') + '>' + label + '</a>';
      const numberLink = number => number === page
        ? '<span class="current-page" aria-current="page">' + number + '</span>'
        : link(number, number, locale === 'zh' ? '第 ' + number + ' 页' : 'Page ' + number);
      const numbers = Array.from({ length: last - first + 1 }, (_, index) => numberLink(first + index)).join('');
      pages.innerHTML = (page > 1 ? link(page - 1, locale === 'zh' ? '上一页' : 'Previous') : '')
        + (first > 1 ? numberLink(1) + (first > 2 ? '<span aria-hidden="true">…</span>' : '') : '')
        + numbers
        + (last < totalPages ? (last < totalPages - 1 ? '<span aria-hidden="true">…</span>' : '') + numberLink(totalPages) : '')
        + (page < totalPages ? link(page + 1, locale === 'zh' ? '下一页' : 'Next') : '');
    }
    results.innerHTML = items.length ? items.map(({ item, matches }) => {
      const matchText = matches.length ? `<p class="search-match">${esc(matchPrefix)}：${esc(matches.join(' · '))}</p>` : '';
      const srcset = item.thumbSmall && item.thumbSmall !== item.thumb ? item.thumbSmall + ' ' + item.thumbSmallWidth + 'w, ' + item.thumb + ' ' + item.thumbWidth + 'w' : '';
      return '<article class="search-result"><a href="' + item.url + '"><img src="' + esc(item.thumbSmall || item.thumb) + '"' + (srcset ? ' srcset="' + esc(srcset) + '" sizes="(max-width:620px) 46vw, (max-width:900px) 30vw, 23vw"' : '') + ' width="' + (item.thumbSmallWidth || item.thumbWidth) + '" height="' + (item.thumbSmallHeight || item.thumbHeight) + '" alt="' + esc(item.title) + '" loading="lazy" decoding="async"><div><p class="eyebrow">' + esc(item.style) + ' · ' + esc(item.date) + '</p><h2>' + esc(item.title) + '</h2><p>' + esc(item.artist) + '</p>' + matchText + '<p class="search-blurb">' + esc(item.blurb) + '</p></div></a></article>';
    }).join('') : '<p>' + esc(noResults) + '</p>';
  };

  const loadIndex = () => {
    if (indexRequest) return indexRequest;
    indexRequest = fetch(indexUrl)
      .then(response => response.json())
      .then(payload => {
        data = payload.map(prepareItem);
        indexLoaded = true;
        render();
      })
      .catch(() => {
        indexRequest = null;
        count.textContent = noResults;
      });
    return indexRequest;
  };

  const scheduleIndex = () => {
    if (params.get('q') || styleFilter || dateFilter) {
      loadIndex();
    } else if ('requestIdleCallback' in window) {
      window.requestIdleCallback(loadIndex, { timeout: 1500 });
    } else {
      window.setTimeout(loadIndex, 250);
    }
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = new URL(location.href);
    if (input.value.trim()) next.searchParams.set('q', input.value.trim());
    else next.searchParams.delete('q');
    page = 1;
    next.searchParams.delete('page');
    history.replaceState({}, '', next);
    if (indexLoaded) render(); else loadIndex();
  });

  input.addEventListener('input', () => { page = 1; if (indexLoaded) render(); else loadIndex(); });
  window.addEventListener('popstate', () => {
    const current = new URLSearchParams(location.search);
    input.value = current.get('q') || '';
    page = Number(current.get('page')) || 1;
    if (indexLoaded) render(); else loadIndex();
  });
  scheduleIndex();
  pages?.addEventListener('click', event => {
    const control = event.target.closest('a[data-page]');
    if (!control || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    page = Number(control.dataset.page);
    history.pushState({}, '', control.href);
    render();
    count.focus();
  });
})();
