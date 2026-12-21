import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');

const fixtures={
 principal:{
  k124_historial_sondas_v2:{'2025-12-03':{e:180},'2026-12-01':{e:100},'2026-12-03':{e:200},'2026-12-20':{e:400}},
  k124_margen_diario_v1:{'2026-12-03':25,'2026-12-20':30},
  k124_ventas_tienda_v1:{'2026-12':{filas:[{dia:3,tienda:30,efectivo:10,tarjeta:20},{dia:20,tienda:50,efectivo:10,tarjeta:40}]}},
  k124_sondas_actuales_v1:Array.from({length:6},()=>({actual:5000,fecha:'2026-12-20'})),
  k124_pedido_pendiente_v1:{fecha:'2026-12-23',litros:[3000,4000,0,5000,0,0]}
 },
 control_tienda:{2026:[null,null,null,null,null,null,null,null,null,null,null,500]},
 historico_ventas:{2026:{DICIEMBRE:1000},_manualThrough:{2026:{DICIEMBRE:'2026-12-01'}}},
 logista:{logista_docs:[{id:1,due:'2026-12-25',supplier:'LOGISTA',total:100.25,paid:false},{id:2,due:'2026-12-25',supplier:'STEF',total:50,paid:false},{id:3,due:'2027-01-29',supplier:'STEF',total:80,paid:false},{id:4,due:'2026-12-25',supplier:'LOGISTA',total:900,paid:true}]}
};
async function openDashboard(page){
 const requests=[];
 await page.clock.setFixedTime(new Date('2026-12-21T11:00:00+01:00'));
 await page.route('**/*',async route=>{
  const req=route.request();requests.push(req.method());const url=req.url();
  if(url==='http://k124.test/dashboard/')return route.fulfill({contentType:'text/html',body:html});
  if(url.includes('esm.sh/@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:`const fixtures=${JSON.stringify(fixtures)};const row=id=>({id,datos:fixtures[id],updated_at:'2026-12-20T22:09:23Z'});export function createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'test'}}},error:null}),onAuthStateChange(){}},from:()=>({select:()=>({in:async(_,ids)=>({data:ids.map(row),error:null}),eq:(_,id)=>({single:async()=>({data:row(id),error:null})})})})}}`});
  return route.fulfill({contentType:'text/html',body:''});
 });
 await page.goto('http://k124.test/dashboard/');
 await expect(page.locator('#k124AccessGate')).toBeHidden();
 await expect(page.locator('#khStatus')).toContainText('Conectado');
 return requests;
}
test('resumen: histórico manual, suma posterior y tienda independiente', async ({page})=>{
 const requests=await openDashboard(page);
 await page.locator('#k124Sidebar [data-pane="fuel"]').click();
 await page.locator('#year').selectOption('2026');
 await expect(page.locator('#liters')).toHaveText(/1[.\s]?600 L/);
 await expect(page.locator('#store')).toHaveText(/500/);
 await expect(page.locator('#margin')).toHaveText(/55/);
 expect(requests.every(m=>m==='GET')).toBeTruthy();
});
test('inicio: periodos, pendientes por proveedor y navegación conservada',async({page})=>{
 const requests=await openDashboard(page);
 await expect(page.locator('#pane-home')).toBeVisible();
 await expect(page.locator('#khFuelDay')).toHaveText('400 L');
 await expect(page.locator('#khFuelMonth')).toHaveText(/1[.\s]?600 L/);
 await expect(page.locator('#khStoreMonth')).toHaveText(/500/);
 await expect(page.locator('#khPayNext')).toHaveText(/150,25/);
 await expect(page.locator('#khPaymentsLabel')).toContainText('3 pedidos pendientes');
 await expect(page.locator('#khPayments')).toContainText(/LOGISTA 100,25/);
 await expect(page.locator('#khPayments')).toContainText(/STEF 50,00/);
 await expect(page.locator('#khChartBody .kh-bar-group')).toHaveCount(15);
 await expect(page.locator('#khChartTotal')).toHaveText('400 L');
 await page.locator('[data-kh-range="7"]').click();
 await expect(page.locator('#khChartBody .kh-bar-group')).toHaveCount(7);
 await page.locator('[data-kh-range="month"]').click();
 await expect(page.locator('#khChartBody .kh-bar-group')).toHaveCount(20);
 await expect(page.locator('#khChartTotal')).toHaveText('700 L');
 await expect(page.locator('#khCompare')).toContainText('1 de 3 días comparables');
 await page.locator('[data-kh-chart="store"]').click();
 await expect(page.locator('#khChartTotal')).toHaveText(/80/);
 await expect(page.locator('#khCompare')).toContainText('Sin datos diarios de 2025');
 await page.locator('[data-kh-chart="margin"]').click();
 await expect(page.locator('#khChartTotal')).toHaveText(/55/);
 await page.locator('#k124Sidebar [data-pane="logista"]').click();
 await expect(page.locator('#pane-logista')).toBeVisible();
 await page.locator('#k124Sidebar [data-pane="home"]').click();
 await expect(page.locator('#pane-home')).toBeVisible();
 expect(requests.every(m=>m==='GET')).toBeTruthy();
});
test('inicio en iPhone: menú plegable, periodos y sin desbordamiento de página',async({page})=>{
 await page.setViewportSize({width:390,height:844});await openDashboard(page);
 await expect(page.locator('#pane-home')).toBeVisible();
 await page.locator('[data-kh-range="month"]').click();
 await expect(page.locator('#khChartBody .kh-bar-group')).toHaveCount(20);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);expect(overflow).toBeFalsy();
 await page.locator('#k124MenuToggle').click();
 await expect(page.locator('body')).toHaveClass(/menu-open/);
 await page.locator('#k124Sidebar [data-pane="parts"]').click();
 await expect(page.locator('#pane-parts')).toBeVisible();
 await expect(page.locator('body')).not.toHaveClass(/menu-open/);
});

const actualDaily=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const actualControl=readFileSync(new URL('../../control-tienda/index.html',import.meta.url),'utf8');
const actualLogista=readFileSync(new URL('../../logista/index.html',import.meta.url),'utf8');
const staticHTML=s=>s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const admin='9eb23d4b-3514-4685-9e32-5ecfe9de9b41';
async function openUnified(page,{user=admin,failSave=false}={}){
 const safeFixtures={...fixtures,principal:{
  k124_historial_sondas_v2:JSON.stringify({'2026-12-20':{fecha:'20/12/2026',e:200,e10:20,g95:100,g98:20,total:340}}),
  k124_margen_diario_v1:JSON.stringify({'2026-12-20':30})
 }};
 const actualDashboard=html.replace(/https:\/\/calvovizcaino-star\.github\.io\/Historico-Ventas-K124\//g,'http://k124.test/Historico-Ventas-K124/');
 await page.route('**/*',async route=>{
  const url=route.request().url();
  if(url==='http://k124.test/dashboard/')return route.fulfill({contentType:'text/html',body:actualDashboard});
  if(url.startsWith('http://k124.test/index.html?'))return route.fulfill({contentType:'text/html',body:actualDaily});
  if(url.startsWith('http://k124.test/control-tienda/'))return route.fulfill({contentType:'text/html',body:staticHTML(actualControl)});
  if(url.startsWith('http://k124.test/logista/'))return route.fulfill({contentType:'text/html',body:staticHTML(actualLogista)});
  if(url.startsWith('http://k124.test/Historico-Ventas-K124/'))return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><style>body{background:white;color:black}.card{background:white}header{display:block}</style></head><body><header><div class="top"><div class="brand">K124</div><button class="menu-btn">Menú</button></div><div style="margin-top:12px"><button id="syncFuel">Nube</button></div><div class="heading">Histórico</div></header><main class="wrap"><div class="card">Ventas</div></main></body></html>'});
  if(url.includes('esm.sh/@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:`
  const initial=${JSON.stringify(safeFixtures)};
  const user=${JSON.stringify(user)},failSave=${failSave};
  top.__mockCloud??=Object.fromEntries(Object.entries(initial).map(([id,datos])=>[id,{id,datos,updated_at:'2026-12-20T22:09:23Z'}]));
  top.__mockWrites??=[];
  const row=id=>top.__mockCloud[id];
  export function createClient(){return {
    auth:{getSession:async()=>({data:{session:{user:{id:user}}},error:null}),onAuthStateChange(){},signOut:async()=>({})},
    from:()=>({select:()=>({in:async(_,ids)=>({data:ids.map(row),error:null}),eq:(_,id)=>({
       single:async()=>({data:row(id),error:null}),maybeSingle:async()=>({data:row(id),error:null})
    })}),upsert:async(payload)=>{if(failSave)return {error:{message:'Offline'}};top.__mockWrites.push(payload);top.__mockCloud[payload.id]=payload;return {error:null};}})
  }}`});
  return route.fulfill({contentType:'text/html',body:''});
 });
 await page.goto('http://k124.test/dashboard/');
 await expect(page.locator('#k124AccessGate')).toBeHidden();
}
const txtPart={name:'parte_21-12-2026.txt',mimeType:'text/plain',buffer:Buffer.from('Fecha parte lunes 21 diciembre 2026\nPro Stock Compras Venta\nE+ 8000 0 100 0 0\nE+10 8000 0 20 0 0\nG95 8000 0 30 0 0\nG98 8000 0 10 0 0\nSuma Total 160 L.\n')};
async function choosePart(page,file){
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#k124AddPart').click()]);
 await chooser.setFiles(file);
}
test('Tema de tablet unificado en las ocho pestañas y marco histórico accesible',async({page})=>{
 await page.setViewportSize({width:390,height:844});await openUnified(page);
 for(const [name,frame] of [['parts',null],['fuel',null],['store',null],['daily','dailyFrame'],['control','controlFrame'],['logista','logistaFrame'],['fuelhistory','fuelHistoryFrame']]){
  await page.locator('#k124MenuToggle').click();
  await page.locator('#k124Sidebar [data-pane="'+name+'"]').click();
  await expect(page.locator('#pane-'+name)).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/k124-home-active/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
  if(frame){const f=page.frameLocator('#'+frame);await expect(f.locator('html')).toHaveAttribute('data-k124-theme',name);await expect(f.locator('body')).toHaveCSS('color','rgb(242, 247, 252)');if(name==='fuelhistory')await expect(f.locator('#syncFuel')).toBeVisible();}
  else await expect(page.locator('#pane-'+name+' .card').first()).not.toHaveCSS('background-color','rgb(255, 255, 255)');
 }
});
test('Añadir parte: lee un TXT con el lector original, guarda una vez y actualiza Inicio',async({page})=>{
 await openUnified(page);
 await choosePart(page,txtPart);
 await expect(page.locator('#pane-daily')).toBeVisible();
 await expect(page.locator('#k124ImportStatus')).toContainText('21/12/2026 leído y guardado en la nube',{timeout:35000});
 const writes=await page.evaluate(()=>window.__mockWrites);
 expect(writes).toHaveLength(1);
 const result=JSON.parse(writes[0].datos.k124_historial_sondas_v2);
 expect(result['2026-12-21'].total).toBe(160);
 expect(result['2026-12-20'].total).toBe(340);
 await page.locator('#k124Sidebar [data-pane="home"]').click();
 await expect(page.locator('#khFuelDay')).toHaveText('160 L');
});
test('Añadir parte: rechaza el TXT que no contiene ventas y no escribe en nube',async({page})=>{
 await openUnified(page);
 await choosePart(page,{name:'parte_21-12-2026.txt',mimeType:'text/plain',buffer:Buffer.from('Texto no válido')});
 await expect(page.locator('#k124ImportStatus')).toContainText('No encuentro el bloque de ventas',{timeout:35000});
 expect(await page.evaluate(()=>window.__mockWrites.length)).toBe(0);
});
test('Añadir parte: mantiene modo consulta sin permisos de administrador',async({page})=>{
 await openUnified(page,{user:'test-lector'});
 await choosePart(page,txtPart);
 await expect(page.locator('#k124ImportStatus')).toContainText('requiere acceso de administrador',{timeout:35000});
 expect(await page.evaluate(()=>window.__mockWrites.length)).toBe(0);
});
test('Añadir parte: no afirma guardado si falla la nube',async({page})=>{
 await openUnified(page,{failSave:true});
 await choosePart(page,txtPart);
 await expect(page.locator('#k124ImportStatus')).toContainText('no se ha podido confirmar el guardado en la nube',{timeout:35000});
 expect(await page.evaluate(()=>window.__mockWrites.length)).toBe(0);
});
