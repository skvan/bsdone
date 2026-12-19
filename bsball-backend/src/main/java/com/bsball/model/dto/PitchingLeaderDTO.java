/*
 * Decompiled with CFR 0.152.
 * 
 * Could not load the following classes:
 *  com.bsball.model.dto.PitchingLeaderDTO
 *  lombok.Generated
 */
package com.bsball.model.dto;

import lombok.Generated;

public class PitchingLeaderDTO {
    private Long playerId;
    private String playerName;
    private Long teamId;
    private String teamName;
    private String position;
    private String number;
    private Integer gp;
    private Integer gs;
    private Integer svo;
    private Integer cg;
    private Integer pg;
    private Integer w;
    private Integer l;
    private Integer sv;
    private Integer hld;
    private Double ip;
    private Double whip;
    private Double era;
    private Integer pitchPa;
    private Integer pitchBf;
    private Integer np;
    private Integer pitchH;
    private Integer pitchDoubles;
    private Integer pitchTriples;
    private Integer pitchHr;
    private Integer pitchInsideParkHr;
    private Integer pitchSh;
    private Integer pitchSf;
    private Integer pitchBb;
    private Integer pitchIbb;
    private Integer pitchHbp;
    private Integer pitchIo;
    private Integer pitchSo;
    private Integer wp;
    private Integer bk;
    private Integer pitchR;
    private Integer er;
    private Integer unearnedR;
    private Integer pendingR;
    private Integer go;
    private Integer fo;
    private Double goFo;
    /** 是否达到标准上榜线（Issue #763）：按球队应赛场次门槛在聚合 SQL 中判定，与请求开关解耦。 */
    private Boolean qualified;

    @Generated
    public PitchingLeaderDTO() {
    }

    @Generated
    public Long getPlayerId() {
        return this.playerId;
    }

    @Generated
    public String getPlayerName() {
        return this.playerName;
    }

    @Generated
    public Long getTeamId() {
        return this.teamId;
    }

    @Generated
    public String getTeamName() {
        return this.teamName;
    }

    @Generated
    public String getPosition() {
        return this.position;
    }

    @Generated
    public String getNumber() {
        return this.number;
    }

    @Generated
    public Integer getGp() {
        return this.gp;
    }

    @Generated
    public Integer getGs() {
        return this.gs;
    }

    @Generated
    public Integer getSvo() {
        return this.svo;
    }

    @Generated
    public Integer getCg() {
        return this.cg;
    }

    @Generated
    public Integer getPg() {
        return this.pg;
    }

    @Generated
    public Integer getW() {
        return this.w;
    }

    @Generated
    public Integer getL() {
        return this.l;
    }

    @Generated
    public Integer getSv() {
        return this.sv;
    }

    @Generated
    public Integer getHld() {
        return this.hld;
    }

    @Generated
    public Double getIp() {
        return this.ip;
    }

    @Generated
    public Double getWhip() {
        return this.whip;
    }

    @Generated
    public Double getEra() {
        return this.era;
    }

    @Generated
    public Integer getPitchPa() {
        return this.pitchPa;
    }

    @Generated
    public Integer getPitchBf() {
        return this.pitchBf;
    }

    @Generated
    public Integer getNp() {
        return this.np;
    }

    @Generated
    public Integer getPitchH() {
        return this.pitchH;
    }

    @Generated
    public Integer getPitchHr() {
        return this.pitchHr;
    }

    @Generated
    public Integer getPitchInsideParkHr() {
        return this.pitchInsideParkHr;
    }

    @Generated
    public Integer getPitchBb() {
        return this.pitchBb;
    }

    @Generated
    public Integer getPitchIbb() {
        return this.pitchIbb;
    }

    @Generated
    public Integer getPitchHbp() {
        return this.pitchHbp;
    }

    @Generated
    public Integer getPitchSo() {
        return this.pitchSo;
    }

    @Generated
    public Integer getWp() {
        return this.wp;
    }

