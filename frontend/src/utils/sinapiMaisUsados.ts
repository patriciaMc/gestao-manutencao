export interface CodigoFrequente { codigo:string; descricao:string; usos:number; manual:boolean; ultimoUso:string }
export function chaveMaisUsados(prestador:string,contrato:string) { return `sgp-sinapi-mais-usados-v1:${encodeURIComponent(prestador)}:${encodeURIComponent(contrato)}`; }
export function lerMaisUsados(chave:string):CodigoFrequente[] {
 try { const d=JSON.parse(localStorage.getItem(chave)||'[]');return Array.isArray(d)?d.filter(x=>typeof x.codigo==='string'&&typeof x.descricao==='string'&&Number.isFinite(x.usos)).slice(0,100):[]; }catch{return [];}
}
export function salvarMaisUsados(chave:string,item:{codigo:string;descricao:string},usar:boolean) {
 const lista=lerMaisUsados(chave),anterior=lista.find(x=>x.codigo===item.codigo);
 const novo={codigo:item.codigo,descricao:item.descricao,usos:(anterior?.usos||0)+(usar?1:0),manual:anterior?.manual||!usar,ultimoUso:new Date().toISOString()};
 const todos=[novo,...lista.filter(x=>x.codigo!==item.codigo)].sort((a,b)=>b.usos-a.usos||b.ultimoUso.localeCompare(a.ultimoUso)).slice(0,100);
 localStorage.setItem(chave,JSON.stringify(todos));return todos;
}
export function removerMaisUsados(chave:string,codigo:string){const todos=lerMaisUsados(chave).filter(x=>x.codigo!==codigo);localStorage.setItem(chave,JSON.stringify(todos));return todos;}
