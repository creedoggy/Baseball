#!/usr/bin/env python3
"""KBO 정규시즌 타자·투수 기록 수집기 (기본기록 + 세부기록 통합)."""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Any

import pandas as pd
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

BASE = "https://www.koreabaseball.com"
PAGES = {
    "hitter_basic1": "/Record/Player/HitterBasic/Basic1.aspx",
    "hitter_basic2": "/Record/Player/HitterBasic/Basic2.aspx",
    "pitcher_basic1": "/Record/Player/PitcherBasic/Basic1.aspx",
    "pitcher_basic2": "/Record/Player/PitcherBasic/Basic2.aspx",
}

# 팀당 정규시즌 경기 수. 규정타석 = 팀 경기 수 × 3.1
REGULAR_SEASON_GAMES_PER_TEAM = {
    **{year: 133 for year in range(2000, 2005)},
    **{year: 126 for year in range(2005, 2009)},
    **{year: 133 for year in range(2009, 2013)},
    **{year: 128 for year in range(2013, 2015)},
    **{year: 144 for year in range(2015, 2026)},
}


def clean_number(value: Any) -> float | None:
    if value is None:
        return None
    text = str(value).strip().replace(",", "").replace("%", "")
    if text in ("", "-", "--", "—", "N/A"):
        return None
    try:
        return float(text)
    except ValueError:
        return None


def innings_to_decimal(value: Any) -> float | None:
    """KBO 이닝 표기(150 2/3, 150.2)를 실제 이닝으로 변환."""
    if value is None:
        return None
    text = str(value).strip()
    if not text or text in ("-", "--", "—"):
        return None
    match = re.fullmatch(r"(\d+)\s+([12])/3", text)
    if match:
        return int(match.group(1)) + int(match.group(2)) / 3
    match = re.fullmatch(r"(\d+)\.([12])", text)
    if match:
        return int(match.group(1)) + int(match.group(2)) / 3
    try:
        return float(text)
    except ValueError:
        return None


