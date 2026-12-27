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
        score: 0.95, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'L', primaryPosition: 'C', teamLogo: '',
        stats: {
          avg: '.320', ops: '.950', hr: 3, rbi: 12,
          overallScore: 88, overallGrade: 'B+',
          woba: '0.412', obp: '0.380', slg: '0.570', rbiPa: '0.125', sbPa: '0.02',
          fpct: '0.975', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5'
        }
      }
    },
    {
      position: 'P',
      player: {
        playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
        score: 2.1, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'R', primaryPosition: 'P', teamLogo: '',
        stats: {
          era: '2.10', so: 30, ip: '25.2', whip: '1.05',
          overallScore: 85, overallGrade: 'B',
          fip: '2.85', k9: '9.5', bb9: '2.1',
          fpct: '0.960', tcPerGame: '2.2', poPerGame: '0.4', aPerGame: '1.1', rangeFactor: '2.4'
        }
      }
    },
    { position: 'SS', player: null },
    {
      position: 'DH',
      player: {
        playerId: 3, playerName: '黄鑫', number: '9', teamId: 2, teamName: '飞鹰',
        score: 0.99, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'R', primaryPosition: 'DH', teamLogo: '',
        stats: {
          avg: '.300', ops: '.990', hr: 5, rbi: 18,
          overallScore: 84, overallGrade: 'B+',
          woba: '0.430', obp: '0.410', slg: '0.580', rbiPa: '0.160', sbPa: '0.01',
          fpct: '0.950', tcPerGame: '4.1', poPerGame: '2.5', aPerGame: '0.9', rangeFactor: '3.8'
        }
      }
    }
  ],
  awards: [
    {
      awardType: 'MVP', position: '',
      player: {
        playerId: 4, playerName: '陈伟', number: '7', teamId: 1, teamName: '猎豹',
        score: 1.06, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'R', primaryPosition: 'DH', teamLogo: '',
        stats: {
          avg: '.342', ops: '1.060', hr: 8, rbi: 22,
          overallScore: 92, overallGrade: 'A',
          woba: '0.452', obp: '0.430', slg: '0.630', rbiPa: '0.180', sbPa: '0.04',
          fpct: '0.970', tcPerGame: '4.8', poPerGame: '2.9', aPerGame: '0.9', rangeFactor: '4.0'
        }
      }
    },
    {
      awardType: 'BEST_PITCHER', position: '',
      player: {
        playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
        score: 2.1, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'R', primaryPosition: 'P', teamLogo: '',
        stats: {
          era: '2.10', so: 30, ip: '25.2', whip: '1.05',
          overallScore: 89, overallGrade: 'A',
          fip: '2.85', k9: '9.5', bb9: '2.1',
          fpct: '0.960', tcPerGame: '2.2', poPerGame: '0.4', aPerGame: '1.1', rangeFactor: '2.4'
        }
      }
    },
    {
      awardType: 'GOLD_GLOVE', position: 'C',
      player: {
        playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '猎豹',
        score: 98.5, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'L', primaryPosition: 'C', teamLogo: '',
        stats: {
          tcPct: 98.5, po: 120, a: 8, e: 1, dp: 2, gp: 8, inn: 40, pb: 0, catcherCs: 1,
          overallScore: 88, overallGrade: 'B+',
          fpct: '0.985', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5'
        }
      }
    },
    {
      awardType: 'SILVER_SLUGGER', position: 'DH',
      player: {
        playerId: 3, playerName: '黄鑫', number: '9', teamId: 2, teamName: '飞鹰',
        score: 0.99, qualified: true,
        avatar: '', throwHand: 'R', batHand: 'R', primaryPosition: 'DH', teamLogo: '',
        stats: {
          ops: '.990', hr: 5, avg: '.300', obp: '0.410', slg: '0.580', rbi: 18, sb: 1, pa: 20, gp: 8,
          overallScore: 84, overallGrade: 'B+',
          woba: '0.430', rbiPa: '0.160', sbPa: '0.01'
        }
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
  const fieldCards = page.locator('.honors-field .field-card-slot');
  await expect(fieldCards).toHaveCount(3);
  await expect(fieldCards.filter({ hasText: '陈昊' })).toContainText('88');
  await expect(fieldCards.filter({ hasText: '林峰' })).toBeVisible();
  await expect(page.locator('.honors-field .field-empty')).toHaveCount(7);
  const lineupDetail = page.locator('.honors-lineup-panel .honors-detail-card').filter({ hasText: '陈昊' });
  await expect(lineupDetail).toContainText('综合 88');
  await expect(lineupDetail.locator('.pcard')).toBeVisible();
  const dhDetail = page.locator('.honors-lineup-panel .honors-detail-card').filter({ hasText: '黄鑫' });
  await expect(dhDetail).toContainText('wOBA');
  const mvpFeature = page.locator('.honors-feature-card').filter({ hasText: '最有价值球员' });
  await expect(mvpFeature).toContainText('陈伟');
  await expect(mvpFeature).toContainText('综合 92');
  await expect(mvpFeature).toContainText('0.452');
  const pitcherFeature = page.locator('.honors-feature-card').filter({ hasText: '最佳投手' });
  await expect(pitcherFeature).toContainText('FIP');
  await expect(pitcherFeature.locator('.pcard')).toBeVisible();
  await expect(page.locator('.honors-award-group').filter({ hasText: '金手套' })).toContainText('陈昊');
  await expect(page.locator('.honors-award-group').filter({ hasText: '金手套' })).toContainText('TC/G');
  await expect(page.locator('.honors-award-group').filter({ hasText: '金手套' })).toContainText('5.2');
  await expect(page.locator('.honors-award-group').filter({ hasText: '金手套' })).not.toContainText('综合分');
  await expect(page.locator('.honors-award-group').filter({ hasText: '银棒奖' })).toContainText('黄鑫');
  await expect(page.locator('.honors-award-group').filter({ hasText: '银棒奖' })).toContainText('wOBA');
  await page.locator('.honors-lineup-panel .honors-weighted-metric').filter({ hasText: 'wOBA' }).first().hover();
  await expect(page.locator('.honors-stat-glossary-tip').filter({ hasText: '加权上垒率' }).last()).toBeVisible();

  await page.locator('.honors-share-btn').click();
  await expect(page.locator('.share-dialog')).toBeVisible();
  await expect(page.locator('.sd-context')).toContainText('赛事荣誉');
  await expect(page.locator('.sd-link-url')).toContainText('/events/18/honors?from=share');
  await expect(page.getByRole('button', { name: '微信好友' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'WhatsApp' })).toBeVisible();
  await expect(page.locator('.sd-poster-row')).toHaveCount(0);
});

test('公开荣誉页：点击各区域球员球星卡跳转到该球员的个人主页', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockPortal(page);
  const openHonors = async () => {
    await page.goto('/bs-ball/bs-ball/events/18/honors');
    await expect(page.locator('.honors-hero')).toBeVisible();
  };
  const expectCardNavigates = async (card, playerId) => {
    await expect(card).toHaveRole('link');
    await card.click();
    await expect(page).toHaveURL(new RegExp(`/bs-ball/bs-ball/players/${playerId}/clubhouse$`));
  };

  await openHonors();
  const fieldCard = page.locator('.honors-field .field-card-slot').filter({ hasText: '陈昊' });
  await expect(fieldCard).toHaveAttribute('aria-label', '查看 陈昊 的个人主页');
  await expect(page.locator('.honors-field .field-empty a')).toHaveCount(0);
  await expectCardNavigates(fieldCard, 1);

  await openHonors();
  const lineupCard = page.locator('.honors-lineup-panel .honors-detail-card')
    .filter({ hasText: '黄鑫' }).locator('.pcard-link');
  await expectCardNavigates(lineupCard, 3);

  await openHonors();
  const mvpCard = page.locator('.honors-feature-card')
    .filter({ hasText: '最有价值球员' }).locator('.pcard-link');
  await expectCardNavigates(mvpCard, 4);

  await openHonors();
  const pitcherCard = page.locator('.honors-feature-card')
    .filter({ hasText: '最佳投手' }).locator('.pcard-link');
  await expectCardNavigates(pitcherCard, 2);

  await openHonors();
  const goldGloveCard = page.locator('.honors-award-group')
    .filter({ hasText: '金手套' }).locator('.honors-detail-card')
    .filter({ hasText: '陈昊' }).locator('.pcard-link');
  await expectCardNavigates(goldGloveCard, 1);

  await openHonors();
  const silverSluggerCard = page.locator('.honors-award-group')
    .filter({ hasText: '银棒奖' }).locator('.honors-detail-card')
    .filter({ hasText: '黄鑫' }).locator('.pcard-link');
  await expectCardNavigates(silverSluggerCard, 3);
});

