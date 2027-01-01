// 门户数据文案（B1b）：明星球员奖项、驾驶舱数据标签、赛程提示、路由标题
// 运行：node --test tests/portalDataCopy.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { statsHeaderKey } from '../src/stores/statsHeaderKeys.js';
import { ACTIONS as TRACK_ACTIONS } from '../src/domain/analytics/featureCatalog.js';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));
const locales = Object.fromEntries(
  ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'].map((l) => [l, readJson(`../src/locales/${l}.json`)])
);

const starPlayers = read('../src/views/portal/StarPlayers.js');
const clubhouse = read('../src/views/portal/PortalClubhouse.vue');
const clubhousePlayerStats = read('../src/components/portal/ClubhousePlayerStats.vue');
const clubhouseHonors = read('../src/components/portal/ClubhouseHonors.vue');
const clubhouseSharePanel = read('../src/components/portal/ClubhouseSharePanel.vue');
const clubhouseImagePreview = read('../src/components/portal/ClubhouseImagePreview.vue');
const teamDetail = read('../src/views/portal/PortalTeamDetail.js');
const events = read('../src/views/portal/PortalEvents.js');
const filterBar = read('../src/components/portal/PortalScheduleFilterBar.js');
const scheduleTable = read('../src/components/admin/EventScheduleListTable.js');
const legacyMeta = read('../src/router/legacy-meta.js');
const noticeDetail = read('../src/views/portal/NoticeDetail.js');
const announcementDoc = read('../src/views/portal/AnnouncementDoc.js');
const playerCard = read('../src/components/portal/ClubhousePlayerCard.vue');
const fieldingTable = read('../src/components/admin/GameDetailFieldingTable.vue');

test('明星球员奖项使用 i18n 而不直接渲染中文 award', () => {
  assert.ok(starPlayers.includes('AWARD_KEY_BY_CN'), '缺少奖项中文名到 key 的映射');
  assert.ok(starPlayers.includes('function awardText(row)'), '缺少 awardText');
  assert.ok(starPlayers.includes('function winnerText(row)'), '缺少 winnerText');
  assert.ok(starPlayers.includes('awardText(a)'), '奖项列未接入 awardText');
  assert.ok(starPlayers.includes('winnerText(a)'), '得主列未接入 winnerText');
  assert.ok(starPlayers.includes("o('starPlayers.awards.pending')"), '待公布未走 i18n');
  const awardKeys = Object.keys(locales['zh-CN'].starPlayers.award);
  assert.equal(awardKeys.length, 23, '奖项词条数量应为 23');
  const mapBody = starPlayers.match(/AWARD_KEY_BY_CN=\{([\s\S]*?)\};/);
  assert.ok(mapBody, '无法解析 AWARD_KEY_BY_CN');
  const mappedKeys = [...mapBody[1].matchAll(/:\s*'([a-z0-9]+)'/g)].map((match) => match[1]);
  assert.equal(mappedKeys.length, 23, '奖项映射键数量应为 23');
  for (const locale of Object.keys(locales)) {
    const award = locales[locale].starPlayers.award;
    assert.ok(award, `${locale} 缺少 starPlayers.award`);
    for (const key of new Set([...awardKeys, ...mappedKeys])) {
      assert.ok(award[key], `${locale} 缺少 starPlayers.award.${key}`);
    }
    assert.ok(locales[locale].starPlayers.awards.pending, `${locale} 缺少 awards.pending`);
  }
});

