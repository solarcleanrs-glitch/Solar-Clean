const fs=require('node:fs');
const test=require('node:test');
async function verify(agenda,inspection){
 const nodes={},node=(tag)=>({tag,isConnected:true,children:[],append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tag===tag?[c]:[]),...c.querySelectorAll(tag)])}});
 const el=id=>nodes[id]??=node('div');
 const document={createElement:node,createDocumentFragment:()=>node('fragment'),getElementById:el,querySelector:el};
 let local=[],confirmed=false;
 const window={addEventListener(){},fetch(){},SCFieldAgenda:{read:async()=>[1,2,3,4].map(id=>({id})),canAdvanceStatus:async()=>false},
 SCFieldInspection:{association:async(ctx,id)=>{if(id===4)throw Error();return id===1&&!confirmed?null:{confirmed:id!==3}}}};
 const env={window,document,location:{hostname:'solar-clean-testes-crm.pages.dev'},navigator:{onLine:true},SCOperationalAccessUI:{current:()=>({role:'tecnico'}),allows:()=>true},captureVistoriaOperationGuard:()=>()=>{},cloudConfig:()=>({}),currentTech:()=>({cloud:true}),ensureVistoriaSession:async()=>{},crmHistoryCloudHeaders:()=>({}),dbAll:async()=>local};
 for(const code of [agenda,inspection])new Function(...Object.keys(env),code)(...Object.values(env));
 await el('fieldAgendaLoad').onclick();
 const buttons=el('fieldAgendaRows').querySelectorAll('button');
 if(buttons.map(b=>b.textContent).join('|')!=='Iniciar vistoria|Editar vistoria|Vistoria pendente de confirmação|Conferir vistoria')throw Error('Agenda: '+el('fieldAgendaStatus').textContent);
 local=[{fieldMode:true,fieldAgendaId:1,fieldIntent:{}}];
 await window.SCFieldInspectionUI.refresh();
 if(!buttons[0].disabled||!buttons[2].disabled||!el('fieldInspectionStatus').textContent.startsWith('1 '))throw Error('Pendência');
 confirmed=true;local[0].fieldIntent=null;
 await window.SCFieldInspectionUI.refresh();
 if(buttons[0].disabled||buttons[0].textContent!=='Editar vistoria'||buttons[3].disabled)throw Error('Confirmação');
}
test('Atualização da agenda técnica e pendências',()=>verify(...['agenda','inspection'].map(name=>fs.readFileSync(require.resolve('../lib/field-'+name+'-ui.js'),'utf8'))));
