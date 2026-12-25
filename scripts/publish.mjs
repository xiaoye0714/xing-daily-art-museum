import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.resolve(here, '..');
const args = process.argv.slice(2);
const getArg = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const date = getArg('date');
const vault = getArg('vault') ?? 'C:\\Users\\liyeye\\Desktop\\ai\\obsidian\\飞牛共享库\\codex记忆\\项目\\艺术家成长';
const shouldSync = !args.includes('--no-sync');
const repoName = 'xiaoye0714/xing-daily-art-museum';
const base = '/xing-daily-art-museum';

if (!/^\d{4}-\d\d-\d\d$/.test(date ?? '')) {
  throw new Error('Pass --date=YYYY-MM-DD');
}

const sourceDir = path.join(vault, '网络素材', '每日20幅名画-' + date);
const notePath = path.join(vault, '02 每日名画', date.slice(0, 4), date.slice(5, 7), '每日名画-' + date + '.md');
const sources = JSON.parse(fs.readFileSync(path.join(sourceDir, 'sources.json'), 'utf8'));
const note = fs.readFileSync(notePath, 'utf8');
const heading = note.match(/^# 每日名画｜(\d{4}-\d\d-\d\d)｜([^\r\n]+)\r?$/m);
const editionTitles = {
  zh: heading?.[2].trim(),
  en: note.split(/^## /m, 1)[0].match(/^\*\*英文主题\*\*[ \t　]+([^\r\n]+)\r?$/m)?.[1].trim(),
};
const placeholder = /^(?:\d{4}-\d\d-\d\d|今日名画$|每日名画$|当日主题$|(?:a )?daily visual study$)/i;
if (heading?.[1] !== date || Object.values(editionTitles).some((title) => !title || placeholder.test(title))) {
  throw new Error('Add the edition theme to the dated note heading and its English translation on a **英文主题** line.');
}
const blocks = [...note.matchAll(/^## (\d{2})｜([^\r\n]+)\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)];

if (sources.length !== 20 || blocks.length !== 20) {
  throw new Error(`Expected 20 works and matching notes, got ${sources.length} sources and ${blocks.length} note entries`);
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const siteOrigin = 'https://xiaoye0714.github.io';
const defaultOgImage = `${siteOrigin}${base}/assets/museum/${date}/rebuild/${sources[0].local_file}`;
const seoBrands = {
  zh: {
    lang: 'zh-CN',
    locale: 'zh_CN',
    alternateLocale: 'en_US',
    organizationName: '每日审美提升 小野艺术馆',
    siteName: '每日审美提升 小野艺术馆',
    alternateName: ['小野艺术馆', '每日审美提升', '小野艺术馆', 'Xiao Ye’s Art Museum'],
    homeUrl: `${siteOrigin}${base}/zh/`,
    homeTitle: '每日审美提升 小野艺术馆',
    homeDescription: '每日审美提升 小野艺术馆，每天免费开放 20 幅公共领域艺术名画。用构图、色彩、光影、故事与历史做 20 项细读，把艺术赏析变成每天都能坚持的审美训练，帮你提高审美、练出自己的艺术眼光。',
    homeKeywords: '美术馆,艺术,审美,提高审美,每日审美提升 小野艺术馆,每日审美提升 小野艺术馆,每日名画,世界名画,艺术赏析,审美训练',
    archiveTitle: (editionCount) => `每日审美提升 小野艺术馆`,
    archiveDescription: (editionCount) => `每日审美提升 小野艺术馆已收录 ${editionCount} 期、${editionCount * 20} 幅公共领域艺术名画。按日期和主题逛展，从构图、色彩、光影、故事到历史逐幅细读，在每天的艺术赏析中提高审美，建立自己的艺术眼光。`,
    archiveLede: (editionCount) => `已收录 ${editionCount} 期、${editionCount * 20} 幅名画。每一期用 20 幅公共领域艺术名画与 20 项细读，把艺术史变成每天都能进入的审美训练；慢慢看，审美会提高，艺术也会离你更近。`,
    archiveKeywords: '艺术档案馆,名画赏析,艺术史,美术馆,艺术,审美,提高审美,每日审美提升 小野艺术馆,审美训练',
    searchTitle: '艺术搜索｜找艺术家、名画风格，也找提高审美的灵感｜每日审美提升 小野艺术馆',
    searchDescription: '在每日审美提升 小野艺术馆搜索世界名画。按作品标题、艺术家、艺术风格、日期与画面内容查找，每次结果都带你进入 20 项艺术赏析和背后的故事，让提高审美从找到下一幅喜欢的画开始。',
    searchLede: '想找某位画家、某种艺术风格，或一幅记得画面却叫不出名字的名画？输入关键词，从画作、艺术家与审美线索开始，把艺术赏析变成一场随时可以进入的探索。',
    searchKeywords: '艺术搜索,名画搜索,艺术家,艺术风格,名画赏析,美术馆,审美,提高审美,每日审美提升 小野艺术馆',
    dayTitle: (theme) => `${theme}｜20幅艺术名画细读·提高审美｜每日审美提升 小野艺术馆`,
    dayDescription: (theme, tagline) => `${theme}${tagline ? `——${tagline}` : ''}。每日审美提升 小野艺术馆本期细读 20 幅公共领域艺术名画，用构图、色彩、光影与故事带你提高审美，附 20 项艺术赏析、画面故事和创作启发。`,
    artworkTitle: (title, artist) => `${title}｜${artist ? `${artist}｜` : ''}每日审美提升 小野艺术馆`,
    artworkDescription: (title, artist, dateLabel) => `${title}${artist ? `，${artist}` : ''}${dateLabel ? `，${dateLabel}` : ''}。每日审美提升 小野艺术馆用 20 项艺术赏析，从构图、色彩、光影与画面故事带你提高审美，真正看懂这幅世界名画。`,
    logoAlt: '每日审美提升 小野艺术馆',
  },
  en: {
    lang: 'en',
    locale: 'en_US',
    alternateLocale: 'zh_CN',
    organizationName: 'Xiao Ye’s Art Museum · Xing Daily Art Museum',
    siteName: 'Xiao Ye’s Art Museum · Xing Daily Art Museum',
    alternateName: ['Xiao Ye’s Art Museum', 'Xing Daily Art Museum', '小野艺术馆', '每日审美提升'],
    homeUrl: `${siteOrigin}${base}/en/`,
    homeTitle: 'Xiao Ye’s Art Museum｜20 Masterpieces a Day, Art & Aesthetic Insight',
    homeDescription: 'Xiao Ye’s Art Museum · Xing Daily Art Museum opens twenty public-domain masterpieces for free every day. Read composition, colour, light, story and history through 20 close-looking prompts, and turn art appreciation into a daily practice that sharpens your aesthetic eye.',
    homeKeywords: 'art museum,aesthetic,art appreciation,visual literacy,daily art,masterpieces,Xiao Ye Art Museum,每日审美提升 小野艺术馆',
    archiveTitle: (editionCount) => `Art Archive｜${editionCount * 20} Masterpieces to Sharpen Your Aesthetic Eye｜Xiao Ye’s Art Museum`,
    archiveDescription: (editionCount) => `Browse ${editionCount} editions and ${editionCount * 20} public-domain masterpieces at Xiao Ye’s Art Museum. Move through artists, periods and curatorial themes, with twenty close-looking prompts in every edition to sharpen your aesthetic eye.`,
    archiveLede: (editionCount) => `${editionCount} editions, ${editionCount * 20} public-domain artworks. Each edition pairs twenty masterpieces with twenty ways of looking, so art history becomes a daily practice in aesthetic attention.`,
    archiveKeywords: 'art archive,art history,art appreciation,aesthetic,visual literacy,art museum,Xiao Ye Art Museum,每日审美提升 小野艺术馆',
    searchTitle: 'Search Masterpieces｜Artists, Styles & Aesthetic Insight｜Xiao Ye’s Art Museum',
    searchDescription: 'Search the collection at Xiao Ye’s Art Museum by artwork, artist, style, date or visual detail. Find a painting you remember, discover a new favourite and turn looking at art into a daily aesthetic practice.',
    searchLede: 'Looking for an artist, a style, or a painting whose image stays with you? Search by title, maker, date, colour or visual detail and step into the collection.',
    searchKeywords: 'art search,painting search,artists,art styles,art appreciation,aesthetic,art museum,Xiao Ye Art Museum',
    dayTitle: (theme) => `${theme}｜20 Masterpieces, 20-Part Visual Readings｜Xiao Ye’s Art Museum`,
    dayDescription: (theme, tagline) => `${theme}${tagline ? ` — ${tagline}` : ''}. Explore twenty public-domain masterpieces with museum metadata, a twenty-part visual close reading in Chinese and a free bilingual museum experience designed to sharpen your aesthetic eye.`,
    artworkTitle: (title, artist) => `${title}${artist ? ` by ${artist}` : ''}｜Xiao Ye’s Art Museum`,
    artworkDescription: (title, artist, dateLabel) => `${title}${artist ? ` by ${artist}` : ''}${dateLabel ? `, ${dateLabel}` : ''}. Explore this public-domain artwork with museum metadata and the complete twenty-part visual reading in the Chinese edition at Xiao Ye’s Art Museum.`,
    logoAlt: 'Xiao Ye’s Art Museum · Xing Daily Art Museum',
  },
};

function decodeHtml(value) {
  return String(value ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function stripHtml(value) {
  return decodeHtml(String(value ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function firstImageInHtml(html) {
  const src = html.match(/<img\b[^>]*\bsrc="([^"]+)"/i)?.[1];
  if (!src) return defaultOgImage;
  if (/^https?:\/\//i.test(src)) return src;
  return `${siteOrigin}${src.startsWith('/') ? src : `/${src}`}`;
}

function compactSentence(value) {
  return String(value ?? '').trim().replace(/[。.!！]+$/u, '');
}

function seoForPage(language, relativePath, html, editionCount) {
  const config = seoBrands[language];
  const editionTotal = editionCount * 20;
  const canonicalFor = (pathValue) => `${siteOrigin}${base}/${pathValue}`;
  const oldDescription = decodeHtml(html.match(/<meta name="description" content="([^"]*)"/i)?.[1] ?? '');
  let title = relativePath === language + "/index.html" ? config.homeTitle.split("｜")[0] + "｜" + editionTitles[language] + (language === "zh" ? "｜20幅名画" : " | 20 Masterpieces a Day") : config.homeTitle;
  let description = config.homeDescription;
  let keywords = config.homeKeywords;
  let pageType = 'WebPage';
  let ogType = 'website';
  let canonical = config.homeUrl;
  let image = defaultOgImage;
  let pageNode = {};

  if (relativePath === `${language}/index.html`) {
    pageNode = {
      '@type': 'WebPage',
      '@id': `${config.homeUrl}#webpage`,
      url: config.homeUrl,
      name: config.homeTitle,
      description: config.homeDescription,
      isPartOf: { '@id': `${config.homeUrl}#website` },
      about: { '@id': `${siteOrigin}${base}/#organization` },
      inLanguage: config.lang,
      primaryImageOfPage: { '@type': 'ImageObject', url: image },
    };
  } else if (relativePath === `${language}/archive/index.html`) {
    title = config.archiveTitle(editionCount);
    description = config.archiveDescription(editionCount);
    keywords = config.archiveKeywords;
    pageType = 'CollectionPage';
    canonical = canonicalFor(`${language}/archive/`);
    const items = [...html.matchAll(/<a class="edition-row" href="([^"]+)">[\s\S]*?<strong>([\s\S]*?)<\/strong>/g)]
      .map((match, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: match[1].startsWith('http') ? match[1] : `${siteOrigin}${match[1]}`,
        name: stripHtml(match[2]),
      }));
    pageNode = {
      '@type': 'CollectionPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: title,
      description,
      isPartOf: { '@id': `${config.homeUrl}#website` },
      inLanguage: config.lang,
      mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items },
    };
  } else if (relativePath === `${language}/search/index.html`) {
    title = config.searchTitle;
    description = config.searchDescription;
    keywords = config.searchKeywords;
    pageType = 'SearchResultsPage';
    canonical = canonicalFor(`${language}/search/`);
    pageNode = {
      '@type': 'SearchResultsPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: title,
      description,
      isPartOf: { '@id': `${config.homeUrl}#website` },
      inLanguage: config.lang,
      about: { '@type': 'Thing', name: language === 'zh' ? '艺术赏析与世界名画' : 'Art appreciation and masterpieces' },
    };
  } else {
    const dayMatch = relativePath.match(new RegExp(`^${language}/days/(\\d{4}-\\d{2}-\\d{2})/index\\.html$`));
    const artworkMatch = relativePath.match(new RegExp(`^${language}/artworks/([^/]+)/index\\.html$`));
    if (dayMatch) {
      const editionDate = dayMatch[1];
      const theme = stripHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '') || editionTitles[language];
      let tagline = '';
      if (editionDate === date) tagline = currentTaglines[language];
      else if (editionTaglines[editionDate]?.[language]) tagline = editionTaglines[editionDate][language];
      else if (language === 'zh' && oldDescription && oldDescription !== theme && !oldDescription.includes('每日审美提升 小野艺术馆') && !oldDescription.startsWith('二十幅')) tagline = oldDescription;
      else if (language === 'en' && oldDescription && oldDescription !== theme && !oldDescription.includes('Explore twenty public-domain') && !oldDescription.startsWith('Twenty public-domain')) tagline = oldDescription;
      tagline = compactSentence(tagline);
      title = config.dayTitle(theme);
      description = config.dayDescription(theme, tagline);
      keywords = language === 'zh'
        ? `${theme},每日名画,世界名画,艺术赏析,审美,提高审美,美术馆,每日审美提升 小野艺术馆`
        : `${theme},daily art,masterpieces,art appreciation,aesthetic,art museum,Xiao Ye Art Museum`;
      ogType = 'article';
      canonical = canonicalFor(`${language}/days/${editionDate}/`);
      image = firstImageInHtml(html);
      const artworkLinks = [...new Set([...html.matchAll(new RegExp(`href="(${base}/${language}/artworks/art-${editionDate}-\\d{2}/)"`, 'g'))].map((match) => match[1]))];
      pageNode = {
        '@type': 'Article',
        '@id': `${canonical}#article`,
        headline: theme,
        name: title,
        description,
        image: [image],
        datePublished: editionDate,
        dateModified: editionDate,
        inLanguage: config.lang,
        mainEntityOfPage: { '@id': `${canonical}#webpage` },
        author: { '@id': `${siteOrigin}${base}/#organization` },
        publisher: { '@id': `${siteOrigin}${base}/#organization` },
        isPartOf: { '@id': `${config.homeUrl}#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: artworkLinks.length,
          itemListElement: artworkLinks.map((link, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${siteOrigin}${link}`,
          })),
        },
      };
    } else if (artworkMatch) {
      const artworkId = artworkMatch[1];
      const artTitle = stripHtml(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
      const artist = stripHtml(html.match(/<p class="artwork-artist">([\s\S]*?)<\/p>/i)?.[1] ?? '');
      const dateLabel = stripHtml(html.match(/<p class="artwork-style">([\s\S]*?)<\/p>/i)?.[1] ?? '');
      title = config.artworkTitle(artTitle, artist);
      description = config.artworkDescription(artTitle, artist, dateLabel);
      keywords = language === 'zh'
        ? `${artTitle},${artist},名画赏析,艺术赏析,艺术,审美,提高审美,每日审美提升 小野艺术馆`
        : `${artTitle},${artist},art appreciation,aesthetic,visual art,masterpieces,Xiao Ye Art Museum`;
      pageType = 'VisualArtwork';
      ogType = 'article';
      canonical = canonicalFor(`${language}/artworks/${artworkId}/`);
      image = firstImageInHtml(html);
      const artworkDay = artworkId.match(/^art-(\d{4}-\d{2}-\d{2})-/)?.[1];
      pageNode = {
        '@type': 'VisualArtwork',
        '@id': `${canonical}#artwork`,
        url: canonical,
        name: artTitle,
        description,
        image,
        inLanguage: config.lang,
        creator: artist ? { '@type': 'Person', name: artist } : undefined,
        dateCreated: dateLabel.split('·')[0].trim() || undefined,
        artMedium: stripHtml(html.match(/<dt>(?:媒材|Medium)<\/dt><dd>([^<]+)/)?.[1]||'') || undefined,
        license: 'https://creativecommons.org/publicdomain/mark/1.0/',
        isPartOf: artworkDay ? { '@id': `${siteOrigin}${base}/${language}/days/${artworkDay}/#article` } : undefined,
        mainEntityOfPage: { '@id': `${canonical}#webpage` },
        publisher: { '@id': `${siteOrigin}${base}/#organization` },
      };
    }
  }

  const alternateUrl = language === 'zh'
    ? canonical.replace(`${base}/zh/`, `${base}/en/`)
    : canonical.replace(`${base}/en/`, `${base}/zh/`);
  const organizationId = `${siteOrigin}${base}/#organization`;
  const websiteId = `${config.homeUrl}#website`;
  const graph = [
    {
      '@type': 'Organization',
      '@id': organizationId,
      name: config.organizationName,
      alternateName: seoBrands.zh.alternateName,
      url: seoBrands.zh.homeUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${siteOrigin}${base}/assets/favicon.svg`,
      },
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: config.homeUrl,
      name: config.siteName,
      alternateName: config.alternateName,
      description: config.homeDescription,
      inLanguage: config.lang,
      publisher: { '@id': organizationId },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${config.homeUrl}search/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    pageNode,
  ];
  return {
    title,
    description,
    keywords,
    canonical,
    alternateUrl,
    language,
    config,
    ogType,
    image,
    jsonLd: { '@context': 'https://schema.org', '@graph': graph },
  };
}

function renderSeoHead(seo) {
  const { config } = seo;
  const ld = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');
  return [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}">`,
    `<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1">`,
    `<meta name="googlebot" content="index,follow,max-image-preview:large,max-snippet:-1">`,
    `<meta name="author" content="${escapeHtml(config.organizationName)}">`,
    `<meta name="keywords" content="${escapeHtml(seo.keywords)}">`,
    `<link rel="canonical" href="${escapeHtml(seo.canonical)}">`,
    `<link rel="alternate" hreflang="${config.lang}" href="${escapeHtml(seo.canonical)}">`,
    `<link rel="alternate" hreflang="${seo.language === 'zh' ? 'en' : 'zh-CN'}" href="${escapeHtml(seo.alternateUrl)}">`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(seo.language === 'zh' ? seo.canonical : seo.alternateUrl)}">`,
    `<meta property="og:type" content="${seo.ogType}">`,
    `<meta property="og:site_name" content="${escapeHtml(config.siteName)}">`,
    `<meta property="og:locale" content="${config.locale}">`,
    `<meta property="og:locale:alternate" content="${config.alternateLocale}">`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}">`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}">`,
    `<meta property="og:url" content="${escapeHtml(seo.canonical)}">`,
    `<meta property="og:image" content="${escapeHtml(seo.image)}">`,
    `<meta property="og:image:alt" content="${escapeHtml(config.logoAlt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(seo.image)}">`,
    `<script type="application/ld+json">${ld}</script>`,
  ].join('\n  ');
}

function replaceSeoHead(html, seo) {
  let updated = html
    .replace(/[ \t]*<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/[ \t]*<meta\s+(?:name|property)="(?:description|robots|googlebot|author|keywords|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, '')
    .replace(/[ \t]*<link\s+rel="(?:canonical|alternate)"[^>]*>\s*/gi, '')
    .replace(/[ \t]*<script\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '');
  updated = updated.replace('</head>', () => `  ${renderSeoHead(seo)}\n</head>`);
  return updated;
}

function missionSectionHtml(language) {
  if (language === 'zh') {
    return `<section class="museum-shell mission-band" aria-labelledby="museum-mission-title">
      <div><p class="eyebrow">为什么建这座美术馆</p><h2 id="museum-mission-title">让艺术不再遥远，让审美成为每天都能练习的事。</h2></div>
      <p>每日审美提升 小野艺术馆源于一个简单的愿望：把世界名画从展柜和教科书里请出来，放到每天的生活里。每天免费开放 20 幅公共领域名画，不要求你先懂术语，只陪你从构图、色彩、光影、线条、故事与历史一层层看进去。看得多了，审美会提高，艺术也会从“高冷”变成你观察世界、表达自己、继续创作的底气。</p>
    </section>`;
  }
  return `<section class="museum-shell mission-band" aria-labelledby="museum-mission-title">
      <div><p class="eyebrow">Why this museum exists</p><h2 id="museum-mission-title">Art need not feel distant. Aesthetic insight can be practiced every day.</h2></div>
      <p>Xiao Ye’s Art Museum · Xing Daily Art Museum began with a simple wish: bring great art out of glass cases and textbooks and into everyday life. Twenty public-domain masterpieces open here for free each day. You do not need jargon first. We look together at composition, colour, light, line, story and history until art stops feeling remote and begins to sharpen the way you see, feel and create.</p>
    </section>`;
}

function applyVisibleSeoCopy(language, relativePath, html, editionCount) {
  const config = seoBrands[language];
  let updated = html;
  if (relativePath === `${language}/index.html`) {
    const mission = missionSectionHtml(language);
    const missionPattern = /<section class="museum-shell mission-band"[\s\S]*?<\/section>\s*/;
    if (missionPattern.test(updated)) updated = updated.replace(missionPattern, () => `${mission}\n    `);
    else updated = updated.replace(/(<section class="museum-shell archive-preview">)/, (_, tag) => `${mission}\n    ${tag}`);
  } else if (relativePath === `${language}/archive/index.html`) {
    updated = updated.replace(/(<section class="museum-shell archive-head">[\s\S]*?<p class="standfirst">)[\s\S]*?(<\/p>)/, (_, before, after) => `${before}${escapeHtml(config.archiveLede(editionCount))}${after}`);
  } else if (relativePath === `${language}/search/index.html`) {
    updated = updated.replace(/(<section class="museum-shell search-head">[\s\S]*?<p class="standfirst">)[\s\S]*?(<\/p>)/, (_, before, after) => `${before}${escapeHtml(config.searchLede)}${after}`);
  }
  return updated;
}

function walkHtmlFiles(relativeDir) {
  const root = path.join(site, relativeDir);
  if (!fs.existsSync(root)) return [];
  const output = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const relative = `${relativeDir}/${entry.name}`;
    if (entry.isDirectory()) output.push(...walkHtmlFiles(relative));
    else if (entry.name === 'index.html') output.push(relative);
  }
  return output;
}

const learnPath = base + '/zh/learn/looking.html';
const lessons = [
 ['light','光影','为什么同一片白色，有时像水，有时像纸？','先眯起眼睛，找出画面里最亮的三块形状。再睁眼看亮处旁边的颜色。柯罗把一条亮水夹在深树之间，在《信》里则用膝头的浅色托住纸张。遮住周围的暗色，亮处还会那么显眼吗？','2026-12-23-09','远塔与河流','2026-12-23-17','信','只用黑白灰画三块明暗，保持亮部面积不变，把它移到画面边缘。'],
 ['color','色彩','蓝色怎样让一座山退到远处？','先看塞尚画中的松树和高架桥，再看另一幅圣维克多山。少了近处醒目的树干，山脚的黄绿与山峰的蓝紫仍能让眼睛感到距离。试着用手挡住山脚，只看蓝色部分。','2026-12-24-12','圣维克多山与高架桥','2026-12-24-13','圣维克多山','保留相同的山形，交换山脚和山顶的冷暖色。哪一次看起来更远？'],
 ['composition','构图','画面留白怎样改变动作的速度？','看德加把两位舞者放在画面右上角，前面只留地板。再看乐手和学员分别占住对角的《舞蹈课》。一张让眼睛越过空地，另一张让目光在两个人之间折返。','2026-12-21-01','把杆练习','2026-12-21-02','舞蹈课','用纸挡住一半地板。舞鞋离画框近了，你还会觉得它轻吗？'],
 ['gesture','人物','遮住眼睛，怎么判断一个人在看哪里？','先把手指放在屏幕上挡住眼睛。德加画玛丽时，鼻尖和帽缘把方向指向左边。毕沙罗笔下两位农妇一高一低，头部的倾角把她们之间的空地变成了交谈的地方。','2026-12-25-01','玛丽·迪奥','2026-12-25-13','两位年轻农妇','只画头、肩和手臂三根线，让同一人物分别显得在倾听和在走神。']
];
function guidePage(){
 const title='怎样提高审美？从八幅名画学会看画｜每日审美提升 小野艺术馆';
 const desc='每天用十分钟练习看画。对照柯罗、塞尚、德加和毕沙罗的八幅作品，从光影、色彩、构图和人物姿势入手，学会用画面细节说出自己的判断。';
 const url=siteOrigin+learnPath;
 const link=id=>base+'/zh/artworks/art-'+id+'/';
 const panel=(id,label)=>{
  const f=fs.readFileSync(path.join(site,'zh/artworks/art-'+id+'/index.html'),'utf8');
  const img=f.match(/<img[^>]* src="([^"]+)"/)?.[1];
  if(!img || !fs.existsSync(path.join(site,img.slice(base.length)))) throw Error('Missing guide image '+id);
  return '<a href="'+link(id)+'"><img loading="lazy" src="'+img+'" alt="'+label+'">'+label+' ↗</a>';
 };
 const ld={'@context':'https://schema.org','@type':'Article',headline:title,description:desc,url,inLanguage:'zh-CN',author:{'@type':'Organization',name:'每日审美提升 小野艺术馆',url:siteOrigin+base+'/zh/'},about:lessons.flatMap(x=>[4,6].map(k=>({'@type':'VisualArtwork',name:x[k+1],url:siteOrigin+link(x[k])})))};
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${desc}"><link rel="canonical" href="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:url" content="${url}"><meta property="og:image" content="${siteOrigin}${base}/assets/museum/2026-12-21/rebuild/01-436139.jpg"><script type="application/ld+json">${JSON.stringify(ld)}</script><style>body{max-width:920px;margin:auto;padding:28px 5vw 70px;background:#f5f1e7;color:#182527;font:18px/1.85 system-ui}a{color:#90421f;text-underline-offset:5px}nav{display:flex;gap:20px;flex-wrap:wrap}h1,h2{font-family:serif;line-height:1.3;text-wrap:balance}h1{font-size:clamp(34px,5vw,64px)}h2{font-size:clamp(25px,4vw,38px)}section{border-top:1px solid #b9b2a6;margin-top:42px;padding-top:28px}b{color:#924522}div{display:grid;grid-template-columns:1fr 1fr;gap:18px}img{display:block;width:100%;height:clamp(210px,32vw,380px);object-fit:contain;background:#201f1b}aside{background:#ebe3d4;padding:18px;margin-top:22px}@media(max-width:580px){div{grid-template-columns:1fr}img{height:auto}}</style></head><body><nav><a href="${base}/zh/">每日审美提升 小野艺术馆</a><a href="${base}/zh/archive/">往期展览</a></nav><main><h1>怎样提高审美？<br>从八幅名画学会看画</h1><p>先选一对画。用一分钟说出第一眼看到了什么，用三分钟找出让你这样看的线条或颜色，再用六分钟改动一个细节，看看原来的感受还在不在。</p><nav>${lessons.map(x=>'<a href="#'+x[0]+'">'+x[1]+'</a>').join('')}</nav>${lessons.map(([id,k,q,p,a,t,b,u,e],i)=>`<section id="${id}"><b>0${i+1} · ${k}</b><h2>${q}</h2><div>${panel(a,t)}${panel(b,u)}</div><p>${p}</p><aside><b>动手试试　</b>${e}</aside></section>`).join('')}<section><h2>怎样知道自己看得更仔细了？</h2><p>一周后再看同一幅画，补完这句话：“我先看到____，因为____。如果改变____，我会觉得____。” 能指出一个以前忽略的细节，就把它记下来。</p><p>本文由小野艺术馆整理，AI 辅助撰写。作品信息以各作品页所链的大都会艺术博物馆记录为准，观看感受和练习为本站解读。</p><a href="${base}/zh/">去看今日二十幅 →</a></section></main></body></html>`;
}
let artistRows;
function readingLinks(html,relativePath,seo){
 if(!relativePath.startsWith('zh/'))return html;
 html=html.replace(/<!--study-->[\s\S]*?<!--endstudy-->/g,'').replace(/<header class="site-header">/g,'<header class="site-header" data-nosnippet>').replace(/<a class="skip" href=/g,'<a class="skip" data-nosnippet href=');
 const block=s=>'<!--study-->'+s+'<!--endstudy-->';
 const guide='<a href="'+learnPath+'">怎样提高审美？用八幅名画练习光影、色彩、构图与人物观察 →</a>';
 if(['zh/index.html','zh/archive/index.html'].includes(relativePath)||relativePath.includes('/days/')){
  const box=block('<aside class="museum-shell" style="padding-block:1.2rem;line-height:1.8;border-top:1px solid #aaa6"><strong>看画入门　</strong>'+guide+'</aside>');
  if(relativePath==='zh/index.html')return html.replace('<section class="works-section">', box+'<section class="works-section">');
  if(relativePath==='zh/archive/index.html')return html.replace('<h1>每一期都保留下来</h1>','<h1>往期名画展览</h1>').replace('</h1>','</h1>'+box);
  return html.replace('</main>',box+'</main>');
 }
 if(!relativePath.includes('/artworks/'))return html;
 const node=seo.jsonLd['@graph'][2];
 const pick=k=>stripHtml(html.match(new RegExp('<h3>'+k+'</h3>\\s*</div>\\s*<p>([^<]+)</p>'))?.[1]||'').trim();
 const curated={
 'art-2026-12-24-20':'三位牌手的肩膀、帽檐和手臂把视线引向桌心。试着挡住那块浅色桌面，看看三个人还像不像围坐在一起。',
 'art-2026-12-25-01':'看不见玛丽在注视什么，耳边的一粒光却让人停下来。顺着帽檐和鼻梁看，目光会走出画面左侧。',
 'art-2026-12-24-13':'蓝紫色的山脊时断时续，黄绿的田地把山向远处推。遮住山脚，再判断峰顶有多远。',
 'art-2026-12-21-01':'两名舞者挤在右上角，大片地板把我们隔在几步之外。用手挡住一半地板，看脚尖是否还那么轻。',
 'art-2026-12-22-15':'浅色蒸汽几乎吞没了右侧码头。全画最亮的地方，恰好是最没有固定形状的地方。'
 };
 const id=relativePath.split('/')[2];
 const insight=curated[id]||pick('审美与创新'), focus=pick('视觉焦点与观看路径');
 const source=html.match(/href="(https:\/\/(?:www\.)?metmuseum.org\/art\/collection\/search\/\d+)"/)?.[1];
 if(source)node.sameAs=source;
 if(!insight)return html;
 const author=stripHtml(html.match(/class="artwork-artist">([^<]+)/)?.[1]||'');
 seo.description=node.description=[author,'《'+node.name+'》'].join('')+'。'+insight.replace(/[。；;]*$/,'。')+(focus?'观看线索：'+focus:'');
 artistRows ??= JSON.parse(fs.readFileSync(path.join(site,'assets/search-zh.json'),'utf8')).sort((a,b)=>a.id.localeCompare(b.id));
 const peers=artistRows.filter(r=>author && r.artist===author && r.id!==id && /^art-\d{4}-\d{2}-\d{2}-\d{2}$/.test(r.id) && fs.existsSync(path.join(site,'zh/artworks',r.id,'index.html'))).slice(0,2);
 const more=peers.length?'<p>同一作者，换一幅看　'+peers.map(r=>'<a href="'+base+'/zh/artworks/'+r.id+'/">《'+escapeHtml(r.title)+'》</a>').join('　')+'</p>':'';
 const intro=block('<aside style="border-left:3px solid #a74125;padding-left:1em;line-height:1.8;margin:1.4em 0"><strong>看画提示</strong><p>'+escapeHtml(insight)+'</p>'+(focus?'<p>视线怎么走？ '+escapeHtml(focus)+'</p>':'')+'</aside>');
 return html.replace(/(<p class="artwork-style">[^<]*<\/p>)/,'$1'+intro).replace('</main>',block('<aside class="museum-shell" style="padding-block:2rem;line-height:1.9">'+more+guide+'<p>本站解读由 AI 辅助撰写，画面推想与象征含义供讨论。'+(source?'<a href="'+source+'">核对大都会艺术博物馆原始记录 ↗</a>':'请参照作品来源核对馆藏信息。')+'</p></aside>')+'</main>');
}

function applySiteMetadata() {
  const seoVersion = '2026-12-16-keywords-v1';
  const seoMarker = 'seo-meta-version.json';
  const seoMarkerPath = path.join(site, seoMarker);
  const existingMarker = fs.existsSync(seoMarkerPath) ? JSON.parse(fs.readFileSync(seoMarkerPath, 'utf8')) : null;
  const needsFullSync = existingMarker?.version !== seoVersion;
  const editionCount = fs.readdirSync(path.join(site, 'zh', 'days'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name)).length;
  const relativePaths = ['index.html', ...walkHtmlFiles('zh'), ...walkHtmlFiles('en')];
  let changed = 0;
  for (const relativePath of relativePaths) {
    const fullPath = path.join(site, relativePath);
    const before = fs.readFileSync(fullPath, 'utf8');
    const language = relativePath.startsWith('en/') ? 'en' : 'zh';
    let html = relativePath === 'index.html' ? before : applyVisibleSeoCopy(language, relativePath, before, editionCount);
    let seo;
    if (relativePath === 'index.html') {
      const config = seoBrands.zh;
      seo = seoForPage('zh', 'zh/index.html', html, editionCount);
      seo.title = config.homeTitle;
      seo.description = config.homeDescription;
      seo.canonical = config.homeUrl;
      seo.alternateUrl = seoBrands.en.homeUrl;
      seo.jsonLd['@graph'][2] = {
        '@type': 'WebPage',
        '@id': `${config.homeUrl}#webpage`,
        url: config.homeUrl,
        name: seo.title,
        description: seo.description,
        isPartOf: { '@id': `${config.homeUrl}#website` },
        inLanguage: config.lang,
      };
    } else {
      seo = seoForPage(language, relativePath, html, editionCount);
    }
    html = readingLinks(html,relativePath,seo);
    const after = replaceSeoHead(html, seo);
    if (after !== before) changed += 1;
    writeIfChanged(relativePath, after);
    if (needsFullSync || process.env.ART_REFRESH === '1') changedFiles.add(relativePath);
  }
  writeIfChanged(seoMarker, JSON.stringify({ version: seoVersion, pages: relativePaths.length }, null, 2) + '\n');
  console.log(`SEO metadata updated on ${changed} HTML pages (${relativePaths.length} checked)`);
}

const changedFiles = new Set();

function writeFile(relativePath, content) {
  const target = path.join(site, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  changedFiles.add(relativePath.replaceAll('\\', '/'));
}

function writeIfChanged(relativePath, content) {
  const target = path.join(site, relativePath);
  const before = fs.existsSync(target) ? fs.readFileSync(target) : null;
  const after = Buffer.isBuffer(content) ? content : Buffer.from(content);
  if (!before || !before.equals(after)) {
    writeFile(relativePath, content);
    return true;
  }
  return false;
}

function renderBulletSection(markdown) {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^[-*]\s*/, ''))
    .filter(Boolean);
  if (!lines.length) return '';
  return '<ul class="story-lines">' + lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('') + '</ul>';
}

const works = sources.map((metadata, index) => {
  const [, number, title, detail] = blocks[index];
  const filename = metadata.local_file;
  if (Number(number) !== index + 1) throw new Error(`Note order mismatch at ${number}`);
  if (!metadata.isPublicDomain) throw new Error(`Artwork ${number} is not marked Public Domain`);
  if (!/^\d+-\d+\.jpg$/.test(filename) || !filename.endsWith(`-${metadata.objectID}.jpg`)) {
    throw new Error(`Invalid image filename for ${number}: ${filename}`);
  }
  const imagePath = path.join(sourceDir, filename);
  const image = fs.readFileSync(imagePath);
  if (image[0] !== 255 || image[1] !== 216) throw new Error(`Invalid JPEG for ${number}`);
  const analysis = [...detail.matchAll(/^\d+\. \*\*(.*?)\*\*[　\s]+(.*)$/gm)]
    .map((match) => ({ label: match[1].trim(), value: match[2].trim() }));
  if (analysis.length !== 20) throw new Error(`Incomplete 20-point analysis for ${number}`);
  const storyMatch = detail.match(/\*\*画面故事\*\*\s*\n([\s\S]*?)(?=\n\*\*创作参数\*\*|\s*$)/);
  const parametersMatch = detail.match(/\*\*创作参数\*\*\s*\n([\s\S]*)$/);
  return {
    metadata,
    number,
    title,
    detail,
    image,
    analysis,
    story: storyMatch?.[1]?.trim() ?? '',
    parameters: parametersMatch?.[1]?.trim() ?? '',
    id: `art-${date}-${number}`,
  };
});

const assetPrefix = `assets/museum/${date}/rebuild/`;
const genericTaglines = {
  zh: '二十幅公共领域绘画，从构图、色彩、光影与历史语境逐幅观看。',
  en: 'Twenty public-domain paintings, read through composition, colour, light, surface and historical context.',
};
const editionTaglines = {
  '2026-12-15': {
    zh: '从威尼斯的水道到迪耶普海滩，循着水面上的光读画。',
    en: 'From Venetian canals to the beaches of Dieppe, tracing how Homer leaves boats and children in the same shimmering water.',
  },
};
const editionCards = {};

function firstSentenceFromNote(noteText) {
  const opening = noteText.split(/^## \d{2}｜/m, 1)[0];
  const lines = opening
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('**英文主题**') && !line.startsWith('**英文导语**') && !line.startsWith('!['));
  const paragraph = lines.join(' ').trim();
  if (!paragraph || paragraph.startsWith('作品元数据')) return '';
  return paragraph.split(/[。！？]/)[0].trim();
}

const englishLead = note
  .split(/^## /m, 1)[0]
  .match(/^\*\*英文导语\*\*[ \t　]+([^\r\n]+)\r?$/m)?.[1].trim();
const currentTaglines = {
  zh: editionTaglines[date]?.zh ?? (firstSentenceFromNote(note) || genericTaglines.zh),
  en: editionTaglines[date]?.en ?? (englishLead || genericTaglines.en),
};

function archiveRowsFromHtml(html) {
  const rows = new Map();
  const pattern = /<a class="edition-row" href="[^"]*\/days\/(\d{4}-\d{2}-\d{2})\/">([\s\S]*?)<\/a>/g;
  for (const match of html.matchAll(pattern)) {
    const themeHtml = match[2].match(/<strong>([\s\S]*?)<\/strong>/)?.[1] ?? '';
    const taglineHtml = match[2].match(/<small>([\s\S]*?)<\/small>/)?.[1] ?? '';
    if (themeHtml) rows.set(match[1], { themeHtml, taglineHtml });
  }
  return rows;
}

function noteTaglineFor(dateText) {
  const candidate = path.join(vault, '02 每日名画', dateText.slice(0, 4), dateText.slice(5, 7), `每日名画-${dateText}.md`);
  if (!fs.existsSync(candidate)) return '';
  return firstSentenceFromNote(fs.readFileSync(candidate, 'utf8'));
}

function collectEditions(language) {
  const isChinese = language === 'zh';
  const daysRoot = path.join(site, language, 'days');
  const existing = archiveRowsFromHtml(fs.readFileSync(path.join(site, language, 'archive', 'index.html'), 'utf8'));
  const dates = fs.readdirSync(daysRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();

  return dates.map((dateText) => {
    const dayHtml = fs.readFileSync(path.join(daysRoot, dateText, 'index.html'), 'utf8');
    const saved = existing.get(dateText);
    const themeHtml = dayHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? saved?.themeHtml ?? '';
    if (!themeHtml) throw new Error(`Missing edition heading for ${language} ${dateText}`);

    let taglineHtml = saved?.taglineHtml ?? '';
    if (taglineHtml.startsWith('作品元数据') || taglineHtml.startsWith('Twenty public-domain paintings')) taglineHtml = '';
    if (dateText === date) {
      taglineHtml = escapeHtml(currentTaglines[language]);
    } else if (!taglineHtml && isChinese) {
        const tagline = noteTaglineFor(dateText);
        if (tagline) taglineHtml = escapeHtml(tagline);
    }
    return { date: dateText, themeHtml, taglineHtml };
  });
}

function editionRowHtml(language, edition) {
  const isChinese = language === 'zh';
  return `<a class="edition-row" href="${base}/${language}/days/${edition.date}/">
    <time>${edition.date}</time><span><strong>${edition.themeHtml}</strong>${edition.taglineHtml ? `<small>${edition.taglineHtml}</small>` : ''}</span>
    <em>${isChinese ? '20 幅作品' : '20 works'}</em>
  </a>`;
}

function updateHomePage(language, html, editions, currentEdition) {
  const isChinese = language === 'zh';
  const dailyUrl = `${base}/${language}/days/${date}/`;
  const firstWork = works[0];
  const firstTitle = isChinese ? firstWork.title : firstWork.metadata.title;
  const heroImage = `${base}/${assetPrefix}${firstWork.metadata.local_file}`;
  const taglineHtml = escapeHtml(currentTaglines[language]);
  const editionCount = editions.length;
  const totalWorks = editionCount * 20;
  const brand = isChinese ? '每日审美提升 小野艺术馆' : 'Xing · Daily Art Museum';
  const byline = [firstWork.metadata.artistDisplayName, firstWork.metadata.objectDate].filter(Boolean).join(' · ');

  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${brand}｜${currentEdition.themeHtml}</title>`);
  html = html.replace(/(<meta name="dateUpdate" content=")[^"]+(")/, (_, before, after) => `${before}${date}${after}`);
  html = html.replace(/("dateModified":")[^"]+(")/, (_, before, after) => `${before}${date}${after}`);
  html = html.replace(/<link rel="preload" as="image" href="[^"]+" fetchpriority="high">/, () =>
    `<link rel="preload" as="image" href="${heroImage}" fetchpriority="high">`);

  const heroHtml = `<section class="hero museum-shell">
      <a class="hero__visual" href="${dailyUrl}">
        <img src="${heroImage}" alt="${escapeHtml(firstTitle)}" loading="eager" decoding="async" fetchpriority="high">
        <div class="hero__veil"></div>
        <div class="hero__caption"><p class="eyebrow">${date} · 20 ${isChinese ? '幅作品' : 'works'}</p><h1>${currentEdition.themeHtml}</h1><p>${taglineHtml}</p></div>
      </a>
      <div class="hero__copy">
        <p class="eyebrow">${isChinese ? '本期策展' : 'Current Edition'}</p><h2>${escapeHtml(firstTitle)}</h2>
        <p class="byline">${escapeHtml(byline)}</p>
        <p class="standfirst">${taglineHtml}</p>
        <dl class="stats"><div><dt>${editionCount}</dt><dd>${isChinese ? '期专题' : 'editions'}</dd></div><div><dt>${totalWorks}</dt><dd>${isChinese ? '幅作品' : 'works'}</dd></div><div><dt>20</dt><dd>${isChinese ? '项分析' : 'fields'}</dd></div></dl>
        <div class="hero__actions"><a class="button button--dark" href="${dailyUrl}">${isChinese ? '打开完整专题' : 'Open full edition'}</a><a class="button button--line" href="${base}/${language}/search/">${isChinese ? '搜索' : 'Search'}</a></div>
      </div>
    </section>`;
  if (!/<section class="hero museum-shell">[\s\S]*?<\/section>/.test(html)) throw new Error(`Missing home hero section for ${language}`);
  html = html.replace(/<section class="hero museum-shell">[\s\S]*?<\/section>/, () => heroHtml);

  const worksHtml = `<section class="works-section"><div class="museum-shell">
      <div class="section-heading"><div><p class="eyebrow">${date}</p><h2>${isChinese ? '今日二十幅' : 'Twenty works today'}</h2></div><span>${taglineHtml}</span></div>
      <div class="art-grid">${editionCards[language]}</div>
    </div></section>`;
  if (!/<section class="works-section">[\s\S]*?<\/section>/.test(html)) throw new Error(`Missing home works section for ${language}`);
  html = html.replace(/<section class="works-section">[\s\S]*?<\/section>/, () => worksHtml);

  const previewRows = editions.slice(0, 7).map((edition) => editionRowHtml(language, edition)).join('');
  const previewPattern = /(<section class="museum-shell archive-preview">[\s\S]*?<div class="edition-list">)[\s\S]*?(<\/div>\s*<\/section>)/;
  if (!previewPattern.test(html)) throw new Error(`Missing archive preview for ${language}`);
  html = html.replace(previewPattern, (_, before, after) => `${before}${previewRows}${after}`);
  return html;
}

function updateArchivePage(language, html, editions) {
  const isChinese = language === 'zh';
  const editionCount = editions.length;
  const totalWorks = editionCount * 20;
  const statsPattern = isChinese
    ? /(<dl class="stats stats--archive"><div><dt>)\d+(<\/dt><dd>期专题<\/dd><\/div><div><dt>)\d+(<\/dt><dd>幅作品<\/dd><\/div>)/
    : /(<dl class="stats stats--archive"><div><dt>)\d+(<\/dt><dd>editions<\/dd><\/div><div><dt>)\d+(<\/dt><dd>works<\/dd><\/div>)/;
  if (!statsPattern.test(html)) throw new Error(`Missing archive stats for ${language}`);
  html = html.replace(statsPattern, (_, beforeCount, between, afterCount) =>
    `${beforeCount}${editionCount}${between}${totalWorks}${afterCount}`);

  const months = new Map();
  for (const edition of editions) {
    const month = edition.date.slice(0, 7);
    if (!months.has(month)) months.set(month, []);
    months.get(month).push(edition);
  }
  const groups = [];
  for (const [month, items] of months) {
    const countLabel = isChinese
      ? `${items.length} 期专题`
      : `${items.length} edition${items.length === 1 ? '' : 's'}`;
    const visible = items.length > 4 ? items.slice(0, 4) : items;
    const hidden = items.length > 4 ? items.slice(4) : [];
    const more = hidden.length
      ? `<details class="archive-more"><summary>${isChinese ? `查看其余 ${hidden.length} 期` : `Show ${hidden.length} more edition${hidden.length === 1 ? '' : 's'}`}</summary>${hidden.map((edition) => editionRowHtml(language, edition)).join('')}</details>`
      : '';
    groups.push(`<details${groups.length === 0 ? ' open' : ''}><summary><strong>${month}</strong><span>${countLabel}</span></summary><div class="edition-list">${visible.map((edition) => editionRowHtml(language, edition)).join('')}${more}</div></details>`);
  }
  const groupsHtml = `<div class="archive-groups">${groups.join('')}</div>`;
  const groupsPattern = /(<div class="archive-groups">[\s\S]*?<\/div>)(\s*<\/section>\s*<\/main>)/;
  if (!groupsPattern.test(html)) throw new Error(`Missing archive groups for ${language}`);
  html = html.replace(groupsPattern, (_, before, after) => `${groupsHtml}${after}`);
  return html;
}

function page(language, title, suffix, main, description) {
  const otherLanguage = language === 'zh' ? 'en' : 'zh';
  const labels = language === 'zh'
    ? { brand: '每日审美提升 小野艺术馆', today: '今日', archive: '归档', search: '搜索', switchLanguage: 'English', footer: '每日 20 幅 · 中英双语 · 来源与许可可核查' }
    : { brand: 'Xing · Daily Art Museum', today: 'Today', archive: 'Archive', search: 'Search', switchLanguage: '中文', footer: 'Twenty works a day · bilingual catalogue · verifiable sources and licences' };
  return '<!doctype html>\n' +
    `<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description ?? title)}">` +
    `<link rel="canonical" href="${base}/${language}/${suffix}">` +
    `<link rel="alternate" hreflang="${language}" href="${base}/${language}/${suffix}">` +
    `<link rel="alternate" hreflang="${otherLanguage}" href="${base}/${otherLanguage}/${suffix}">` +
    `<link rel="stylesheet" href="${base}/assets/site.css"></head><body>` +
    `<header class="site-header"><a class="wordmark" href="${base}/${language}/">${labels.brand}</a><nav>` +
    `<a href="${base}/${language}/">${labels.today}</a><a href="${base}/${language}/archive/">${labels.archive}</a>` +
    `<a href="${base}/${language}/search/">${labels.search}</a><a href="${base}/${otherLanguage}/${suffix}" lang="${otherLanguage}">${labels.switchLanguage}</a>` +
    `</nav></header><main class="museum-shell">${main}</main>` +
    `<footer class="site-footer"><span>${labels.brand}</span><span>${labels.footer}</span></footer></body></html>`;
}

for (const work of works) {
  writeFile(assetPrefix + work.metadata.local_file, work.image);
}
writeFile(assetPrefix + 'overview.jpg', fs.readFileSync(path.join(sourceDir, 'overview-' + date + '.jpg')));

const dailySuffix = `days/${date}/`;

for (const language of ['zh', 'en']) {
  const isChinese = language === 'zh';
  const editionTitle = editionTitles[language];
  const cards = [];
  const searchRows = [];

  for (const work of works) {
    const metadata = work.metadata;
    const title = isChinese ? work.title : metadata.title;
    const imageUrl = `${base}/${assetPrefix}${metadata.local_file}`;
    const artworkUrl = `${base}/${language}/artworks/${work.id}/`;
    const sourceLink = `<a href="${escapeHtml(metadata.objectURL)}">The Metropolitan Museum of Art · Public Domain</a>`;
    const catalogue = [metadata.artistDisplayName, metadata.objectDate, metadata.medium, metadata.creditLine]
      .filter(Boolean).join(' · ');
    const picture = `<img src="${imageUrl}" alt="${escapeHtml(title)}" loading="lazy">`;
    const download = `<a download href="${imageUrl}">${isChinese ? '下载图片' : 'Download image'}</a>`;
    let analysisHtml = '';
    if (isChinese) {
      analysisHtml = '<div class="analysis-grid">' + work.analysis.map((item, index) =>
        `<article class="analysis-item"><div><span>${String(index + 1).padStart(2, '0')}</span><h3>${escapeHtml(item.label)}</h3></div><p>${escapeHtml(item.value)}</p></article>`
      ).join('') + '</div>';
      if (work.story) analysisHtml += `<section class="story-band"><h2>画面故事</h2>${renderBulletSection(work.story)}</section>`;
      if (work.parameters) analysisHtml += `<section class="story-band"><h2>创作参数</h2>${renderBulletSection(work.parameters)}</section>`;
    } else {
      analysisHtml = `<p class="notice">This English catalogue entry preserves the museum title and metadata. The complete twenty-point visual reading is available in the <a href="${base}/zh/artworks/${work.id}/">Chinese edition</a>.</p>`;
    }
    writeFile(`${language}/artworks/${work.id}/index.html`, page(
      language,
      title,
      `artworks/${work.id}/`,
      `<div class="artwork-hero"><figure class="artwork-figure">${picture}</figure><div class="artwork-copy">` +
      `<p class="eyebrow"><a href="${base}/${language}/${dailySuffix}">${date}</a></p><h1>${escapeHtml(title)}</h1>` +
      `<p class="artwork-artist">${escapeHtml(metadata.artistDisplayName || '')}</p><p class="artwork-style">${escapeHtml(metadata.objectDate || '')}</p>` +
      `<dl class="artwork-facts"><div><dt>${isChinese ? '媒材' : 'Medium'}</dt><dd>${escapeHtml(metadata.medium || '—')}</dd></div>` +
      `<div><dt>${isChinese ? '尺寸' : 'Dimensions'}</dt><dd>${escapeHtml(metadata.dimensions || '—')}</dd></div>` +
      `<div><dt>${isChinese ? '来源' : 'Credit'}</dt><dd>${escapeHtml(metadata.creditLine || '—')}</dd></div>` +
      `<div><dt>${isChinese ? '许可' : 'Licence'}</dt><dd>Public Domain</dd></div></dl>` +
      `<p>${sourceLink} · ${download}</p></div></div><section class="analysis-section">${analysisHtml}</section>`,
      `${title} by ${metadata.artistDisplayName}, ${metadata.objectDate}`
    ));
    cards.push(`<article class="art-card"><a href="${artworkUrl}" class="art-card__image" aria-label="${escapeHtml(title)}">` +
      `<img src="${imageUrl}" width="600" height="750" style="object-fit:contain" alt="${escapeHtml(title)}" loading="lazy" decoding="async">` +
      `<span class="art-card__number">${work.number}</span></a><div class="art-card__meta"><p class="eyebrow">${escapeHtml(metadata.objectDate || '')}</p>` +
      `<h3><a href="${artworkUrl}">${escapeHtml(title)}</a></h3><p>${escapeHtml(metadata.artistDisplayName || '')}</p>` +
      `<p class="art-card__edition"><a href="${base}/${language}/${dailySuffix}">${escapeHtml(editionTitle)}</a></p></div></article>`);
    searchRows.push({
      id: work.id,
      title,
      artist: metadata.artistDisplayName,
      style: metadata.medium,
      date,
      thumb: imageUrl,
      url: artworkUrl,
      blurb: [metadata.artistDisplayName, metadata.objectDate, metadata.medium].filter(Boolean).join(' · '),
      fields: {
        title,
        artist: metadata.artistDisplayName,
        date,
        body: isChinese ? work.analysis.map((item) => item.value).join('\n') : catalogue,
      },
    });
  }

  writeFile(`${language}/${dailySuffix}index.html`, page(
    language,
    editionTitle,
    dailySuffix,
    `<section class="edition-hero"><div class="edition-hero__image"><img src="${base}/${assetPrefix}${works[0].metadata.local_file}" style="object-fit:contain" alt="${escapeHtml(isChinese ? works[0].title : works[0].metadata.title)}"></div>` +
    `<div class="edition-hero__copy"><p class="eyebrow">${isChinese ? '大都会艺术博物馆开放资源' : 'The Met Open Access'}</p><h1 class="edition-heading">${escapeHtml(editionTitle)}</h1>` +
    `<p class="standfirst">${isChinese ? '二十幅公共领域绘画，从构图、色彩、光影、笔触与历史语境逐幅观看。' : 'Twenty public-domain paintings, read through composition, colour, light, surface and historical context.'}</p>` +
    `<p class="byline"><time datetime="${date}">${date}</time> · 20 ${isChinese ? '幅' : 'works'}</p></div></section>` +
    `<section class="works-section works-section--plain"><div class="section-heading"><div><p class="eyebrow">${isChinese ? '本期观看' : 'This edition'}</p><h2>${isChinese ? '今日二十幅' : 'Twenty works'}</h2></div></div><div class="art-grid">${cards.join('')}</div></section>`,
    editionTitle
  ));

  const searchFile = `assets/search-${language}.json`;
  const oldRows = JSON.parse(fs.readFileSync(path.join(site, searchFile), 'utf8'));
  writeFile(searchFile, JSON.stringify([...searchRows, ...oldRows.filter((row) => row.date !== date)]));
  editionCards[language] = cards.join('');

  const latestBlock = `<p class="museum-shell latest-edition" data-rebuilt-edition="${date}"><strong>${isChinese ? '最新一期' : 'Latest edition'}</strong> <a href="${base}/${language}/${dailySuffix}">${escapeHtml(editionTitle)}</a></p>`;
  const homeEntry = `${language}/index.html`;
  const archiveEntry = `${language}/archive/index.html`;
  let homeHtml = fs.readFileSync(path.join(site, homeEntry), 'utf8').replace(/<!--study-->[\s\S]*?<!--endstudy-->/g,'');
  let archiveHtml = fs.readFileSync(path.join(site, archiveEntry), 'utf8').replace(/<!--study-->[\s\S]*?<!--endstudy-->/g,'');
  const latestDate = homeHtml.match(/data-rebuilt-edition="([^"]+)"/)?.[1] ?? archiveHtml.match(/data-rebuilt-edition="([^"]+)"/)?.[1];
  if (!latestDate || latestDate <= date) {
    const editions = collectEditions(language);
    const currentEdition = editions.find((edition) => edition.date === date);
    if (!currentEdition) throw new Error(`Could not find ${date} in the ${language} edition directory`);
    homeHtml = updateHomePage(language, homeHtml, editions, currentEdition);
    archiveHtml = updateArchivePage(language, archiveHtml, editions);
    for (const [entry, html] of [[homeEntry, homeHtml], [archiveEntry, archiveHtml]]) {
      let rendered = html.replace(/<p\b[^>]*data-rebuilt-edition="[^"]+"[^>]*>[\s\S]*?<\/p>/g, '');
      rendered = rendered.replace(/<main\b[^>]*>/, (tag) => tag + latestBlock);
      writeIfChanged(entry, rendered);
    }
  }
}

const sitemapPath = path.join(site, 'sitemap.xml');
const existingSitemap = fs.readFileSync(sitemapPath, 'utf8');
const sitemapUrls = [siteOrigin+learnPath,
  `${siteOrigin}${base}/zh/days/${date}/`, `${siteOrigin}${base}/en/days/${date}/`,
  ...works.flatMap((work) => [`${siteOrigin}${base}/zh/artworks/${work.id}/`, `${siteOrigin}${base}/en/artworks/${work.id}/`]),
];
const existingSitemapUrls = [...existingSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((match) => (match[1].startsWith('/') ? `${siteOrigin}${match[1]}` : match[1]))
  .filter((url) => url.startsWith(`${siteOrigin}${base}/`));
const combinedSitemapUrls = [...new Set([...existingSitemapUrls, ...sitemapUrls])];
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...combinedSitemapUrls.map((url) => `  <url><loc>${url}</loc></url>`),
  '</urlset>',
  '',
].join('\n');
writeIfChanged('sitemap.xml', sitemap);
const sitemapEntries = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g)].map((match) => match[0]);
for (const language of ['zh', 'en']) {
  const languageEntries = sitemapEntries.filter((entry) => entry.includes(`/${language}/`));
  const languageSitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...languageEntries.map((entry) => `  ${entry}`),
    '</urlset>',
    '',
  ].join('\n');
  writeIfChanged(`${language}/sitemap.xml`, languageSitemap);
}
const robotsText = [
  'User-agent: *',
  'Allow: /',
  `Sitemap: ${siteOrigin}${base}/sitemap.xml`,
  `Sitemap: ${siteOrigin}${base}/zh/sitemap.xml`,
  `Sitemap: ${siteOrigin}${base}/en/sitemap.xml`,
  '',
].join('\n');
writeIfChanged('robots.txt', robotsText);
applySiteMetadata();
writeFile('zh/learn/looking.html',guidePage());

