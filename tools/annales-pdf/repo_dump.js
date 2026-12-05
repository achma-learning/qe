// dump S9 repo questions + classification to JSON
const fs=require('fs');const path=require('path');
const ROOT=process.env.QE_ROOT||'/home/user/qe';
const out={};
for (const s of ["s9-orl-ophtalmo-maxillo","s9-gyneco-obstetricale","s9-sante-mentale","s9-urgence-rea-soins-palliatifs"]){
  global.window={};
  eval(fs.readFileSync(path.join(ROOT,'data',s+'.data.js'),'utf8'));
  const cls=JSON.parse(fs.readFileSync(path.join(ROOT,'data/liste cours/classification',s+'.json'),'utf8'));
  out[s]={questions:window.QE_DATA.questions, cls:cls.q};
}
fs.writeFileSync('repo.json',JSON.stringify(out));