test('公开荣誉页移动端：球场迷你球星卡与详情球星卡正常展示且无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockPortal(page);
  await page.goto('/bs-ball/bs-ball/events/18/honors');

  await expect(page.locator('.honors-field .field-card-slot .pcard')).toHaveCount(3);
  const firstDetail = page.locator('.honors-lineup-panel .honors-detail-card').first();
  await expect(firstDetail.locator('.pcard')).toBeVisible();
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    fieldCard: (() => {
      const r = document.querySelector('.honors-field .field-card-slot .pcard').getBoundingClientRect();
      const f = document.querySelector('.honors-field').getBoundingClientRect();
      return { inside: r.left >= f.left - 1 && r.right <= f.right + 1 && r.top >= f.top - 1 && r.bottom <= f.bottom + 1 };
    })()
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth + 1);
  expect(layout.fieldCard.inside).toBe(true);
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

test('管理端荣誉页：最佳阵容展示综合评分新规则、位置标记与卡片综合评分', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => {
    localStorage.setItem('bs-ball-locale', 'zh-CN');
    localStorage.setItem('admin_token::bs-ball', 'local-e2e-token');
    localStorage.setItem('admin_user::bs-ball', JSON.stringify({
      id: 1, tenantCode: 'bs-ball', superAdmin: true, username: 'local-e2e'
    }));
  });
  const catcher = {
    playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '猎豹',
    score: 1.15, qualified: true,
    stats: {
      gp: 8, pa: 24, ab: 20, h: 8, hr: 2, rbi: 9, sb: 1,
      avg: '.400', obp: '.450', slg: '.700', ops: '1.150',
      overallScore: 91, overallGrade: 'A+',
      woba: '0.412', rbiPa: '0.125', sbPa: '0.02',
      fpct: '0.975', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5'
    }
  };
  const pitcher = {
    playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
    score: 2.1, qualified: true,
    stats: {
      gp: 5, gs: 4, w: 3, l: 1, sv: 0, hld: 0, ip: 12.2, era: '2.10', whip: '1.05', so: 18,
      overallScore: 85, overallGrade: 'B',
      fip: '2.85', k9: '9.5', bb9: '2.1',
      fpct: '0.960', tcPerGame: '2.2', poPerGame: '0.4', aPerGame: '1.1', rangeFactor: '2.4'
    }
  };
  const mvpPitcher = {
    playerId: 2, playerName: '林峰', number: '18', teamId: 1, teamName: '猎豹',
    score: 2.1, qualified: true,
    stats: {
      gp: 5, gs: 4, w: 3, l: 1, sv: 0, hld: 0, ip: 12.2, era: '2.10', whip: '1.05', so: 18,
      overallScore: 96, overallGrade: 'S',
      fip: '2.85', k9: '9.5', bb9: '2.1',
      fpct: '0.960', tcPerGame: '2.2', poPerGame: '0.4', aPerGame: '1.1', rangeFactor: '2.4'
    }
  };
  const goldGloveCatcher = {
    playerId: 1, playerName: '陈昊', number: '12', teamId: 1, teamName: '猎豹',
    score: 97.5, qualified: true,
    stats: {
      gp: 8, gs: 8, inn: 40, po: 60, a: 8, e: 2, dp: 3, pb: 0, catcherCs: 1, tcPct: '97.5',
      fpct: '0.975', tcPerGame: '5.2', poPerGame: '3.1', aPerGame: '0.8', rangeFactor: '4.5'
    }
  };
  const silverSluggerDh = {
    playerId: 3, playerName: '黄鑫', number: '9', teamId: 2, teamName: '飞鹰',
    score: 1.1, qualified: true,
    stats: {
      gp: 8, pa: 20, ab: 18, h: 7, hr: 3, rbi: 14, sb: 1,
      avg: '.389', obp: '.450', slg: '.650', ops: '1.100',
      woba: '0.430', rbiPa: '0.160', sbPa: '0.01'
    }
  };
  await page.route('**/bsball-server/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/bsball-server', '');
    let data = [];
    if (path === '/event/18/honors') {
      data = {
        eventId: 18, eventName: '2026 城市棒球联赛', gameMode: 'BASEBALL', status: 'ended',
        maxTeamScheduledGames: 4, minPa: 6, minIp: 4, goldGloveMinOuts: 36, goldGloveMinGames: 2,
        slots: [
          { position: 'C', recommended: catcher, selected: catcher, manual: false, qualified: true, candidates: [catcher] },
          { position: 'P', recommended: pitcher, selected: pitcher, manual: false, qualified: true, candidates: [pitcher] }
        ],
        awards: [
          {
            awardType: 'MVP', position: '', recommended: mvpPitcher, selected: mvpPitcher,
            manual: false, qualified: true, candidates: [mvpPitcher]
          },
          {
            awardType: 'GOLD_GLOVE', position: 'C', recommended: goldGloveCatcher, selected: goldGloveCatcher,
            manual: false, qualified: true, candidates: [goldGloveCatcher]
          },
          {
            awardType: 'SILVER_SLUGGER', position: 'DH', recommended: silverSluggerDh, selected: silverSluggerDh,
            manual: false, qualified: true, candidates: [silverSluggerDh]
          }
        ],
        participants: [], version: 'v1'
      };
    } else if (path === '/event/18/honors/share') {
      data = { enabled: false };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ code: 200, data })
    });
  });

  await page.goto('/bs-ball/bs-ball/admin/events/18/honors');
  const lineupRuleBar = page.locator('.rule-bar').first();
  await expect(lineupRuleBar).toContainText('按本次赛事个人主场综合评分选人（无打席门槛）');
  await expect(lineupRuleBar).toContainText('外野合并评选并按出场最多位置落位');
  await expect(page.locator('.field-marker').filter({ hasText: '陈昊' })).toContainText('综合 91');
  await expect(page.locator('.field-marker').filter({ hasText: '林峰' })).toContainText('综合 85');
  const catcherCard = page.locator('.slot-card').filter({ hasText: '陈昊' });
  await expect(catcherCard).toContainText('综合评分 91（A+）');
  await expect(page.locator('.slot-card').filter({ hasText: '林峰' })).toContainText('综合评分 85（B）');

  await catcherCard.getByRole('button', { name: '替换' }).click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeVisible();
  await page.locator('.dialog-select').click();
  await expect(page.locator('.el-select-group__title')
    .filter({ hasText: '该位置出赛球员（按综合评分排序）' })).toBeVisible();
  await expect(page.locator('.el-select-dropdown__item').filter({ hasText: '陈昊' }).first())
    .toContainText('综合评分 91');

  await page.locator('.el-dialog').filter({ hasText: '替换球员' }).locator('.el-dialog__headerbtn').click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeHidden();
  await page.getByRole('tab', { name: '个人奖项' }).click();
  const awardsRuleBar = page.locator('.rule-bar').last();
  await expect(awardsRuleBar).toContainText('MVP 按本次赛事个人主场综合评分最高选');
  await expect(awardsRuleBar).toContainText('达标者按本次赛事守备综合评分排序');
  await expect(awardsRuleBar).toContainText('打席达标（PA ≥ 6）者按本次赛事进攻综合评分排序');
  const mvpCard = page.locator('.mvp-card');
  await expect(mvpCard).toContainText('林峰');
  await expect(mvpCard).toContainText('综合评分 96（S）');
  await expect(mvpCard).toContainText('ERA');
  await expect(mvpCard).toContainText('2.10');

  await mvpCard.getByRole('button', { name: '替换' }).click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeVisible();
  await page.locator('.dialog-select').click();
  await expect(page.locator('.el-select-group__title')
    .filter({ hasText: 'MVP 候选球员（按综合评分排序）' })).toBeVisible();
  await expect(page.locator('.el-select-dropdown__item').filter({ hasText: '林峰' }).first())
    .toContainText('综合评分 96');
  await page.locator('.el-dialog').filter({ hasText: '替换球员' }).locator('.el-dialog__headerbtn').click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeHidden();

  const goldGloveCard = page.locator('.award-card').filter({ hasText: '陈昊' });
  await expect(goldGloveCard).toContainText('97.5');
  await expect(goldGloveCard).toContainText('PO');
  await expect(goldGloveCard).toContainText('60');
  await expect(goldGloveCard).toContainText('TC/G');
  await expect(goldGloveCard).toContainText('5.2');
  await expect(goldGloveCard).not.toContainText('综合分');
  await goldGloveCard.locator('.honors-weighted-metric').filter({ hasText: 'TC/G' }).hover();
  await expect(page.locator('.honors-stat-glossary-tip').filter({ hasText: '场均守备机会' }).last()).toBeVisible();
  await goldGloveCard.getByRole('button', { name: '替换' }).click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeVisible();
  await page.locator('.dialog-select').click();
  await expect(page.locator('.el-select-group__title')
    .filter({ hasText: '该奖项候选球员（达标者按守备综合评分排序）' })).toBeVisible();
  const goldGloveOption = page.locator('.el-select-dropdown__item').filter({ hasText: '陈昊' }).first();
  await expect(goldGloveOption).toContainText('守备率 97.5');
  await expect(goldGloveOption).not.toContainText('综合分');
  await page.locator('.el-dialog').filter({ hasText: '替换球员' }).locator('.el-dialog__headerbtn').click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeHidden();

  const silverSluggerCard = page.locator('.award-card').filter({ hasText: '黄鑫' });
  await expect(silverSluggerCard).toContainText('1.100');
  await expect(silverSluggerCard).toContainText('wOBA');
  await expect(silverSluggerCard).toContainText('0.430');
  await silverSluggerCard.getByRole('button', { name: '替换' }).click();
  await expect(page.locator('.el-dialog').filter({ hasText: '替换球员' })).toBeVisible();
  await page.locator('.dialog-select').click();
  await expect(page.locator('.el-select-group__title')
    .filter({ hasText: '该奖项候选球员（打席达标者按进攻综合评分排序）' })).toBeVisible();
  await expect(page.locator('.el-select-dropdown__item').filter({ hasText: '黄鑫' }).first())
    .toContainText('OPS 1.100');
});
