package com.bsball.core;

import com.bsball.config.InitSeedProperties;
import com.bsball.config.TenantProperties;
import com.bsball.model.entity.SysApi;
import com.bsball.repository.SysApiRepository;
import com.bsball.repository.SysConfigRepository;
import com.bsball.repository.SysDictDataRepository;
import com.bsball.repository.SysDictTypeRepository;
import com.bsball.repository.SysMenuApiRepository;
import com.bsball.repository.SysMenuRepository;
import com.bsball.repository.SysRoleApiRepository;
import com.bsball.repository.SysRoleMenuRepository;
import com.bsball.repository.SysRoleRepository;
import com.bsball.repository.SysUserRepository;
import com.bsball.repository.SysUserRoleRepository;
import com.bsball.repository.StadiumRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

@DisplayName("InitDataRunner：微信注册/登录公开接口授予 guest 角色")
class WechatGuestApiGrantTest {

    private static boolean guestPublic(String method, String path) throws Exception {
        InitDataRunner runner = new InitDataRunner(
                mock(SysMenuRepository.class), mock(SysApiRepository.class), mock(SysDictTypeRepository.class),
                mock(SysDictDataRepository.class), mock(SysConfigRepository.class), mock(SysRoleRepository.class),
                mock(SysUserRepository.class), mock(SysRoleMenuRepository.class), mock(SysRoleApiRepository.class),
                mock(SysUserRoleRepository.class), mock(StadiumRepository.class), mock(TenantProperties.class),
                mock(InitSeedProperties.class), mock(SysMenuApiRepository.class));
        SysApi api = new SysApi();
        api.setPath(path);
        api.setMethod(method);
        Method m = InitDataRunner.class.getDeclaredMethod("isGuestRolePublicGetApi", SysApi.class);
        m.setAccessible(true);
        return (Boolean) m.invoke(runner, api);
    }

    @Test
    @DisplayName("/auth/wechat 下公开接口（GET/POST）均视为 guest 可访问")
    void wechatPublicEndpoints() throws Exception {
        assertTrue(guestPublic("GET", "/auth/wechat/config"));
        assertTrue(guestPublic("POST", "/auth/wechat/authorize"));
        assertTrue(guestPublic("POST", "/auth/wechat/login"));
        assertTrue(guestPublic("POST", "/auth/wechat/register"));
    }

    @Test
    @DisplayName("既有口径不变：非 GET 且非 /auth/wechat 的接口不授予 guest")
    void otherPostNotGuestPublic() throws Exception {
        assertFalse(guestPublic("POST", "/wechat/jssdk-config"));
        assertFalse(guestPublic("POST", "/auth/login"));
        assertTrue(guestPublic("GET", "/wechat/jssdk-config"));
    }
}
