/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.entity.BaseEntity
 *  com.bsball.model.entity.Event
 *  jakarta.persistence.Column
 *  jakarta.persistence.Entity
 *  jakarta.persistence.Table
 *  jakarta.validation.constraints.Size
 *  lombok.Generated
 *  org.hibernate.annotations.Comment
 */
package com.bsball.model.entity;

import com.bsball.model.entity.BaseEntity;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.validation.constraints.Size;
import java.util.Map;
import lombok.Generated;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Comment;

@Entity
@Table(name="bs_event")
@Comment(value="\u8d5b\u4e8b")
public class Event
extends BaseEntity {
    @Comment(value="\u79df\u6237ID")
    private Long tenantId;
    @Comment(value="\u8d5b\u4e8b\u540d\u79f0")
    private String name;
    @Comment(value="\u8054\u76dfID")
    private Long leagueId;
    @Comment(value="\u8d5b\u5b63")
    private String season;
    @Comment(value="\u5f00\u59cb\u65e5\u671f")
    private String startDate;
    @Comment(value="\u7ed3\u675f\u65e5\u671f")
    private String endDate;
    @Comment(value="\u72b6\u6001")
    private String status = "draft";
    @Comment(value="\u6bd4\u8d5b\u6a21\u5f0f: BASEBALL \u68d2\u7403 / SOFTBALL \u5792\u7403")
    private String gameMode = "BASEBALL";
    @Comment(value="报名制：TRUE=至少2支已确认且锁定名单的球队才能建比赛（新建默认；存量回填 FALSE）")
    @Column(nullable = false)
    private Boolean requireRoster = Boolean.TRUE;
    @Column(length=2000)
    @Size(max=2000, message="\u63cf\u8ff0\u4e0d\u80fd\u8d85\u8fc72000\u5b57")
    @Comment(value="\u63cf\u8ff0")
    private @Size(max=2000, message="\u63cf\u8ff0\u4e0d\u80fd\u8d85\u8fc72000\u5b57") String description;
    @Comment(value="\u6392\u5e8f")
    private Integer sort = 0;
    @Column(nullable=false)
    @Comment(value="平台资产归还标记：TRUE=已归还系统租户/平台回收（历史数据处置权，仅超管可最终销毁）")
    private Boolean platformOwned = Boolean.FALSE;
    @Column(length=32)
    @Comment(value="赛制：SINGLE_ROUND_ROBIN/DOUBLE_ROUND_ROBIN/KNOCKOUT/GROUP_KNOCKOUT")
    private String formatType;
    @Comment(value="积分制：胜场积分")
    private Integer pointsWin;
    @Comment(value="积分制：平局积分")
    private Integer pointsDraw;
    @Comment(value="积分制：负场积分")
    private Integer pointsLoss;
    @Comment(value="小组赛小组数（GROUP_KNOCKOUT）")
    private Integer groupCount;
    @Comment(value="小组赛每组晋级数（GROUP_KNOCKOUT）")
    private Integer advancePerGroup;
    @Comment(value="淘汰赛是否设置三四名决赛")
    private Boolean thirdPlace;
    @Comment(value="单败淘汰签表规模（KNOCKOUT）")
    private Integer bracketSize;

    /** 任务 #67（数据边界一期）：赛事类型（范围语义收口）。 */
    public static final String SCOPE_OFFICIAL = "official";
    /** 任务 #67（数据边界一期）：球队私人赛事（二期由系统自动维护；不入排行与公开数据）。 */
    public static final String SCOPE_TEAM_PRIVATE = "team_private";

    @Column(length=20, nullable=false)
    @ColumnDefault(value="'official'")
    @Comment(value="赛事类型：official=正式赛事（默认，入公开统计）/ team_private=球队私人（不入排行与公开数据）")
    private String eventScope;

    /** 任务 #70（数据边界二期）：归属球队ID——team_private 私人赛事的系统维护锚点（正式赛事恒为 null）。 */
    @Comment(value="归属球队ID（team_private 私人赛事专用，系统自动维护）")
    private Long ownerTeamId;

    /**
     * 非持久化：赛事级特殊规则与联赛收费能力标识（Issue #275，2026-10-24 口径）。
     * GET /event/{id} 返回 {specialRulesEnabled, hasEventRules, extraBatter, forceHalf, ohtaniRule}；
     * create/update 请求可携带 {extraBatter, forceHalf, ohtaniRule} 写入赛事规则；
     * 其余路径保持 null，序列化时省略。
     */
    @JsonInclude(value=JsonInclude.Include.NON_NULL)
    @Transient
    private Map<String, Boolean> specialRules;

    /**
     * 非持久化：门户公开荣誉入口标记（Issue #832 补充）：仅 {@code GET /event/list}
     * （EventApi.list 调 EventHonorsService.fillHonorsPublic）在赛事已结束、非私人赛事
     * 且主办方已开启公开分享时置 true；其余路径保持 null，序列化时省略。
     */
    @JsonInclude(value=JsonInclude.Include.NON_NULL)
    @Transient
    private Boolean honorsPublic;

    @Generated
    public Event() {
    }

    @Generated
    public Long getTenantId() {
        return this.tenantId;
    }

    @Generated
    public String getName() {
        return this.name;
    }

    @Generated
    public Long getLeagueId() {
        return this.leagueId;
    }

    @Generated
    public String getSeason() {
        return this.season;
    }

    @Generated
    public String getStartDate() {
        return this.startDate;
    }

    @Generated
    public String getEndDate() {
        return this.endDate;
    }

    @Generated
    public String getStatus() {
        return this.status;
    }

    @Generated
    public String getGameMode() {
        return this.gameMode;
    }

    @Generated
    public String getDescription() {
        return this.description;
    }

    @Generated
    public Integer getSort() {
        return this.sort;
    }

    @Generated
    public Boolean getPlatformOwned() {
        return this.platformOwned;
    }

    public String getFormatType() {
        return this.formatType;
    }

    public Integer getPointsWin() {
        return this.pointsWin;
    }

    public Integer getPointsDraw() {
        return this.pointsDraw;
    }

    public Integer getPointsLoss() {
        return this.pointsLoss;
    }

    public Integer getGroupCount() {
        return this.groupCount;
    }

    public Integer getAdvancePerGroup() {
        return this.advancePerGroup;
    }

    public Boolean getThirdPlace() {
        return this.thirdPlace;
    }

    public Integer getBracketSize() {
        return this.bracketSize;
    }

    public String getEventScope() {
        return this.eventScope;
    }

    /** 任务 #70（数据边界二期）：球队私人赛事归属球队（getOrCreateTeamPrivateEvent 查找锚点）。 */
    public Long getOwnerTeamId() {
        return this.ownerTeamId;
    }

    @Generated
    public void setTenantId(Long tenantId) {
        this.tenantId = tenantId;
    }

    @Generated
    public void setName(String name) {
        this.name = name;
    }

    @Generated
    public void setLeagueId(Long leagueId) {
        this.leagueId = leagueId;
    }

    @Generated
    public void setSeason(String season) {
        this.season = season;
    }

    @Generated
    public void setStartDate(String startDate) {
        this.startDate = startDate;
    }

    @Generated
    public void setEndDate(String endDate) {
        this.endDate = endDate;
    }

    @Generated
    public void setStatus(String status) {
        this.status = status;
    }

    @Generated
    public void setGameMode(String gameMode) {
        this.gameMode = gameMode;
    }

    public Boolean getRequireRoster() {
        return this.requireRoster;
    }

    public void setRequireRoster(Boolean requireRoster) {
        this.requireRoster = requireRoster;
    }

    @Generated
    public void setDescription(String description) {
        this.description = description;
    }

    @Generated
    public void setSort(Integer sort) {
        this.sort = sort;
    }

    @Generated
    public void setPlatformOwned(Boolean platformOwned) {
        this.platformOwned = platformOwned;
    }

    public void setFormatType(String formatType) {
        this.formatType = formatType;
    }

    public void setEventScope(String eventScope) {
        this.eventScope = eventScope;
    }

    public void setOwnerTeamId(Long ownerTeamId) {
        this.ownerTeamId = ownerTeamId;
    }

    public void setPointsWin(Integer pointsWin) {
        this.pointsWin = pointsWin;
    }

    public void setPointsDraw(Integer pointsDraw) {
        this.pointsDraw = pointsDraw;
    }

    public void setPointsLoss(Integer pointsLoss) {
        this.pointsLoss = pointsLoss;
    }

    public void setGroupCount(Integer groupCount) {
        this.groupCount = groupCount;
    }

    public void setAdvancePerGroup(Integer advancePerGroup) {
        this.advancePerGroup = advancePerGroup;
    }

    public void setThirdPlace(Boolean thirdPlace) {
        this.thirdPlace = thirdPlace;
    }

    public void setBracketSize(Integer bracketSize) {
        this.bracketSize = bracketSize;
    }

    /** 赛事级特殊规则与能力标识（瞬态；null 表示未装配）。 */
    public Map<String, Boolean> getSpecialRules() {
        return this.specialRules;
    }

    /** 赛事级特殊规则（瞬态；详情响应装配，create/update 可作入参）。 */
    public void setSpecialRules(Map<String, Boolean> specialRules) {
        this.specialRules = specialRules;
    }

    /** 门户公开荣誉入口标记（瞬态；仅已公开的已结束正式赛事为 true，其余为 null 不下发）。 */
    public Boolean getHonorsPublic() {
        return this.honorsPublic;
    }

    /** 门户公开荣誉入口标记（瞬态；由 EventHonorsService.fillHonorsPublic 批量装配）。 */
    public void setHonorsPublic(Boolean honorsPublic) {
        this.honorsPublic = honorsPublic;
    }

    @Generated
    public String toString() {
        return "Event(tenantId=" + this.getTenantId() + ", name=" + this.getName() + ", leagueId=" + this.getLeagueId() + ", season=" + this.getSeason() + ", startDate=" + this.getStartDate() + ", endDate=" + this.getEndDate() + ", status=" + this.getStatus() + ", gameMode=" + this.getGameMode() + ", description=" + this.getDescription() + ", sort=" + this.getSort() + ")";
    }

    @Generated
    public boolean equals(Object o) {
        if (o == this) {
            return true;
        }
        if (!(o instanceof Event)) {
            return false;
        }
        Event other = (Event)o;
        if (!other.canEqual((Object)this)) {
            return false;
        }
        if (!super.equals(o)) {
            return false;
        }
        Long this$tenantId = this.getTenantId();
        Long other$tenantId = other.getTenantId();
        if (this$tenantId == null ? other$tenantId != null : !((Object)this$tenantId).equals(other$tenantId)) {
            return false;
        }
        Long this$leagueId = this.getLeagueId();
        Long other$leagueId = other.getLeagueId();
        if (this$leagueId == null ? other$leagueId != null : !((Object)this$leagueId).equals(other$leagueId)) {
            return false;
        }
        Integer this$sort = this.getSort();
        Integer other$sort = other.getSort();
        if (this$sort == null ? other$sort != null : !((Object)this$sort).equals(other$sort)) {
            return false;
        }
        String this$name = this.getName();
        String other$name = other.getName();
        if (this$name == null ? other$name != null : !this$name.equals(other$name)) {
            return false;
        }
        String this$season = this.getSeason();
        String other$season = other.getSeason();
        if (this$season == null ? other$season != null : !this$season.equals(other$season)) {
            return false;
        }
        String this$startDate = this.getStartDate();
        String other$startDate = other.getStartDate();
        if (this$startDate == null ? other$startDate != null : !this$startDate.equals(other$startDate)) {
            return false;
        }
        String this$endDate = this.getEndDate();
        String other$endDate = other.getEndDate();
        if (this$endDate == null ? other$endDate != null : !this$endDate.equals(other$endDate)) {
            return false;
        }
        String this$status = this.getStatus();
        String other$status = other.getStatus();
        if (this$status == null ? other$status != null : !this$status.equals(other$status)) {
            return false;
        }
        String this$gameMode = this.getGameMode();
        String other$gameMode = other.getGameMode();
        if (this$gameMode == null ? other$gameMode != null : !this$gameMode.equals(other$gameMode)) {
            return false;
        }
        String this$description = this.getDescription();
        String other$description = other.getDescription();
        return !(this$description == null ? other$description != null : !this$description.equals(other$description));
    }

    @Generated
    protected boolean canEqual(Object other) {
        return other instanceof Event;
    }

    @Generated
    public int hashCode() {
        int PRIME = 59;
        int result = super.hashCode();
        Long $tenantId = this.getTenantId();
        result = result * 59 + ($tenantId == null ? 43 : ((Object)$tenantId).hashCode());
        Long $leagueId = this.getLeagueId();
        result = result * 59 + ($leagueId == null ? 43 : ((Object)$leagueId).hashCode());
        Integer $sort = this.getSort();
        result = result * 59 + ($sort == null ? 43 : ((Object)$sort).hashCode());
        String $name = this.getName();
        result = result * 59 + ($name == null ? 43 : $name.hashCode());
        String $season = this.getSeason();
        result = result * 59 + ($season == null ? 43 : $season.hashCode());
        String $startDate = this.getStartDate();
        result = result * 59 + ($startDate == null ? 43 : $startDate.hashCode());
        String $endDate = this.getEndDate();
        result = result * 59 + ($endDate == null ? 43 : $endDate.hashCode());
        String $status = this.getStatus();
        result = result * 59 + ($status == null ? 43 : $status.hashCode());
        String $gameMode = this.getGameMode();
        result = result * 59 + ($gameMode == null ? 43 : $gameMode.hashCode());
        String $description = this.getDescription();
        result = result * 59 + ($description == null ? 43 : $description.hashCode());
        return result;
    }
}

