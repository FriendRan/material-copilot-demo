import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeBom} from '../public/core.js';
import {mergeExample,anomalyExample,explainBom} from '../public/showcase.js';
import {mount,baseParams,flush,waitFor} from './ui-harness.mjs';

test('合并说明：真实来源、相加与不同封装，按已确认板数计算且不改原数据',()=>{
 const before=JSON.stringify(mergeExample),params={...baseParams,quantity:'20'};
 const explanation=explainBom(mergeExample,params,mergeBom(mergeExample));
 assert.equal(explanation.count,'4 行原始物料 → 3 项合并预览');
 assert.match(explanation.merge,/第 1、2 行/);assert.match(explanation.merge,/2 \+ 1 = 3/);assert.match(explanation.merge,/R1、R2、R3/);
 assert.match(explanation.split,/0603（第 1、2 行）/);assert.match(explanation.split,/0805（第 3 行）/);
 assert.match(explanation.quantity,/6 个 × 已确认 20 块 = 120/);assert.equal(explanation.blocked,false);
 assert.equal(JSON.stringify(mergeExample),before);
});
test('合并说明：缺失数量不冒充总量，重复位号保留；待确认参数仍拦截',()=>{
 const invalid=explainBom(anomalyExample,baseParams,mergeBom(anomalyExample));
 assert.match(invalid.merge,/R1、R2、R2/);assert.match(invalid.quantity,/总量待修复后确认/);assert.ok(invalid.blocked);
 const pending=explainBom(mergeExample,baseParams,mergeBom(mergeExample),true);
 assert.match(pending.quantity,/已确认 10 块 = 60/);assert.match(pending.status,/待确认/);assert.ok(pending.blocked);
});
test('引导示例：填草稿不调用模型，已有草稿须确认替换，取消保留原值',async()=>{
 const page=await mount({seed:{mode:'deepseek',params:baseParams,composer:'我的未发送草稿'},confirmations:'manual'});
 try{
  page.$('.nav[data-view="about"]').click();page.$('[data-guide-prompt]').click();
  assert.equal(page.$('#confirmation-dialog').open,true);assert.equal(page.$('#chat-input').value,'我的未发送草稿');
  page.$('#cancel-confirmation').click();assert.equal(page.$('#chat-input').value,'我的未发送草稿');
  page.$('[data-guide-prompt]').click();page.$('#accept-confirmation').click();await flush();
  assert.equal(page.$('#chat-input').value,'沉金和喷锡有什么区别？');assert.equal(page.requests.length,0);
  assert.deepEqual(page.state().params,baseParams);assert.equal(page.state().mode,'deepseek');assert.equal(page.win.document.body.dataset.view,'workspace');
 }finally{await page.close();}
});
test('引导示例：待确认建议不会被覆盖或自动应用',async()=>{
 const page=await mount({seed:{mode:'deepseek',params:baseParams},reply:()=>({reply:'请确认数量。',intent:'collect',updates:{quantity:'20'},clear_fields:[],handoff:'none',model:'test-model'})});
 try{
  page.submit('改成20块');await waitFor(()=>page.$('#confirm-params'));
  page.$('.nav[data-view="about"]').click();page.$('[data-guide-prompt]').click();await flush();
  assert.equal(page.requests.length,1);assert.ok(page.$('#confirm-params'));assert.equal(page.state().params.quantity,'10');
  assert.equal(page.win.document.body.dataset.view,'workspace');assert.equal(page.$('#chat-input').value,'');
 }finally{await page.close();}
});
test('引导 BOM：取消不替换，确认后说明与编辑实时一致，参数和模式保留',async()=>{
 const page=await mount({seed:{mode:'deepseek',params:baseParams},confirmations:'manual'});
 try{
  page.$('.nav[data-view="about"]').click();page.$('[data-guide-bom="merge"]').click();await flush();
  assert.equal(page.$('#confirmation-dialog').open,true);page.$('#cancel-confirmation').click();assert.equal(page.state().rows.length,7);
  page.$('[data-guide-bom="merge"]').click();await flush();page.$('#accept-confirmation').click();await flush();
  assert.equal(page.state().rows.length,4);assert.equal(page.win.document.body.dataset.view,'bom-view');
  assert.match(page.$('#bom-explanation-count').textContent,/4 行原始物料 → 3 项/);
  assert.match(page.$('#bom-explanation-split').textContent,/0805/);
  page.edit(3,'package','0603');await flush();
  assert.match(page.$('#bom-explanation-count').textContent,/4 行原始物料 → 2 项/);
  assert.match(page.$('#bom-explanation-merge').textContent,/第 1、2、3 行/);
  assert.equal(page.$('#bom-explanation-split').parentElement.hidden,true);
  assert.deepEqual(page.state().params,baseParams);assert.equal(page.state().mode,'deepseek');assert.equal(page.requests.length,0);
 }finally{await page.close();}
});
test('说明文本：物料名称只显示为文字，不创建输入中的 HTML',async()=>{
 const value='<img src=x onerror=alert(1)>';
 const page=await mount({seed:{rows:[{model:value,package:'0603',quantity:'1',refs:'R1'},{model:value,package:'0603',quantity:'1',refs:'R2'}]}});
 try{assert.equal(page.$('#bom-explanation').querySelector('img'),null);assert.ok(page.$('#bom-explanation-merge').textContent.includes('<IMG'));}finally{await page.close();}
});
