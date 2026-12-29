# KBO 스탯 수집기 확장판

기존 [juho127/KBO](https://github.com/juho127/KBO)의 Playwright 수집 방식을 바탕으로, KBO 공식 기록실의 **기본기록(Basic1) + 세부기록(Basic2)** 을 선수·시즌·팀 단위로 합치는 확장판입니다.

## 추가된 기록

| 구분 | 추가 필드 | 사용처 |
|---|---|---|
| 타자 | BB, SO, SLG | 인내·선구·파워 계산 |
| 타자 파생 | K%, BB% | 선구·인내 계산 |
| 투수 | TBF, NP, AVG(피안타율) | 지구력·변화 계산 |
| 투수 파생 | IP_decimal, P/IP, P/PA | 구위·지구력 계산 |
| 투수 수동 입력 | 평속, 최고구속 | 구속 계산 |

K%와 BB%는 계산식에 바로 넣을 수 있도록 **0~1 비율**로 저장합니다. 예를 들어 20%는 0.2입니다.

IP 원본 표기는 그대로 보존하고, 계산에 쓸 실제 이닝은 IP_decimal에 별도로 저장합니다. 예를 들어 150 2/3은 150.666667로 변환됩니다.

## 설치

Python 3.10 이상 권장.

\`\`\`bash
python -m pip install -r requirements.txt
python -m playwright install chromium
\`\`\`

## 실행

기존 데이터 범위와 동일하게 2000~2025년을 수집하려면:

\`\`\`bash
python scrape_kbo.py
\`\`\`

특정 시즌만 시험하려면:

\`\`\`bash
python scrape_kbo.py --start 2025 --end 2025
\`\`\`

브라우저 창을 직접 보면서 실행하려면:

\`\`\`bash
python scrape_kbo.py --start 2025 --end 2025 --headed
\`\`\`

저장 위치를 바꾸려면:

\`\`\`bash
python scrape_kbo.py --start 2000 --end 2025 --output output
\`\`\`

## 결과 파일

실행하면 output 폴더에 타자·투수 각각 JSON, CSV, XLSX가 생성됩니다.

- kbo_hitter_stats_2000_2025.json / .csv / .xlsx
- kbo_pitcher_stats_2000_2025.json / .csv / .xlsx

기본기록 필드는 기존 이름을 최대한 유지합니다. 세부기록은 playerId + year + teamCode를 기준으로 병합하므로 한 시즌에 팀을 옮긴 선수도 팀별 기록이 섞이지 않습니다.

## 참고 및 주의

- 구속(평속·최고구속)은 자동 수집하지 않고 빈 열로 둡니다. 직접 입력하면 됩니다.
- K% = SO / PA, BB% = BB / PA, P/IP = NP / IP_decimal, P/PA = NP / TBF로 계산합니다.
- KBO 기록실의 페이지 구조가 바뀌면 선택자나 페이지 이동 부분을 수정해야 할 수 있습니다.
- 전체 시즌 수집은 시간이 오래 걸립니다. 먼저 2025년 한 시즌으로 시험한 뒤 전체 범위를 실행하는 것을 권장합니다.
- 기본 대기 시간은 1.2초이며 기존 원본 데이터 파일은 덮어쓰지 않습니다.
