#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Qianchuan Media Buyer Toolkit (qc_calculator_and_diag.py)

Subcommands:
  1. roi       - Calculate payment/settled break-even ROI, max CPA bid, target ROI,
                 and refund-rate sensitivity matrix.
  2. funnel    - Diagnose ad or live-room funnel metrics directly from CLI numbers.
  3. diagnose  - Parse exported Qianchuan CSV/TSV/XLSX plan or creative reports,
                 classify into 4 quadrants, detect funnel bottlenecks, and output
                 concrete media-buyer actions.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import math
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


# Ensure UTF-8 stdout on Windows PowerShell
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass


# ---------------------------------------------------------------------------
# 1. Unit Economics & Break-Even ROI Calculator
# ---------------------------------------------------------------------------

def calc_unit_economics(
    price: float,
    cogs: float,
    shipping: float = 3.5,
    packing: float = 0.5,
    freight_ins: float = 0.8,
    refund_rate: float = 0.20,
    unshipped_refund_rate: float = 0.05,
    return_damage_rate: float = 0.0,
    platform_fee_rate: float = 0.05,
    commission_rate: float = 0.0,
    tax_misc_rate: float = 0.01,
    target_net_margin: float = 0.10,
    organic_ratio: float = 0.0,
) -> Dict[str, Any]:
    """Calculate payment-basis & settled-basis break-even ROI per 1 paid order."""
    if price <= 0:
        raise ValueError("price (客单价/售价) must be > 0")
    if not (0.0 <= refund_rate < 1.0):
        raise ValueError("refund_rate (总退货退款率) must be in [0, 1)")
    unshipped = min(max(0.0, unshipped_refund_rate), refund_rate)
    shipped_return = refund_rate - unshipped
    settled_rate = 1.0 - refund_rate
    shipped_rate = 1.0 - unshipped

    settled_rev = price * settled_rate
    variable_fee_rate = platform_fee_rate + commission_rate + tax_misc_rate
    platform_and_comm_cost = settled_rev * variable_fee_rate

    effective_cogs = cogs * settled_rate + cogs * shipped_return * return_damage_rate
    fulfillment_unit = shipping + packing + freight_ins
    fulfillment_cost = fulfillment_unit * shipped_rate

    pre_ad_profit = settled_rev - platform_and_comm_cost - effective_cogs - fulfillment_cost
    gross_margin_on_paid = pre_ad_profit / price
    gross_margin_on_settled = pre_ad_profit / settled_rev if settled_rev > 0 else 0.0

    profitable = pre_ad_profit > 0
    breakeven_paid_roi = (price / pre_ad_profit) if profitable else float("inf")
    breakeven_settled_roi = (settled_rev / pre_ad_profit) if profitable else float("inf")
    max_cpa_bid = max(0.0, pre_ad_profit)

    # Target ROI to reserve target_net_margin (measured on paid GMV)
    target_ad_budget_per_order = pre_ad_profit - (price * target_net_margin)
    target_paid_roi = (
        price / target_ad_budget_per_order
        if target_ad_budget_per_order > 0
        else float("inf")
    )
    target_cpa_bid = max(0.0, target_ad_budget_per_order)

    # If organic traffic accounts for `organic_ratio` of total shop/live GMV:
    # Ad Spend = Paid_Ad_GMV / Ad_Direct_ROI = Total_GMV * (1 - organic_ratio) / Ad_Direct_ROI
    # Overall ROI (全域整体支付ROI) = Total_GMV / Ad_Spend = Ad_Direct_ROI / (1 - organic_ratio)
    # Conversely, if overall breakeven is breakeven_paid_roi, direct ad ROI floor is:
    direct_roi_floor_with_organic = (
        breakeven_paid_roi * (1.0 - organic_ratio) if profitable else float("inf")
    )

    return {
        "inputs": {
            "price": round(price, 2),
            "cogs": round(cogs, 2),
            "shipping": round(shipping, 2),
            "packing": round(packing, 2),
            "freight_ins": round(freight_ins, 2),
            "refund_rate": round(refund_rate, 4),
            "unshipped_refund_rate": round(unshipped, 4),
            "shipped_return_rate": round(shipped_return, 4),
            "return_damage_rate": round(return_damage_rate, 4),
            "platform_fee_rate": round(platform_fee_rate, 4),
            "commission_rate": round(commission_rate, 4),
            "tax_misc_rate": round(tax_misc_rate, 4),
            "target_net_margin": round(target_net_margin, 4),
            "organic_ratio": round(organic_ratio, 4),
        },
        "per_paid_order": {
            "settled_revenue": round(settled_rev, 2),
            "effective_cogs": round(effective_cogs, 2),
            "fulfillment_cost": round(fulfillment_cost, 2),
            "platform_commission_tax": round(platform_and_comm_cost, 2),
            "pre_ad_profit": round(pre_ad_profit, 2),
            "paid_gross_margin_pct": round(gross_margin_on_paid * 100, 2),
            "settled_gross_margin_pct": round(gross_margin_on_settled * 100, 2),
        },
        "thresholds": {
            "profitable_before_ads": profitable,
            "breakeven_paid_roi": round(breakeven_paid_roi, 2) if math.isfinite(breakeven_paid_roi) else None,
            "breakeven_settled_roi": round(breakeven_settled_roi, 2) if math.isfinite(breakeven_settled_roi) else None,
            "max_breakeven_cpa_bid": round(max_cpa_bid, 2),
            "target_paid_roi": round(target_paid_roi, 2) if math.isfinite(target_paid_roi) else None,
            "recommended_cpa_bid_cold_start": [
                round(max_cpa_bid * 0.85, 2),
                round(max_cpa_bid * 1.05, 2),
            ] if profitable else None,
            "recommended_cpa_bid_profit": round(target_cpa_bid, 2) if target_ad_budget_per_order > 0 else None,
            "recommended_quanyu_roi_init": (
                round(breakeven_paid_roi * 0.95, 2) if math.isfinite(breakeven_paid_roi) else None
            ),
            "direct_ad_roi_floor_with_organic": (
                round(direct_roi_floor_with_organic, 2)
                if math.isfinite(direct_roi_floor_with_organic) and organic_ratio > 0
                else None
            ),
        },
    }


