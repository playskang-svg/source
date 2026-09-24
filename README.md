# source

사진/영상 소스를 폴더별로 모아두고, 이미지만 따로 볼 수 있는 갤러리 페이지를 제공하는 저장소입니다.

## 폴더 구조

```
assets/
  images/    # 사진 소스. 폴더 하나 = 앨범(페이지) 하나
    제주여행/
      0_cover.webp
      001.webp
  movies/    # 동영상 소스. 폴더 하나 = 프로젝트 하나
    제주여행/
      clip.mp4
gallery/
  index.html   # 이미지 전용 뷰어 (앨범 목록 → 앨범별 이미지 그리드 → 확대보기)
  manifest.json  # 자동 생성되는 이미지 목록 (직접 수정하지 마세요)
upload/
  index.html   # 웹에서 여러 장 업로드하는 화면 (webp로 자동 변환)
api/
  upload.js    # 업로드를 받아 GitHub 저장소에 커밋하는 서버(Vercel Edge Function)
scripts/
  generate-manifest.js  # assets/images를 스캔해서 manifest.json을 갱신
```

## 사용 순서

1. `assets/images/` 안에 앨범별 폴더를 만들고 사진을 넣습니다. (자세한 규칙은 `assets/images/README.md` 참고)
2. 동영상 소스는 같은 방식으로 `assets/movies/`에 모읍니다. (`assets/movies/README.md` 참고)
3. 사진을 추가/삭제했으면 목록을 갱신합니다.

   ```bash
   node scripts/generate-manifest.js
   ```

4. 갤러리를 확인합니다. 로컬 파일을 브라우저로 직접 열면 보안 정책 때문에 이미지 목록을 못 불러올 수 있으니, 간단한 로컬 서버로 띄워서 확인하세요.

   ```bash
   npx serve .
   # 또는
   python3 -m http.server
   ```

   서버가 뜨면 `gallery/index.html`로 접속합니다.

## 갤러리 페이지 동작

- 첫 화면: 앨범(폴더)별 대표 이미지와 장수를 카드로 보여줍니다.
- 카드를 클릭하면 해당 앨범의 이미지만 모아보는 그리드 페이지로 이동합니다.
- 이미지를 클릭하면 확대(라이트박스)로 볼 수 있습니다.
- 동영상은 뷰어에 포함되지 않고 `assets/movies/`에 소스로만 보관됩니다.

## 웹에서 사진 업로드 (`upload/`)

로컬 파일 조작 없이, 휴대폰이나 PC 브라우저에서 바로 여러 장을 올릴 수 있는 화면입니다.
`upload/index.html`에서 앨범 이름과 사진을 고르면 브라우저에서 자동으로 webp로 변환·압축한 뒤,
`api/upload.js`(Vercel Edge Function)가 GitHub 저장소에 직접 커밋하고 `gallery/manifest.json`도 자동 갱신합니다.

이 기능은 Vercel에 배포해야 동작합니다(정적으로 파일만 열면 `/api/upload`가 없어서 실패합니다).
배포 시 아래 두 환경변수를 Vercel 프로젝트 설정(Settings → Environment Variables)에서 직접 등록하세요
(토큰은 채팅에 붙여넣지 말고 Vercel 대시보드에 바로 입력하는 것을 권장합니다):

- `GITHUB_TOKEN`: 이 저장소(`playskang-svg/source`)에 대한 **Contents: Read and write** 권한만 가진
  GitHub fine-grained personal access token
- `UPLOAD_KEY`: 업로드 화면에서 사용할 비밀번호(임의 문자열). 이게 없으면 API가 항상 500을 반환합니다.

환경변수를 등록한 뒤 재배포하면 `/upload/index.html`에서 업로드가 가능합니다.
