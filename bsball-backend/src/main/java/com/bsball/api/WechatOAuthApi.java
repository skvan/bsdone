package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.config.InitSeedProperties;
import com.bsball.config.TenantProperties;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.BusinessException;
import com.bsball.exception.UnauthorizedException;
import com.bsball.model.entity.BaseEntity;
import com.bsball.model.entity.SysTenant;
import com.bsball.service.SysConfigService;
import com.bsball.service.SysLoginLogService;
import com.bsball.service.TenantResolutionService;
import com.bsball.service.wechat.WechatOAuthService;
import com.bsball.utils.HttpClientIpUtil;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.function.Supplier;

/**
 * 微信注册/登录公开端点（Issue #848）：免登录（guest 白名单 /auth/wechat + sys_api 迁移授权）。
 * <p>所有微信凭证只在服务端使用；仅返回授权地址与公开 AppID，不返回任何密钥。
 */
@RestController
@RequestMapping("/auth/wechat")
public class WechatOAuthApi {
    private final WechatOAuthService wechatOAuthService;
    private final SysConfigService sysConfigService;
    private final TenantResolutionService tenantResolutionService;
    private final SysLoginLogService sysLoginLogService;
    private final InitSeedProperties initSeedProperties;
    private final TenantProperties tenantProperties;

    public WechatOAuthApi(WechatOAuthService wechatOAuthService, SysConfigService sysConfigService,
                          TenantResolutionService tenantResolutionService, SysLoginLogService sysLoginLogService,
                          InitSeedProperties initSeedProperties, TenantProperties tenantProperties) {
        this.wechatOAuthService = wechatOAuthService;
        this.sysConfigService = sysConfigService;
        this.tenantResolutionService = tenantResolutionService;
        this.sysLoginLogService = sysLoginLogService;
        this.initSeedProperties = initSeedProperties;
        this.tenantProperties = tenantProperties;
    }

    /** 微信登录入口开关与公开参数（mpConfigured/webConfigured/webAppId） */
    @GetMapping("/config")
    public Result<Map<String, Object>> config() {
        return Result.ok(wechatOAuthService.config());
    }

    /** 发起登录授权：按 scene=mp|web 生成一次性 state 并返回授权参数 */
    @PostMapping("/authorize")
    public Result<Map<String, Object>> authorize(@RequestBody(required = false) Map<String, Object> body,
                                                 HttpServletRequest request) {
        Long tenantId = parseLong(raw(body, "tenantId"));
        long tid = sysConfigService.effectiveTenantId(resolveTenant(tenantId, str(body, "tenantCode"), request));
        return Result.ok(wechatOAuthService.createLoginAuthorize(str(body, "scene"), tid));
    }

    /** 授权回调：已绑定直接登录；未绑定返回注册票据（needRegister=true） */
    @PostMapping("/login")
    public Result<Map<String, Object>> login(@RequestBody(required = false) Map<String, Object> body,
                                             HttpServletRequest request) {
        return executeWithLoginLog(
                () -> wechatOAuthService.login(str(body, "scene"), str(body, "code"), str(body, "state")), request);
    }

    /** 首次微信注册：注册票据 + 协议同意 → 建号并登录 */
    @PostMapping("/register")
    public Result<Map<String, Object>> register(@RequestBody(required = false) Map<String, Object> body,
                                                HttpServletRequest request) {
        return executeWithLoginLog(() -> wechatOAuthService.register(str(body, "registerTicket"),
                bool(body, "acceptTerms"), bool(body, "acceptPrivacy")), request);
    }

    /** 执行登录/注册并记录登录日志（成功或失败），异常原样抛出 */
    private Result<Map<String, Object>> executeWithLoginLog(Supplier<Map<String, Object>> action,
                                                            HttpServletRequest request) {
        String ip = HttpClientIpUtil.getClientIp(request);
        String device = deviceInfo(request);
        try {
            Map<String, Object> data = action.get();
            recordSuccess(data, ip, device);
            return Result.ok(data);
        } catch (BusinessException | UnauthorizedException e) {
            recordFail(e.getMessage(), ip, device);
            throw e;
        }
    }

    private Long resolveTenant(Long tenantId, String tenantCode, HttpServletRequest request) {
        if (tenantId != null) {
            return tenantId;
        }
        String code = tenantCode;
        if ((code == null || code.isBlank()) && request != null) {
            code = request.getHeader("X-Tenant-Code");
        }
        if (code != null && !code.isBlank()) {
            return tenantResolutionService.findTenantByCodeCached(code.trim())
                    .filter(SysTenant::isActive).map(BaseEntity::getId).orElse(null);
        }
        return CurrentUserHolder.getTenantId();
    }

    private void recordSuccess(Map<String, Object> data, String ip, String device) {
        if (!initSeedProperties.isRecordLoginLog()) {
            return;
        }
        // 未绑定返回注册票据（needRegister=true）尚未真正登录，不记成功登录日志
        if (Boolean.TRUE.equals(raw(data, "needRegister"))) {
            return;
        }
        Map<?, ?> user = data != null && data.get("user") instanceof Map<?, ?> m ? m : null;
        Long userId = asLong(user == null ? null : user.get("id"));
        Object rawUsername = user == null ? null : user.get("username");
        String username = rawUsername != null ? rawUsername.toString() : "wechat";
        Long tenantId = asLong(user == null ? null : user.get("tenantId"));
        Object rawToken = raw(data, "token");
        String token = rawToken != null ? rawToken.toString() : null;
        String prefix = token != null && token.length() > 12 ? token.substring(0, 12) : token;
        sysLoginLogService.recordLogin(userId, username, ip, device, "success", null, prefix,
                tenantId != null ? tenantId : defaultTenantId());
    }

    private void recordFail(String reason, String ip, String device) {
        if (!initSeedProperties.isRecordLoginLog()) {
            return;
        }
        sysLoginLogService.recordLogin(null, "wechat", ip, device, "fail", reason, null, defaultTenantId());
    }

    private Long defaultTenantId() {
        Long tid = CurrentUserHolder.getTenantId();
        return tid != null ? tid : tenantProperties.getDefaultId();
    }

    private static String deviceInfo(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String ua = request.getHeader("User-Agent");
        return ua != null && !ua.isBlank() ? ua : null;
    }

    private static Object raw(Map<String, Object> body, String key) {
        return body == null ? null : body.get(key);
    }

    private static String str(Map<String, Object> body, String key) {
        Object value = raw(body, key);
        return value == null ? null : value.toString().trim();
    }

    private static boolean bool(Map<String, Object> body, String key) {
        return Boolean.TRUE.equals(raw(body, key));
    }

    private static Long asLong(Object value) {
        return value instanceof Number ? ((Number) value).longValue() : null;
    }

    private static Long parseLong(Object v) {
        Long number = asLong(v);
        if (number != null || v == null) {
            return number;
        }
        try {
            return Long.parseLong(v.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