def cmd_roi(args: argparse.Namespace) -> int:
    res = calc_unit_economics(
        price=args.price,
        cogs=args.cogs,
        shipping=args.shipping,
        packing=args.packing,
        freight_ins=args.freight_ins,
        refund_rate=args.refund_rate,
        unshipped_refund_rate=args.unshipped_refund_rate,
        return_damage_rate=args.return_damage_rate,
        platform_fee_rate=args.platform_fee,
        commission_rate=args.commission,
        tax_misc_rate=args.tax,
        target_net_margin=args.target_margin,
        organic_ratio=args.organic_ratio,
    )

    # Sensitivity table across refund rates (-10%, -5%, base, +5%, +10%, +15%)
    sensitivity = []
    base_r = args.refund_rate
    deltas = [-0.10, -0.05, 0.0, 0.05, 0.10, 0.15]
    seen = set()
    for d in deltas:
        r = round(min(0.85, max(0.0, base_r + d)), 2)
        if r in seen:
            continue
        seen.add(r)
        sub = calc_unit_economics(
            price=args.price,
            cogs=args.cogs,
            shipping=args.shipping,
            packing=args.packing,
            freight_ins=args.freight_ins,
            refund_rate=r,
            unshipped_refund_rate=min(args.unshipped_refund_rate, r),
            return_damage_rate=args.return_damage_rate,
            platform_fee_rate=args.platform_fee,
            commission_rate=args.commission,
            tax_misc_rate=args.tax,
            target_net_margin=args.target_margin,
            organic_ratio=args.organic_ratio,
        )
        sensitivity.append({
            "refund_rate_pct": round(r * 100, 1),
            "pre_ad_profit": sub["per_paid_order"]["pre_ad_profit"],
            "breakeven_paid_roi": sub["thresholds"]["breakeven_paid_roi"],
            "target_paid_roi": sub["thresholds"]["target_paid_roi"],
            "max_cpa_bid": sub["thresholds"]["max_breakeven_cpa_bid"],
        })
    res["refund_sensitivity"] = sensitivity

    if args.json:
        print(json.dumps(res, ensure_ascii=False, indent=2))
        return 0

    p = res["per_paid_order"]
    t = res["thresholds"]
    inp = res["inputs"]
    print("## 巨量千川单品投前算账与保本 ROI 测算报告\n")
    print(
        f"- **客单价（支付口径）**: ¥{inp['price']:.2f} | **拿货成本**: ¥{inp['cogs']:.2f} | "
        f"**履约单票（快递+包材+运费险）**: ¥{inp['shipping'] + inp['packing'] + inp['freight_ins']:.2f}"
    )
    print(
        f"- **总退货率**: {inp['refund_rate']*100:.1f}%（其中秒退未发货 {inp['unshipped_refund_rate']*100:.1f}%，"
        f"发货后退货 {inp['shipped_return_rate']*100:.1f}%）"
    )
    print(
        f"- **平台扣点**: {inp['platform_fee_rate']*100:.1f}% | **达人佣金**: {inp['commission_rate']*100:.1f}% | "
        f"**税杂费率**: {inp['tax_misc_rate']*100:.1f}%\n"
    )

    print("### 1. 单均利润拆解（每 1 单已支付订单）")
    print(f"- 实际结算营收：¥{p['settled_revenue']:.2f}")
    print(f"- 实际分摊货品成本：¥{p['effective_cogs']:.2f}")
    print(f"- 实际发生履约成本：¥{p['fulfillment_cost']:.2f}")
    print(f"- 平台扣点+佣金+税费：¥{p['platform_commission_tax']:.2f}")
    print(f"- **单均投前毛利（最高承受转化成本 CPA）**：**¥{p['pre_ad_profit']:.2f}**（占支付额 {p['paid_gross_margin_pct']:.1f}%）\n")

    if not t["profitable_before_ads"]:
        print("> [!CAUTION] 投前毛利 <= 0！当前售价与退货率/成本结构下，未投流即亏损，严禁直接上千川放大，请先提客单/做组合装/降成本或压退货率。")
        return 0

    print("### 2. 投手核心红线与出价建议")
    print(f"- **千川支付口径保本 ROI**：**{t['breakeven_paid_roi']:.2f}**（后台直接支付 ROI 低于此线即亏钱）")
    print(f"- **实际结算口径保本 ROI**：**{t['breakeven_settled_roi']:.2f}**")
    if t["target_paid_roi"]:
        print(f"- **目标盈利支付 ROI（预留 {inp['target_net_margin']*100:.0f}% 净利）**：**{t['target_paid_roi']:.2f}**")
    else:
        print(f"- **目标盈利支付 ROI**：当前投前毛利率（{p['paid_gross_margin_pct']:.1f}%）不足以覆盖 {inp['target_net_margin']*100:.0f}% 目标净利率")
    print(
        f"- **标准推广 CPA 出价建议**：冷启动测款 **¥{t['recommended_cpa_bid_cold_start'][0]:.2f} ~ ¥{t['recommended_cpa_bid_cold_start'][1]:.2f}**；"
        f"盈利期控成本出价 **¥{t['recommended_cpa_bid_profit'] or 0:.2f}**"
    )
    print(
        f"- **全域推广目标 ROI 设定建议**：冷启动首日可设 **{t['recommended_quanyu_roi_init']:.2f}** 先拿量建模型，跑稳后分步每次上调 5%~10% 至 **{t['target_paid_roi'] or t['breakeven_paid_roi']:.2f}**"
    )
    if t["direct_ad_roi_floor_with_organic"]:
        print(
            f"- **含自然流协同底线（自然流占比 {inp['organic_ratio']*100:.0f}%）**：单计划直接支付 ROI 最低可容忍至 **{t['direct_ad_roi_floor_with_organic']:.2f}**（全店综合保本）"
        )

    print("\n### 3. 退货率波动敏感度对照表")
    print("| 总退货率 | 单均投前毛利 | 支付保本 ROI | 目标盈利 ROI | 最高承受出价 (CPA) |")
    print("| :---: | :---: | :---: | :---: | :---: |")
    for row in sensitivity:
        be = f"{row['breakeven_paid_roi']:.2f}" if row["breakeven_paid_roi"] else "亏损不可投"
        tg = f"{row['target_paid_roi']:.2f}" if row["target_paid_roi"] else "无法达成"
        marker = " **(当前)**" if abs(row["refund_rate_pct"] - inp["refund_rate"] * 100) < 0.2 else ""
        print(
            f"| {row['refund_rate_pct']:.1f}%{marker} | ¥{row['pre_ad_profit']:.2f} | {be} | {tg} | ¥{row['max_cpa_bid']:.2f} |"
        )
    return 0


