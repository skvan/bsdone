package com.bsball.api;

import com.bsball.common.PageResult;
import com.bsball.common.Result;
import com.bsball.core.ScopeContextHolder;
import com.bsball.exception.BusinessException;
import com.bsball.model.dto.EffectiveScope;
import com.bsball.service.AccountScopeService;
import com.bsball.service.StatsService;
import com.bsball.service.TenantQueryPolicyService;
import com.bsball.service.query.ScopeQuerySupport;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 任務 #37：MY TEAM 名冊全體球員數據端點。
 *
 * <p>獨立於 TeamApi / PlayerApi（任務 #36 範圍），僅承載
 * {@code GET /team/{teamId}/player-stats}。名冊以 bs_player_team 當前段判定，
 * 含完全無逐場紀錄者；不套排行資格線；伺服器端分頁與排序。</p>
 *
 * <p>scope 口徑與 PlayerService.list 一致：{@link ScopeQuerySupport#visibleTeamIds}
 * 管理上下文窄讀（非 null 且不含目標球隊 → 空頁）、門戶上下文寬讀（null → 不限制，
 * 球隊統計屬公開數據，與既有 stats/leaders 端點同語義）。</p>
 *
 * <p>任務 #67（数据边界一期）：數據範圍按上下文分流——管理上下文（X-Scope-Context: manage）
 * 看全部（含私人賽事與不計排行比賽）；門戶上下文僅正式賽事且計入排行；
 * 響應 meta.statsScope（all/official）供前端來源標籤。</p>
 */
@RestController
@RequestMapping(value = {"/team"})
public class TeamPlayerStatsApi {
    private final StatsService statsService;
    private final AccountScopeService accountScopeService;
    private final ScopeQuerySupport scopeQuerySupport;
    private final TenantQueryPolicyService tenantQueryPolicyService;

    @GetMapping(value = {"/{teamId}/player-stats"})
    public Result<PageResult<Map<String, Object>>> playerStats(
            @PathVariable Long teamId,
            @RequestParam(required = false) Long eventId,
            @RequestParam(required = false) List<String> eventIds,
            @RequestParam(required = false) List<String> years,
            @RequestParam(required = false) String gameMode,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int pageSize,
            @RequestParam(required = false) String sortProp,
            @RequestParam(required = false) String sortOrder) {
        List<Long> eids = parseLongList(eventIds, "eventIds");
        List<String> yrs = parseStringList(years);
        // 任務 #67：上下文分流信号＝X-Scope-Context（manage→看全部；否則門戶語義僅正式賽事）。
        boolean internalView = ScopeContextHolder.isManage();
        PageResult<Map<String, Object>> pr = this.statsService.getTeamPlayerStats(
                teamId, this.resolveVisibleTeamIds(), internalView, eventId, eids, yrs, gameMode,
                page, pageSize, sortProp, sortOrder);
        return pr.getTotal() == 0L ? Result.okEmpty(pr) : Result.ok(pr);
    }

    /** 與 PlayerService.list 同源：管理上下文窄域、門戶寬讀；空集由 service 短路空頁。 */
    private List<Long> resolveVisibleTeamIds() {
        EffectiveScope scope = this.accountScopeService.resolveCurrent();
        long tid = this.tenantQueryPolicyService.requiredTenantId();
        return this.scopeQuerySupport.visibleTeamIds(scope, tid);
    }

    /** 重複參數與逗號分隔兩種形式都解析；非法數字拋 400。 */
    private static List<Long> parseLongList(List<String> raw, String paramName) {
        List<String> parts = splitParts(raw);
        if (parts == null) {
            return null;
        }
        List<Long> out = new ArrayList<>();
        for (String part : parts) {
            try {
                out.add(Long.valueOf(part));
            }
            catch (NumberFormatException e) {
                throw new BusinessException(400, paramName + " 必须为数字: " + part);
            }
        }
        return out.isEmpty() ? null : out;
    }

    private static List<String> parseStringList(List<String> raw) {
        List<String> parts = splitParts(raw);
        if (parts == null) {
            return null;
        }
        return parts.isEmpty() ? null : parts;
    }

    private static List<String> splitParts(List<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return null;
        }
        List<String> out = new ArrayList<>();
        for (String element : raw) {
            if (element == null) {
                continue;
            }
            for (String part : element.split(",")) {
                String value = part.trim();
                if (!value.isEmpty()) {
                    out.add(value);
                }
            }
        }
        return out;
    }

    public TeamPlayerStatsApi(StatsService statsService, AccountScopeService accountScopeService,
            ScopeQuerySupport scopeQuerySupport, TenantQueryPolicyService tenantQueryPolicyService) {
        this.statsService = statsService;
        this.accountScopeService = accountScopeService;
        this.scopeQuerySupport = scopeQuerySupport;
        this.tenantQueryPolicyService = tenantQueryPolicyService;
    }
}