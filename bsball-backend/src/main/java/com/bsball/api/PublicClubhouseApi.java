package com.bsball.api;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.service.ClubhouseService;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 公开个人主页接口：免登录只读，按球员 ID 取数，全面开放（含未认领球员）。
 * <p>仅球员不存在/已删除或跨租户时返回 404；非本人只返回球星卡、个人信息、个人荣誉与数据统计
 * 模块所需数据，不下发主人配置与其他模块。链接可携带范围参数，公开页按该范围锁定展示。</p>
 */
@RestController
@RequestMapping(value = {"/player/{playerId}/clubhouse"})
@RequiredArgsConstructor
public class PublicClubhouseApi {
    private final ClubhouseService clubhouseService;

    @GetMapping
    public Result<Map<String, Object>> dashboard(
            @PathVariable Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicDashboard(playerId, teamId, leagueId, eventId, gameMode));
    }

    @GetMapping(value = {"/milestones"})
    public Result<Map<String, Object>> milestones(
            @PathVariable Long playerId,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicMilestones(playerId));
    }

    @GetMapping(value = {"/honors"})
    public Result<PlayerHonorsDto> honors(
            @PathVariable Long playerId,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicHonors(playerId));
    }

    @GetMapping(value = {"/sprays"})
    public Result<Map<String, Object>> sprays(
            @PathVariable Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicSprays(playerId, teamId, leagueId, eventId, gameMode));
    }

    @GetMapping(value = {"/player-stats"})
    public Result<Map<String, Object>> playerStats(
            @PathVariable Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicPlayerStatsDetail(
                playerId, teamId, leagueId, eventId, gameMode));
    }

    @GetMapping(value = {"/player-stats/drill-down/{domain}"})
    public Result<PageResult<Map<String, Object>>> playerStatsDrillDown(
            @PathVariable Long playerId,
            @PathVariable String domain,
            @RequestParam String metric,
            @RequestParam(required = false, defaultValue = "1") Integer page,
            @RequestParam(required = false, defaultValue = "20") Integer pageSize,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode,
            HttpServletResponse response) {
        noStore(response);
        return Result.ok(clubhouseService.getPublicPlayerStatsDrillDown(playerId, domain, metric,
                page, pageSize, teamId, leagueId, eventId, gameMode));
    }

    private void noStore(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
    }
}
