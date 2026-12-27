package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.model.dto.EventHonorsDto;
import com.bsball.model.dto.EventHonorsPublicDto;
import com.bsball.model.dto.EventHonorsSaveRequest;
import com.bsball.model.dto.EventHonorsShareDto;
import com.bsball.model.dto.EventHonorsShareRequest;
import com.bsball.service.EventHonorsService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * 赛事荣誉（Issue #307 / 公开分享 Issue #832）API：赛事结束后读取系统推荐的最佳阵容与个人奖项，
 * 保存人工调整，并控制门户公开只读荣誉页的公开开关与公开读取。
 * <p>门禁在服务层：赛事存在/租户/管理权/已结束状态均在此校验；保存对赛事行加悲观锁串行化。
 * 公开读取接口 {@code GET /event/{eventId}/honors/public} 免登录，仅当主办方开启公开分享且
 * 赛事已结束、非私人赛事时返回裁剪后的荣誉视图。
 */
@RestController
public class EventHonorsApi {
    private final EventHonorsService eventHonorsService;

    public EventHonorsApi(EventHonorsService eventHonorsService) {
        this.eventHonorsService = eventHonorsService;
    }

    /** 读取赛事荣誉（最佳阵容 + 个人奖项；系统推荐叠加人工调整）；赛事未结束返回 400。 */
    @GetMapping(value = {"/event/{eventId}/honors"})
    public Result<EventHonorsDto> get(@PathVariable Long eventId) {
        return Result.ok(this.eventHonorsService.get(eventId));
    }

    /** 保存人工调整（body: selections / awards，均按类别全量替换；null=恢复推荐），返回最新视图。 */
    @PutMapping(value = {"/event/{eventId}/honors"})
    public Result<EventHonorsDto> save(@PathVariable Long eventId,
            @RequestBody(required = false) EventHonorsSaveRequest body) {
        return Result.ok(this.eventHonorsService.save(eventId, body));
    }

    /** 读取赛事荣誉公开分享开关（管理权，已结束赛事）。 */
    @GetMapping(value = {"/event/{eventId}/honors/share"})
    public Result<EventHonorsShareDto> getShare(@PathVariable Long eventId) {
        return Result.ok(this.eventHonorsService.getShare(eventId));
    }

    /** 开启/关闭赛事荣誉公开分享（body: {enabled}；管理权，已结束赛事）。 */
    @PutMapping(value = {"/event/{eventId}/honors/share"})
    public Result<EventHonorsShareDto> saveShare(@PathVariable Long eventId,
            @RequestBody(required = false) EventHonorsShareRequest body) {
        return Result.ok(this.eventHonorsService.saveShare(eventId, body == null ? null : body.enabled()));
    }

    /** 公开读取赛事荣誉（门户公开只读页，免登录；未开启公开分享 403）。 */
    @GetMapping(value = {"/event/{eventId}/honors/public"})
    public Result<EventHonorsPublicDto> getPublic(@PathVariable Long eventId, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        return Result.ok(this.eventHonorsService.getPublicHonors(eventId));
    }
}
