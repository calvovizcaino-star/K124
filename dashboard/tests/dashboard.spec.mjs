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
