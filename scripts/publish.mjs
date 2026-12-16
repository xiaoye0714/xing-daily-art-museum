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
  const brand = isChinese ? '性·每日美术馆' : 'Xing · Daily Art Museum';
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
    ? { brand: '性·每日美术馆', today: '今日', archive: '归档', search: '搜索', switchLanguage: 'English', footer: '每日 20 幅 · 中英双语 · 来源与许可可核查' }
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
  let homeHtml = fs.readFileSync(path.join(site, homeEntry), 'utf8');
  let archiveHtml = fs.readFileSync(path.join(site, archiveEntry), 'utf8');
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
let sitemap = fs.readFileSync(sitemapPath, 'utf8');
const sitemapUrls = [
  `${base}/zh/days/${date}/`, `${base}/en/days/${date}/`,
  ...works.flatMap((work) => [`${base}/zh/artworks/${work.id}/`, `${base}/en/artworks/${work.id}/`]),
];
for (const url of sitemapUrls) {
  if (!sitemap.includes(`<loc>${url}</loc>`)) {
    sitemap = sitemap.replace('</urlset>', `  <url><loc>${url}</loc></url>\n</urlset>`);
  }
}
writeIfChanged('sitemap.xml', sitemap);

// These entry points depend on the current date and must be uploaded even when
// a previous local build already updated the working copy.
for (const relativePath of [
  'assets/search-zh.json',
  'assets/search-en.json',
  'zh/index.html',
  'en/index.html',
  'zh/archive/index.html',
  'en/archive/index.html',
  'sitemap.xml',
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
  await mapLimit([...changedFiles].sort(), 2, async (relativePath) => {
    const content = fs.readFileSync(path.join(site, relativePath)).toString('base64');
    const blob = await ghJson([`repos/${repoName}/git/blobs`, '--method', 'POST'], { content, encoding: 'base64' });
    entries.push({ path: relativePath, mode: '100644', type: 'blob', sha: blob.sha });
  });
  entries.sort((a, b) => a.path.localeCompare(b.path));
  const tree = await ghJson([`repos/${repoName}/git/trees`, '--method', 'POST'], { base_tree: baseSha, tree: entries });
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