# ---------------------------------------------------------------------------
# 2. Single-Plan / Live-Room Funnel Diagnostic
# ---------------------------------------------------------------------------

def cmd_funnel(args: argparse.Namespace) -> int:
    impressions = args.impressions or 0.0
    clicks = args.clicks or 0.0
    orders = args.orders or 0.0
    cost = args.cost or 0.0
    gmv = args.gmv or 0.0
    enter_room = args.enter_room or clicks
    breakeven_roi = args.breakeven_roi

    ctr = (clicks / impressions * 100) if impressions > 0 else None
    cvr = (orders / clicks * 100) if clicks > 0 else None
    cpm = (cost / impressions * 1000) if impressions > 0 else None
    cpc = (cost / clicks) if clicks > 0 else None
    cpa = (cost / orders) if orders > 0 else None
    roi = (gmv / cost) if cost > 0 else None
    aov = (gmv / orders) if orders > 0 else None
    gpm = (gmv / enter_room * 1000) if enter_room > 0 else None
    ecpm_est = cpm  # Actual realized eCPM equals billed CPM in oCPM auction

    issues = []
    actions = []

    if ctr is not None:
        if ctr < 1.5:
            issues.append(f"前端点击率偏低 (CTR={ctr:.2f}% < 1.5%)，黄金前3秒钩子或封面文案抓人不足。")
            actions.append("更换前3秒痛点/利益点切片（可用 `video-variant-maker` 批量重拼前3秒钩子），强化贴片标题。")
        elif ctr >= 3.0:
            issues.append(f"前端点击率优秀 (CTR={ctr:.2f}% >= 3.0%)，素材吸睛能力强。")

    if cvr is not None:
        if cvr < 1.0:
            issues.append(f"点击转化率偏低 (CVR={cvr:.2f}% < 1.0%)，存在『有点击无转化/骗点击』或承接断层。")
            actions.append("检查素材卖点与落地商详页/直播间当前讲解货品是否一致；直播间需增加促单话术、机制卡点与信任背书。")
        elif cvr >= 3.0:
            issues.append(f"后端转化承接强悍 (CVR={cvr:.2f}% >= 3.0%)。")

    if gpm is not None:
        if gpm < 200:
            issues.append(f"千次进房成交额偏弱 (GPM=¥{gpm:.0f} < ¥200)，流量承接效率不足，强拉付费容易亏损。")
            actions.append("先用福利款/引流款憋单拉互动与停留，待 GPM 拉升至 ¥300-500+ 再放开千川追投预算。")
        elif gpm >= 600:
            issues.append(f"直播间/链接千次变现效率高 (GPM=¥{gpm:.0f})，具备强付费放量基础。")

    if roi is not None and breakeven_roi is not None:
        if roi < breakeven_roi * 0.7 and cost > (aov or 50) * 1.5:
            issues.append(f"严重破发亏损 (实际ROI={roi:.2f} vs 保本ROI={breakeven_roi:.2f})，消耗已超 1.5 倍客单仍未回正。")
            actions.append("立即止损关停该计划或下调预算，切勿死扛等系统回调。")
        elif breakeven_roi * 0.7 <= roi < breakeven_roi:
            issues.append(f"微亏临界区 (实际ROI={roi:.2f} vs 保本ROI={breakeven_roi:.2f})。")
            actions.append("观察近30分钟实时流速与成交趋势；若自然流协同后综合盈利可保留微调定向，否则压低出价 5%-10%。")
        elif roi >= breakeven_roi * 1.2:
            issues.append(f"盈利健康区 (实际ROI={roi:.2f} >= 1.2倍保本线 {breakeven_roi:.2f})。")
            actions.append("小步加预算（每次 +20%~30%，单日不超 3-5 次），同时复制该计划核心素材衍生 3-5 条变体赛马。")

    report = {
        "metrics": {
            "impressions": impressions,
            "clicks": clicks,
            "enter_room": enter_room,
            "orders": orders,
            "cost": round(cost, 2),
            "gmv": round(gmv, 2),
            "ctr_pct": round(ctr, 2) if ctr is not None else None,
            "cvr_pct": round(cvr, 2) if cvr is not None else None,
            "cpm": round(cpm, 2) if cpm is not None else None,
            "cpc": round(cpc, 2) if cpc is not None else None,
            "cpa": round(cpa, 2) if cpa is not None else None,
            "aov": round(aov, 2) if aov is not None else None,
            "gpm": round(gpm, 2) if gpm is not None else None,
            "roi": round(roi, 2) if roi is not None else None,
            "breakeven_roi": breakeven_roi,
        },
        "findings": issues,
        "actions": actions,
    }

    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0

    m = report["metrics"]
    print("## 千川单计划 / 直播间漏斗诊断\n")
    print(
        f"- **消耗**: ¥{m['cost']:.2f} | **GMV**: ¥{m['gmv']:.2f} | **支付 ROI**: {m['roi'] if m['roi'] is not None else 'N/A'}"
        + (f"（保本线 {breakeven_roi:.2f}）" if breakeven_roi else "")
    )
    print(
        f"- **CTR（点击率）**: {m['ctr_pct']}% | **CVR（点击转化率）**: {m['cvr_pct']}% | "
        f"**CPM（千展成本）**: ¥{m['cpm']} | **GPM（千次成交额）**: ¥{m['gpm']}"
    )
    print(f"- **CPC（单次点击成本）**: ¥{m['cpc']} | **CPA（单均转化成本）**: ¥{m['cpa']} | **客单价**: ¥{m['aov']}\n")

    print("### 诊断结论")
    for item in issues or ["数据样本较小，建议积累至少 1000+ 曝光或 1~2 倍客单消耗后再做定性判断。"]:
        print(f"- {item}")
    if actions:
        print("\n### 实操动作建议")
        for idx, act in enumerate(actions, 1):
            print(f"{idx}. {act}")
    return 0


