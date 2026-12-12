// #778 无感化守卫：只保留检测上报与控制台声明，防止遮挡/断点/快捷键拦截回归
// 运行：node --test tests/devtoolsGuardReporting.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');

test('开发者工具守卫只检测上报，不再遮挡/断点/拦截快捷键', () => {
  const src = read('../src/composables/portalDevtoolsGuard.js');
  assert.ok(src.includes('reportDevtoolsIssue'), '应保留检测上报');
  assert.ok(src.includes('consoleNotice'), '应保留控制台版权声明');
  assert.ok(!src.includes('devtools-guard-overlay'), '不应再注入全屏遮罩');
  assert.ok(!/\bdebugger\s*;/.test(src), '不应再使用 debugger 暂停页面');
  assert.ok(!/['"]keydown['"]/.test(src), '不应再拦截 F12 等快捷键');
  assert.ok(!src.includes('outerWidth'), '不应再用窗口尺寸差判定（侧边栏/缩放误报源）');
});

test('管理台与 store 不再保留遮罩/断点开关', () => {
  for (const rel of ['../src/views/admin/AppConfig.js', '../src/stores/appConfig.js']) {
    const src = read(rel);
    assert.ok(!src.includes('portalDevtoolsGuardOverlay'), `${rel} 仍有遮罩开关`);
    assert.ok(!src.includes('portalDevtoolsGuardDebuggerTrap'), `${rel} 仍有断点开关`);
  }
});

test('管理台不再包含遮罩/断点开关与文案', () => {
  const src = read('../src/views/admin/AppConfig.js');
  assert.ok(!src.includes('全屏点击遮罩'), '仍有遮罩开关文案');
  assert.ok(!src.includes('无限调试断点'), '仍有断点开关文案');
  assert.ok(!src.includes('透明层拦截页面操作'), '仍有遮罩说明');
  assert.ok(!src.includes('持续进入断点干扰调试'), '仍有断点说明');
  assert.ok(src.includes('前端调试检测上报'), '总开关应改为检测上报口径');
});
