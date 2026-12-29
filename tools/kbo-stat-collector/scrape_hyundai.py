#!/usr/bin/env python3
"""현대 유니콘스(HD) 2000~2007 별도 수집기. 일반 수집 결과를 수정하지 않는다."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

from scrape_kbo import (
    PAGES, collect_team_rows, diagnose_year, merge_basic_and_detail,
    filter_hitters_by_reg_pa, add_hitter_derived, add_pitcher_derived,
    save_outputs,
)

TEAM_CODE = "HD"
TEAM_NAME = "현대"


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
