export const intentLabels={collect:'报参数',question:'问参数',substitute:'问替代料',order:'要出单',clarify:'待确认',handoff:'人工协助'};
export const routeActions={
  '报参数':'提取参数变更，补齐五项需求',
  '问参数':'解释参数；不把咨询误写为已确认需求',
  '问替代料':'识别替料需求；提供核对说明或人工协助入口',
  '要出单':'先检查参数完整性与 BOM 异常，再允许导出',
  '待确认':'先反问确认意图，避免进入错误分支',
  '人工协助':'保留上下文，打开本地交接单'
};
// Constructed fixtures: demonstrate the merge key, never imply real compatibility.
export const mergeExample=[
  {model:'DEMO-RES-10K',package:'0603',quantity:'2',refs:'R1,R2'},
  {model:'DEMO-RES-10K',package:'0603',quantity:'1',refs:'R3'},
  {model:'DEMO-RES-10K',package:'0805',quantity:'1',refs:'R4'},
  {model:'DEMO-CAP-100N',package:'0603',quantity:'2',refs:'C1,C2'}
];
export const anomalyExample=[
  {model:'DEMO-RES-10K',package:'0603',quantity:'2',refs:'R1,R2'},
  {model:'DEMO-RES-10K',package:'0603',quantity:'1',refs:'R2'},
  {model:'RC0603FR-0710KL',package:'0805',quantity:'1',refs:'R3'},
  {model:'DEMO-CAP-100N',package:'0603',quantity:'',refs:'C1'}
];
export const repairedAnomaly=anomalyExample.map((row,index)=>({...row,...(index===1?{refs:'R4'}:index===2?{package:'0603'}:index===3?{quantity:'1'}:{})}));

// Presentation-only explanations. Values come from the current BOM and confirmed params.
const listLines=lines=>lines.slice(0,5).join('、')+(lines.length>5?` 等 ${lines.length} 行`:'');
const short=value=>String(value).length>72?String(value).slice(0,69)+'…':String(value);
const validQuantity=value=>Number.isSafeInteger(Number(value))&&Number(value)>0;
export function explainBom(rows,params,result,pendingProposal=false){
 const merged=result.merged;
 const group=merged.find(item=>item.lines.length>1);
 let merge='当前没有同型号、同封装的重复行，各项独立保留。';
 if(group){
  const inputs=group.lines.map(line=>rows[line-1].quantity);
  const expression=inputs.every(validQuantity)&&inputs.length<=5?inputs.map(Number).join(' + ')+` = ${group.quantity}`:`有效单板数量合计 ${group.quantity}`;
  const refs=group.refs.slice(0,6).join('、')+(group.refs.length>6?` 等 ${group.refs.length} 个位号条目`:'');
  merge=`第 ${listLines(group.lines)} 行 ${short(group.model)} / ${group.package||'封装缺失'}，${expression}；位号保留为 ${refs||'待补充'}。来源行可在下表回查。`;
 }
 const models=new Map();for(const item of merged){if(!models.has(item.model))models.set(item.model,[]);models.get(item.model).push(item);}
 const splitGroups=[...models.values()].find(items=>items.length>1&&items.every(item=>item.package));
 const split=splitGroups?`${short(splitGroups[0].model)} 的 ${splitGroups.slice(0,3).map(item=>`${item.package}（第 ${listLines(item.lines)} 行）`).join('、')}封装不同，分别保留，数量不混合。`:'';
 const invalidQuantity=rows.some(row=>!validQuantity(row.quantity));
 const quantity=invalidQuantity?`当前仅统计到 ${result.inputTotal} 个有效单板元件；仍有缺失或非法数量，整批总量待修复后确认。`:validQuantity(params.quantity)?`单板 ${result.inputTotal} 个 × 已确认 ${Number(params.quantity)} 块 = ${result.inputTotal*Number(params.quantity)} 个整批需求。`:`单板共有 ${result.inputTotal} 个有效元件。确认打样数量后，再计算整批需求。`;
 const missing=['layers','size','quantity','process','delivery'].filter(key=>!params[key]).length;
 const status=result.issues.length?`仍有 ${result.issues.length} 项异常，预览保留这些物料；修复前继续拦截导出。`:pendingProposal?'仍有待确认的参数变更，导出继续拦截；确认卡片不会自动应用。':missing?`BOM 已通过当前规则，还缺 ${missing} 项已确认参数；补齐后才能导出。`:'数量与位号保留一致，当前规则未检出异常，可以结合已确认参数导出。';
 return {count:`${rows.length} 行原始物料 → ${merged.length} 项合并预览`,merge,split,quantity,status,blocked:Boolean(result.issues.length||pendingProposal||missing)};
}
export function renderBomExplanation(root,rows,params,result,pendingProposal){
 const panel=root.querySelector('#bom-explanation');if(!panel)return;
 const info=explainBom(rows,params,result,pendingProposal);
 for(const key of ['count','merge','split','quantity','status']){
  const target=root.querySelector('#bom-explanation-'+key);target.textContent=info[key];
  if(key==='split')target.parentElement.hidden=!info[key];
 }
 panel.classList.toggle('has-blocker',info.blocked);
}
export function initDemoGuide(root,actions){
 root.querySelectorAll('[data-guide-prompt]').forEach(button=>{button.onclick=()=>actions.fillPrompt(button.dataset.guidePrompt);});
 root.querySelectorAll('[data-guide-bom]').forEach(button=>{button.onclick=()=>{if(['merge','anomalies'].includes(button.dataset.guideBom))actions.loadBom(button.dataset.guideBom);};});
}
