package com.bsball.model.dto;

/**
 * 快速记录虚拟球员建档请求（Issue #873，POST /game/{gameId}/quick-temp-player）。
 *
 * @param teamId 参赛球队 ID（须为本场比赛主队或客队之一；可为归属球队的快速球队）
 * @param number 背号（必填，1~64 字符）
 * @param name   姓名（可选；空白视为无姓名）
 */
public record QuickTempPlayerRequest(Long teamId, String number, String name) {
}
