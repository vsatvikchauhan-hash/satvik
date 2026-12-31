import { timingSafeEqual } from 'node:crypto'
import { listOrders } from '../server/orders.ts'

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kalaakruti orders</title>
<style>
:root{color-scheme:light;font-family:Arial,sans-serif;background:#f3ebdd;color:#242323}body{max-width:1000px;margin:40px auto;padding:0 20px}h1{color:#581d2b}form,section{background:#fffaf2;border:1px solid #d8c7aa;border-radius:12px;padding:20px;margin:18px 0}input,button{font:inherit;padding:12px;border-radius:7px;border:1px solid #a98d65}button{background:#581d2b;color:white;cursor:pointer;margin-left:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;line-height:1.5}small{color:#64594c}
</style></head><body><h1>Kalaakruti · Orders</h1><p>Private order dashboard. Customer details are visible only after authentication.</p>
<form id="login"><label for="token">Dashboard access token</label><br><input id="token" type="password" autocomplete="current-password" required style="width:min(560px,95%)"><button>View orders</button><p id="error" role="alert"></p></form>
<section id="results" hidden><button id="refresh">Refresh</button><button id="test">Test storage</button><button id="logout">Lock dashboard</button><p id="count"></p><pre id="orders"></pre></section>
<script>
let token='';
const form=document.querySelector('#login'), error=document.querySelector('#error'), results=document.querySelector('#results');
async function load(){error.textContent='';const r=await fetch('/api/orders',{headers:{Authorization:'Bearer '+token}});if(!r.ok){error.textContent=r.status===401?'Access token is incorrect.':'Could not load orders. Try again.';results.hidden=true;return}const data=await r.json();document.querySelector('#count').textContent=data.orders.length+' saved order(s)';document.querySelector('#orders').textContent=JSON.stringify(data.orders,null,2);results.hidden=false}
form.addEventListener('submit',async e=>{e.preventDefault();token=document.querySelector('#token').value;await load()});
document.querySelector('#refresh').addEventListener('click',load);
document.querySelector('#test').addEventListener('click',async()=>{const r=await fetch('/api/order-storage-diagnostic',{method:'POST',headers:{Authorization:'Bearer '+token}});const data=await r.json();document.querySelector('#count').textContent=data.message||data.error||'Storage test finished';});
document.querySelector('#logout').addEventListener('click',()=>{token='';document.querySelector('#token').value='';document.querySelector('#orders').textContent='';results.hidden=true});
</script></body></html>`

function authorized(request: Request): boolean {
  const expected = process.env.ADMIN_ORDERS_TOKEN ?? ''
  const supplied = request.headers.get('authorization') ?? ''
  const actual = supplied.startsWith('Bearer ') ? supplied.slice(7) : ''
  if (!expected || !actual) return false
  const a = Buffer.from(actual)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function GET(request: Request): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 })
  if (!request.headers.has('authorization')) {
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
  }
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  try {
    const orders = await listOrders()
    return Response.json({ orders }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('orders: dashboard read failed (' + (error as Error).name + ')')
    return Response.json({ error: 'Could not read orders.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
