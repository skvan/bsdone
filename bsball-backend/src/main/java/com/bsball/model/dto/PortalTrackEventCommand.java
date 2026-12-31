package com.bsball.model.dto;

import java.util.Map;

/**
 * 用户行为埋点单条事件（校验/清洗后的入库指令）。
 *
 * @param eventType  事件类型：page_view / page_leave / action
 * @param sessionId  前端会话 ID
 * @param pageKey    页面标识（路由 name）
 * @param pagePath   页面路径模板（可空）
 * @param featureKey 功能标识（可空）
 * @param actionKey  动作标识（仅 action）
 * @param refPageKey 会话内上一页 page_key（可空）
 * @param channel    渠道：portal / member
 * @param durationMs 页面可见停留毫秒（仅 page_leave）
 * @param props      动作附加参数（仅 action，白名单标量）
 */
public record PortalTrackEventCommand(
        String eventType,
        String sessionId,
        String pageKey,
        String pagePath,
        String featureKey,
        String actionKey,
        String refPageKey,
        String channel,
        Integer durationMs,
        Map<String, Object> props
) {
}
