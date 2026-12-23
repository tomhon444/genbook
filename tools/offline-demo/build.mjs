// node tools/offline-demo/build.mjs <new-output.html>
import {readFileSync, writeFileSync} from 'node:fs';
const source = new URL('./', import.meta.url);
const kit = new URL('../../public/red-wyvern-ui-kit/', source);
// An embedded BOM becomes part of the first selector (CoreUI :root).
const text = url => readFileSync(url, 'utf8').replace(/^\uFEFF/, '');
const embed = (path, mime) => `data:${mime};base64,${readFileSync(new URL(path, kit)).toString('base64')}`;
const css = ['font','coreui-theme.min','kit'].map(name => text(new URL(`css/${name}.css`,kit))).join('\n')
  .replaceAll(/\.\.\/(fonts\/Sarabun\/[\w-]+\.ttf)/g, (_,path) => embed(path,'font/ttf'));
const scripts = ['ag-grid-community.min','grid-theme'].map(name => text(new URL(`js/${name}.js`,kit)));
scripts.push(text(new URL('demo.js',source)));
const notices = [new URL('fonts/Sarabun/OFL.txt',kit),
  new URL('../../node_modules/ag-grid-community/LICENSE.txt',source),
  new URL('../../node_modules/@coreui/coreui/LICENSE',source)].map(text).join('\n');
const html = text(new URL('template.html',source))
  .replace('</head>', () => `<!--\n${notices}\n-->\n</head>`)
  .replaceAll(/src="img\/([\w.-]+)"/g, (_,name) => `src="${embed('img/'+name,name.endsWith('.svg')?'image/svg+xml':'image/webp')}"`)
  .replace('<!-- styles -->', () => `<style>${css}</style>`)
  .replace('<!-- scripts -->', () => scripts.map(js => `<script>${js.replaceAll(/<\/script/gi,'<\\/script')}</script>`).join('\n'));
writeFileSync(process.argv[2],html,{flag:'wx'});