# ---------------------------------------------------------------------------
# 3. Exported Report (CSV / TSV / XLSX) 4-Quadrant & Funnel Analyzer
# ---------------------------------------------------------------------------

COLUMN_ALIASES: Dict[str, List[str]] = {
    "name": [
        "计划名称", "广告计划名称", "推广计划名称", "推广计划", "素材名称", "视频名称", "创意名称",
        "商品名称", "标题", "视频标题", "计划ID", "素材ID", "创意ID", "campaign_name", "name",
    ],
    "id": ["计划ID", "广告计划ID", "推广计划ID", "素材ID", "创意ID", "商品ID", "id"],
    "status": ["状态", "计划状态", "投放状态", "status"],
    "cost": ["消耗", "总消耗", "消耗(元)", "花费", "账面消耗", "广告消耗", "整体消耗", "cost", "spend"],
    "gmv": [
        "直接成交金额", "成交金额", "总成交金额", "支付金额", "直接支付金额", "整体成交金额",
        "整体支付金额", "GMV", "成交订单金额", "直接成交金额(元)", "gmv", "revenue",
    ],
    "roi": [
        "直接支付ROI", "支付ROI", "整体支付ROI", "直接成交ROI", "成交ROI", "ROI", "投入产出比", "roi",
    ],
    "orders": [
        "成交订单数", "直接成交订单数", "整体成交订单数", "支付订单数", "直接支付订单数", "订单数", "orders",
    ],
    "impressions": ["展示次数", "曝光量", "展示数", "整体展示次数", "曝光次数", "impressions"],
    "clicks": ["点击次数", "点击数", "点击量", "整体点击次数", "clicks"],
    "ctr": ["点击率", "整体点击率", "CTR", "ctr"],
    "cvr": ["点击转化率", "转化率", "成交转化率", "CVR", "cvr"],
    "cpm": ["平均千次展示费用", "千次展示费用", "千次展现费用", "平均千次展现费用(元)", "CPM", "cpm"],
    "play_3s_rate": ["3秒完播率", "前3秒完播率", "3s完播率", "3秒播放率", "play_3s_rate"],
    "play_over_rate": ["完播率", "播放完成率", "play_over_rate"],
    "enter_room": ["直播间观看人次", "进房人次", "进入直播间人数", "直播间观看数"],
}


