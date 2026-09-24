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
