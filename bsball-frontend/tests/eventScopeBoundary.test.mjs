// 静态门禁：赛事类型（event_scope）数据边界一期前端契约（任务 #67）
// 覆盖：Events.js 表单/列表标签、MyTeamStatsPanel.vue 来源标签、business.js meta 透传、i18n 五语 key。
// 运行：node --test tests/eventScopeBoundary.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('赛事管理表单接入赛事类型选择（official 默认 / team_private，admin 控制权）', () => {
  const src = read('../src/views/admin/Events.js');
  for (const need of [
    'eventScope:"official"',
    'o.eventScope=n?.eventScope??"official"',
    'label:"赛事类型"',
    'modelValue:o.eventScope',
    'label:"正式赛事",value:"official"',
    'label:"球队私人",value:"team_private"'
  ]) {
    assert.ok(src.includes(need), `缺少表单接线：${need}`);
  }
});

test('赛事列表加类型标签列（team_private 显示「私人」）', () => {
  const src = read('../src/views/admin/Events.js');
  for (const need of [
    'function scopeLabel(n)',
    'function scopeTag(n)',
    'type:scopeTag(s.eventScope)',
    'scopeLabel(s.eventScope)'
  ]) {
    assert.ok(src.includes(need), `缺少列表标签接线：${need}`);
  }
  assert.ok(src.includes('"私人":"正式"'), '缺少 scopeLabel 文案');
});

test('MY TEAM 数据页来源标签消费 meta.statsScope（all/official）', () => {
  const src = read('../src/components/portal/myteam/MyTeamStatsPanel.vue');
  for (const need of [
    'stats-hint__scope',
    'statsScope = ref(null)',
    'statsScope.value = res.meta?.statsScope ?? null',
    "t('portal.myTeam.stats.scopeNoteAll')",
    "t('portal.myTeam.stats.scopeNoteOfficial')"
  ]) {
    assert.ok(src.includes(need), `缺少来源标签接线：${need}`);
  }
});

test('fetchManageListResult 透传 meta（来源标签摘要通道）', () => {
  const src = read('../src/api/business.js');
  assert.ok(src.includes('meta: data?.meta ?? null'), '缺少 meta 透传');
});

test('来源标签文案 i18n 五语同步（scopeNoteAll/scopeNoteOfficial）', () => {
  const zhCn = read('../src/locales/zh-CN.json');
  assert.ok(zhCn.includes('scopeNoteAll'), 'zh-CN 缺少 scopeNoteAll');
  assert.ok(zhCn.includes('scopeNoteOfficial'), 'zh-CN 缺少 scopeNoteOfficial');
  assert.ok(zhCn.includes('统计含未纳入排行的比赛与私人赛事'), 'zh-CN 缺少 scopeNoteAll 文案');
  assert.ok(zhCn.includes('统计仅含正式赛事'), 'zh-CN 缺少 scopeNoteOfficial 文案');
  for (const lang of ['zh-TW', 'en', 'ja', 'ko']) {
    const src = read(`../src/locales/${lang}.json`);
    assert.ok(src.includes('scopeNoteAll'), `${lang} 缺少 scopeNoteAll`);
    assert.ok(src.includes('scopeNoteOfficial'), `${lang} 缺少 scopeNoteOfficial`);
  }
});
