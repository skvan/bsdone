package com.bsball.api;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.exception.BusinessException;
import com.bsball.exception.UnauthorizedException;
import com.bsball.model.dto.PlayerHonorsDto;
import com.bsball.service.ClubhouseService;
import com.bsball.service.JwtService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 个人驾驶舱接口（模块化布局 v3-modular，桌面端可调模块宽高）。
 * <ul>
 *   <li>GET  /account/clubhouse：聚合数据与 moduleCatalog，可选 teamId/leagueId/eventId 切换范围，
 *       可选 gameMode（BASEBALL/SOFTBALL，默认棒球）；联盟范围为其下球员参加的全部赛事</li>
 *   <li>GET  /account/clubhouse/milestones：按需加载全租户生涯里程碑</li>
 *   <li>GET  /account/clubhouse/honors：按需加载全租户生涯个人荣誉</li>
 *   <li>PUT  /account/clubhouse/config：保存模块顺序/开关/宽高、表现图与队内排名指标</li>
 *   <li>POST /account/clubhouse/config/reset：恢复默认配置</li>
 *   <li>PUT  /account/clubhouse/share：单独开启/关闭公开主页分享</li>
 * </ul>
 * <p>所有端点支持可选查询参数 {@code playerId}：仅系统超管可传，用于查看/编辑任意球员的完整
 * 个人主页（Issue #862）；不传时沿用当前账号关联球员（本人）。</p>
 */
@RestController
@RequestMapping(value = {"/account/clubhouse"})
@RequiredArgsConstructor
public class ClubhouseApi {
    private final ClubhouseService clubhouseService;
    private final JwtService jwtService;

    @GetMapping
    public Result<Map<String, Object>> dashboard(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getDashboard(userId, teamId, leagueId, eventId, gameMode)
                : clubhouseService.getDashboardForTarget(userId, playerId, teamId, leagueId, eventId, gameMode));
    }

    @GetMapping(value = {"/milestones"})
    public Result<Map<String, Object>> milestones(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getMilestones(userId)
                : clubhouseService.getMilestonesForTarget(userId, playerId));
    }

    /** 个人荣誉模块：全租户生涯已结束赛事的最佳阵容与个人奖项（按需加载）。 */
    @GetMapping(value = {"/honors"})
    public Result<PlayerHonorsDto> honors(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getHonors(userId)
                : clubhouseService.getHonorsForTarget(userId, playerId));
    }

    /** 打击落点热力：按需加载，范围与驾驶舱顶部筛选一致。 */
    @GetMapping(value = {"/sprays"})
    public Result<Map<String, Object>> sprays(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getSprays(userId, teamId, leagueId, eventId, gameMode)
                : clubhouseService.getSpraysForTarget(userId, playerId, teamId, leagueId, eventId, gameMode));
    }

    /** 数据统计模块：当前范围内生涯合计、按赛季与比赛日志（按需加载）。 */
    @GetMapping(value = {"/player-stats"})
    public Result<Map<String, Object>> playerStats(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getPlayerStatsDetail(userId, teamId, leagueId, eventId, gameMode)
                : clubhouseService.getPlayerStatsDetailForTarget(userId, playerId, teamId, leagueId, eventId,
                        gameMode));
    }

    /** 数据统计按场钻取：domain=batting/pitching/fielding，范围与驾驶舱顶部筛选一致。 */
    @GetMapping(value = {"/player-stats/drill-down/{domain}"})
    public Result<PageResult<Map<String, Object>>> playerStatsDrillDown(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @PathVariable String domain,
            @RequestParam String metric,
            @RequestParam(required = false, defaultValue = "1") Integer page,
            @RequestParam(required = false, defaultValue = "20") Integer pageSize,
            @RequestParam(required = false) Long teamId,
            @RequestParam(required = false) Long leagueId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) String gameMode) {
        Long userId = requireUserId(auth);
        return Result.ok(playerId == null
                ? clubhouseService.getPlayerStatsDrillDown(userId, domain, metric, page, pageSize, teamId,
                        leagueId, eventId, gameMode)
                : clubhouseService.getPlayerStatsDrillDownForTarget(userId, playerId, domain, metric, page,
                        pageSize, teamId, leagueId, eventId, gameMode));
    }

    @PutMapping(value = {"/config"})
    public Result<Map<String, Object>> saveConfig(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @RequestBody(required = false) Map<String, Object> body) {
        return Result.ok(clubhouseService.saveConfig(requireUserId(auth), playerId, body));
    }

    @PostMapping(value = {"/config/reset"})
    public Result<Map<String, Object>> resetConfig(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId) {
        return Result.ok(clubhouseService.resetConfig(requireUserId(auth), playerId));
    }

    /** 只改公开分享开关，避免与布局保存互相覆盖。 */
    @PutMapping(value = {"/share"})
    public Result<Map<String, Object>> saveShare(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestParam(required = false) Long playerId,
            @RequestBody(required = false) Map<String, Object> body) {
        Long userId = requireUserId(auth);
        Object raw = body == null ? null : body.get("enabled");
        if (!(raw instanceof Boolean enabled)) {
            throw new BusinessException(400, "分享开关必须为布尔值");
        }
        return Result.ok(clubhouseService.saveShare(userId, playerId, enabled));
    }

    private Long requireUserId(String auth) {
        String token = auth != null && auth.startsWith("Bearer ") ? auth.substring(7).trim() : null;
        Long userId = jwtService.parseUserId(token);
        if (userId == null) {
            throw new UnauthorizedException("请先登录");
        }
        return userId;
    }

}
