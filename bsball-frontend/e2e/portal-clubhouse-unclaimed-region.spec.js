import { test, expect } from '@playwright/test';
import { setAdminAuth } from './quick-record-helpers.js';
// Issue #790：登录账号未关联球员档案时访问 /me，不弹顶部警告提示，直接返回大区选择页（/:tenantCode/region）。
// 流程：已登入（无 MY TEAM 资格）→ PortalEntry 导 /me → /account/clubhouse 业务 404「当前账号未关联球员档案」
//       → goUnclaimed() 静默 router.replace 到 PortalRegionSelect（按大区浏览）。
// 运行：npx playwright test e2e/portal-clubhouse-unclaimed-region.spec.js

const ENTRY_URL = '/bs-ball/bs-ball/portal-entry';
const ME_URL = '/bs-ball/bs-ball/me';

const PLAIN_USER = {
  id: 5, tenantCode: 'bs-ball', username: 'plain-user', nickname: '普通用户',
  roleCodes: ['user'], teamIds: [], features: [],
  perms: [], menuIds: [], menuPaths: [],
};

async function installUnclaimedMocks(page) {
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    // 记录页面生命周期内出现过的 ElMessage 顶层提示（.el-message），防止提示闪现后消失漏判
    window.__elMessagesSeen = 0;
    const observe = () => {
      new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType !== 1) continue;
            if (node.matches('.el-message') || node.querySelector('.el-message')) {
              window.__elMessagesSeen += 1;
            }
          }
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.documentElement) observe();
    else document.addEventListener('DOMContentLoaded', observe, { once: true });
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let body = { code: 200, data: [] };
    if (path === '/portal/settings') body = { code: 200, data: {} };
    else if (path === '/auth/me') body = { code: 200, data: { user: PLAIN_USER } };
    else if (path === '/account/clubhouse') {
      // 对齐后端 BusinessException(404, "当前账号未关联球员档案")：业务码 404 + 文案含「未关联」
      body = { code: 404, msg: '当前账号未关联球员档案' };
    } else if (path === '/region/china/groups') {
      body = { code: 200, data: [{ code: 'SOUTH', name: '华南', provinceAdcodes: ['440000', '450000', '460000'] }] };
    } else if (path === '/region/china/children') {
      body = { code: 200, data: [{ adcode: '440000', name: '广东省', level: 1 }] };
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  // 地图 GeoJSON 不可用 → 分区页降级为按钮（本 spec 只验证落点与无警告）
  await page.route('**/geo/**', (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }));
}

async function expectRegionWithoutWarning(page) {
  await expect(page).toHaveURL(/\/bs-ball\/bs-ball\/region$/, { timeout: 20000 });
  await expect(page.getByRole('heading', { name: '按大区浏览' })).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(() => window.__elMessagesSeen)).toBe(0);
}

test('未关联球员档案：直接访问 /me 不弹警告，落大区选择页', async ({ page }) => {
  await installUnclaimedMocks(page);
  await setAdminAuth(page, PLAIN_USER);
  await page.goto(ME_URL);
  await expectRegionWithoutWarning(page);
});

test('未关联球员档案：入口页无资格导 /me 后同样静默落大区选择页', async ({ page }) => {
  await installUnclaimedMocks(page);
  await setAdminAuth(page, PLAIN_USER);
  await page.goto(ENTRY_URL);
  await expectRegionWithoutWarning(page);
});
