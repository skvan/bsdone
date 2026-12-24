import { test, expect } from '@playwright/test';

// 门户公开荣誉页 + 管理端公开分享开关（Issue #832，本地 mock，不连后端）
const PUBLIC_HONORS = {
  eventId: 18,
  eventName: '2026 城市棒球联赛',
  gameMode: 'BASEBALL',
  slots: [
    {
      position: 'C',
      player: {
        playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '猎豹',
        score: 0.95, qualified: true, stats: { avg: '.320', ops: '.950', hr: 3, rbi: 12 }
      }
    },
    {
      position: 'P',
      player: {
        playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
        score: 2.1, qualified: true, stats: { era: '2.10', so: 30, ip: '25.2' }
      }
    },
    { position: 'SS', player: null },
    {
      position: 'DH',
      player: {
        playerId: 3, playerName: '黄鑫', number: '9', teamId: 2, teamName: '飞鹰',
        score: 0.99, qualified: true, stats: { avg: '.300', ops: '.990', hr: 5, rbi: 18 }
      }
    }
  ],
  awards: [
    {
      awardType: 'MVP', position: '',
      player: {
        playerId: 1, playerName: '陈伟', number: '7', teamId: 1, teamName: '猎豹',
        score: 1.06, qualified: true, stats: { avg: '.342', ops: '1.060', hr: 8, rbi: 22 }
      }
    },
    {
      awardType: 'BEST_PITCHER', position: '',
      player: {
        playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
        score: 2.1, qualified: true, stats: { era: '2.10', so: 30 }
      }
    },
    {
      awardType: 'GOLD_GLOVE', position: 'C',
      player: {
        playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '猎豹',
        score: 98.5, qualified: true, stats: { tcPct: 98.5, ggScore: 99.1 }
      }
    },
    {
      awardType: 'SILVER_SLUGGER', position: 'DH',
      player: {
        playerId: 3, playerName: '黄鑫', number: '9', teamId: 2, teamName: '飞鹰',
        score: 0.99, qualified: true, stats: { ops: '.990', hr: 5 }
      }
    }
  ]
};

async function mockPortal(page, { honorsStatus = 200, honorsBody = PUBLIC_HONORS } = {}) {
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
  });
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    if (path === '/event/18/honors/public') {
      await route.fulfill({
        status: honorsStatus,
        contentType: 'application/json',
        body: JSON.stringify(honorsStatus === 200
          ? { code: 200, data: honorsBody }
          : { code: honorsStatus, msg: honorsBody })
      });
      return;
    }
    let data = [];
    if (path === '/portal/settings') data = {};
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });
}

test('公开荣誉页：展示赛事荣誉与最佳阵容/奖项，可打开分享弹窗', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockPortal(page);
  await page.goto('/bs-ball/bs-ball/events/18/honors');

  await expect(page.locator('.honors-hero')).toContainText('2026 城市棒球联赛');
  await expect(page.locator('.honors-hero')).toContainText('赛事荣誉');
  await expect(page.locator('.honors-marker').filter({ hasText: '陈昊' })).toBeVisible();
  await expect(page.locator('.honors-marker').filter({ hasText: '林峰' })).toBeVisible();
  await expect(page.locator('.honors-extra')).toContainText('黄鑫');
  await expect(page.locator('.honors-headline-card').filter({ hasText: '最有价值球员' })).toContainText('陈伟');
  await expect(page.locator('.honors-award-group').filter({ hasText: '金手套' })).toContainText('陈昊');
  await expect(page.locator('.honors-award-group').filter({ hasText: '银棒奖' })).toContainText('黄鑫');

  await page.locator('.honors-share-btn').click();
  await expect(page.locator('.share-dialog')).toBeVisible();
  await expect(page.locator('.sd-context')).toContainText('赛事荣誉');
  await expect(page.locator('.sd-link-url')).toContainText('/events/18/honors?from=share');
  await expect(page.getByRole('button', { name: '微信好友' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'WhatsApp' })).toBeVisible();
  await expect(page.locator('.sd-poster-row')).toHaveCount(0);
});

test('公开荣誉页：未开启公开分享（403）展示「荣誉尚未公开」', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockPortal(page, { honorsStatus: 403, honorsBody: '该赛事荣誉尚未公开' });
  await page.goto('/bs-ball/bs-ball/events/18/honors');

  await expect(page.locator('.honors-empty')).toBeVisible();
  await expect(page.locator('.honors-empty')).toContainText('荣誉尚未公开');
  await expect(page.locator('.honors-hero')).toHaveCount(0);
});

test('管理端荣誉页：公开分享开关保存并显示复制链接', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });
  const state = { enabled: false, putBodies: [] };
  await page.route('**/bsball-server/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/event/18/honors' && request.method() === 'GET') {
      data = {
        eventId: 18,
        eventName: '2026 城市棒球联赛',
        gameMode: 'BASEBALL',
        status: 'ended',
        maxTeamScheduledGames: 4,
        minPa: 6,
        minIp: 4,
        goldGloveMinOuts: 36,
        goldGloveMinGames: 2,
        slots: [],
        awards: [],
        participants: [],
        version: 'v1'
      };
    } else if (path === '/event/18/honors/share' && request.method() === 'GET') {
      data = { enabled: state.enabled };
    } else if (path === '/event/18/honors/share' && request.method() === 'PUT') {
      const body = JSON.parse(request.postData() || '{}');
      state.putBodies.push(body);
      state.enabled = Boolean(body.enabled);
      data = { enabled: state.enabled };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });

  await page.goto('/bs-ball/bs-ball/admin/events/18/honors');
  const shareSwitch = page.locator('[data-testid="honors-share-switch"]');
  await expect(shareSwitch).toBeVisible();
  await expect(shareSwitch).not.toHaveClass(/is-checked/);
  await expect(page.locator('[data-testid="honors-share-copy"]')).toHaveCount(0);

  await shareSwitch.click();
  await expect.poll(() => state.putBodies).toEqual([{ enabled: true }]);
  await expect(shareSwitch).toHaveClass(/is-checked/);
  const copyBtn = page.locator('[data-testid="honors-share-copy"]');
  await expect(copyBtn).toBeVisible();
  await expect(copyBtn).toContainText('复制链接');
});
