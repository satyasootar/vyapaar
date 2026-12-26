import {createServer} from 'node:http'
import {createReadStream,mkdirSync,statSync} from 'node:fs'
import {extname,join,normalize,sep} from 'node:path'
import {serve} from './server.ts'

const root=join(import.meta.dirname,'..','dist'),data=process.env.DATA_DIR??join(import.meta.dirname,'..','data')
const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.png':'image/png'}
const http=createServer((req,res)=>{
  const path=new URL(req.url??'/','http://x').pathname
  if(path==='/health')return res.end('ok')
  let file=root+sep
  try{file=normalize(join(root,decodeURIComponent(path)))}catch{/* bad escape: falls through to the page */}
  if(!file.startsWith(root+sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())file=join(root,'index.html')
  res.writeHead(200,{
    'content-type':types[extname(file)]??'application/octet-stream',
    'cache-control':file.includes(sep+'assets'+sep)?'public, max-age=31536000, immutable':'no-cache',
    'x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'same-origin'
  })
  createReadStream(file).on('error',()=>res.destroy()).pipe(res)
})
mkdirSync(data,{recursive:true})
serve(http,join(data,'vyapaar.db'))
const port=Number(process.env.PORT??3000)
http.listen(port,()=>console.log('Vyapaar is running at http://localhost:'+port))