def _parse_num(val: Any) -> float:
    if val is None:
        return 0.0
    if isinstance(val, (int, float)):
        return float(val) if math.isfinite(val) else 0.0
    s = str(val).strip()
    if not s or s in {"-", "--", "N/A", "null", "None", "nan"}:
        return 0.0
    is_pct = s.endswith("%")
    s = s.replace(",", "").replace("¥", "").replace("￥", "").replace("元", "").replace("%", "").strip()
    try:
        num = float(s)
        # Keep percentage values in human percentage points (e.g., "2.5%" -> 2.5; 0.025 -> handled by caller)
        return num if is_pct else num
    except ValueError:
        return 0.0


def _parse_rate_pct(val: Any) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s in {"-", "--", "N/A", "null", "None"}:
        return None
    has_pct = "%" in s
    num = _parse_num(s)
    if not has_pct and 0 < num <= 1.0:
        return num * 100.0
    return num


def _read_xlsx_stdlib(path: Path) -> List[Dict[str, str]]:
    """Minimal zero-dependency .xlsx first-sheet reader using zipfile + ElementTree."""
    ns = {"main": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path, "r") as zf:
        shared_strings: List[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in root.findall("main:si", ns):
                texts = [t.text or "" for t in si.findall(".//main:t", ns)]
                shared_strings.append("".join(texts))

        sheet_files = sorted(
            [n for n in zf.namelist() if re.match(r"xl/worksheets/sheet\d+\.xml", n)]
        )
        if not sheet_files:
            raise ValueError("No worksheet found in .xlsx file")
        sheet_root = ET.fromstring(zf.read(sheet_files[0]))

        def col_idx(cell_ref: str) -> int:
            letters = re.match(r"[A-Z]+", cell_ref)
            if not letters:
                return 0
            idx = 0
            for ch in letters.group(0):
                idx = idx * 26 + (ord(ch) - ord("A") + 1)
            return idx - 1

        grid: List[List[str]] = []
        for row_el in sheet_root.findall(".//main:sheetData/main:row", ns):
            row_vals: Dict[int, str] = {}
            max_c = -1
            for c_el in row_el.findall("main:c", ns):
                ref = c_el.attrib.get("r", "A1")
                ci = col_idx(ref)
                max_c = max(max_c, ci)
                ctype = c_el.attrib.get("t", "")
                v_el = c_el.find("main:v", ns)
                is_el = c_el.find("main:is", ns)
                val = ""
                if ctype == "s" and v_el is not None and v_el.text is not None:
                    si_idx = int(v_el.text)
                    val = shared_strings[si_idx] if 0 <= si_idx < len(shared_strings) else ""
                elif ctype == "inlineStr" and is_el is not None:
                    val = "".join(t.text or "" for t in is_el.findall(".//main:t", ns))
                elif v_el is not None and v_el.text is not None:
                    val = v_el.text
                row_vals[ci] = val.strip()
            if max_c >= 0:
                row_list = [row_vals.get(i, "") for i in range(max_c + 1)]
                if any(x != "" for x in row_list):
                    grid.append(row_list)

        if not grid:
            return []
        # Find header row (first row matching at least 2 known aliases)
        header_idx = 0
        all_aliases = {a.lower() for lst in COLUMN_ALIASES.values() for a in lst}
        for idx, r in enumerate(grid[:10]):
            matches = sum(1 for cell in r if cell.strip().lower() in all_aliases)
            if matches >= 2:
                header_idx = idx
                break
        headers = [h.strip() for h in grid[header_idx]]
        records = []
        for r in grid[header_idx + 1:]:
            rec = {}
            for i, h in enumerate(headers):
                if h:
                    rec[h] = r[i] if i < len(r) else ""
            records.append(rec)
        return records


def load_report_rows(path: Path) -> List[Dict[str, str]]:
    if path.suffix.lower() == ".xlsx":
        return _read_xlsx_stdlib(path)

    raw = path.read_bytes()
    text = None
    for enc in ("utf-8-sig", "utf-8", "gb18030", "utf-16"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        text = raw.decode("utf-8", errors="replace")

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        return []

    # Skip summary banner lines before actual header
    all_aliases = {a.lower() for lst in COLUMN_ALIASES.values() for a in lst}
    header_line_idx = 0
    delimiter = ","
    for idx, ln in enumerate(lines[:15]):
        for delim in (",", "\t", ";"):
            parts = [p.strip().strip('"') for p in ln.split(delim)]
            matches = sum(1 for p in parts if p.lower() in all_aliases)
            if matches >= 2:
                header_line_idx = idx
                delimiter = delim
                break
        else:
            continue
        break

    cleaned_text = "\n".join(lines[header_line_idx:])
    reader = csv.DictReader(io.StringIO(cleaned_text), delimiter=delimiter)
    return [dict(row) for row in reader]


def map_columns(headers: List[str]) -> Dict[str, Optional[str]]:
    mapped: Dict[str, Optional[str]] = {k: None for k in COLUMN_ALIASES}
    norm_map = {h.strip(): h for h in headers if h}
    lower_map = {h.strip().lower(): h for h in headers if h}

    for field, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in norm_map:
                mapped[field] = norm_map[alias]
                break
            if alias.lower() in lower_map:
                mapped[field] = lower_map[alias.lower()]
                break
        if mapped[field] is None:
            # Fuzzy substring fallback for Qianchuan suffixed headers like "直接成交金额(元)"
            for h in headers:
                if not h:
                    continue
                for alias in aliases:
                    if len(alias) >= 2 and alias in h:
                        mapped[field] = h
                        break
                if mapped[field]:
                    break
    return mapped


def cmd_diagnose(args: argparse.Namespace) -> int:
    path = Path(args.file)
    if not path.exists():
        print(f"Error: file not found: {path}", file=sys.stderr)
        return 1

    rows = load_report_rows(path)
    if not rows:
        print("Error: report contains no data rows.", file=sys.stderr)
        return 1

    headers = list(rows[0].keys())
    col = map_columns(headers)
    if not col["cost"]:
        print(f"Error: could not identify '消耗' column in headers: {headers}", file=sys.stderr)
        return 1

    parsed_items = []
    for idx, r in enumerate(rows, 1):
        name_val = (r.get(col["name"] or "", "") or "").strip()
        # Skip汇总/合计 footer rows exported by Qianchuan
        if name_val in {"合计", "总计", "汇总", "Total", "Summary"} or name_val.startswith("共"):
            continue
        cost = _parse_num(r.get(col["cost"] or ""))
        gmv = _parse_num(r.get(col["gmv"] or "")) if col["gmv"] else 0.0
        roi_raw = _parse_num(r.get(col["roi"] or "")) if col["roi"] else 0.0
        orders = _parse_num(r.get(col["orders"] or "")) if col["orders"] else 0.0
        impressions = _parse_num(r.get(col["impressions"] or "")) if col["impressions"] else 0.0
        clicks = _parse_num(r.get(col["clicks"] or "")) if col["clicks"] else 0.0

        if cost == 0 and impressions == 0 and gmv == 0:
            continue

        roi = (gmv / cost) if (cost > 0 and gmv > 0) else roi_raw
        if gmv == 0 and cost > 0 and roi > 0:
            gmv = cost * roi

        ctr = (
            (clicks / impressions * 100.0)
            if (impressions > 0 and clicks > 0)
            else _parse_rate_pct(r.get(col["ctr"] or "")) if col["ctr"] else None
        )
        cvr = (
            (orders / clicks * 100.0)
            if (clicks > 0 and orders > 0)
            else _parse_rate_pct(r.get(col["cvr"] or "")) if col["cvr"] else None
        )
        cpm = (
            (cost / impressions * 1000.0)
            if (impressions > 0 and cost > 0)
            else (_parse_num(r.get(col["cpm"] or "")) if col["cpm"] else None)
        )
        play_3s = _parse_rate_pct(r.get(col["play_3s_rate"] or "")) if col["play_3s_rate"] else None

        parsed_items.append({
            "name": name_val or f"Row-{idx}",
            "id": (r.get(col["id"] or "", "") or "").strip() if col["id"] else "",
            "cost": round(cost, 2),
            "gmv": round(gmv, 2),
            "roi": round(roi, 2),
            "orders": int(round(orders)),
            "impressions": int(round(impressions)),
            "clicks": int(round(clicks)),
            "ctr_pct": round(ctr, 2) if ctr is not None else None,
            "cvr_pct": round(cvr, 2) if cvr is not None else None,
            "cpm": round(cpm, 2) if cpm is not None else None,
            "play_3s_pct": round(play_3s, 2) if play_3s is not None else None,
        })

    if not parsed_items:
        print("Error: no active rows with spend/impressions found after filtering.", file=sys.stderr)
        return 1

    total_cost = sum(x["cost"] for x in parsed_items)
    total_gmv = sum(x["gmv"] for x in parsed_items)
    overall_roi = (total_gmv / total_cost) if total_cost > 0 else 0.0
    breakeven_roi = args.breakeven_roi or round(max(overall_roi, 1.5), 2)

    # Spend threshold for "High Spend": user-provided or mean of spenders
    spenders = sorted([x["cost"] for x in parsed_items if x["cost"] > 0])
    high_cost_line = args.min_high_cost or (
        sum(spenders) / len(spenders) if spenders else 100.0
    )

    quadrants: Dict[str, List[Dict[str, Any]]] = {
        "Q1_star": [],       # 高消耗 + 高ROI (主力放量区)
        "Q2_potential": [],  # 低消耗 + 高ROI (潜力扩量区)
        "Q3_bleeder": [],    # 高消耗 + 低ROI (吸血鬼止损区)
        "Q4_trash": [],      # 低消耗 + 低ROI (淘汰清理区)
    }

    for item in sorted(parsed_items, key=lambda x: x["cost"], reverse=True):
        high_spend = item["cost"] >= high_cost_line
        profitable = item["roi"] >= breakeven_roi

        bottleneck = []
        if item["play_3s_pct"] is not None and item["play_3s_pct"] < 25.0:
            bottleneck.append(f"前3秒完播低({item['play_3s_pct']}%)")
        if item["ctr_pct"] is not None and item["ctr_pct"] < 1.8:
            bottleneck.append(f"CTR弱({item['ctr_pct']}%)")
        if item["cvr_pct"] is not None and item["cvr_pct"] < 1.2 and item["clicks"] >= 30:
            bottleneck.append(f"CVR承接弱({item['cvr_pct']}%)")

        if high_spend and profitable:
            q = "Q1_star"
            action = "主力加仓：单次加预算 20%-30%，复制核心素材用 video-variant-maker 裂变 3-5 条防衰退"
        elif (not high_spend) and profitable and item["orders"] >= 1:
            q = "Q2_potential"
            action = "潜力追投：微提出价 5%-10% 或放宽定向，开启一键起量测试天花板"
        elif high_spend and (not profitable):
            q = "Q3_bleeder"
            if item["roi"] < breakeven_roi * 0.7:
                action = "立即关停止血：消耗高且严重破发，果断暂停防漏斗漏水"
            else:
                action = "压价观察：ROI接近保本线，下调出价 5%-8% 或收缩高转化人群包观察 1 小时"
        else:
            q = "Q4_trash"
            action = "清理淘汰：暂停低效计划；若高CTR无转化则检查落地承接，低CTR直接弃用素材"

        item["quadrant"] = q
        item["bottlenecks"] = bottleneck
        item["action"] = action
        quadrants[q].append(item)

    summary = {
        "file": str(path),
        "total_items": len(parsed_items),
        "total_cost": round(total_cost, 2),
        "total_gmv": round(total_gmv, 2),
        "overall_roi": round(overall_roi, 2),
        "breakeven_roi_used": breakeven_roi,
        "high_cost_threshold": round(high_cost_line, 2),
        "quadrant_counts": {k: len(v) for k, v in quadrants.items()},
        "quadrant_cost_share_pct": {
            k: round(sum(i["cost"] for i in v) / total_cost * 100, 1) if total_cost > 0 else 0.0
            for k, v in quadrants.items()
        },
        "items": parsed_items,
    }

    if args.json:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0

    print(f"## 巨量千川报表四象限诊断报告（`{path.name}`）\n")
    print(
        f"- **有效计划/素材数**: {summary['total_items']} | **总消耗**: ¥{summary['total_cost']:.2f} | "
        f"**总成交 GMV**: ¥{summary['total_gmv']:.2f} | **大盘支付 ROI**: **{summary['overall_roi']:.2f}**"
    )
    print(
        f"- **判定基准**: 保本 ROI 线 = **{breakeven_roi:.2f}** | 高消耗分界线 = **¥{high_cost_line:.2f}**\n"
    )

    q_labels = [
        ("Q1_star", "一象限：双高主力区（高消耗 + 达标盈利）—— 重点加仓与裂变"),
        ("Q3_bleeder", "三象限：吸血鬼亏损区（高消耗 + 未达保本）—— 优先止血控损"),
        ("Q2_potential", "二象限：潜力黑马区（低消耗 + 达标盈利）—— 提价放宽拿量"),
        ("Q4_trash", "四象限：双低淘汰区（低消耗 + 未达保本）—— 批量关停换素材"),
    ]
    for q_key, title in q_labels:
        lst = quadrants[q_key]
        share = summary["quadrant_cost_share_pct"][q_key]
        print(f"### {title}（共 {len(lst)} 条，占总消耗 {share:.1f}%）")
        if not lst:
            print("- 暂无条目\n")
            continue
        print("| 名称 | 消耗 | GMV | ROI | 订单 | CTR | CVR | 短板诊断 | 投手动作 |")
        print("| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |")
        for it in lst[: args.top]:
            ctr_s = f"{it['ctr_pct']:.2f}%" if it["ctr_pct"] is not None else "-"
            cvr_s = f"{it['cvr_pct']:.2f}%" if it["cvr_pct"] is not None else "-"
            bn = "、".join(it["bottlenecks"]) if it["bottlenecks"] else "正常"
            print(
                f"| {it['name'][:28]} | ¥{it['cost']:.2f} | ¥{it['gmv']:.2f} | **{it['roi']:.2f}** | "
                f"{it['orders']} | {ctr_s} | {cvr_s} | {bn} | {it['action']} |"
            )
        if len(lst) > args.top:
            print(f"\n*（仅展示前 {args.top} 条，共 {len(lst)} 条，可用 `--top 50` 查看全部）*")
        print()

    return 0


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------

def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="巨量千川投手实战测算与报表诊断工具 (Qianchuan Media Buyer CLI)"
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    # 1. roi
    p_roi = sub.add_parser("roi", help="测算含退货率/扣点/佣金的真实支付保本ROI、CPA出价上限与敏感度矩阵")
    p_roi.add_argument("--price", type=float, required=True, help="客单价/支付售价 (元)")
    p_roi.add_argument("--cogs", type=float, required=True, help="产品拿货/生产成本 (元)")
    p_roi.add_argument("--shipping", type=float, default=3.5, help="单票快递费 (默认 3.5 元)")
    p_roi.add_argument("--packing", type=float, default=0.5, help="包材赠品成本 (默认 0.5 元)")
    p_roi.add_argument("--freight-ins", type=float, default=0.8, help="运费险成本 (默认 0.8 元)")
    p_roi.add_argument("--refund-rate", type=float, default=0.20, help="总退货退款率 0~1 (默认 0.20 即 20%%)")
    p_roi.add_argument("--unshipped-refund-rate", type=float, default=0.05, help="秒退/未发货仅退款率 0~1 (默认 0.05)")
    p_roi.add_argument("--return-damage-rate", type=float, default=0.0, help="退货货品报废损耗率 0~1 (默认 0)")
    p_roi.add_argument("--platform-fee", type=float, default=0.05, help="平台技术服务费扣点 0~1 (默认 0.05 即 5%%)")
    p_roi.add_argument("--commission", type=float, default=0.0, help="达人佣金率 0~1 (自播默认 0，达播填如 0.15)")
    p_roi.add_argument("--tax", type=float, default=0.01, help="税费及杂费率 0~1 (默认 0.01)")
    p_roi.add_argument("--target-margin", type=float, default=0.10, help="目标净利率 0~1 (默认 0.10 即 10%%)")
    p_roi.add_argument("--organic-ratio", type=float, default=0.0, help="自然流量占全店/全场GMV比例 0~1 (默认 0)")
    p_roi.add_argument("--json", action="store_true", help="输出 JSON 格式")
    p_roi.set_defaults(func=cmd_roi)

    # 2. funnel
    p_fun = sub.add_parser("funnel", help="输入单条计划或单场直播数据，诊断漏斗断层与调优动作")
    p_fun.add_argument("--cost", type=float, required=True, help="消耗 (元)")
    p_fun.add_argument("--gmv", type=float, required=True, help="成交金额 GMV (元)")
    p_fun.add_argument("--impressions", type=float, default=0, help="展示/曝光次数")
    p_fun.add_argument("--clicks", type=float, default=0, help="点击次数")
    p_fun.add_argument("--enter-room", type=float, default=0, help="进房人次 (不填默认等于点击次数)")
    p_fun.add_argument("--orders", type=float, default=0, help="成交订单数")
    p_fun.add_argument("--breakeven-roi", type=float, default=None, help="支付口径保本 ROI")
    p_fun.add_argument("--json", action="store_true", help="输出 JSON 格式")
    p_fun.set_defaults(func=cmd_funnel)

    # 3. diagnose
    p_diag = sub.add_parser("diagnose", help="解析巨量千川导出的计划/素材报表 (CSV/TSV/XLSX)，输出四象限分类与调优清单")
    p_diag.add_argument("file", help="千川导出的 CSV / TSV / XLSX 报表路径")
    p_diag.add_argument("--breakeven-roi", type=float, default=None, help="支付口径保本 ROI（强烈建议先用 roi 子命令算出后填入）")
    p_diag.add_argument("--min-high-cost", type=float, default=None, help="自定义『高消耗』分界线金额（默认取有消耗计划均值）")
    p_diag.add_argument("--top", type=int, default=15, help="每个象限最多展示条数 (默认 15)")
    p_diag.add_argument("--json", action="store_true", help="输出 JSON 格式")
    p_diag.set_defaults(func=cmd_diagnose)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
