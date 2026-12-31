package com.bsball.model.dto;

/**
 * 用户行为埋点入库上下文（服务端可信字段）。
 *
 * @param tenantId   租户 ID（请求上下文解析，缺省默认租户）
 * @param visitorId  访客匿名 ID（portal_vid Cookie）
 * @param userId     登录用户 ID（可空，游客为空）
 * @param deviceType 设备大类：mobile / tablet / desktop / other
 */
public record PortalTrackIngestContext(long tenantId, String visitorId, Long userId, String deviceType) {
}
