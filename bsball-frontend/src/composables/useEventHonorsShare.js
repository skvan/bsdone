// 公开赛事荣誉页分享：规范化分享链接与分享元数据（标题/描述/分享图）
// 口径与比赛分享一致：链接指向门户公开荣誉页，并带 from=share 来源参数。
const PLATFORM_NAME = 'BSD棒垒球数据平台';

function currentOrigin() {
  return typeof location !== 'undefined' && location.origin ? location.origin : '';
}

/**
 * 门户公开荣誉页规范分享链接（href 已含部署 base）
 * @param {object} router vue-router 实例
 * @param {number|string} eventId 赛事 ID
 * @param {'share'|'poster'} source 分享来源
 * @param {string} tenantCode 租户编码
 */
export function buildEventHonorsShareUrl(router, eventId, source, tenantCode) {
  const href = router.resolve({
    name: 'PortalEventHonors',
    params: { tenantCode: String(tenantCode || ''), eventId: String(eventId) },
    query: { from: source }
  }).href;
  return currentOrigin() + href;
}

/**
 * 组装公开荣誉页分享元数据：标题=赛事名 · 赛事荣誉；desc=MVP/最佳投手摘要 · 平台；缩略图=平台 logo
 * @param {object} honors 公开荣誉视图（EventHonorsPublicDto）
 * @param {object} options 可注入 origin/platformName 便于测试
 */
export function buildEventHonorsShareMeta(honors, options = {}) {
  const eventName = String(honors?.eventName || '').trim();
  if (!eventName) return null;
  const origin = options.origin != null ? options.origin : currentOrigin();
  const platformName = options.platformName || PLATFORM_NAME;
  const awards = Array.isArray(honors?.awards) ? honors.awards : [];
  const playerName = (type) => {
    const award = awards.find((item) => item?.awardType === type && item?.player?.playerName);
    return award ? award.player.playerName : '';
  };
  const highlights = [];
  const mvp = playerName('MVP');
  if (mvp) highlights.push(`MVP ${mvp}`);
  const bestPitcher = playerName('BEST_PITCHER');
  if (bestPitcher) highlights.push(`最佳投手 ${bestPitcher}`);
  return {
    title: `${eventName} · 赛事荣誉`,
    desc: [...highlights, platformName].join(' · '),
    imgUrl: origin + '/static/logo/logo2.png'
  };
}
