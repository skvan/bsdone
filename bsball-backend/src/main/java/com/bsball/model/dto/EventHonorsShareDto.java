package com.bsball.model.dto;

/**
 * 赛事荣誉公开分享开关视图（Issue #832）。
 * <p>{@code enabled=true} 表示门户公开只读荣誉页对游客可见。
 */
public record EventHonorsShareDto(Boolean enabled) {
}
