(function(){
const rpcUrl='https://bsc-testnet.bnbchain.org';
let serial=0;
async function rpc(method,params=[]){
 const r=await fetch(rpcUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++serial,method,params}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('RPC HTTP '+r.status); const j=await r.json(); if(j.error||j.result==null)throw Error(j.error?.message||'Missing RPC result');return j.result;
}
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
const req=(v,m)=>{if(!v)throw Error(m)};
async function verify(e,onStep=()=>{}){
 req(await rpc('eth_chainId')==='0x61','Wrong chain');onStep('BSC testnet · chain 97');
 const code=await rpc('eth_getCode',[e.contract,'latest']);req(code.length>2,'No contract');
 const call=async data=>rpc('eth_call',[{to:e.contract,data},'latest']);
 req(eq('0x'+(await call('0x570ca735')).slice(-40),e.operator),'Operator mismatch');
 req(eq('0x'+(await call('0x6712fcc8')).slice(-40),e.reader),'Reader mismatch');
 req(BigInt(await call('0x158ef93e'))===1n,'Policy not initialized');onStep('Contract and roles verified');
 for(const [kind,x] of [['deploy',e.deployment],['policy',e.policy],...e.receipts.map(x=>['receipt',x])]){
 const t=await rpc('eth_getTransactionByHash',[x.hash]),r=await rpc('eth_getTransactionReceipt',[x.hash]);
 req(eq(t.hash,x.hash)&&eq(r.transactionHash,x.hash)&&r.status==='0x1'&&Number(BigInt(r.blockNumber))===x.block&&eq(t.from,e.operator)&&BigInt(t.value)===0n,'Transaction mismatch: '+kind);
 if(kind==='deploy')req(t.to==null&&eq(r.contractAddress,e.contract),'Deployment address mismatch');
 else {req(eq(t.to,e.contract),'Wrong target');req(t.input.startsWith(kind==='policy'?'0xb15c743a':'0x5c038b99'),'Wrong method');}
 if(kind==='receipt'){
 req(eq('0x'+t.input.slice(10,74),x.id),'Wrong request ID');
 const raw=await call('0x198a27aa'+x.id.slice(2));req(raw.length===130&&BigInt('0x'+raw.slice(2,66))===1n&&eq('0x'+raw.slice(66),x.handle),'Wrong encrypted receipt');
 }
 onStep(kind==='receipt'?'Receipt '+x.id.slice(0,10)+' matched':kind+' confirmed',x.hash);
 }
 const allowed=async (handle,account)=>BigInt(await rpc('eth_call',[{to:e.acl,data:'0x82027b6d'+handle.slice(2)+account.slice(2).padStart(64,'0')},'latest']))===1n;
 req((await rpc('eth_getCode',[e.acl,'latest'])).length>2,'Missing ACL');
 for(const x of e.receipts){req(await allowed(x.handle,e.reader),'Reader ACL mismatch');req(!(await allowed(x.handle,e.third)),'Third party ACL mismatch');}
 const budget=await call('0x60335c4a');req(budget.length===66&&!(await allowed(budget,e.reader)),'Reader budget ACL mismatch');onStep('11 access permissions verified live: reader decisions allowed, budget and unrelated access denied');
 return {verified:true,transactions:7,receipts:5,aclChecks:11,checkedAt:new Date().toISOString()};
}
globalThis.verifyCaillou=verify;
})();
