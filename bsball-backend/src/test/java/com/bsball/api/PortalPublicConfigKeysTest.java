package com.bsball.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class PortalPublicConfigKeysTest {

    @Test
    @DisplayName("公开配置白名单只保留检测上报与版权声明开关")
    void exposesOnlyDetectionAndNoticeSwitches() {
        assertTrue(PortalPublicConfigKeys.ALL.contains(PortalPublicConfigKeys.PORTAL_DEVTOOLS_GUARD));
        assertTrue(PortalPublicConfigKeys.ALL.contains(PortalPublicConfigKeys.PORTAL_DEVTOOLS_GUARD_COPYRIGHT_NOTICE));
        assertFalse(PortalPublicConfigKeys.ALL.contains("portalDevtoolsGuardOverlay"));
        assertFalse(PortalPublicConfigKeys.ALL.contains("portalDevtoolsGuardDebuggerTrap"));
    }
}
