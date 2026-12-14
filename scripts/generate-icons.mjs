// Генерує PNG-іконки PWA у public/icons/ (тимчасова монограма «L», доки немає логотипа).
// Запуск: node scripts/generate-icons.mjs
// Використовує next/og (входить у Next.js) — окремі бібліотеки не потрібні.
// Перезапускати лише при зміні дизайну іконки; результат комітиться.

import { mkdir, writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og.js";
import { createElement as h } from "react";

const ACCENT = "#8A4F3A"; // акцент макета
const CANVAS = "#F7F3EF"; // фон макета

// padding — частка розміру; для maskable більше, бо Android обрізає краї до кола/«краплі».
// Літера «L» намальована двома прямокутниками (без шрифтів — завжди жирна й чітка).
function icon(size, { padding }) {
  const box = size * (1 - padding * 2); // розмір безпечної зони
  const letterH = Math.round(box * 0.62);
  const letterW = Math.round(letterH * 0.62);
  const stroke = Math.round(letterH * 0.2);
  const bar = (style) => h("div", { style: { position: "absolute", background: CANVAS, ...style } });
  return new ImageResponse(
    h(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: ACCENT,
        },
      },
      h(
        "div",
        { style: { position: "relative", display: "flex", width: letterW, height: letterH } },
        bar({ left: 0, top: 0, width: stroke, height: letterH }), // вертикальна риска
        bar({ left: 0, bottom: 0, width: letterW, height: stroke }), // горизонтальна риска
      ),
    ),
    { width: size, height: size },
  );
}

const targets = [
  { file: "apple-touch-icon.png", size: 180, padding: 0.12 }, // iPhone: головний екран
  { file: "icon-192.png", size: 192, padding: 0.12 },
  { file: "icon-512.png", size: 512, padding: 0.12 },
  { file: "icon-maskable-512.png", size: 512, padding: 0.22 }, // Android: безпечна зона 80 %
];

await mkdir("public/icons", { recursive: true });
for (const t of targets) {
  const res = icon(t.size, t);
  await writeFile(`public/icons/${t.file}`, Buffer.from(await res.arrayBuffer()));
  console.log("written", t.file);
}
