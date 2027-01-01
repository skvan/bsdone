package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.model.dto.QuickTeamCreateRequest;
import com.bsball.model.dto.TeamOptionDto;
import com.bsball.service.QuickTeamService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * MY TEAM 快速球队 API（Issue #873）：归属球队的虚拟对阵球队清单与创建。
 * 未登记 sys_api（同 /game/private 先例），服务层 QuickTeamService 守卫为唯一权限闸门。
 */
@RestController
@RequestMapping(value = "/team")
@RequiredArgsConstructor
public class QuickTeamApi {

    private final QuickTeamService quickTeamService;

    /** 归属球队的快速球队清单。 */
    @GetMapping(value = "/{ownerTeamId}/quick-teams")
    public Result<List<TeamOptionDto>> list(@PathVariable Long ownerTeamId) {
        return Result.ok(this.quickTeamService.list(ownerTeamId));
    }

    /** 新建快速球队（body: {name}）。 */
    @PostMapping(value = "/{ownerTeamId}/quick-teams")
    public Result<TeamOptionDto> create(@PathVariable Long ownerTeamId,
            @RequestBody(required = false) QuickTeamCreateRequest body) {
        return Result.ok(this.quickTeamService.create(ownerTeamId, body));
    }
}
