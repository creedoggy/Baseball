#!/usr/bin/env python3
"""현대 유니콘스(HD) 2000~2007 별도 수집기. 일반 수집 결과를 수정하지 않는다."""
import argparse
import csv
from io import StringIO
from pathlib import Path

from playwright.sync_api import sync_playwright

from scrape_kbo import (
    PAGES, collect_team_rows, diagnose_year, merge_basic_and_detail,
    filter_hitters_by_reg_pa, add_hitter_derived, add_pitcher_derived,
    save_outputs,
)

TEAM_CODE = "HD"
TEAM_NAME = "현대"

# 사용자 제공 2002 현대 세부 기록 (29행). 선수 ID는 Basic1에서만 가져온다.
MANUAL_2002_HITTER_DETAIL = """선수명,AVG,XBH,GO,AO,GO/AO,GW RBI,BB/K,P/PA,ISOP,XR,GPA
황윤성,0.324,6,9,8,1.13,0,0.13,2.87,0.243,6.9,0.304
심정수,0.321,69,101,129,0.78,0,0.61,4.03,0.323,117.4,0.343
전준호,0.300,26,136,108,1.26,0,1.04,3.94,0.095,70.3,0.276
전근표,0.294,3,1,7,0.14,0,0.75,4.50,0.235,3.4,0.312
이숭용,0.284,39,123,127,0.97,0,0.74,3.89,0.187,70.2,0.280
최익성,0.280,2,16,25,0.64,0,0.73,4.45,0.053,12.6,0.259
폴,0.280,38,99,74,1.34,0,0.30,3.96,0.191,61.3,0.273
박재홍,0.278,39,110,112,0.98,0,0.44,3.76,0.160,63.0,0.264
프랭클린,0.276,24,17,43,0.40,0,0.65,4.42,0.349,41.1,0.352
강귀태,0.272,9,42,46,0.91,0,0.10,3.25,0.075,13.0,0.217
박종호,0.266,24,145,109,1.33,0,0.60,3.58,0.100,49.3,0.238
채종국,0.228,10,56,53,1.06,0,0.36,3.47,0.087,21.0,0.221
박진만,0.219,36,111,121,0.92,0,0.55,4.25,0.150,47.6,0.230
조재호,0.216,8,25,25,1.00,0,0.52,3.80,0.159,11.4,0.231
김일경,0.213,5,20,28,0.71,0,0.38,3.25,0.125,8.2,0.211
강병식,0.208,10,48,22,2.18,0,0.31,4.23,0.177,13.8,0.223
박경완,0.203,30,76,82,0.93,0,0.44,4.14,0.209,46.4,0.243
박우호,0.200,0,1,4,0.25,0,0.00,2.82,0.000,0.6,0.173
김민우,0.195,3,8,6,1.33,0,0.25,4.43,0.098,3.9,0.198
조승현,0.163,3,8,10,0.80,0,0.11,3.98,0.163,3.0,0.179
정수성,0.154,0,3,4,0.75,0,0.25,4.00,0.000,1.1,0.159
이용주,0.150,1,9,4,2.25,0,0.50,3.32,0.150,1.2,0.177
서한규,0.130,2,19,13,1.46,0,0.38,3.76,0.065,0.6,0.132
서성민,0.109,1,10,15,0.67,0,0.13,3.26,0.065,0.5,0.117
김필중,0.000,0,0,0,-,0,0.00,5.00,0.000,-0.2,0.000
배힘찬,-,0,0,0,-,0,-,-,-,0.0,0.000
이대환,-,0,0,0,-,0,-,-,-,0.0,0.000
전준호,-,0,0,0,-,0,-,-,-,0.0,0.000
조용준,-,0,0,0,-,0,-,-,-,0.0,0.000
"""


