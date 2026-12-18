import ts from 'typescript';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';

// Isolate module scopes and downlevel the same renderers used by React.
let bundle = '(function(){ "use strict"; var modules={}; function require(id){return modules[id];}\n';
for(const name of ['rhythm','visual-color','ambient','extra-scenes','kinetic-scenes','visual']){
  const fileName = 'lib/'+name+'.ts';
  const result = ts.transpileModule(readFileSync(fileName,'utf8'),{
    fileName, reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS,removeComments:true,ignoreDeprecations:ts.version.startsWith('6.')?'6.0':'5.0'}
  });
  if(result.diagnostics.length) throw Error(result.diagnostics.map(d=>d.messageText).join('\n'));
  bundle += "(function(exports){\n"+result.outputText+"\n})(modules['./"+name+".ts']={});\n";
}
mkdirSync('public',{recursive:true});
writeFileSync('public/legacy-visuals.js',bundle+"window.BaronRhythm=modules['./rhythm.ts'].createRhythm;window.BaronVisuals=modules['./visual.ts'];})();\n");
