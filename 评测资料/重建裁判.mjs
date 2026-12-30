// Developer tool. Only needed after editing a referee or its task prompt.
import {createRequire} from 'node:module'
const {build}=createRequire(import.meta.url)('esbuild')
import {writeFileSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const base='评测资料/'
const {outputFiles:[out]}=await build({absWorkingDir:process.cwd(),entryPoints:[base+'复赛裁判.mjs'],bundle:true,write:false,format:'iife',platform:'browser',target:['es2022'],minify:true,charset:'utf8'})
writeFileSync(base+'本机引擎.js','// 本地比赛 Worker，源文件见 复赛裁判.mjs。\nwindow.DUEL_WORKER='+JSON.stringify(out.text)+';\n')
const questions=Object.fromEntries(['LaneBench','ArcBench'].map(g=>[g,readFileSync(g+'/docs/参赛题.txt','utf8')]))
writeFileSync(base+'本机引擎.js','window.BOOK_TASKS='+JSON.stringify(questions)+';\n',{flag:'a'})
console.log(out.text.length)
