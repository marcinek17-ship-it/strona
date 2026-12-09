const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const files=['physics.js','levels.js','solver.js','storage.js','i18n.js','ads.js','selftest.js'];
const context=vm.createContext({console,DownBall:{},localStorage:{getItem(){return null},setItem(){throw Error('unexpected write')}}});
for(const name of files)vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context,{filename:name});
const report=vm.runInContext('DownBall.SelfTest.run('+Math.max(1,Math.min(1000,Math.floor(Number(process.argv[2])||200)))+')',context);
console.log(JSON.stringify({total:report.total,passed:report.passed,failed:report.failed,quality:report.quality,errors:report.errors,progression:report.results.find(r=>r.name==='Progression')?.details},null,2));
process.exitCode=report.failed?1:0;