// These entry points depend on the current date and must be uploaded even when
// a previous local build already updated the working copy.
for (const relativePath of [
  'index.html',
  'assets/search-zh.json',
  'assets/search-en.json',
  'zh/index.html',
  'en/index.html',
  'zh/archive/index.html',
  'en/archive/index.html',
  'sitemap.xml',
  'zh/sitemap.xml',
  'en/sitemap.xml',
  'robots.txt',
]) {
  changedFiles.add(relativePath);
}

for (const relativePath of ['package.json', 'scripts/publish.mjs', 'README.md', 'assets/site.css']) {
  if (fs.existsSync(path.join(site, relativePath))) changedFiles.add(relativePath);
}

function validateGeneratedSite() {
  const failures = [];
  const requireCheck = (condition, message) => { if (!condition) failures.push(message); };
  for (const language of ['zh', 'en']) {
    const dayPath = path.join(site, language, 'days', date, 'index.html');
    const dayHtml = fs.readFileSync(dayPath, 'utf8');
    requireCheck(dayHtml.includes(`<h1 class="edition-heading">${escapeHtml(editionTitles[language])}</h1>`), `${language} day page missing edition theme`);
    requireCheck(dayHtml.includes(`<time datetime="${date}">${date}</time>`), `${language} day page missing edition date`);
    requireCheck((dayHtml.match(/class="art-card"/g) ?? []).length === 20, `${language} day page does not contain 20 cards`);
    const searchRows = JSON.parse(fs.readFileSync(path.join(site, `assets/search-${language}.json`), 'utf8'));
    requireCheck(searchRows.filter((row) => row.date === date).length === 20, `${language} search index does not contain 20 works`);
    for (const work of works) {
      const artworkPath = path.join(site, language, 'artworks', work.id, 'index.html');
      requireCheck(fs.existsSync(artworkPath), `missing artwork page ${language}/${work.id}`);
      if (!fs.existsSync(artworkPath)) continue;
      const artworkHtml = fs.readFileSync(artworkPath, 'utf8');
      requireCheck(artworkHtml.includes(work.metadata.objectURL), `${language}/${work.id} missing museum source`);
      requireCheck(artworkHtml.includes('Public Domain'), `${language}/${work.id} missing licence`);
      if (language === 'zh') {
        requireCheck((artworkHtml.match(/class="analysis-item"/g) ?? []).length === 20, `${work.id} does not contain 20 analysis points`);
        requireCheck(artworkHtml.includes('画面故事'), `${work.id} missing picture story`);
      }
    }
    for (const entry of [`${language}/index.html`, `${language}/archive/index.html`]) {
      const html = fs.readFileSync(path.join(site, entry), 'utf8');
      const markers = [...html.matchAll(/data-rebuilt-edition="([^"]+)"/g)];
      requireCheck(markers.length === 1 && markers[0][1] >= date, `${entry} has an invalid latest-edition marker`);
    }
    const editionDates = fs.readdirSync(path.join(site, language, 'days'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort();
    const latestEditionDate = editionDates.at(-1);
    if (date === latestEditionDate) {
      const theme = escapeHtml(editionTitles[language]);
      const homeHtml = fs.readFileSync(path.join(site, language, 'index.html'), 'utf8');
      const heroMatch = homeHtml.match(/<section class="hero museum-shell">([\s\S]*?)<\/section>/);
      const worksMatch = homeHtml.match(/<section class="works-section">([\s\S]*?)<\/section>/);
      const archiveHtml = fs.readFileSync(path.join(site, language, 'archive', 'index.html'), 'utf8');
      requireCheck(Boolean(heroMatch), `${language} home page is missing the hero section`);
      requireCheck(Boolean(worksMatch), `${language} home page is missing the works section`);
      if (heroMatch) {
        requireCheck(heroMatch[1].includes(`href="${base}/${language}/days/${date}/"`), `${language} home hero does not link to ${date}`);
        requireCheck(heroMatch[1].includes(`<p class="eyebrow">${date} · 20 `), `${language} home hero still shows a stale date`);
        requireCheck(heroMatch[1].includes(`<h1>${theme}</h1>`), `${language} home hero does not show the edition theme`);
        requireCheck(heroMatch[1].includes(`${assetPrefix}${works[0].metadata.local_file}`), `${language} home hero still shows a stale image`);
      }
      if (worksMatch) {
        requireCheck(worksMatch[1].includes(`<p class="eyebrow">${date}</p>`), `${language} home works section still shows a stale date`);
        requireCheck((worksMatch[1].match(/class="art-card"/g) ?? []).length === 20, `${language} home works section does not contain 20 cards`);
        for (const work of works) {
          requireCheck(worksMatch[1].includes(`${base}/${language}/artworks/${work.id}/`), `${language} home works section is missing ${work.id}`);
        }
      }
      requireCheck(archiveHtml.includes(`href="${base}/${language}/days/${date}/"`), `${language} archive is missing the ${date} edition row`);
      requireCheck(archiveHtml.includes(`<strong>${theme}</strong>`), `${language} archive is missing the latest edition theme`);
      requireCheck(archiveHtml.includes(`<dt>${editionDates.length}</dt>`), `${language} archive has a stale edition count`);
      requireCheck(archiveHtml.includes(`<dt>${editionDates.length * 20}</dt>`), `${language} archive has a stale works count`);
    }
  }
  const sitemapText = fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8');
  requireCheck((sitemapText.match(new RegExp(`/artworks/art-${date}-\\d{2}/`, 'g')) ?? []).length >= 40, 'sitemap does not contain both language versions of all 20 works');
  const allSitemapEntries = [...sitemapText.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g)];
  const allSitemapUrls = allSitemapEntries.map((match) => match[1]);
  requireCheck(allSitemapUrls.every((url) => url.startsWith(`${siteOrigin}${base}/`)), 'main sitemap contains a relative or off-site URL');
  requireCheck(new Set(allSitemapUrls).size === allSitemapUrls.length, 'main sitemap contains duplicate URLs');
  for (const language of ['zh', 'en']) {
    const expectedEntries = allSitemapEntries.filter((match) => match[1].includes(`/${language}/`)).map((match) => match[0]);
    const languageSitemapText = fs.readFileSync(path.join(site, language, 'sitemap.xml'), 'utf8');
    const actualMatches = [...languageSitemapText.matchAll(/<url><loc>([^<]+)<\/loc><\/url>/g)];
    const actualEntries = actualMatches.map((match) => match[0]);
    requireCheck(actualEntries.length === expectedEntries.length, `${language}/sitemap.xml count does not match the main sitemap`);
    requireCheck(actualMatches.every((match) => match[1].startsWith(`${siteOrigin}${base}/`)), `${language}/sitemap.xml contains a relative or off-site URL`);
    requireCheck(actualEntries.every((entry) => entry.includes(`/${language}/`)), `${language}/sitemap.xml contains another language`);
    requireCheck(expectedEntries.every((entry) => actualEntries.includes(entry)), `${language}/sitemap.xml does not cover every ${language} URL`);
    requireCheck(languageSitemapText.includes(`/days/${date}/`), `${language}/sitemap.xml is missing today's edition`);
  }
  const robotsText = fs.readFileSync(path.join(site, 'robots.txt'), 'utf8');
  for (const sitemapUrl of ['sitemap.xml', 'zh/sitemap.xml', 'en/sitemap.xml']) {
    requireCheck(robotsText.includes(`${base}/${sitemapUrl}`), `robots.txt does not advertise ${sitemapUrl}`);
  }
  if (failures.length) throw new Error('Generated site validation failed:\n- ' + failures.join('\n- '));
}

validateGeneratedSite();
async function ghJson(apiArgs, payload) {
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const tempFiles = [];
    try {
      const finalArgs = ['api', ...apiArgs];
      if (payload !== undefined) {
        const temp = path.join(os.tmpdir(), `museum-gh-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
        fs.writeFileSync(temp, JSON.stringify(payload));
        tempFiles.push(temp);
        finalArgs.push('--input', temp);
      }
      const { stdout } = await execFileAsync('gh', finalArgs, {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        timeout: 120_000,
      });
      return stdout.trim() ? JSON.parse(stdout) : null;
    } catch (error) {
      lastError = error;
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, attempt * 1_500));
    } finally {
      for (const temp of tempFiles) fs.rmSync(temp, { force: true });
    }
  }
  throw lastError;
}

async function mapLimit(items, limit, worker) {
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
}

async function publishToGithub() {
  const ref = await ghJson([`repos/${repoName}/git/ref/heads/main`]);
  const baseSha = ref.object.sha;
  const entries = [];
  const all=[...changedFiles].sort();
  let parentTree=baseSha;
  const pages=all.filter(f=>f.endsWith('.html'));
  for(let i=0;i<pages.length;i+=100){
    const batch=pages.slice(i,i+100).map(f=>({path:f,mode:'100644',type:'blob',content:fs.readFileSync(path.join(site,f),'utf8')}));
    const interim=await ghJson([`repos/${repoName}/git/trees`, '--method', 'POST'],{base_tree:parentTree,tree:batch});
    parentTree=interim.sha;
  }
  await mapLimit(all.filter(f=>!f.endsWith('.html')), 2, async (relativePath) => {
    const content = fs.readFileSync(path.join(site, relativePath)).toString('base64');
    const blob = await ghJson([`repos/${repoName}/git/blobs`, '--method', 'POST'], { content, encoding: 'base64' });
    entries.push({ path: relativePath, mode: '100644', type: 'blob', sha: blob.sha });
  });
  entries.sort((a, b) => a.path.localeCompare(b.path));
  const tree = await ghJson([`repos/${repoName}/git/trees`, '--method', 'POST'], { base_tree: parentTree, tree: entries });
  const commit = await ghJson([`repos/${repoName}/git/commits`, '--method', 'POST'], {
    message: `Publish daily art museum ${date}`,
    tree: tree.sha,
    parents: [baseSha],
  });
  await ghJson([`repos/${repoName}/git/refs/heads/main`, '--method', 'PATCH'], { sha: commit.sha, force: false });
  return commit.sha;
}

if (shouldSync) {
  const commit = await publishToGithub();
  console.log(`Published ${changedFiles.size} files to GitHub: ${commit}`);
} else {
  console.log(`Built ${changedFiles.size} files locally (GitHub sync skipped).`);
}