    @Generated
    public Integer getBk() {
        return this.bk;
    }

    @Generated
    public Integer getPitchR() {
        return this.pitchR;
    }

    @Generated
    public Integer getEr() {
        return this.er;
    }

    @Generated
    public Integer getUnearnedR() {
        return this.unearnedR;
    }

    @Generated
    public Integer getPendingR() {
        return this.pendingR;
    }

    @Generated
    public Integer getGo() {
        return this.go;
    }

    @Generated
    public Integer getFo() {
        return this.fo;
    }

    @Generated
    public Double getGoFo() {
        return this.goFo;
    }

    @Generated
    public Boolean getQualified() {
        return this.qualified;
    }

    @Generated
    public void setQualified(Boolean qualified) {
        this.qualified = qualified;
    }

    @Generated
    public void setPlayerId(Long playerId) {
        this.playerId = playerId;
    }

    @Generated
    public void setPlayerName(String playerName) {
        this.playerName = playerName;
    }

    @Generated
    public void setTeamId(Long teamId) {
        this.teamId = teamId;
    }

    @Generated
    public void setTeamName(String teamName) {
        this.teamName = teamName;
    }

    @Generated
    public void setPosition(String position) {
        this.position = position;
    }

    @Generated
    public void setNumber(String number) {
        this.number = number;
    }

    @Generated
    public void setGp(Integer gp) {
        this.gp = gp;
    }

    @Generated
    public void setGs(Integer gs) {
        this.gs = gs;
    }

    @Generated
    public void setSvo(Integer svo) {
        this.svo = svo;
    }

    @Generated
    public void setCg(Integer cg) {
        this.cg = cg;
    }

    @Generated
    public void setPg(Integer pg) {
        this.pg = pg;
    }

    @Generated
    public void setW(Integer w) {
        this.w = w;
    }

    @Generated
    public void setL(Integer l) {
        this.l = l;
    }

    @Generated
    public void setSv(Integer sv) {
        this.sv = sv;
    }

    @Generated
    public void setHld(Integer hld) {
        this.hld = hld;
    }

    @Generated
    public void setIp(Double ip) {
        this.ip = ip;
    }

    @Generated
    public void setWhip(Double whip) {
        this.whip = whip;
    }

    @Generated
    public void setEra(Double era) {
        this.era = era;
    }

    @Generated
    public void setPitchPa(Integer pitchPa) {
        this.pitchPa = pitchPa;
    }

    @Generated
    public void setPitchBf(Integer pitchBf) {
        this.pitchBf = pitchBf;
    }

    @Generated
    public void setNp(Integer np) {
        this.np = np;
    }

    @Generated
    public void setPitchH(Integer pitchH) {
        this.pitchH = pitchH;
    }

    @Generated
    public void setPitchHr(Integer pitchHr) {
        this.pitchHr = pitchHr;
    }

    @Generated
    public void setPitchInsideParkHr(Integer pitchInsideParkHr) {
        this.pitchInsideParkHr = pitchInsideParkHr;
    }

    @Generated
    public void setPitchBb(Integer pitchBb) {
        this.pitchBb = pitchBb;
    }

    @Generated
    public void setPitchIbb(Integer pitchIbb) {
        this.pitchIbb = pitchIbb;
    }

    @Generated
    public void setPitchHbp(Integer pitchHbp) {
        this.pitchHbp = pitchHbp;
    }

    @Generated
    public void setPitchSo(Integer pitchSo) {
        this.pitchSo = pitchSo;
    }

    @Generated
    public void setWp(Integer wp) {
        this.wp = wp;
    }

    @Generated
    public void setBk(Integer bk) {
        this.bk = bk;
    }

    @Generated
    public void setPitchR(Integer pitchR) {
        this.pitchR = pitchR;
    }

    @Generated
    public void setEr(Integer er) {
        this.er = er;
    }

    @Generated
    public void setUnearnedR(Integer unearnedR) {
        this.unearnedR = unearnedR;
    }

