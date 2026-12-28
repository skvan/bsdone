package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.model.dto.PortalTrackEventCommand;
import com.bsball.model.dto.PortalTrackIngestContext;
import com.bsball.service.PortalTrackService;
import com.bsball.utils.PortalTrackValidator;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 用户行为埋点上报端点（游客可访问）。
 * 挂在 /portal/visit 前缀下：自动命中 guest-whitelist 的 /portal/visit 规则与 RateLimitFilter 分支；
 * 登录用户携带 Authorization 时 CurrentUserHolder 已由过滤器解析，事件自动关联 user_id。
 */
@RestController
@RequestMapping(value = "/portal/visit")
public class PortalTrackApi {

    private static final String VISITOR_COOKIE = "portal_vid";
    private static final int COOKIE_MAX_AGE = 31536000;

    private final PortalTrackService portalTrackService;
    private final TenantProperties tenantProperties;

    public PortalTrackApi(PortalTrackService portalTrackService, TenantProperties tenantProperties) {
        this.portalTrackService = portalTrackService;
        this.tenantProperties = tenantProperties;
    }

    /**
     * 批量接收埋点事件（page_view / page_leave / action）。
     *
     * @param request  请求（读 User-Agent 与 portal_vid Cookie）
     * @param response 响应（无 Cookie 时下发 portal_vid）
     * @param body     请求体：{@code { "events": [...] }}，每批最多 20 条
     * @return {@code Result.ok({ "recorded": n })}，不因非法条目报错
     */
    @PostMapping(value = "/track")
    public Result<Map<String, Object>> track(HttpServletRequest request, HttpServletResponse response,
                                             @RequestBody(required = false) Map<String, Object> body) {
        String ua = request.getHeader("User-Agent");
        if (PortalTrackValidator.isBotUserAgent(ua)) {
            return Result.ok(Map.of("recorded", 0));
        }
        List<PortalTrackEventCommand> commands = PortalTrackValidator.validateEvents(
                body == null ? null : body.get("events"));
        if (commands.isEmpty()) {
            return Result.ok(Map.of("recorded", 0));
        }
        String visitorId = readOrCreateVisitorId(request, response);
        Long uid = CurrentUserHolder.get();
        Long tid = CurrentUserHolder.getTenantId();
        long tenantId = tid != null ? tid : this.tenantProperties.getDefaultId();
        PortalTrackIngestContext ctx = new PortalTrackIngestContext(tenantId, visitorId, uid,
                PortalTrackValidator.detectDeviceType(ua));
        int recorded = this.portalTrackService.ingest(commands, ctx);
        return Result.ok(Map.of("recorded", recorded));
    }

    private static String readOrCreateVisitorId(HttpServletRequest request, HttpServletResponse response) {
        String existing = readVisitorCookie(request);
        if (PortalTrackValidator.isValidVisitorId(existing)) {
            return existing;
        }
        String fresh = UUID.randomUUID().toString().replace("-", "");
        Cookie c = new Cookie(VISITOR_COOKIE, fresh);
        c.setPath("/");
        c.setMaxAge(COOKIE_MAX_AGE);
        c.setHttpOnly(true);
        c.setAttribute("SameSite", "Lax");
        response.addCookie(c);
        return fresh;
    }

    private static String readVisitorCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        for (Cookie c : cookies) {
            if (VISITOR_COOKIE.equals(c.getName())) {
                return c.getValue();
            }
        }
        return null;
    }
}
