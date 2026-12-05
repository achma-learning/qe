const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
for(const m of ['orl','gyn','psy','urg']){
 await p.goto('file://'+process.cwd()+'/comp_'+m+'.html');
 const margin = m==='gyn'?{top:'20.46mm',bottom:'16.93mm',left:'12.7mm',right:'12.7mm'}:{top:'20.46mm',bottom:'16.93mm',left:'14.11mm',right:'14.11mm'};
 await p.pdf({path:'comp_'+m+'.pdf',format:'A4',printBackground:true,margin,preferCSSPageSize:false});
 console.log(m);}
await b.close();})();
