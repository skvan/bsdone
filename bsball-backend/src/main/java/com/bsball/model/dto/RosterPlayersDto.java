package com.bsball.model.dto;

import java.util.List;

/**
 * 阵容选人池（电子秩序册，Issue #310）：
 * {@code restricted=true} 时 players=该队有效报名名单球员；false 时=该队 current 全量在役（公开名册口径，排除快速记录临时球员）。
 */
public record RosterPlayersDto(Boolean restricted, List<TeamPlayerOptionDto> players) {
}
