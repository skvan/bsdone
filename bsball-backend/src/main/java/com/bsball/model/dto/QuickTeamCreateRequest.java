package com.bsball.model.dto;

/**
 * 创建 MY TEAM 快速球队请求（Issue #873，POST /team/{ownerTeamId}/quick-teams）。
 *
 * @param name 快速球队名称（必填，去首尾空白后 1~100 字符）
 */
public record QuickTeamCreateRequest(String name) {
}