    @Generated
    public void setPendingR(Integer pendingR) {
        this.pendingR = pendingR;
    }

    @Generated
    public void setGo(Integer go) {
        this.go = go;
    }

    @Generated
    public void setFo(Integer fo) {
        this.fo = fo;
    }

    @Generated
    public void setGoFo(Double goFo) {
        this.goFo = goFo;
    }

    @Generated
    public boolean equals(Object o) {
        if (o == this) {
            return true;
        }
        if (!(o instanceof PitchingLeaderDTO)) {
            return false;
        }
        PitchingLeaderDTO other = (PitchingLeaderDTO)o;
        if (!other.canEqual((Object)this)) {
            return false;
        }
        Long this$playerId = this.getPlayerId();
        Long other$playerId = other.getPlayerId();
        if (this$playerId == null ? other$playerId != null : !((Object)this$playerId).equals(other$playerId)) {
            return false;
        }
        Long this$teamId = this.getTeamId();
        Long other$teamId = other.getTeamId();
        if (this$teamId == null ? other$teamId != null : !((Object)this$teamId).equals(other$teamId)) {
            return false;
        }
        Integer this$gp = this.getGp();
        Integer other$gp = other.getGp();
        if (this$gp == null ? other$gp != null : !((Object)this$gp).equals(other$gp)) {
            return false;
        }
        Integer this$gs = this.getGs();
        Integer other$gs = other.getGs();
        if (this$gs == null ? other$gs != null : !((Object)this$gs).equals(other$gs)) {
            return false;
        }
        Integer this$svo = this.getSvo();
        Integer other$svo = other.getSvo();
        if (this$svo == null ? other$svo != null : !((Object)this$svo).equals(other$svo)) {
            return false;
        }
        Integer this$cg = this.getCg();
        Integer other$cg = other.getCg();
        if (this$cg == null ? other$cg != null : !((Object)this$cg).equals(other$cg)) {
            return false;
        }
        Integer this$pg = this.getPg();
        Integer other$pg = other.getPg();
        if (this$pg == null ? other$pg != null : !((Object)this$pg).equals(other$pg)) {
            return false;
        }
        Integer this$w = this.getW();
        Integer other$w = other.getW();
        if (this$w == null ? other$w != null : !((Object)this$w).equals(other$w)) {
            return false;
        }
        Integer this$l = this.getL();
        Integer other$l = other.getL();
        if (this$l == null ? other$l != null : !((Object)this$l).equals(other$l)) {
            return false;
        }
        Integer this$sv = this.getSv();
        Integer other$sv = other.getSv();
        if (this$sv == null ? other$sv != null : !((Object)this$sv).equals(other$sv)) {
            return false;
        }
        Integer this$hld = this.getHld();
        Integer other$hld = other.getHld();
        if (this$hld == null ? other$hld != null : !((Object)this$hld).equals(other$hld)) {
            return false;
        }
        Double this$ip = this.getIp();
        Double other$ip = other.getIp();
        if (this$ip == null ? other$ip != null : !((Object)this$ip).equals(other$ip)) {
            return false;
        }
        Double this$whip = this.getWhip();
        Double other$whip = other.getWhip();
        if (this$whip == null ? other$whip != null : !((Object)this$whip).equals(other$whip)) {
            return false;
        }
        Double this$era = this.getEra();
        Double other$era = other.getEra();
        if (this$era == null ? other$era != null : !((Object)this$era).equals(other$era)) {
            return false;
        }
        Integer this$pitchPa = this.getPitchPa();
        Integer other$pitchPa = other.getPitchPa();
        if (this$pitchPa == null ? other$pitchPa != null : !((Object)this$pitchPa).equals(other$pitchPa)) {
            return false;
        }
        Integer this$pitchBf = this.getPitchBf();
        Integer other$pitchBf = other.getPitchBf();
        if (this$pitchBf == null ? other$pitchBf != null : !((Object)this$pitchBf).equals(other$pitchBf)) {
            return false;
        }
        Integer this$np = this.getNp();
        Integer other$np = other.getNp();
        if (this$np == null ? other$np != null : !((Object)this$np).equals(other$np)) {
            return false;
        }
        Integer this$pitchH = this.getPitchH();
        Integer other$pitchH = other.getPitchH();
        if (this$pitchH == null ? other$pitchH != null : !((Object)this$pitchH).equals(other$pitchH)) {
            return false;
        }
        Integer this$pitchHr = this.getPitchHr();
        Integer other$pitchHr = other.getPitchHr();
        if (this$pitchHr == null ? other$pitchHr != null : !((Object)this$pitchHr).equals(other$pitchHr)) {
            return false;
        }
        Integer this$pitchInsideParkHr = this.getPitchInsideParkHr();
        Integer other$pitchInsideParkHr = other.getPitchInsideParkHr();
        if (this$pitchInsideParkHr == null ? other$pitchInsideParkHr != null : !((Object)this$pitchInsideParkHr).equals(other$pitchInsideParkHr)) {
            return false;
        }
        Integer this$pitchBb = this.getPitchBb();
        Integer other$pitchBb = other.getPitchBb();
        if (this$pitchBb == null ? other$pitchBb != null : !((Object)this$pitchBb).equals(other$pitchBb)) {
            return false;
        }
        Integer this$pitchIbb = this.getPitchIbb();
        Integer other$pitchIbb = other.getPitchIbb();
        if (this$pitchIbb == null ? other$pitchIbb != null : !((Object)this$pitchIbb).equals(other$pitchIbb)) {
            return false;
        }
        Integer this$pitchHbp = this.getPitchHbp();
        Integer other$pitchHbp = other.getPitchHbp();
        if (this$pitchHbp == null ? other$pitchHbp != null : !((Object)this$pitchHbp).equals(other$pitchHbp)) {
            return false;
        }
        Integer this$pitchSo = this.getPitchSo();
        Integer other$pitchSo = other.getPitchSo();
        if (this$pitchSo == null ? other$pitchSo != null : !((Object)this$pitchSo).equals(other$pitchSo)) {
            return false;
        }
        Integer this$wp = this.getWp();
        Integer other$wp = other.getWp();
        if (this$wp == null ? other$wp != null : !((Object)this$wp).equals(other$wp)) {
            return false;
        }
        Integer this$bk = this.getBk();
        Integer other$bk = other.getBk();
        if (this$bk == null ? other$bk != null : !((Object)this$bk).equals(other$bk)) {
            return false;
        }
        Integer this$pitchR = this.getPitchR();
        Integer other$pitchR = other.getPitchR();
        if (this$pitchR == null ? other$pitchR != null : !((Object)this$pitchR).equals(other$pitchR)) {
            return false;
        }
        Integer this$er = this.getEr();
        Integer other$er = other.getEr();
        if (this$er == null ? other$er != null : !((Object)this$er).equals(other$er)) {
            return false;
        }
        Integer this$go = this.getGo();
        Integer other$go = other.getGo();
        if (this$go == null ? other$go != null : !((Object)this$go).equals(other$go)) {
            return false;
        }
        Integer this$fo = this.getFo();
        Integer other$fo = other.getFo();
        if (this$fo == null ? other$fo != null : !((Object)this$fo).equals(other$fo)) {
            return false;
        }
        Double this$goFo = this.getGoFo();
        Double other$goFo = other.getGoFo();
        if (this$goFo == null ? other$goFo != null : !((Object)this$goFo).equals(other$goFo)) {
            return false;
        }
        String this$playerName = this.getPlayerName();
        String other$playerName = other.getPlayerName();
        if (this$playerName == null ? other$playerName != null : !this$playerName.equals(other$playerName)) {
            return false;
        }
        String this$teamName = this.getTeamName();
        String other$teamName = other.getTeamName();
        if (this$teamName == null ? other$teamName != null : !this$teamName.equals(other$teamName)) {
            return false;
        }
        String this$position = this.getPosition();
        String other$position = other.getPosition();
        if (this$position == null ? other$position != null : !this$position.equals(other$position)) {
            return false;
        }
        String this$number = this.getNumber();
        String other$number = other.getNumber();
        return !(this$number == null ? other$number != null : !this$number.equals(other$number));
    }

