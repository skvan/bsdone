package com.bsball.model.dto;

/**
 * 赛事荣誉公开分享开关保存请求（Issue #832）：{@code enabled} 必填布尔值（null 返回 400）。
 */
public record EventHonorsShareRequest(Boolean enabled) {
}
