package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.Map;
import org.hibernate.annotations.Comment;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * 个人主场 MY PAGE 的自录个人赛后数据记录。
 * <p>一人记录一场比赛一行，仅归属用户本人可读写；独立于官方比赛统计表与 team_private 私人赛事，
 * 不参与任何公开统计、排行、评价、荣誉与公开主页。</p>
 */
@Entity
@Table(name = "bs_clubhouse_my_page_record")
@Comment(value = "个人主场 MY PAGE 自录个人赛后数据记录（仅本人可见，与官方数据隔离）")
public class MyPageRecord extends BaseEntity {
    @Comment(value = "租户ID")
    @Column(nullable = false)
    private Long tenantId;

    @Comment(value = "记录归属用户ID")
    @Column(nullable = false)
    private Long userId;

    @Comment(value = "录入时账号已认领的球员ID")
    @Column(nullable = false)
    private Long playerId;

    @Comment(value = "比赛日期（yyyy-MM-dd）")
    @Column(nullable = false, length = 10)
    private String gameday;

    @Comment(value = "对手（选填）")
    @Column(length = 100)
    private String opponent;

    @Comment(value = "比分/结果自由文本（选填）")
    @Column(length = 50)
    private String score;

    @Comment(value = "备注（选填）")
    @Column(length = 500)
    private String remark;

    @JdbcTypeCode(SqlTypes.JSON)
    @Comment(value = "自录攻守数据 JSON")
    @Column(name = "stats_json", columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> stats;

    public Long getTenantId() {
        return tenantId;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getPlayerId() {
        return playerId;
    }

    public void setPlayerId(Long playerId) {
        this.playerId = playerId;
    }

    public String getGameday() {
        return gameday;
    }

    public void setGameday(String gameday) {
        this.gameday = gameday;
    }

    public String getOpponent() {
        return opponent;
    }

    public void setOpponent(String opponent) {
        this.opponent = opponent;
    }

    public String getScore() {
        return score;
    }

    public void setScore(String score) {
        this.score = score;
    }

    public String getRemark() {
        return remark;
    }

    public void setRemark(String remark) {
        this.remark = remark;
    }

    public Map<String, Object> getStats() {
        return stats;
    }

    public void setStats(Map<String, Object> stats) {
        this.stats = stats;
    }
}
