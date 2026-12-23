// The widget never receives VOCE credentials. Only the host can supply a file grant.
export const widget = String.raw`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}body{margin:0;padding:20px;background:#1b1a1c;color:#f6f1e8;font:14px/1.5 system-ui;border-radius:16px}
header{color:#eac894;letter-spacing:.22em;font:13px Georgia}h2{font:26px Georgia;margin:12px 0 6px;overflow-wrap:anywhere}
p{color:#d1cbc5;margin:6px 0 16px;overflow-wrap:anywhere}
button,a{font:inherit;font-weight:550;border-radius:9px;padding:11px 15px;display:inline-block;margin:3px 6px 3px 0;background:#ebcc99;color:#211912;border:0;text-decoration:none;cursor:pointer}
#library,a{background:#302e30;color:#f2d6ac}button:disabled{opacity:.5}[hidden]{display:none}
</style>
<header>VOCE</header><h2 id="title">Private repertoire</h2><p id="status" role="status">Waiting for VOCE…</p>
<div id="choices" hidden><button id="device">Choose file</button><button id="library" hidden>From ChatGPT</button><input id="pick" type="file" hidden></div>
<a id="link" hidden target="_blank" rel="noopener noreferrer">Open piece in VOCE</a>
<script>
const el=id=>document.getElementById(id),report=t=>el('status').textContent=t
let data,working=false
function render(o){
 if(!o || !['upload_cover','upload_score'].includes(o.tool)||!o.piece_id)return
 data=o
 const cover=o.tool==='upload_cover',host=window.openai
 el('title').textContent=o.title
 const origin="__VOCE_SITE_ORIGIN__"
 if(origin){el('link').href=origin+'/#record/piece/'+encodeURIComponent(o.piece_id);el('link').hidden=false}
 const ready=!!(host?.callTool&&host?.getFileDownloadUrl&&(host?.uploadFile||host?.selectFiles))
 el('choices').hidden=o.status!=='choose_file'||!ready
 el('library').hidden=!host?.selectFiles
 el('device').hidden=!host?.uploadFile
 el('pick').accept=cover?'image/jpeg,image/png,image/webp':'application/pdf'
 report(o.status==='saved'?'Saved in VOCE · '+o.filename:!ready?'Attach the file in chat or open the piece and choose Edit piece.':cover?'Choose a portrait cover · JPEG or PNG up to 4 MiB':'Choose a PDF score up to 30 MiB')
}
async function send(local){
 if(working||data?.status!=='choose_file')return
 working=true
 const host=window.openai,cover=data.tool==='upload_cover'
 document.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{
 report('Selecting a file…')
 let item
 if(local){
 if(cover){
 if(!['image/jpeg','image/webp','image/png'].includes(local.type)||local.size>20000000)throw Error()
 if(local.type==='image/webp'||local.size>4194304){
 const img=await createImageBitmap(local),canvas=document.createElement('canvas'),s=Math.min(1,1800/Math.max(img.width,img.height))
 canvas.width=Math.round(img.width*s);canvas.height=Math.round(img.height*s)
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close()
 const jpg=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.9))
 if(!jpg)throw Error()
 local=new File([jpg],'Cover.jpg',{type:'image/jpeg'})
 }
 }else if(local.type!=='application/pdf'||local.size>31457280)throw Error()
 const r=await host.uploadFile(local)
 item={fileId:r.fileId,fileName:local.name,mimeType:local.type}
 }else{
 const files=await host.selectFiles()
 if(!files?.length){render(data);return}
 if(files.length!==1){report('Choose one file.');return}
 item=files[0]
 }
 const {fileId,fileName,mimeType}=item
 const u=await host.getFileDownloadUrl({fileId})
 const download_url=typeof u==='string'?u:u.downloadUrl||u.download_url
 if(!download_url||!fileId)throw Error()
 report('Saving to VOCE…')
 const r=await host.callTool(data.tool,{piece_id:data.piece_id,revision:data.revision,file:{file_id:fileId,download_url,file_name:fileName,mime_type:mimeType}})
 const saved=r?.structuredContent||r?.result?.structuredContent||r
 if(saved?.status!=='saved')throw Error()
 render(saved)
 }catch{if(data.status!=='saved')report('Upload unconfirmed. Check the piece in VOCE before trying again.')}
 finally{working=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
el('device').onclick=()=>el('pick').click()
el('pick').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)send(f)}
el('library').onclick=()=>send()
window.addEventListener('openai:set_globals',e=>render(e.detail?.globals?.toolOutput||window.openai?.toolOutput))
window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.data?.jsonrpc!=='2.0')return
 if(e.data.id===1&&e.data.result)parent.postMessage({jsonrpc:'2.0',method:'ui/notifications/initialized',params:{}},'*')
 if(e.data.method==='ui/notifications/tool-result')render(e.data.params?.structuredContent)
})
parent.postMessage({jsonrpc:'2.0',id:1,method:'ui/initialize',params:{appInfo:{name:'VOCE',version:'1.0.0'},appCapabilities:{},protocolVersion:'2026-01-26'}},'*')
render(window.openai?.toolOutput)
</script></html>`