test('驾驶舱数据标签走 stats.col/stats.colEn，术语不再硬编码', () => {
  assert.ok(clubhouse.includes('useI18n'), '驾驶舱未接入 i18n');
  assert.ok(clubhouse.includes('statMatrixLabel'), '缺少 statMatrixLabel');
  const matrixKeys = ['obp', 'slg', 'ops', 'h', 'sb', 'bb', 'era', 'whip', 'pitchSo', 'w', 'sv', 'ip', 'tcPct', 'tc', 'po', 'a', 'e', 'dp'];
  for (const key of matrixKeys) {
    assert.ok(clubhouse.includes(`statMatrixLabel('${key}')`), `驾驶舱数据标签未接入 ${key}`);
  }
  for (const locale of Object.keys(locales)) {
    for (const key of matrixKeys) {
      assert.ok(locales[locale].stats.col[key], `${locale} 缺少 stats.col.${key}`);
      assert.ok(locales[locale].stats.colEn[key], `${locale} 缺少 stats.colEn.${key}`);
    }
  }
  assert.ok(!clubhouse.includes("'上垒率 OBP'"), '驾驶舱仍硬编码上垒率');
  assert.ok(!clubhouse.includes("'防御率 ERA'"), '驾驶舱仍使用防御率旧词');
  assert.ok(!clubhouse.includes("'刺杀 PO'"), '驾驶舱仍使用刺杀旧词');
  assert.ok(!clubhouse.includes("'夺三振 SO'"), '驾驶舱仍使用夺三振旧词');
  assert.ok(!clubhouse.includes("'救援 SV'"), '驾驶舱仍使用救援旧词');
  assert.ok(!clubhouse.includes("'保送 BB'"), '驾驶舱仍使用保送旧词');
});

test('球队详情/赛事页的缺日期提示与展开 aria 走 i18n', () => {
  for (const source of [teamDetail, events]) {
    assert.ok(source.includes('events.missingDateHint'), '缺日期提示未走 i18n');
    assert.ok(source.includes('events.collapseScheduleAria'), 'aria 收起未走 i18n');
    assert.ok(source.includes('events.expandScheduleAria'), 'aria 展开未走 i18n');
    assert.ok(source.includes('events.pdfUndated'), '缺日期分组名未走 i18n');
  }
  assert.ok(!teamDetail.includes('场比赛未填写比赛日或开始时间'), '球队详情仍有硬编码缺日期提示');
  assert.ok(!events.includes('场比赛未填写比赛日或开始时间'), '赛事页仍有硬编码缺日期提示');
  assert.ok(scheduleTable.includes('events.pdfUndated'), '列表分组表头未走 i18n');
  assert.ok(!scheduleTable.includes('未指定日期'), '列表分组表头仍有硬编码');
  for (const locale of Object.keys(locales)) {
    const hint = locales[locale].events.missingDateHint;
    assert.ok(hint, `${locale} 缺少 events.missingDateHint`);
    assert.ok(hint.includes('{n}') && hint.includes('{group}'), `${locale} 缺 {n}/{group}`);
    assert.ok(locales[locale].events.pdfUndated, `${locale} 缺少 pdfUndated`);
    assert.ok(locales[locale].events.expandScheduleAria.includes('{name}'), `${locale} 展开 aria 缺 {name}`);
    assert.ok(locales[locale].events.collapseScheduleAria.includes('{name}'), `${locale} 收起 aria 缺 {name}`);
  }
});

test('赛程特殊情况标记走 i18n', () => {
  assert.ok(filterBar.includes('events.specialResult'), '特殊情况未走 i18n');
  assert.ok(!filterBar.includes('"特殊情况"'), '赛程栏仍有硬编码特殊情况');
  for (const locale of Object.keys(locales)) {
    assert.ok(locales[locale].events.specialResult, `${locale} 缺少 events.specialResult`);
  }
});

test('门户路由标题键覆盖联盟/我的主场/介绍/欢迎页', () => {
  for (const [name, key] of [
    ['PortalLeagues', 'route.leagues'],
    ['PortalClubhouse', 'route.clubhouse'],
    ['PortalIntro', 'route.intro'],
    ['PortalWelcome', 'route.welcome']
  ]) {
    assert.ok(legacyMeta.includes(`${name}: "${key}"`), `${name} 未映射 ${key}`);
    for (const locale of Object.keys(locales)) {
      assert.ok(locales[locale].route[key.split('.')[1]], `${locale} 缺少 ${key}`);
    }
  }
});

