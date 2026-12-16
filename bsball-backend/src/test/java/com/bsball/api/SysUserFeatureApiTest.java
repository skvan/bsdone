/*
 * 任务 #36：账号级功能授权管理端点（SysUserFeatureApi）契约测试。
 *
 * 覆盖：
 *  - GET /sys/user-feature/list：未登入 401、userId 缺失 400、成功回 Result<List<String>>（code=200）；
 *  - PUT /sys/user-feature/replace：未登入 401、body 缺字段 400、成功回 Result<Boolean>（data=true）；
 *  - 参数透传：userId / featureKeys / tenantId 原样交给 Service（授权裁定在 Service，不在 Controller）。
 *
 * 风格：UserFeatureGrantService 以 Mockito mock，不启动 Spring、不连库；CurrentUserHolder 逐用例清理。
 */
package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bsball.common.Result;
import com.bsball.core.CurrentUserHolder;
import com.bsball.service.UserFeatureGrantService;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@DisplayName("SysUserFeatureApi：账号级功能授权端点契约（任务 #36）")
class SysUserFeatureApiTest {

    private static final long OP_ID = 1L;
    private static final long USER_ID = 7L;
    private static final long TENANT_ID = 10L;
    private static final String QUICK_RECORD = UserFeatureGrantService.FEATURE_QUICK_RECORD;

    @Mock
    private UserFeatureGrantService userFeatureGrantService;

    private SysUserFeatureApi api;

    @BeforeEach
    void setUp() {
        CurrentUserHolder.clear();
        api = new SysUserFeatureApi(userFeatureGrantService);
    }

    @AfterEach
    void tearDown() {
        CurrentUserHolder.clear();
    }

    // ------------------------------------------------------------------ GET /list

    @Test
    @DisplayName("list 未登入：Result code=401「请先登录」，data 为空且不触达 Service")
    void list_notLoggedIn_401() {
        Result<List<String>> r = api.list(Long.valueOf(USER_ID));

        assertEquals(401, r.getCode());
        assertEquals("请先登录", r.getMsg());
        assertNull(r.getData());
        verifyNoInteractions(userFeatureGrantService);
    }

    @Test
    @DisplayName("list userId 缺失：Result code=400，且不触达 Service")
    void list_missingUserId_400() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));

        Result<List<String>> r = api.list(null);

        assertEquals(400, r.getCode());
        assertEquals("userId 不能为空", r.getMsg());
        verifyNoInteractions(userFeatureGrantService);
    }

    @Test
    @DisplayName("list 成功：Result code=200，data 为 string[]，租户取当前上下文")
    void list_ok_returnsStringArray() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));
        when(userFeatureGrantService.listForManage(OP_ID, USER_ID, Long.valueOf(TENANT_ID)))
                .thenReturn(List.of(QUICK_RECORD));

        Result<List<String>> r = api.list(Long.valueOf(USER_ID));

        assertEquals(200, r.getCode());
        assertEquals("success", r.getMsg());
        assertEquals(List.of(QUICK_RECORD), r.getData());
        verify(userFeatureGrantService).listForManage(OP_ID, USER_ID, Long.valueOf(TENANT_ID));
    }

    @Test
    @DisplayName("list 无授予：data 为空数组（非 null），仍 code=200")
    void list_emptyGrant_returnsEmptyArray() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));
        when(userFeatureGrantService.listForManage(OP_ID, USER_ID, Long.valueOf(TENANT_ID)))
                .thenReturn(List.of());

        Result<List<String>> r = api.list(Long.valueOf(USER_ID));

        assertEquals(200, r.getCode());
        assertEquals(List.of(), r.getData());
    }

    // ------------------------------------------------------------------ PUT /replace

    @Test
    @DisplayName("replace 未登入：Result code=401，且不触达 Service")
    void replace_notLoggedIn_401() {
        Result<Boolean> r = api.replace(body(USER_ID, List.of(QUICK_RECORD)));

        assertEquals(401, r.getCode());
        assertEquals("请先登录", r.getMsg());
        assertNull(r.getData());
        verifyNoInteractions(userFeatureGrantService);
    }

    @Test
    @DisplayName("replace body 为 null / 缺 userId / 缺 featureKeys / 型别错误：一律 400")
    void replace_invalidBody_400() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));

        assertEquals(400, api.replace(null).getCode());
        assertEquals(400, api.replace(new HashMap<>()).getCode());
        assertEquals(400, api.replace(body(null, List.of(QUICK_RECORD))).getCode());
        assertEquals(400, api.replace(body(USER_ID, null)).getCode());
        assertEquals(400, api.replace(body("7", List.of(QUICK_RECORD))).getCode());
        assertEquals(400, api.replace(body(USER_ID, "quick_record")).getCode());
        verifyNoInteractions(userFeatureGrantService);
    }

    @Test
    @DisplayName("replace 成功：Result code=200、data=true，userId/featureKeys 原样透传（tenantId 缺省为 null）")
    void replace_ok_returnsBooleanTrue() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));
        when(userFeatureGrantService.replace(OP_ID, USER_ID, null, List.of(QUICK_RECORD))).thenReturn(true);

        Result<Boolean> r = api.replace(body(USER_ID, List.of(QUICK_RECORD)));

        assertEquals(200, r.getCode());
        assertTrue(r.getData());
        verify(userFeatureGrantService).replace(OP_ID, USER_ID, null, List.of(QUICK_RECORD));
    }

    @Test
    @DisplayName("replace 整体替换为空清单：视为全数撤销，仍透传空 List 且 data=true")
    void replace_emptyKeys_revokesAll() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));
        when(userFeatureGrantService.replace(OP_ID, USER_ID, null, List.of())).thenReturn(true);

        Result<Boolean> r = api.replace(body(USER_ID, List.of()));

        assertEquals(200, r.getCode());
        assertTrue(r.getData());
        verify(userFeatureGrantService).replace(OP_ID, USER_ID, null, List.of());
    }

    @Test
    @DisplayName("replace 显式 tenantId：原样透传给 Service（超管跨租户指定由 Service 裁定）")
    void replace_explicitTenantId_passedThrough() {
        CurrentUserHolder.set(Long.valueOf(OP_ID), Long.valueOf(TENANT_ID));
        Map<String, Object> body = body(USER_ID, List.of(QUICK_RECORD));
        body.put("tenantId", Integer.valueOf(99));
        when(userFeatureGrantService.replace(OP_ID, USER_ID, Long.valueOf(99L), List.of(QUICK_RECORD))).thenReturn(true);

        assertTrue(api.replace(body).getData());
        verify(userFeatureGrantService).replace(OP_ID, USER_ID, Long.valueOf(99L), List.of(QUICK_RECORD));
    }

    private static Map<String, Object> body(Object userId, Object featureKeys) {
        Map<String, Object> m = new HashMap<>();
        m.put("userId", userId);
        m.put("featureKeys", featureKeys);
        return m;
    }
}