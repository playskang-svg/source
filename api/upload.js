export const config = { runtime: 'edge' };

const OWNER = 'playskang-svg';
const REPO = 'source';
const BRANCH = 'main';
const IMAGE_EXTENSIONS = new Set(['.webp', '.jpg', '.jpeg', '.png', '.gif']);
const MAX_FILE_BYTES = 8 * 1024 * 1024; // GitHub Contents API 왕복을 고려한 넉넉한 상한

function extOf(name) {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i).toLowerCase();
}

function sanitizeSegment(name) {
  return name.replace(/[^a-zA-Z0-9가-힣_.-]/g, '_');
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function gh(path, options = {}) {
  return fetch(`https://api.github.com/repos/${OWNER}/${REPO}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

async function getFileSha(path) {
  const res = await gh(`/contents/${path}?ref=${BRANCH}`);
  if (res.status === 200) return (await res.json()).sha;
  return undefined;
}

async function putFile(path, base64Content, message) {
  const sha = await getFileSha(path);
  const res = await gh(`/contents/${path}`, {
    method: 'PUT',
    body: JSON.stringify({ message, content: base64Content, branch: BRANCH, ...(sha ? { sha } : {}) }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub 저장 실패 (${path}): ${res.status} ${errText.slice(0, 200)}`);
  }
}

async function listDir(path) {
  const res = await gh(`/contents/${path}?ref=${BRANCH}`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`디렉터리 조회 실패: ${path}`);
  return res.json();
}

async function rebuildManifest() {
  const albumDirs = await listDir('assets/images');
  const albums = [];
  for (const entry of albumDirs) {
    if (entry.type !== 'dir') continue;
    const files = await listDir(`assets/images/${entry.name}`);
    const images = files
      .filter((f) => f.type === 'file' && IMAGE_EXTENSIONS.has(extOf(f.name)))
      .map((f) => f.name)
      .sort((a, b) => a.localeCompare(b, 'ko'))
      .map((name) => `assets/images/${entry.name}/${name}`);
    if (images.length > 0) {
      albums.push({ name: entry.name, cover: images[0], count: images.length, images });
    }
  }
  albums.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const manifest = { generatedAt: new Date().toISOString(), albums };
  const content = bytesToBase64(new TextEncoder().encode(JSON.stringify(manifest, null, 2) + '\n'));
  await putFile('gallery/manifest.json', content, '갤러리 매니페스트 자동 갱신');
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return Response.json({ error: 'POST만 지원합니다.' }, { status: 405 });
  }
  if (!process.env.GITHUB_TOKEN) {
    return Response.json({ error: '서버에 GITHUB_TOKEN이 설정되지 않았습니다. Vercel 프로젝트 환경변수를 확인하세요.' }, { status: 500 });
  }
  if (!process.env.UPLOAD_KEY) {
    return Response.json({ error: '서버에 UPLOAD_KEY가 설정되지 않았습니다. Vercel 프로젝트 환경변수를 확인하세요.' }, { status: 500 });
  }
  if (req.headers.get('x-upload-key') !== process.env.UPLOAD_KEY) {
    return Response.json({ error: '비밀번호가 올바르지 않습니다.' }, { status: 401 });
  }

  let form;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: '요청 형식이 올바르지 않습니다.' }, { status: 400 });
  }

  const albumRaw = form.get('album');
  if (typeof albumRaw !== 'string' || !albumRaw.trim()) {
    return Response.json({ error: '앨범 이름을 입력하세요.' }, { status: 400 });
  }
  const album = sanitizeSegment(albumRaw.trim());

  const files = form.getAll('photos').filter((f) => typeof f === 'object' && 'arrayBuffer' in f);
  if (files.length === 0) {
    return Response.json({ error: '업로드할 사진이 없습니다.' }, { status: 400 });
  }

  const results = [];
  for (const file of files) {
    if (!IMAGE_EXTENSIONS.has(extOf(file.name))) {
      results.push({ name: file.name, ok: false, error: '지원하지 않는 파일 형식' });
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      results.push({ name: file.name, ok: false, error: `파일이 너무 큽니다 (최대 ${MAX_FILE_BYTES / 1024 / 1024}MB)` });
      continue;
    }
    const safeName = sanitizeSegment(file.name);
    const path = `assets/images/${album}/${safeName}`;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      await putFile(path, bytesToBase64(bytes), `사진 업로드: ${album}/${safeName}`);
      results.push({ name: file.name, ok: true, path });
    } catch (e) {
      results.push({ name: file.name, ok: false, error: e.message });
    }
  }

  if (results.some((r) => r.ok)) {
    await rebuildManifest();
  }

  return Response.json({ album, results });
}