def parse_table(html: str, year: int, team_code: str, team_name: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", class_="tData01")
    if table is None:
        return []
    headers = [th.get_text(strip=True) for th in table.select("thead th")]
    rows: list[dict[str, Any]] = []
    for tr in table.select("tbody tr"):
        cells = tr.find_all("td")
        if not headers or len(cells) != len(headers):
            continue
        row = {headers[i]: cell.get_text(strip=True) for i, cell in enumerate(cells)}
        link = tr.find("a", href=re.compile(r"playerId=\d+"))
        if link:
            match = re.search(r"playerId=(\d+)", link.get("href", ""))
            if match:
                row["playerId"] = match.group(1)
        if not row.get("선수명"):
            continue
        row.update({"year": year, "teamCode": team_code, "teamName": team_name})
        rows.append(row)
    return rows


def get_teams(page) -> list[tuple[str, str]]:
    teams = []
    for option in page.locator('select[name*="ddlTeam"] option').all():
        value = option.get_attribute("value")
        name = (option.text_content() or "").strip()
        if value and name:
            teams.append((value, name))
    return teams


def get_total_pages(html: str) -> int:
    soup = BeautifulSoup(html, "html.parser")
    numbers = []
    # KBO 화면은 페이지에 따라 paging02 또는 다른 paging 컨테이너를 사용한다.
    # 컨테이너 클래스에 의존하지 않고 실제 페이지 버튼 ID를 직접 찾는다.
    for link in soup.select('a[id*="btnNo"]'):
        match = re.search(r"btnNo(\d+)", link.get("id", ""))
        if match:
            numbers.append(int(match.group(1)))
    return max(numbers, default=1)


def wait_for_team_table(page, team_name: str, delay: float) -> str:
    """팀 선택 후 표가 실제 해당 팀 데이터로 갱신될 때까지 기다린다."""
    page.wait_for_selector("table.tData01", timeout=60000)
    try:
        page.wait_for_function(
            """teamName => {
                const table = document.querySelector("table.tData01");
                if (!table) return false;
                return [...table.querySelectorAll("tbody tr")]
                    .some(row => row.innerText.includes(teamName));
            }""",
            arg=team_name,
            timeout=max(12000, int(delay * 1000) + 8000),
        )
    except Exception:
        # 팀에 해당하는 행이 나타나지 않으면 호출부에서 한 번 재시도한다.
        pass
    return page.content()


def collect_team_rows(page, year: int, team_code: str, team_name: str, delay: float) -> list[dict[str, Any]]:
    page.select_option('select[name*="ddlTeam"]', team_code)
    html = wait_for_team_table(page, team_name, delay)
    rows = parse_table(html, year, team_code, team_name)

    # 일부 팀은 드롭다운 선택 직후 이전 표가 남아 있는 경우가 있어
    # 시즌/팀을 다시 선택해 데이터 갱신을 한 번 더 시도한다.
    if not rows:
        print(f"      [재시도] {team_name} 투수/타자 표 갱신 대기", flush=True)
        page.reload(wait_until="domcontentloaded", timeout=60000)
        page.wait_for_selector('select[name*="ddlSeason"]', timeout=60000)
        page.select_option('select[name*="ddlSeason"]', str(year))
        page.wait_for_timeout(max(1500, int(delay * 1000)))
        page.select_option('select[name*="ddlTeam"]', team_code)
        html = wait_for_team_table(page, team_name, max(delay, 2.0))
        rows = parse_table(html, year, team_code, team_name)

    if not rows:
        print(f"      [경고] {team_name}({team_code}) 선택 후에도 표에서 선수를 찾지 못했습니다.", flush=True)

    total_pages = get_total_pages(html)

    for page_number in range(2, total_pages + 1):
        selector = f'a[id*="btnNo{page_number}"]'
        if page.locator(selector).count() == 0:
            break
        page.locator(selector).first.click()
        page.wait_for_timeout(int(max(delay, 0.8) * 1000))
        page.wait_for_selector("table.tData01", timeout=60000)
        html = page.content()
        page_rows = parse_table(html, year, team_code, team_name)
        if not page_rows:
            break
        rows.extend(page_rows)
    return rows


def collect_year_page(page, page_key: str, year: int, delay: float) -> list[dict[str, Any]]:
    page.goto(BASE + PAGES[page_key], wait_until="domcontentloaded", timeout=60000)
    page.wait_for_selector('select[name*="ddlSeason"]', timeout=60000)
    page.select_option('select[name*="ddlSeason"]', str(year))
    page.wait_for_timeout(int(max(delay, 1.0) * 1000))
    page.wait_for_selector("table.tData01", timeout=60000)
    teams = get_teams(page)
    if not teams:
        raise RuntimeError(f"{year}년 {page_key}: 팀 목록을 찾지 못했습니다.")

    all_rows = []
    for team_code, team_name in teams:
        try:
            rows = collect_team_rows(page, year, team_code, team_name, delay)
            all_rows.extend(rows)
            print(f"    {team_name}: {len(rows)}명", flush=True)
        except Exception as exc:
            print(f"    [팀 수집 실패] {team_name} ({team_code}): {exc}", flush=True)
    return all_rows


def row_key(row: dict[str, Any]) -> tuple[str, str, str]:
    player = str(row.get("playerId") or row.get("선수명") or "")
    return player, str(row.get("year", "")), str(row.get("teamCode", ""))


def merge_basic_and_detail(basic: list[dict[str, Any]], detail: list[dict[str, Any]]) -> list[dict[str, Any]]:
    detail_map = {row_key(row): row for row in detail}
    merged = []
    for source in basic:
        row = dict(source)
        extra = detail_map.pop(row_key(source), {})
        for key, value in extra.items():
            if key not in ("year", "teamCode", "teamName", "playerId") and value not in (None, ""):
                row[key] = value
        merged.append(row)
    merged.extend(detail_map.values())
    return merged


def filter_hitters_by_reg_pa(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """규정타석의 30% 이상을 기록한 타자만 남긴다."""
    filtered = []
    for row in rows:
        year = int(row.get("year", 0))
        games = REGULAR_SEASON_GAMES_PER_TEAM.get(year)
        if games is None:
            # 지원 연도 외에는 해당 팀 데이터의 경기 수 최댓값으로 추정한다.
            team_games = [
                clean_number(other.get("G")) for other in rows
                if other.get("year") == row.get("year")
                and other.get("teamCode") == row.get("teamCode")
            ]
            games = int(max((g for g in team_games if g is not None), default=0))

        pa = clean_number(row.get("PA"))
        regulation_pa = games * 3.1
        minimum_pa = regulation_pa * 0.30
        row["규정타석"] = round(regulation_pa, 1)
        row["규정타석_30%"] = round(minimum_pa, 1)
        row["규정타석_달성률"] = round(pa / regulation_pa, 4) if pa is not None and regulation_pa else None
        if pa is not None and pa >= minimum_pa:
            filtered.append(row)
    return filtered


def add_hitter_derived(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    for row in rows:
        pa = clean_number(row.get("PA"))
        so = clean_number(row.get("SO"))
        bb = clean_number(row.get("BB"))
        ab = clean_number(row.get("AB"))
        tb = clean_number(row.get("TB"))
        slg = clean_number(row.get("SLG"))
        if slg is None and ab and tb is not None:
            slg = tb / ab
            row["SLG"] = round(slg, 6)
        row["K%"] = round(so / pa, 6) if pa and so is not None else None
        row["BB%"] = round(bb / pa, 6) if pa and bb is not None else None
    return rows


def add_pitcher_derived(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    for row in rows:
        innings = innings_to_decimal(row.get("IP"))
        np = clean_number(row.get("NP"))
        tbf = clean_number(row.get("TBF"))
        row["IP_decimal"] = round(innings, 6) if innings is not None else None
        row["피안타율"] = row.get("AVG") or None
        row["P/IP"] = round(np / innings, 6) if np is not None and innings else None
        row["P/PA"] = round(np / tbf, 6) if np is not None and tbf else None
        row.setdefault("평속", "")
        row.setdefault("최고구속", "")
    return rows


def save_outputs(rows: list[dict[str, Any]], label: str, start: int, end: int, out_dir: Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = f"kbo_{label}_stats_{start}_{end}"
    metadata = {
        "description": f"KBO 정규시즌 {label} 기록 ({start}-{end}) - 기본기록+세부기록",
        "source": "https://www.koreabaseball.com",
        "collected_at": datetime.now().isoformat(timespec="seconds"),
        "total_records": len(rows),
        "derived_fields": ["K%", "BB%", "규정타석", "규정타석_30%", "규정타석_달성률"] if label == "hitter" else ["IP_decimal", "피안타율", "P/IP", "P/PA"],
    }
    with (out_dir / f"{stem}.json").open("w", encoding="utf-8") as file:
        json.dump({"metadata": metadata, "data": rows}, file, ensure_ascii=False, indent=2)
    frame = pd.DataFrame(rows)
    frame.to_csv(out_dir / f"{stem}.csv", index=False, encoding="utf-8-sig")
    frame.to_excel(out_dir / f"{stem}.xlsx", index=False)
    print(f"\n[{label}] {len(rows):,}건 저장: {out_dir / stem}.[json/csv/xlsx]")


def main() -> None:
    parser = argparse.ArgumentParser(description="KBO 기본기록과 세부기록을 통합 수집합니다.")
    parser.add_argument("--start", type=int, default=2000)
    parser.add_argument("--end", type=int, default=2025)
    parser.add_argument("--delay", type=float, default=1.2)
    parser.add_argument("--headed", action="store_true")
    parser.add_argument("--output", default="output")
    args = parser.parse_args()
    if args.start > args.end:
        parser.error("--start는 --end보다 클 수 없습니다.")

    hitters: list[dict[str, Any]] = []
    pitchers: list[dict[str, Any]] = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=not args.headed)
        page = browser.new_page()
        page.set_default_timeout(60000)

        for year in range(args.start, args.end + 1):
            print(f"\n========== {year}년 타자 ==========", flush=True)
            h_basic = collect_year_page(page, "hitter_basic1", year, args.delay)
            h_detail = collect_year_page(page, "hitter_basic2", year, args.delay)
            all_year_hitters = merge_basic_and_detail(h_basic, h_detail)
            year_hitters = add_hitter_derived(filter_hitters_by_reg_pa(all_year_hitters))
            hitters.extend(year_hitters)
            print(f"  타자 통합(규정타석 30% 이상): {len(year_hitters)}건 / 전체 {len(all_year_hitters)}건", flush=True)

            print(f"\n========== {year}년 투수 ==========", flush=True)
            p_basic = collect_year_page(page, "pitcher_basic1", year, args.delay)
            p_detail = collect_year_page(page, "pitcher_basic2", year, args.delay)
            year_pitchers = add_pitcher_derived(merge_basic_and_detail(p_basic, p_detail))
            pitchers.extend(year_pitchers)
            print(f"  투수 통합: {len(year_pitchers)}건", flush=True)

        browser.close()

    out_dir = Path(args.output)
    save_outputs(hitters, "hitter", args.start, args.end, out_dir)
    save_outputs(pitchers, "pitcher", args.start, args.end, out_dir)
    print("\n전체 수집 완료!")


if __name__ == "__main__":
    main()