test('驾驶舱 clubhouse.* 三语齐全、源码引用与词条一一对应', () => {
  const referenced = new Set();
  for (const source of [clubhouse, clubhousePlayerStats, clubhouseHonors, clubhouseSharePanel, clubhouseImagePreview]) {
    for (const match of source.matchAll(/['"](clubhouse\.[^'"]+)['"]/g)) {
      // 用户行为埋点动作 key（featureCatalog ACTIONS，如 clubhouse.share_open）是采集标识，不是 i18n 词条
      if (Object.prototype.hasOwnProperty.call(TRACK_ACTIONS, match[1])) continue;
      referenced.add(match[1]);
    }
  }

  const flat = (obj, prefix = '', out = {}) => {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) flat(value, path, out);
      else out[path] = value;
    }
    return out;
  };
  const zhFlat = flat(locales['zh-CN']);
  const zhKeys = Object.keys(zhFlat).filter((key) => key.startsWith('clubhouse.'));
  const zhKeySet = new Set(zhKeys);
  // Issue #856：新增 clubhouse.header.myPage / clubhouse.quickLinks.myPage 两个 MY PAGE 入口词条（261 → 263）
  // Issue #862：新增 clubhouse.header.superEditBadge 超管编辑标识（263 → 264）
  // Issue #877：个人主页去掉 clubhouse.common.notFilled 与编辑弹窗选秀/首秀词条（264 → 261）
  // Issue #880：新增布局设置可见范围/画布入口/保存提示 5 个词条（261 → 266）
  // Issue #875：打击落点安打标记改为 1/2/3/H，移除不再使用的 clubhouse.spray.hits 词条（266 → 265）
  assert.equal(zhKeys.length, 265, '驾驶舱词条数量应为 265');
  assert.deepEqual(referenced, zhKeySet, '驾驶舱词条应与源码引用一一对应');
  for (const locale of ['zh-CN', 'zh-TW', 'en']) {
    const localeFlat = flat(locales[locale]);
    const localeKeys = Object.keys(localeFlat).filter((key) => key.startsWith('clubhouse.'));
    assert.deepEqual(new Set(localeKeys), zhKeySet, `${locale} clubhouse 键集合不一致`);
    for (const key of zhKeys) {
      assert.ok(localeFlat[key], `${locale} 缺少 ${key}`);
    }
  }
  assert.ok(!/[\u4e00-\u9fff]/.test(JSON.stringify(locales.en.clubhouse)), '英文驾驶舱仍有中文');
  assert.ok(clubhouse.includes('next.shortLabel'), '里程碑英文未使用缩写标签');
  assert.ok(!clubhouse.includes("translate('clubhouse.milestones.nextStop'"), '里程碑下一站标签被重复拼接');
  assert.ok(!clubhouse.includes('milestoneData.note'), '里程碑固定说明仍优先取后端中文');
  assert.match(clubhouse, /\.page-head\s*\{[^}]*flex-wrap:\s*wrap/, '页头未允许换行');
  assert.match(clubhouse, /\.page-actions\s*\{[^}]*flex-wrap:\s*wrap/, '头部按钮未允许换行');
});

test('个人主场评价隐藏分位数数字：模板不输出 percentile，雷达 aria 不播报百分位', () => {
  // Issue #792：百分位数字仅在接口与雷达几何计算中保留，界面先隐藏（预留后续 VIP 功能）
  assert.ok(!clubhouse.includes('radar-axis-pct'), '雷达轴仍渲染 P 分位标签');
  assert.ok(!clubhouse.includes('label.pctY'), '雷达标签仍预留分位行坐标');
  assert.ok(!clubhouse.includes('{{ axis.percentile }}'), '指标矩阵仍输出分位数字');
  assert.ok(!clubhouse.includes('card.strongest.percentile') && !clubhouse.includes('card.weakest.percentile'),
    '强项/提升仍输出分位数字');
  const ariaStart = clubhouse.indexOf('function radarAria(card)');
  assert.ok(ariaStart >= 0, '找不到 radarAria');
  const ariaBody = clubhouse.slice(ariaStart, clubhouse.indexOf('\n}', ariaStart));
  assert.ok(!ariaBody.includes('percentile'), '雷达 aria-label 仍播报百分位');
  for (const [lang, expected] of [['zh-CN', '{label}{value}'], ['zh-TW', '{label}{value}'], ['en', '{label} {value}']]) {
    assert.equal(locales[lang].clubhouse.card.radarAxis, expected, `${lang} radarAxis 仍含百分位口播`);
  }
  // 雷达几何与强项/提升排序仍使用百分位（数据保留，便于后续恢复展示）
  assert.ok(clubhouse.includes('clampPercentile(axis.percentile)'), '雷达几何不应移除百分位');
  assert.ok(clubhouse.includes('Number(right.percentile) - Number(left.percentile)'), '强项/提升排序不应移除百分位');
});

