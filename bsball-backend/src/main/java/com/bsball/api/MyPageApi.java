package com.bsball.api;

import com.bsball.common.Result;
import com.bsball.exception.UnauthorizedException;
import com.bsball.model.dto.MyPageRecordDto;
import com.bsball.model.dto.MyPageRecordSaveDTO;
import com.bsball.service.JwtService;
import com.bsball.service.MyPageRecordService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 个人主场 MY PAGE 自录个人赛后数据接口。
 * <ul>
 *   <li>GET    /account/clubhouse/my-page/records：本人全部自录记录 + 当前球员简要信息</li>
 *   <li>POST   /account/clubhouse/my-page/records：新增一条自录记录</li>
 *   <li>PUT    /account/clubhouse/my-page/records/{id}：更新本人记录</li>
 *   <li>DELETE /account/clubhouse/my-page/records/{id}：软删除本人记录</li>
 * </ul>
 * <p>仅凭 JWT 解析当前用户，数据按 tenant_id + user_id 隔离；不接入官方统计链路。</p>
 */
@RestController
@RequestMapping(value = {"/account/clubhouse/my-page"})
@RequiredArgsConstructor
public class MyPageApi {
    private final MyPageRecordService myPageRecordService;
    private final JwtService jwtService;

    @GetMapping(value = {"/records"})
    public Result<Map<String, Object>> list(
            @RequestHeader(value = "Authorization", required = false) String auth) {
        return Result.ok(myPageRecordService.list(requireUserId(auth)));
    }

    @PostMapping(value = {"/records"})
    public Result<MyPageRecordDto> create(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestBody(required = false) MyPageRecordSaveDTO body) {
        return Result.ok(myPageRecordService.create(requireUserId(auth), body));
    }

    @PutMapping(value = {"/records/{id}"})
    public Result<MyPageRecordDto> update(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @PathVariable Long id,
            @RequestBody(required = false) MyPageRecordSaveDTO body) {
        return Result.ok(myPageRecordService.update(requireUserId(auth), id, body));
    }

    @DeleteMapping(value = {"/records/{id}"})
    public Result<Map<String, Object>> delete(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @PathVariable Long id) {
        myPageRecordService.delete(requireUserId(auth), id);
        return Result.ok(Map.of());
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
