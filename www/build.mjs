import {mkdirSync,copyFileSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for (const file of ['index.html','_redirects']) copyFileSync(file,'dist/'+file)
