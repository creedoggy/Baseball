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
    **{year: 144 for year in range(2015, 2027)},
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


# 정규시즌 실제 참가 구단 코드 (2000년 이후).
BASE_TEAMS = {"SS", "OB", "LT", "HT", "HH", "LG", "SK"}

def historical_team_codes(year: int) -> set[str]:
    if 2000 <= year <= 2007:
        return set(BASE_TEAMS)  # 현대(HD)는 별도 수집기로 분리
    if 2008 <= year <= 2012:
        return BASE_TEAMS | {"WO"}
    if 2013 <= year <= 2014:
        return BASE_TEAMS | {"WO", "NC"}
    if 2015 <= year <= 2026:
        return BASE_TEAMS | {"WO", "NC", "KT"}
    raise ValueError(f"지원하지 않는 시즌: {year}")

def diagnose_year(page, page_key: str, year: int) -> None:
    """시즌 변경 전후의 실제 DOM과 요청을 비교한다. 수집 파일은 생성하지 않는다."""
    url = BASE + PAGES[page_key]
    requests = []
    def observe(req):
        if req.method != "GET" or req.resource_type in ("document", "xhr", "fetch"):
            requests.append((req.method, req.resource_type, req.url))
    page.on("request", observe)
    def snapshot():
        return page.evaluate("""() => {
            const season = document.querySelector('select[name*="ddlSeason"]');
            const team = document.querySelector('select[name*="ddlTeam"]');
            const table = document.querySelector('table.tData01');
            const rows = table ? Array.from(table.querySelectorAll('tbody tr')).slice(0, 3)
                .map(tr => Array.from(tr.querySelectorAll('td')).map(td => td.innerText.trim())) : [];
            const fields = Array.from(document.querySelectorAll('input[type="hidden"]'))
                .filter(el => /EVENTTARGET|EVENTARGUMENT|ASYNCPOST/.test(el.name))
                .map(el => [el.name, el.value]);
            return {url: location.href,
                season: season ? {id: season.id, name: season.name, value: season.value,
                    onchange: season.getAttribute('onchange'),
                    years: Array.from(season.options).map(o => o.value).filter(v => v === '2001' || v === '2002' || v === '2003')} : null,
                team: team ? {id: team.id, value: team.value, onchange: team.getAttribute('onchange'),
                    options: Array.from(team.options).map(o => [o.value, o.text.trim()])} : null,
                fields, headers: table ? Array.from(table.querySelectorAll('thead th')).map(th => th.innerText.trim()) : [],
                rows};
        }""")
    try:
        print(f"\n========== 진단 {year} {page_key} ==========", flush=True)
        page.goto(url, wait_until="load", timeout=60000)
        print("선택 전:", json.dumps(snapshot(), ensure_ascii=False), flush=True)
        if page.locator('select[name*="ddlSeason"] option').filter(has_text=str(year)).count() == 0:
            raise RuntimeError(f"시즌 옵션 {year} 없음")
        # 실제 클릭으로 네이티브 change 이벤트 발생. 값이 이미 같으면 2003을 거쳐 되돌린다.
        season = page.locator('select[name*="ddlSeason"]')
        if season.input_value() == str(year):
            season.select_option(str(year + 1))
            page.wait_for_load_state("networkidle", timeout=60000)
        season = page.locator('select[name*="ddlSeason"]')
        season.select_option(str(year))
        page.wait_for_load_state("networkidle", timeout=60000)
        page.wait_for_timeout(2500)
        print("선택 후:", json.dumps(snapshot(), ensure_ascii=False), flush=True)
        print("요청:", json.dumps(requests, ensure_ascii=False), flush=True)
    finally:
        page.remove_listener("request", observe)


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


TEAM_ALIASES = {
    "OB": {"두산", "OB"}, "SS": {"삼성"}, "LT": {"롯데"},
    "HT": {"해태", "KIA"}, "HH": {"한화", "빙그레"},
    "LG": {"LG", "MBC"}, "SK": {"SK", "SSG"},
    "WO": {"우리", "히어로즈", "서울", "넥센", "키움"},
    "KT": {"KT", "kt"}, "NC": {"NC"},
    "HD": {"현대"}, "SL": {"쌍방울"},
}