    @Generated
    protected boolean canEqual(Object other) {
        return other instanceof PitchingLeaderDTO;
    }

    @Generated
    public int hashCode() {
        int PRIME = 59;
        int result = 1;
        Long $playerId = this.getPlayerId();
        result = result * 59 + ($playerId == null ? 43 : ((Object)$playerId).hashCode());
        Long $teamId = this.getTeamId();
        result = result * 59 + ($teamId == null ? 43 : ((Object)$teamId).hashCode());
        Integer $gp = this.getGp();
        result = result * 59 + ($gp == null ? 43 : ((Object)$gp).hashCode());
        Integer $gs = this.getGs();
        result = result * 59 + ($gs == null ? 43 : ((Object)$gs).hashCode());
        Integer $svo = this.getSvo();
        result = result * 59 + ($svo == null ? 43 : ((Object)$svo).hashCode());
        Integer $cg = this.getCg();
        result = result * 59 + ($cg == null ? 43 : ((Object)$cg).hashCode());
        Integer $pg = this.getPg();
        result = result * 59 + ($pg == null ? 43 : ((Object)$pg).hashCode());
        Integer $w = this.getW();
        result = result * 59 + ($w == null ? 43 : ((Object)$w).hashCode());
        Integer $l = this.getL();
        result = result * 59 + ($l == null ? 43 : ((Object)$l).hashCode());
        Integer $sv = this.getSv();
        result = result * 59 + ($sv == null ? 43 : ((Object)$sv).hashCode());
        Integer $hld = this.getHld();
        result = result * 59 + ($hld == null ? 43 : ((Object)$hld).hashCode());
        Double $ip = this.getIp();
        result = result * 59 + ($ip == null ? 43 : ((Object)$ip).hashCode());
        Double $whip = this.getWhip();
        result = result * 59 + ($whip == null ? 43 : ((Object)$whip).hashCode());
        Double $era = this.getEra();
        result = result * 59 + ($era == null ? 43 : ((Object)$era).hashCode());
        Integer $pitchPa = this.getPitchPa();
        result = result * 59 + ($pitchPa == null ? 43 : ((Object)$pitchPa).hashCode());
        Integer $pitchBf = this.getPitchBf();
        result = result * 59 + ($pitchBf == null ? 43 : ((Object)$pitchBf).hashCode());
        Integer $np = this.getNp();
        result = result * 59 + ($np == null ? 43 : ((Object)$np).hashCode());
        Integer $pitchH = this.getPitchH();
        result = result * 59 + ($pitchH == null ? 43 : ((Object)$pitchH).hashCode());
        Integer $pitchHr = this.getPitchHr();
        result = result * 59 + ($pitchHr == null ? 43 : ((Object)$pitchHr).hashCode());
        Integer $pitchInsideParkHr = this.getPitchInsideParkHr();
        result = result * 59 + ($pitchInsideParkHr == null ? 43 : ((Object)$pitchInsideParkHr).hashCode());
        Integer $pitchBb = this.getPitchBb();
        result = result * 59 + ($pitchBb == null ? 43 : ((Object)$pitchBb).hashCode());
        Integer $pitchIbb = this.getPitchIbb();
        result = result * 59 + ($pitchIbb == null ? 43 : ((Object)$pitchIbb).hashCode());
        Integer $pitchHbp = this.getPitchHbp();
        result = result * 59 + ($pitchHbp == null ? 43 : ((Object)$pitchHbp).hashCode());
        Integer $pitchSo = this.getPitchSo();
        result = result * 59 + ($pitchSo == null ? 43 : ((Object)$pitchSo).hashCode());
        Integer $wp = this.getWp();
        result = result * 59 + ($wp == null ? 43 : ((Object)$wp).hashCode());
        Integer $bk = this.getBk();
        result = result * 59 + ($bk == null ? 43 : ((Object)$bk).hashCode());
        Integer $pitchR = this.getPitchR();
        result = result * 59 + ($pitchR == null ? 43 : ((Object)$pitchR).hashCode());
        Integer $er = this.getEr();
        result = result * 59 + ($er == null ? 43 : ((Object)$er).hashCode());
        Integer $go = this.getGo();
        result = result * 59 + ($go == null ? 43 : ((Object)$go).hashCode());
        Integer $fo = this.getFo();
        result = result * 59 + ($fo == null ? 43 : ((Object)$fo).hashCode());
        Double $goFo = this.getGoFo();
        result = result * 59 + ($goFo == null ? 43 : ((Object)$goFo).hashCode());
        String $playerName = this.getPlayerName();
        result = result * 59 + ($playerName == null ? 43 : $playerName.hashCode());
        String $teamName = this.getTeamName();
        result = result * 59 + ($teamName == null ? 43 : $teamName.hashCode());
        String $position = this.getPosition();
        result = result * 59 + ($position == null ? 43 : $position.hashCode());
        String $number = this.getNumber();
        result = result * 59 + ($number == null ? 43 : $number.hashCode());
        return result;
    }

