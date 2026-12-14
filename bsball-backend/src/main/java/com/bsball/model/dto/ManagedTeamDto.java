/*
 * 任务 #36：GET /team/my-managed 的列表元素。
 * 以 bs_team_manager（tenant + user + status='active'）为唯一权威，绝不以 team list / select-options 推断归属。
 */
package com.bsball.model.dto;

public record ManagedTeamDto(Long id, String name, String shortName, String logo, Long leagueId) {
}