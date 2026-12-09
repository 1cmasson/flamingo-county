// Builds a one-file preview of the site for a claude.ai page: CSS, data, app and images inlined.
import { readFileSync, writeFileSync } from "node:fs";
const src = process.argv[2];
const out = process.argv[3];
const rd = (p) => readFileSync(`${src}/${p}`, "utf8");
let css = rd("styles.css");
const m = css.match(/@media \(prefers-color-scheme: dark\) \{\s*:root \{([\s\S]*?)\}\s*\}/);
if (!m) throw new Error("dark block not found");
const vars = m[1];
css = css.replace(m[0],
  `:root[data-theme="light"] { color-scheme: light; }\n` +
  `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {${vars}}\n}\n` +
  `:root[data-theme="dark"] { color-scheme: dark;${vars}}`);
css += `
/* Preview only */
[data-act="print"], [data-act="share"] { display: none !important; }
.pv { background: var(--night); color: #fff6e5; font: 600 14px/1.4 var(--body); text-align: center; padding: 8px max(5vw, 16px); }
.pv b { color: #16e0f2; }
html[lang="es"] .pv-en, html:not([lang="es"]) .pv-es { display: none; }
`;
let data = rd("data.js").replace(/^export /gm, "");
let app = rd("app.js").replace(/^import \{[\s\S]*?\} from "\.\/data\.js";\n/m, "");
app = app.replace(/^import \{[^}]*\} from "\.\/scan\.js";\n/m, "");
const scan = rd("scan.js").replace(/^export /gm, "");
if (/^import /m.test(app)) throw new Error("import left");
const b64 = (p) => "data:image/png;base64," + readFileSync(`${src}/${p}`).toString("base64");
app = app.replace(/img\/fc-icon\.png/g, b64("img/fc-icon.png")).replace(/img\/flamingo\.png/g, b64("img/flamingo.png"));
const html = `<title>Flamingo County Permit Helper</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;700;800&family=Luckiest+Guy&display=swap" rel="stylesheet">
<style>
${css}
</style>
<div class="pv"><span class="pv-en"><b>Preview.</b> The AI checks are off here. Tap <b>See an example</b> and follow the 👈 to watch a whole case.</span><span class="pv-es"><b>Vista previa.</b> Las revisiones con IA están apagadas aquí. Toque <b>Ver un ejemplo</b> y siga la 👈 para ver un caso completo.</span></div>
<div id="app"></div>
<script type="module">
${data}
${scan}
${app}
</script>
`;
writeFileSync(out, html);
console.log("wrote", out, html.length, "bytes");
