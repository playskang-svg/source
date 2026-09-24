const MAX_DIM = 2000;
const WEBP_QUALITY = 0.85;

const form = document.getElementById('upload-form');
const albumInput = document.getElementById('album');
const albumList = document.getElementById('albums');
const filesInput = document.getElementById('files');
const previewList = document.getElementById('preview-list');
const submitBtn = document.getElementById('submit-btn');
const logEl = document.getElementById('log');

let queue = []; // { originalName, blob, previewUrl, error }

function getUploadKey() {
  let key = localStorage.getItem('uploadKey');
  if (!key) {
    key = window.prompt('업로드 비밀번호를 입력하세요.') || '';
    if (key) localStorage.setItem('uploadKey', key);
  }
  return key;
}

fetch('../gallery/manifest.json', { cache: 'no-store' })
  .then((res) => (res.ok ? res.json() : null))
  .then((data) => {
    if (!data || !Array.isArray(data.albums)) return;
    data.albums.forEach((a) => {
      const opt = document.createElement('option');
      opt.value = a.name;
      albumList.appendChild(opt);
    });
  })
  .catch(() => {});

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 불러올 수 없습니다 (HEIC 등 지원하지 않는 형식이면 JPEG로 내보낸 뒤 다시 시도하세요)'));
    };
    img.src = url;
  });
}

async function convertToWebp(file) {
  const { img, url } = await loadImage(file);
  let { naturalWidth: width, naturalHeight: height } = img;
  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = MAX_DIM / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(url);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('webp 변환 실패'))), 'image/webp', WEBP_QUALITY);
  });
  return { blob, previewUrl: canvas.toDataURL('image/webp', 0.5) };
}

function sanitizeBase(name) {
  const base = name.replace(/\.[^.]+$/, '');
  return base.replace(/[^a-zA-Z0-9가-힣_-]/g, '_') || 'photo';
}

function renderPreview(item, index) {
  const div = document.createElement('div');
  div.className = 'preview-item';
  const img = document.createElement('img');
  img.src = item.previewUrl || '';
  const badge = document.createElement('span');
  badge.className = 'badge ' + (item.error ? 'err' : 'ok');
  badge.textContent = item.error ? '변환 실패' : `${Math.round(item.blob.size / 1024)}KB`;
  div.appendChild(img);
  div.appendChild(badge);
  previewList.appendChild(div);
}

filesInput.addEventListener('change', async () => {
  queue = [];
  previewList.innerHTML = '';
  submitBtn.disabled = true;
  logEl.hidden = true;

  const files = Array.from(filesInput.files || []);
  const batchStamp = Date.now();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const { blob, previewUrl } = await convertToWebp(file);
      const item = {
        filename: `${batchStamp}_${i}_${sanitizeBase(file.name)}.webp`,
        blob,
        previewUrl,
        error: null,
      };
      queue.push(item);
      renderPreview(item, i);
    } catch (e) {
      const item = { filename: file.name, blob: null, previewUrl: null, error: e.message };
      queue.push(item);
      renderPreview(item, i);
    }
  }

  submitBtn.disabled = queue.every((q) => q.error);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const album = albumInput.value.trim();
  const validItems = queue.filter((q) => !q.error);
  if (!album || validItems.length === 0) return;

  submitBtn.disabled = true;
  submitBtn.textContent = '업로드 중...';
  logEl.hidden = false;
  logEl.textContent = `${validItems.length}장 업로드 중...`;

  const fd = new FormData();
  fd.append('album', album);
  validItems.forEach((item) => fd.append('photos', item.blob, item.filename));

  try {
    const uploadKey = getUploadKey();
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-upload-key': uploadKey },
      body: fd,
    });
    const data = await res.json();
    if (res.status === 401) {
      localStorage.removeItem('uploadKey');
      logEl.innerHTML = `<span class="err">비밀번호가 올바르지 않습니다. 다시 시도해주세요.</span>`;
      return;
    }
    if (!res.ok) {
      logEl.innerHTML = `<span class="err">업로드 실패: ${data.error || res.status}</span>`;
      return;
    }
    const lines = data.results.map((r) =>
      r.ok ? `<span class="ok">✓ ${r.name}</span>` : `<span class="err">✗ ${r.name}: ${r.error}</span>`
    );
    const okCount = data.results.filter((r) => r.ok).length;
    lines.push('');
    lines.push(`${okCount}/${data.results.length}장 완료 · 앨범 "${data.album}"`);
    lines.push(`<a href="../gallery/index.html#/album/${encodeURIComponent(data.album)}">갤러리에서 보기 →</a>`);
    logEl.innerHTML = lines.join('\n');
  } catch (err) {
    logEl.innerHTML = `<span class="err">네트워크 오류: ${err.message}</span>`;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '업로드';
  }
});
