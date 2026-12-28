const esbuild=require('esbuild'),fs=require('fs')
const dir='../../static/packs/partyplus/'
const notice=['virgilvox/LICENSE','ZinkLu/LICENSE','node_modules/three/LICENSE'].map(p=>fs.readFileSync(p,'utf8')).join('\n\n')
fs.writeFileSync(dir+'LICENSE.txt','Doot · https://github.com/virgilvox/doot-games\nEncrypto · https://github.com/ZinkLu/decrypto-the-game\nThree.js · https://github.com/mrdoob/three.js\n\n'+notice)
const common={bundle:true,logLevel:'info',minify:true,banner:{js:'/*!\n'+notice+'\n*/'}}
esbuild.buildSync({...common,entryPoints:['worker.ts'],platform:'node',target:'node18',outfile:'race.cjs'})
esbuild.buildSync({...common,entryPoints:['client.ts'],format:'esm',target:'es2020',outfile:dir+'race.js'})
