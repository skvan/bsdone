package com.bsball.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import org.hibernate.annotations.Comment;

/**
 * 个人主场能力评估季度快照：按「租户 + 运动类型 + 联盟桶 + 季度」冻结评分基准。
 * <p>payload 保存 d/K、校准阈值、FIP 常数与加权后的对比池行；季度内评分查询只读该快照基准，
 * 不随其他球员的新比赛变化。下季度校准日由任务统一重建。</p>
 */
@Entity
@Table(name = "bs_clubhouse_ability_snapshot")
@Comment(value = "个人主场能力评估季度快照")
public class ClubhouseAbilitySnapshot extends BaseEntity {

    @Comment(value = "租户ID")
    @Column(nullable = false)
    private Long tenantId;

    @Comment(value = "运动类型：BASEBALL / SOFTBALL")
    @Column(nullable = false, length = 20)
    private String gameMode = "BASEBALL";

    @Comment(value = "联盟ID；0 表示无联盟桶")
    @Column(nullable = false)
    private Long leagueId = 0L;

    @Comment(value = "季度标识，如 2026-Q4")
    @Column(nullable = false, length = 16)
    private String quarter;

    @Comment(value = "快照 JSON（d/K、阈值、对比池）")
    @Column(columnDefinition = "TEXT", nullable = false)
    private String payload;

    public Long getTenantId() {
        return tenantId;
    }

    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    public String getGameMode() {
        return gameMode;
    }

    public void setGameMode(String gameMode) {
        this.gameMode = gameMode;
    }

    public Long getLeagueId() {
        return leagueId;
    }

    public void setLeagueId(Long leagueId) {
        this.leagueId = leagueId;
    }

    public String getQuarter() {
        return quarter;
    }

    public void setQuarter(String quarter) {
        this.quarter = quarter;
    }

    public String getPayload() {
        return payload;
    }

    public void setPayload(String payload) {
        this.payload = payload;
    }
}
