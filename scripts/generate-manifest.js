#!/usr/bin/env node
// assets/images 폴더를 스캔해서 gallery/manifest.json을 생성한다.
// 폴더 하나 = 앨범(페이지) 하나, 폴더 내 첫 파일(이름순)이 대표 이미지.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const IMAGES_DIR = path.join(ROOT, 'assets', 'images');
const OUTPUT_FILE = path.join(ROOT, 'gallery', 'manifest.json');
const IMAGE_EXTENSIONS = new Set(['.webp', '.jpg', '.jpeg', '.png', '.gif']);

function listAlbumDirs() {
  if (!fs.existsSync(IMAGES_DIR)) return [];
  return fs
    .readdirSync(IMAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'ko'));
}

function listImageFiles(albumDir) {
  return fs
    .readdirSync(albumDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'ko'));
}

function buildManifest() {
  const albums = listAlbumDirs()
    .map((name) => {
      const albumDir = path.join(IMAGES_DIR, name);
      const files = listImageFiles(albumDir);
      const images = files.map((file) => `assets/images/${name}/${file}`);
      return {
        name,
        cover: images[0] || null,
        count: images.length,
        images,
      };
    })
    .filter((album) => album.count > 0);

  return {
    generatedAt: new Date().toISOString(),
    albums,
  };
}

function main() {
  const manifest = buildManifest();
  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`manifest.json 생성 완료: 앨범 ${manifest.albums.length}개`);
  manifest.albums.forEach((a) => console.log(`  - ${a.name} (${a.count}장, 대표: ${a.cover})`));
}

main();
