import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('resumen: histórico manual, suma posterior y tienda independiente', async ({page})=>{
 const requests=[];
 await page.route('**/*',async route=>{
  const req=route.request(); requests.push(req.method());
  const url=req.url();
  if(url==='http://k124.test/dashboard/') return route.fulfill({contentType:'text/html',body:html});
  if(url.includes('esm.sh/@supabase/supabase-js')) return route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:`const fixtures={principal:{k124_historial_sondas_v2:{'2026-12-01':{e:100},'2026-12-03':{e:200}},k124_margen_diario_v1:{'2026-12-03':25},k124_ventas_tienda_v1:{'2026-12':{filas:[{dia:3,efectivo:10,tarjeta:20}]}}},control_tienda:{2026:[null,null,null,null,null,null,null,null,null,null,null,500]},historico_ventas:{2026:{DICIEMBRE:1000},_manualThrough:{2026:{DICIEMBRE:'2026-12-01'}}}};export function createClient(){return {from:()=>({select:()=>({eq:(_,id)=>({maybeSingle:async()=>({data:{datos:fixtures[id]},error:null})})})})}}`});
  return route.fulfill({contentType:'text/html',body:''});
 });
 await page.goto('http://k124.test/dashboard/');
 if(await page.locator('#k124MenuToggle').isVisible()) await page.locator('#k124MenuToggle').click();
 await page.locator('#k124Sidebar [data-pane="fuel"]').click();
 await page.locator('#year').selectOption('2026');
 await expect(page.locator('#liters')).toHaveText(/1[.\s]?200 L/);
 await expect(page.locator('#store')).toHaveText(/500/);
 await expect(page.locator('#margin')).toHaveText(/25/);
 expect(requests.every(m=>m==='GET')).toBeTruthy();
});