test('公告、球队 Logo、球员卡与守备表剩余文案走 i18n', () => {
  for (const key of ['notice.contentNotFound', 'notice.parseFailed', 'notice.emptyBody', 'notice.originalLink', 'notice.attachment']) {
    assert.ok(noticeDetail.includes(key), `公告详情未使用 ${key}`);
  }
  assert.ok(noticeDetail.includes('A(tr("notice.originalLink"))'), '原文链接未动态 i18n');
  assert.ok(noticeDetail.includes('A(tr("notice.attachment"))'), '附件标题未动态 i18n');
  assert.doesNotMatch(noticeDetail, /m\(t\)\(\"(?:news|common)\./, '公告详情仍有未改名的 m(t) 调用');
  assert.match(announcementDoc, /const\s*\{\s*t:\s*tr\s*\}\s*=\s*qI18n\(\)/, '公告文档缺少 tr 解构');
  assert.ok(!noticeDetail.includes('"原文链接"'), '公告详情仍硬编码原文链接');
  assert.ok(!noticeDetail.includes('"附件"'), '公告详情仍硬编码附件');
  assert.ok(announcementDoc.includes('notice.retry') && announcementDoc.includes('notice.notFound'), '公告文档错误态未走 i18n');
  assert.ok(playerCard.includes("t('player.avatarAlt')"), '球员卡头像 alt 未走 i18n');
  assert.ok(teamDetail.includes('team.textLogoAlt') && teamDetail.includes('team.logoInitialFallback'), '球队 Logo 文案未走 i18n');
  assert.ok(fieldingTable.includes('StatsColHeader'), '守备表列头未复用统一表头');
  assert.ok(fieldingTable.includes('gameDetail.fieldingPlayer'), '守备表球员列未走 i18n');
  assert.ok(fieldingTable.includes('gameDetail.expandFieldingAria') && fieldingTable.includes('gameDetail.collapseFieldingAria'), '守备展开 aria 未走 i18n');
  assert.ok(fieldingTable.includes("buildFieldingSummaryCells(columns, totals.value, t('gameDetail.totals'))"), '守备合计行未本地化');
  assert.equal(statsHeaderKey('fieldingGs', 'fieldingGs', 'fielding'), 'gsFielding');
  assert.equal(statsHeaderKey('defInn', 'defInn', 'fielding'), 'inn');
  for (const locale of Object.keys(locales)) {
    for (const key of ['contentNotFound', 'parseFailed', 'emptyBody', 'originalLink', 'attachment', 'retry', 'notFound']) {
      assert.ok(locales[locale].notice[key], `${locale} 缺少 notice.${key}`);
    }
    assert.ok(locales[locale].team.textLogoAlt.includes('{name}'), `${locale} team.textLogoAlt 缺 {name}`);
    assert.ok(locales[locale].team.logoInitialFallback, `${locale} 缺少 team.logoInitialFallback`);
    assert.ok(locales[locale].player.avatarAlt, `${locale} 缺少 player.avatarAlt`);
    for (const key of ['fieldingPlayer', 'expandFieldingAria', 'collapseFieldingAria']) {
      assert.ok(locales[locale].gameDetail[key], `${locale} 缺少 gameDetail.${key}`);
    }
  }
});
