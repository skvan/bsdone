package com.bsball.repository;

import com.bsball.model.entity.SysUserWechat;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** 用户微信绑定仓储（Issue #848）：只匹配未软删的有效绑定。 */
public interface SysUserWechatRepository extends JpaRepository<SysUserWechat, Long> {

    Optional<SysUserWechat> findByUserIdAndDeletedAtIsNull(Long userId);

    Optional<SysUserWechat> findByUnionidAndDeletedAtIsNull(String unionid);

    Optional<SysUserWechat> findByOpenidMpAndDeletedAtIsNull(String openidMp);

    Optional<SysUserWechat> findByOpenidWebAndDeletedAtIsNull(String openidWeb);
}
