const app = document.getElementById('app');
const pageTitle = document.getElementById('page-title');
const backBtn = document.getElementById('back-btn');
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxClose = document.getElementById('lightbox-close');

let manifest = { albums: [] };

function openLightbox(src) {
  lightboxImg.src = src;
  lightbox.hidden = false;
}
function closeLightbox() {
  lightbox.hidden = true;
  lightboxImg.src = '';
}
lightboxClose.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});

function renderAlbumList() {
  pageTitle.textContent = '이미지 갤러리';
  backBtn.hidden = true;

  if (manifest.albums.length === 0) {
    app.innerHTML = '<p class="status">아직 등록된 사진이 없습니다. assets/images 폴더에 앨범 폴더를 만들고 사진을 넣은 뒤 <code>node scripts/generate-manifest.js</code>를 실행하세요.</p>';
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'album-grid';

  manifest.albums.forEach((album) => {
    const card = document.createElement('div');
    card.className = 'album-card';
    card.innerHTML = `
      <img class="album-cover" src="${album.cover ? '../' + album.cover : ''}" alt="${album.name}" loading="lazy" />
      <div class="album-info">
        <p class="album-name">${album.name}</p>
        <p class="album-count">${album.count}장</p>
      </div>
    `;
    card.addEventListener('click', () => {
      location.hash = `#/album/${encodeURIComponent(album.name)}`;
    });
    grid.appendChild(card);
  });

  app.innerHTML = '';
  app.appendChild(grid);
}

function renderAlbumDetail(name) {
  const album = manifest.albums.find((a) => a.name === name);
  if (!album) {
    app.innerHTML = '<p class="status">앨범을 찾을 수 없습니다.</p>';
    return;
  }

  pageTitle.textContent = album.name;
  backBtn.hidden = false;

  const grid = document.createElement('div');
  grid.className = 'image-grid';

  album.images.forEach((src) => {
    const img = document.createElement('img');
    img.src = '../' + src;
    img.loading = 'lazy';
    img.alt = album.name;
    img.addEventListener('click', () => openLightbox('../' + src));
    grid.appendChild(img);
  });

  app.innerHTML = '';
  app.appendChild(grid);
}

function route() {
  const hash = location.hash;
  const match = hash.match(/^#\/album\/(.+)$/);
  if (match) {
    renderAlbumDetail(decodeURIComponent(match[1]));
  } else {
    renderAlbumList();
  }
}

backBtn.addEventListener('click', () => {
  location.hash = '';
});
window.addEventListener('hashchange', route);

fetch('manifest.json', { cache: 'no-store' })
  .then((res) => {
    if (!res.ok) throw new Error('manifest.json을 불러오지 못했습니다.');
    return res.json();
  })
  .then((data) => {
    manifest = data;
    route();
  })
  .catch((err) => {
    app.innerHTML = `<p class="status">manifest.json을 불러올 수 없습니다.<br>
      로컬 파일을 브라우저로 직접 열면 보안 정책 때문에 실패할 수 있습니다.<br>
      저장소 루트에서 <code>npx serve .</code> 또는 <code>python3 -m http.server</code>로 서버를 띄운 뒤 다시 열어보세요.<br>
      (${err.message})</p>`;
  });