def verified_rows(html: str, year: int, code: str, name: str) -> list[dict[str, Any]]:
    rows = parse_table(html, year, code, name)
    if not rows:
        raise RuntimeError("선수 행이 없습니다.")
    allowed = TEAM_ALIASES.get(code, {name}) | {name}
    for row in rows:
        actual = row.get("팀명") or row.get("팀")
        if not actual or actual not in allowed:
            raise RuntimeError(f"표 구단 불일치: 요청 {name}, 실제 {actual!r}")
        if not row.get("playerId"):
            raise RuntimeError(f"선수 ID 누락: {row.get('선수명')}")
    return rows

def collect_hyundai_from_league(page, year: int, delay: float) -> list[dict[str, Any]]:
    """Basic2에서 HD 선택지가 없을 때 리그 전체 표의 실제 현대 행만 추출.
    호출자는 반드시 Basic1과 선수 ID 집합을 정확히 대조해야 한다.
    """
    team = page.locator('select[name*="ddlTeam"]')
    if team.input_value() != "":
        team.select_option("")
        page.wait_for_load_state("networkidle", timeout=60000)
        page.wait_for_timeout(int(delay * 1000))
    allowed = TEAM_ALIASES.get("HD", {"현대"}) | {"현대"}
    rows, seen = [], set()
    html = page.content()
    total = get_total_pages(html)
    print(f"      현대 대체 경로: {year} 리그 전체 {total}페이지 검색", flush=True)
    for n in range(1, total + 1):
        if n > 1:
            page.locator(f'a[id*="btnNo{n}"]').first.click(timeout=30000)
            page.wait_for_load_state("networkidle", timeout=60000)
            page.wait_for_timeout(int(delay * 1000))
            html = page.content()
        part = parse_table(html, year, "HD", "현대")
        soup = BeautifulSoup(html, "html.parser")
        pager = soup.select_one('[id*="ucPager"]')
        if pager:
            controls = [(x.name, x.get("id"), x.get_text(strip=True),
                         x.get("href"), x.get("disabled"), x.get("class"))
                        for x in pager.select("a, input, span, button")]
            print(f"      페이지 {n}: 전체 {len(part)}행 / 페이저 {controls}", flush=True)
        else:
            print(f"      페이지 {n}: 전체 {len(part)}행 / 페이저 없음", flush=True)
        print(f"      페이지 {n} 팀 분포: {pd.Series([r.get('팀명') or r.get('팀') for r in part]).value_counts().to_dict()}", flush=True)
        print(f"      페이지 {n} 선수: {[(r.get('선수명'), r.get('팀명') or r.get('팀'), r.get('playerId')) for r in part]}", flush=True)
        for row in part:
            actual = row.get("팀명") or row.get("팀")
            if actual not in allowed:
                continue
            pid = row.get("playerId")
            if not pid or pid in seen:
                raise RuntimeError(f"리그 전체 현대 선수 ID 누락/중복: {pid}")
            seen.add(pid)
            rows.append(row)
    if not rows:
        raise RuntimeError("리그 전체 표에서 현대 행을 찾지 못함")
    return rows


def collect_team_rows(page, page_key: str, year: int, team_code: str, team_name: str, delay: float) -> list[dict[str, Any]]:
    last_error = None
    for attempt in range(3):
        try:
            # 매 시도마다 독립적인 초기 화면에서 시작해 이전 팀 상태를 버린다.
            page.goto(BASE + PAGES[page_key] + f"?years={year}", wait_until="load", timeout=60000)
            page.select_option('select[name*="ddlSeason"]', str(year))
            page.wait_for_load_state("networkidle", timeout=60000)
            page.wait_for_function(
                """y => document.querySelector('select[name*="ddlSeason"]')?.value === String(y)""",
                arg=year, timeout=30000)
            available = dict(get_teams(page))
            if team_code not in available:
                if team_code == "HD" and page_key.endswith("basic2"):
                    return collect_hyundai_from_league(page, year, delay)
                raise RuntimeError(f"선택 연도에 없는 구단 코드: {team_code}")
            page.select_option('select[name*="ddlTeam"]', team_code)
            page.wait_for_load_state("networkidle", timeout=60000)
            page.wait_for_timeout(int(delay * 1000))
            html = page.content()
            rows = verified_rows(html, year, team_code, team_name)
            seen = {r["playerId"] for r in rows}
            total_pages = get_total_pages(html)
            for n in range(2, total_pages + 1):
                selector = f'a[id*="btnNo{n}"]'
                page.locator(selector).first.click(timeout=30000)
                page.wait_for_load_state("networkidle", timeout=60000)
                page.wait_for_timeout(int(delay * 1000))
                next_html = page.content()
                part = verified_rows(next_html, year, team_code, team_name)
                ids = {r["playerId"] for r in part}
                if ids & seen:
                    raise RuntimeError(f"{n}페이지 중복 선수: 페이지 갱신 실패")
                seen.update(ids)
                rows.extend(part)
            return rows
        except Exception as exc:
            last_error = exc
            print(f"      [재시도 {attempt+1}/3] {year} {team_name}: {exc}", flush=True)
    raise RuntimeError(f"{year} {team_name} 수집 실패: {last_error}")

