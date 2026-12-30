# 여름쮸 보드게임

보드게임 책장(카드 규격, 슬리브, 방출, 구매 장부)과 플레이 기록, 해보고 싶은 게임, 위시리스트, TOP 100을 함께 관리하는 사이트예요.
화면은 GitHub Pages, 저장과 로그인은 Supabase가 맡아요.

## 처음 설정하기

1. Supabase에서 새 프로젝트를 만들어요.
2. Authentication에서 새 가입을 끄고, Users에서 내 계정(이메일, 비밀번호)을 하나 만들어요.
3. SQL Editor에 `supabase/setup.sql` 전체를 붙여넣고 실행해요.
4. 프로젝트 주소와 공개용(publishable 또는 anon) 키를 `config.js`에 적어요.
5. GitHub 저장소의 Settings > Pages에서 `main` 브랜치의 `/ (root)`를 골라요.

## 긱 표지 검색 켜기

1. 보드게임긱에서 API 사용을 신청하고 인증키를 받아요.
2. Supabase의 Edge Functions에서 이름이 `cover`인 함수를 만들고 `supabase/functions/cover/index.ts` 내용을 넣어요.
3. Edge Functions의 Secrets에 `BGG_TOKEN`이라는 이름으로 인증키를 저장해요.

인증키, secret 키, service_role 키, 비밀번호는 이 저장소에 올리지 마세요.

## 사이트를 업데이트한 뒤

`supabase/setup.sql`이 바뀌었으면 SQL Editor에서 전체를 다시 실행해요. 기록은 지워지지 않아요.

## 공개 범위

- 방문자: 보유·입고 예정 게임의 이름, 표지, 인원, 시간, 난이도, 장르, 카드 규격, 공개 한마디
- 주인만: 플레이 기록, 위시, 내 평점, 순위, 슬리브, 방출, 구매 장부, 비공개 메모
- 올린 사진은 사진 주소를 아는 사람이면 볼 수 있어요.
