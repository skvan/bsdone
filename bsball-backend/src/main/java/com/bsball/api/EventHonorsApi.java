package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.model.dto.EventHonorsDto;
import com.bsball.model.dto.EventHonorsSaveRequest;
import com.bsball.service.EventHonorsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * 赛事荣誉（Issue #307）API：赛事结束后读取系统推荐的最佳阵容与个人奖项，并保存人工调整。
 * <p>门禁在服务层：赛事存在/租户/管理权/已结束状态均在此校验；保存对赛事行加悲观锁串行化。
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
}