def collect_year_page(page, page_key: str, year: int, delay: float) -> list[dict[str, Any]]:
    # 연도 변경 후 구단 드롭다운이 실제 참가 구단을 포함할 때까지 기다린다.
    expected = historical_team_codes(year)
    last_error = None
    teams = []
    for attempt in range(3):
        try:
            page.goto(BASE + PAGES[page_key] + f"?years={year}", wait_until="load", timeout=60000)
            page.select_option('select[name*="ddlSeason"]', str(year))
            page.wait_for_function(
                """({year, expected}) => {
                    const season = document.querySelector('select[name*="ddlSeason"]');
                    const team = document.querySelector('select[name*="ddlTeam"]');
                    if (!season || !team || season.value !== String(year)) return false;
                    const values = new Set(Array.from(team.options).map(o => o.value));
                    return expected.every(code => values.has(code));
                }""",
                arg={"year": year, "expected": sorted(expected)}, timeout=15000)
            page.wait_for_load_state("networkidle", timeout=60000)
            page.wait_for_timeout(int(delay * 1000))
            raw_teams = get_teams(page)
            teams = [(code, name) for code, name in raw_teams if code in expected]
            codes = [code for code, _ in teams]
            if len(codes) != len(set(codes)) or set(codes) != expected:
                raise RuntimeError(f"구단 목록 불일치: 기대 {sorted(expected)}, 실제 {sorted(codes)}")
            break
        except Exception as exc:
            last_error = exc
            raw_teams = get_teams(page)
            print(f"  [구단 목록 재시도 {attempt+1}/3] {year} {page_key}: {exc}; 표시 목록 {raw_teams}", flush=True)
    else:
        raise RuntimeError(f"{year}년 {page_key}: 구단 목록 확인 실패: {last_error}")
    print(f"  참가 구단 {len(teams)}개 확인", flush=True)
    all_rows = []
    for code, name in teams:
        rows = collect_team_rows(page, page_key, year, code, name, delay)
        all_rows.extend(rows)
        print(f"    {name}: {len(rows)}명", flush=True)
    return all_rows

def row_key(row: dict[str, Any]) -> tuple[str, str, str]:
    player = str(row.get("playerId") or row.get("선수명") or "")
    return player, str(row.get("year", "")), str(row.get("teamCode", ""))


def merge_basic_and_detail(basic: list[dict[str, Any]], detail: list[dict[str, Any]]) -> list[dict[str, Any]]:
    def index(rows):
        result = {}
        for row in rows:
            if not row.get("playerId"):
                raise RuntimeError("선수 ID 누락: 통합 중단")
            key = row_key(row)
            if key in result:
                raise RuntimeError(f"중복 선수 키: {key}")
            result[key] = row
        return result
    left, right = index(basic), index(detail)
    if left.keys() != right.keys():
        raise RuntimeError(f"기본/세부 선수 불일치: 기본만 {len(left.keys()-right.keys())}, 세부만 {len(right.keys()-left.keys())}")
    merged = []
    for key, source in left.items():
        row = dict(source)
        for k, v in right[key].items():
            if k not in ("year", "teamCode", "teamName", "playerId") and v not in (None, ""):
                row[k] = v
        merged.append(row)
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
    parser.add_argument("--diagnose-year", type=int, help="시즌 선택 전후 진단만 실행 (파일 미저장)")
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
        if args.diagnose_year is not None:
            try:
                for page_key in PAGES:
                    diagnose_year(page, page_key, args.diagnose_year)
            finally:
                browser.close()
            return

        checkpoint_dir = Path(args.output) / "yearly"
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
            save_outputs(year_hitters, "hitter", year, year, checkpoint_dir)
            save_outputs(year_pitchers, "pitcher", year, year, checkpoint_dir)
            print(f"  투수 통합: {len(year_pitchers)}건", flush=True)

        browser.close()

    out_dir = Path(args.output)
    save_outputs(hitters, "hitter", args.start, args.end, out_dir)
    save_outputs(pitchers, "pitcher", args.start, args.end, out_dir)
    print("\n전체 수집 완료!")


if __name__ == "__main__":
    main()