    @Generated
    public Integer getPitchDoubles() {
        return this.pitchDoubles;
    }

    public void setPitchDoubles(Integer pitchDoubles) {
        this.pitchDoubles = pitchDoubles;
    }

    public Integer getPitchTriples() {
        return this.pitchTriples;
    }

    public void setPitchTriples(Integer pitchTriples) {
        this.pitchTriples = pitchTriples;
    }

    public Integer getPitchSh() {
        return this.pitchSh;
    }

    public void setPitchSh(Integer pitchSh) {
        this.pitchSh = pitchSh;
    }

    public Integer getPitchSf() {
        return this.pitchSf;
    }

    public void setPitchSf(Integer pitchSf) {
        this.pitchSf = pitchSf;
    }

    public Integer getPitchIo() {
        return this.pitchIo;
    }

    public void setPitchIo(Integer pitchIo) {
        this.pitchIo = pitchIo;
    }

    public String toString() {
        return "PitchingLeaderDTO(playerId=" + this.getPlayerId() + ", playerName=" + this.getPlayerName() + ", teamId=" + this.getTeamId() + ", teamName=" + this.getTeamName() + ", position=" + this.getPosition() + ", number=" + this.getNumber() + ", gp=" + this.getGp() + ", gs=" + this.getGs() + ", svo=" + this.getSvo() + ", cg=" + this.getCg() + ", pg=" + this.getPg() + ", w=" + this.getW() + ", l=" + this.getL() + ", sv=" + this.getSv() + ", hld=" + this.getHld() + ", ip=" + this.getIp() + ", whip=" + this.getWhip() + ", era=" + this.getEra() + ", pitchPa=" + this.getPitchPa() + ", pitchBf=" + this.getPitchBf() + ", np=" + this.getNp() + ", pitchH=" + this.getPitchH() + ", pitchHr=" + this.getPitchHr() + ", pitchInsideParkHr=" + this.getPitchInsideParkHr() + ", pitchBb=" + this.getPitchBb() + ", pitchIbb=" + this.getPitchIbb() + ", pitchHbp=" + this.getPitchHbp() + ", pitchSo=" + this.getPitchSo() + ", wp=" + this.getWp() + ", bk=" + this.getBk() + ", pitchR=" + this.getPitchR() + ", er=" + this.getEr() + ", go=" + this.getGo() + ", fo=" + this.getFo() + ", goFo=" + this.getGoFo() + ")";
    }
}

