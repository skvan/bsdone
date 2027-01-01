package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.model.dto.QuickTempPlayerRequest;
import com.bsball.service.QuickTempPlayerService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 私人快速记录虚拟球员 API（Issue #873）。
 * 未登记 sys_api（同 /game/private 先例），服务层 QuickTempPlayerService 守卫为唯一权限闸门。
 */
@RestController
@RequestMapping(value = "/game")
@RequiredArgsConstructor
public class QuickTempPlayerApi {

    private final QuickTempPlayerService quickTempPlayerService;

    /** 为私人快速比赛的一方球队创建虚拟球员（body: {teamId, number, name?}）。 */
    @PostMapping(value = "/{gameId}/quick-temp-player")
    public Result<Map<String, Object>> createQuickTempPlayer(@PathVariable Long gameId,
            @RequestBody(required = false) QuickTempPlayerRequest body) {
        return Result.ok(Map.of("id", this.quickTempPlayerService.create(gameId, body).getId()));
    }
}