def manual_2002_hitter_detail(basic):
    def key(row):
        return (str(row.get("선수명", "")).strip(),
                str(row.get("AVG", "")).strip())
    source = list(csv.DictReader(StringIO(MANUAL_2002_HITTER_DETAIL)))
    lookup = {}
    for row in source:
        k = key(row)
        if k in lookup:
            raise RuntimeError(f"수동 기록 중복: {k}")
        lookup[k] = row
    basic_keys = [key(row) for row in basic]
    if len(source) != 29 or len(basic_keys) != 29 or len(set(basic_keys)) != 29:
        raise RuntimeError("2002 현대 수동 기록 또는 Basic1 29행 검증 실패")
    if set(basic_keys) != set(lookup):
        raise RuntimeError(f"수동 기록 대조 실패: Basic1만 {set(basic_keys)-set(lookup)}, 수동만 {set(lookup)-set(basic_keys)}")
    result = []
    for row in basic:
        detail = dict(lookup[key(row)])
        detail.update({k: row[k] for k in ("playerId", "year", "teamCode", "teamName")})
        result.append(detail)
    print("    사용자 제공 2002 현대 세부 기록 29행: 이름/타율/선수ID 대조 완료", flush=True)
    return result



def main():
    parser = argparse.ArgumentParser(description="현대 유니콘스 별도 수집")
    parser.add_argument("--start", type=int, default=2000)
    parser.add_argument("--end", type=int, default=2007)
    parser.add_argument("--delay", type=float, default=1.5)
    parser.add_argument("--headed", action="store_true")
    parser.add_argument("--diagnose", action="store_true", help="실패 시 해당 페이지 시즌 진단 실행")
    parser.add_argument("--output", default="output/hyundai")
    args = parser.parse_args()
    if not (2000 <= args.start <= args.end <= 2007):
        parser.error("현대 전용 범위는 2000~2007입니다.")
    if args.delay < 0:
        parser.error("delay는 0 이상이어야 합니다.")

    out = Path(args.output)
    hitters, pitchers, completed, failures = [], [], [], []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=not args.headed)
        try:
            page = browser.new_page()
            page.set_default_timeout(60000)
            for year in range(args.start, args.end + 1):
                print(f"\n========== 현대 {year} ==========", flush=True)
                year_results = {}
                try:
                    for label, prefix in (("타자", "hitter"), ("투수", "pitcher")):
                        tables = []
                        for suffix in ("basic1", "basic2"):
                            key = f"{prefix}_{suffix}"
                            print(f"  {label} {suffix}: 현대(HD) 수집", flush=True)
                            try:
                                rows = collect_team_rows(page, key, year, TEAM_CODE, TEAM_NAME, args.delay)
                            except Exception:
                                if args.diagnose:
                                    try:
                                        diagnose_year(page, key, year)
                                    except Exception as diagnostic_error:
                                        print(f"  진단 실패: {diagnostic_error}", flush=True)
                                raise
                            print(f"    {len(rows)}명", flush=True)
                            tables.append(rows)
                        if year == 2002 and prefix == "hitter" and {r["playerId"] for r in tables[0]} != {r["playerId"] for r in tables[1]}:
                            print("    웹 세부 기록 불완전: 사용자 제공 표와 대조", flush=True)
                            tables[1] = manual_2002_hitter_detail(tables[0])
                        merged = merge_basic_and_detail(*tables)
                        if prefix == "hitter":
                            merged = add_hitter_derived(filter_hitters_by_reg_pa(merged))
                        else:
                            merged = add_pitcher_derived(merged)
                        year_results[prefix] = merged
                    # 타자와 투수가 모두 검증된 연도만 체크포인트로 저장
                    for prefix, rows in year_results.items():
                        save_outputs(rows, prefix, year, year, out / "yearly")
                    hitters.extend(year_results["hitter"])
                    pitchers.extend(year_results["pitcher"])
                    completed.append(year)
                except Exception as exc:
                    failures.append((year, str(exc)))
                    print(f"  현대 {year} 실패: {exc}", flush=True)
        finally:
            browser.close()

    if completed:
        # 실패 연도를 포함하는 통합 파일은 만들지 않는다.
        for year in completed:
            h = [r for r in hitters if r["year"] == year]
            p = [r for r in pitchers if r["year"] == year]
            save_outputs(h, "hitter", year, year, out)
            save_outputs(p, "pitcher", year, year, out)
    print(f"\n완료 연도: {completed}")
    print(f"실패 연도: {failures}")
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
