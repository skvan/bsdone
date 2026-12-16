/*
 * 任务 #36：账号级功能授权管理端点。
 *  - GET /sys/user-feature/list?userId=  → data: string[]
 *  - PUT /sys/user-feature/replace       → body {userId, featureKeys[, tenantId]}，data: boolean
 * 授权：仅系统超管 / 租户管理员（租管限当前租户内的用户），由 Service 统一裁定。
 */
package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.service.UserFeatureGrantService;
import java.util.List;
import java.util.Map;
import lombok.Generated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(value={"/sys/user-feature"})
public class SysUserFeatureApi {
    private final UserFeatureGrantService userFeatureGrantService;

    @GetMapping(value={"/list"})
    public Result<List<String>> list(@RequestParam Long userId) {
        Long op = CurrentUserHolder.get();
        if (op == null) {
            return Result.fail((int)401, "请先登录");
        }
        if (userId == null) {
            return Result.fail((int)400, "userId 不能为空");
        }
        return Result.ok(this.userFeatureGrantService.listForManage(op.longValue(), userId.longValue(), CurrentUserHolder.getTenantId()));
    }

    @PutMapping(value={"/replace"})
    public Result<Boolean> replace(@RequestBody Map<String, Object> body) {
        Long op = CurrentUserHolder.get();
        if (op == null) {
            return Result.fail((int)401, "请先登录");
        }
        if (body == null) {
            return Result.fail((int)400, "userId、featureKeys 不能为空");
        }
        Object uidObj = body.get("userId");
        Object rawKeys = body.get("featureKeys");
        if (!(uidObj instanceof Number) || !(rawKeys instanceof List)) {
            return Result.fail((int)400, "userId、featureKeys 不能为空");
        }
        long userId = ((Number)uidObj).longValue();
        List<?> raw = (List<?>)rawKeys;
        List<String> featureKeys = raw.stream().map(o -> o == null ? null : String.valueOf(o)).toList();
        Long tenantId = body.get("tenantId") instanceof Number n ? Long.valueOf(n.longValue()) : null;
        boolean ok = this.userFeatureGrantService.replace(op.longValue(), userId, tenantId, featureKeys);
        return Result.ok(Boolean.valueOf(ok));
    }

    @Generated
    public SysUserFeatureApi(UserFeatureGrantService userFeatureGrantService) {
        this.userFeatureGrantService = userFeatureGrantService;
    }
}