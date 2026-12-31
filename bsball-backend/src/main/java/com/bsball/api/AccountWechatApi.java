package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.exception.UnauthorizedException;
import com.bsball.service.JwtService;
import com.bsball.service.wechat.WechatOAuthService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 已登录用户的微信绑定管理（Issue #848）：绑定状态、发起绑定授权、完成绑定、解绑。
 * <p>路径未登记 sys_api（与 /account/profile 同口径）：登录用户默认可访问，匿名请求由过滤器拦截。
 */
@RestController
@RequestMapping("/account/wechat")
public class AccountWechatApi {
    private final WechatOAuthService wechatOAuthService;
    private final JwtService jwtService;

    public AccountWechatApi(WechatOAuthService wechatOAuthService, JwtService jwtService) {
        this.wechatOAuthService = wechatOAuthService;
        this.jwtService = jwtService;
    }

    /** 当前用户微信绑定状态 */
    @GetMapping
    public Result<Map<String, Object>> status(@RequestHeader(value = "Authorization", required = false) String auth) {
        return Result.ok(wechatOAuthService.bindStatus(requireUserId(auth)));
    }

    /** 已登录用户发起绑定：生成 bind 用途 state 并返回授权参数 */
    @PostMapping("/bind/authorize")
    public Result<Map<String, Object>> bindAuthorize(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestBody(required = false) Map<String, Object> body) {
        Long userId = requireUserId(auth);
        return Result.ok(wechatOAuthService.createBindAuthorize(userId, CurrentUserHolder.getTenantId(), str(body, "scene")));
    }

    /** 已登录用户完成绑定 */
    @PostMapping("/bind")
    public Result<Map<String, Object>> bind(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestBody(required = false) Map<String, Object> body) {
        Long userId = requireUserId(auth);
        return Result.ok(wechatOAuthService.bind(userId, str(body, "scene"), str(body, "code"), str(body, "state")));
    }

    /** 已登录用户解绑微信（需已绑定手机号或邮箱，防锁死） */
    @PostMapping("/unbind")
    public Result<Map<String, Object>> unbind(
            @RequestHeader(value = "Authorization", required = false) String auth) {
        return Result.ok(wechatOAuthService.unbind(requireUserId(auth)));
    }

    private Long requireUserId(String auth) {
        String token = auth != null && auth.startsWith("Bearer ") ? auth.substring(7).trim() : null;
        Long userId = jwtService.parseUserId(token);
        if (userId == null) {
            throw new UnauthorizedException("请先登录");
        }
        return userId;
    }

    private static String str(Map<String, Object> body, String key) {
        if (body == null || body.get(key) == null) {
            return null;
        }
        return body.get(key).toString().trim();
    }
}
