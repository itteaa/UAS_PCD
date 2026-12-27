const $=id=>document.getElementById(id), clip=v=>v<0?0:v>255?255:Math.round(v);
let A,B;
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const ctx=c=>c.getContext('2d',{willReadFrequently:true});
async function load(f,w,h){const b=await createImageBitmap(f),s=Math.min(1,400/Math.max(b.width,b.height));
w=w||Math.round(b.width*s);h=h||Math.round(b.height*s);const x=ctx(cv(w,h));x.drawImage(b,0,0,w,h);return x.getImageData(0,0,w,h)}
function resize(d,w,h){const a=cv(d.width,d.height);ctx(a).putImageData(d,0,0);const x=ctx(cv(w,h));x.drawImage(a,0,0,w,h);return x.getImageData(0,0,w,h)}

// f(r,g,b,i) -> nilai abu atau [r,g,b]
function map(f,s=A){const o=new ImageData(s.width,s.height),d=s.data;for(let i=0;i<d.length;i+=4){let v=f(d[i],d[i+1],d[i+2],i);if(!Array.isArray(v))v=[v,v,v];o.data.set([clip(v[0]),clip(v[1]),clip(v[2]),255],i)}return o}
const lum=(r,g,b)=>.299*r+.587*g+.114*b;
const gray=(s=A)=>map(lum,s);
function hsv(r,g,b){const M=Math.max(r,g,b),d=M-Math.min(r,g,b);let h=0;if(d)h=M==r?((g-b)/d+6)%6:M==g?(b-r)/d+2:(r-g)/d+4;return[h/6*255,M?d/M*255:0,M]}
const ycc=(r,g,b)=>[lum(r,g,b),128-.168736*r-.331264*g+.5*b,128+.5*r-.418688*g-.081312*b];
function hist(s,ch){const h=Array(256).fill(0);for(let i=ch;i<s.data.length;i+=4)h[s.data[i]]++;return h}
function cdf(h){let t=0;const n=h.reduce((a,b)=>a+b);return h.map(v=>(t+=v)/n)}
function adaptive(n,C){const g=gray(),W=g.width,H=g.height,S=new Float64Array((W+1)*(H+1));
for(let y=0;y<H;y++){let row=0;for(let x=0;x<W;x++){row+=g.data[(y*W+x)*4];S[(y+1)*(W+1)+x+1]=S[y*(W+1)+x+1]+row}}
const r=n>>1;return map((v,_,__,i)=>{const x=i/4%W,y=i/4/W|0,x0=Math.max(0,x-r),x1=Math.min(W,x+r+1),y0=Math.max(0,y-r),y1=Math.min(H,y+r+1),P=(a,b)=>S[b*(W+1)+a];
return v>(P(x1,y1)-P(x0,y1)-P(x1,y0)+P(x0,y0))/((x1-x0)*(y1-y0))-C?255:0},g)}
// pemetaan balik, interpolasi tetangga terdekat
function geo(w,h,f){const o=new ImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let[u,v]=f(x,y);u=Math.round(u);v=Math.round(v);if(u>=0&&v>=0&&u<A.width&&v<A.height){const i=(v*A.width+u)*4;o.data.set(A.data.subarray(i,i+4),(y*w+x)*4)}}return o}
function se(type,n){const r=n>>1,p=[];for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if({Square:1,Rectangle:Math.abs(y)<r,Cross:!x||!y,Diamond:Math.abs(x)+Math.abs(y)<=r,Line:x==-y}[type])p.push([x,y]);return p}
function morph(s,p,dil){const W=s.width,H=s.height;return map((r,g,b,i)=>{const x=i/4%W,y=i/4/W|0;for(const[a,c]of p){const u=x+a,v=y+c;if(u<0||v<0||u>=W||v>=H)continue;if((s.data[(v*W+u)*4]>0)==dil)return dil?255:0}return dil?0:255},s)}

// pemampatan
function huff(freq){const q=freq.filter(v=>v).sort((a,b)=>a-b);if(q.length<2)return q[0]||0;const m=[];let i=0,j=0,bits=0;
const take=()=>j>=m.length||(i<q.length&&q[i]<=m[j])?q[i++]:m[j++];
for(let k=q.length;k>1;k--){const s=take()+take();m.push(s);bits+=s}return bits}
function rle(g){let runs=0,prev=-1,len=0;for(let i=0;i<g.data.length;i+=4){if(g.data[i]!=prev||len==255){runs++;prev=g.data[i];len=0}len++}return runs*2}
function dct(g,q){const W=g.width,H=g.height,o=new ImageData(W,H),sym={};
const T=[16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99];
const s=q<50?5000/q:200-2*q,Q=T.map(v=>Math.max(1,Math.min(255,Math.floor((v*s+50)/100))));
const C=[...Array(8)].map((_,u)=>[...Array(8)].map((_,x)=>(u?.5:Math.SQRT1_2/2)*Math.cos((2*x+1)*u*Math.PI/16)));
const zz=[...Array(64).keys()].sort((a,b)=>{const k=i=>{const r=i>>3,c=i%8,d=r+c;return d*16+(d%2?r:c)};return k(a)-k(b)});
const mul=(M,N)=>M.map(r=>N[0].map((_,j)=>r.reduce((t,v,k)=>t+v*N[k][j],0))),tr=M=>M[0].map((_,j)=>M.map(r=>r[j])),Ct=tr(C);
for(let by=0;by<H;by+=8)for(let bx=0;bx<W;bx+=8){
const blk=[...Array(8)].map((_,y)=>[...Array(8)].map((_,x)=>g.data[(Math.min(H-1,by+y)*W+Math.min(W-1,bx+x))*4]-128));
const F=mul(mul(C,blk),Ct).flat().map((v,i)=>Math.round(v/Q[i]));
let run=0;for(const i of zz){if(!F[i]){run++;continue}const k=run+':'+F[i];sym[k]=(sym[k]||0)+1;run=0}sym.EOB=(sym.EOB||0)+1;
const R=mul(mul(Ct,[...Array(8)].map((_,y)=>[...Array(8)].map((_,x)=>F[y*8+x]*Q[y*8+x]))),C);
for(let y=0;y<8&&by+y<H;y++)for(let x=0;x<8&&bx+x<W;x++){const v=clip(R[y][x]+128);o.data.set([v,v,v,255],((by+y)*W+bx+x)*4)}}
return{img:o,bytes:Math.ceil(huff(Object.values(sym))/8)}}

function show(title,img){const f=document.createElement('figure'),c=cv(img.width,img.height);ctx(c).putImageData(img,0,0);f.innerHTML='<figcaption></figcaption>';f.firstChild.textContent=title;f.append(c);$('out').append(f)}
function kosong(title,w,h){const c=cv(w,h),x=ctx(c);x.fillStyle='#e4e8eb';x.fillRect(0,0,w,h);x.fillStyle='#55636d';x.font='16px sans-serif';x.textAlign='center';x.fillText('Belum ada data',w/2,h/2);show(title,x.getImageData(0,0,w,h))}
function kerangka(dua){if(A)show('Citra A',A);else kosong('Citra A',320,240);if(dua){if(B)show('Citra B',B);else kosong('Citra B',320,240)}
kosong('Hasil',320,240);for(const j of['asal','hasil']){kosong('Histogram grayscale '+j,512,200);kosong('Histogram RGB '+j,512,200)}}
function plot(title,series,norm){const c=cv(512,200),x=ctx(c),m=Math.max(...series.flatMap(s=>s[0]));
x.fillStyle='#fff';x.fillRect(0,0,512,200);series.forEach(([h,col])=>{x.fillStyle=col;h.forEach((v,i)=>x.fillRect(i*2,180-v/m*165,2,v/m*165))});
x.fillStyle='#000';x.fillText('0',0,195);x.fillText('128',250,195);x.fillText('255',492,195);
x.fillText('puncak: '+(norm?(m/norm).toFixed(4):m),4,11);show(title,x.getImageData(0,0,512,200))}
function hists(label,s){plot('Histogram grayscale '+label,[[hist(gray(s),0),'#333']]);
plot('Histogram RGB '+label,[[hist(s,0),'#e0303080'],[hist(s,1),'#20a04080'],[hist(s,2),'#3060e080']])}

// nama: [parameter[label,min,max,awal,step], fungsi, keterangan]
const T=['Ambang',0,255,128],K=['Kanal: 0 gabungan, 1-3 tunggal',0,3,0];
const chan=(f,k)=>map((r,g,b)=>{const v=f(r,g,b);return k?v[k-1]:v});
const two=f=>map((r,g,b,i)=>[r,g,b].map((v,c)=>f(v,B.data[i+c])));
const OPS={
'Grayscale':[[],()=>gray(),'Y = 0,299R + 0,587G + 0,114B'],
'Biner (global threshold)':[[T],t=>map((r,g,b)=>lum(r,g,b)>t?255:0),'g = 255 jika Y > T, selain itu 0'],
'HSV':[[K],k=>chan(hsv,k),'Kanal H, S, V diskalakan ke 0-255 dan ditampilkan sebagai R, G, B (warna semu).'],
'YCbCr':[[K],k=>chan(ycc,k),'Standar BT.601 rentang penuh (seperti JPEG). Gabungan = Y, Cb, Cr sebagai R, G, B.'],
'Penjumlahan':[[],()=>two((a,b)=>a+b),'min(A + B, 255)'],
'Pengurangan':[[],()=>two((a,b)=>a-b),'max(A - B, 0)'],
'Perkalian':[[],()=>two((a,b)=>a*b/255),'A × B / 255'],
'Pembagian':[[],()=>two((a,b)=>a*255/(b+1)),'A × 255 / (B + 1), +1 mencegah bagi nol'],
'AND':[[],()=>two((a,b)=>a&b),'Operasi bit A AND B'],
'OR':[[],()=>two((a,b)=>a|b),'Operasi bit A OR B'],
'XOR':[[],()=>two((a,b)=>a^b),'Operasi bit A XOR B'],
'NOT':[[],()=>map((r,g,b)=>[255-r,255-g,255-b]),'NOT 8-bit pada citra A (hasilnya sama dengan negatif).'],
'Brightness':[[['Nilai',-255,255,50]],n=>map((r,g,b)=>[r+n,g+n,b+n]),'g = f + nilai'],
'Contrast':[[['Faktor',0,3,1.5,.1]],k=>map((r,g,b)=>[r,g,b].map(v=>k*(v-128)+128)),'g = k(f - 128) + 128'],
'Image Negative':[[],()=>map((r,g,b)=>[255-r,255-g,255-b]),'g = 255 - f'],
'Adaptive Thresholding':[[['Ukuran jendela',3,51,15,2],['Konstanta C',-20,40,8]],adaptive,'T(x,y) = rata-rata jendela - C'],
'Analisis Histogram':[[],()=>gray(),'Histogram normalisasi: p(k) = n(k) / jumlah piksel; total p(k) = 1.'],
'Histogram Stretching':[[],()=>{const h=hist(gray(),0),lo=h.findIndex(v=>v),hi=255-[...h].reverse().findIndex(v=>v);return map(v=>hi>lo?(v-lo)*255/(hi-lo):v,gray())},'g = (f - min) × 255 / (max - min)'],
'Histogram Matching':[[],()=>{const s=cdf(hist(gray(),0)),r=cdf(hist(gray(B),0)),lut=s.map(p=>{const z=r.findIndex(q=>q>=p-1e-9);return z<0?255:z});return map(v=>lut[v],gray())},'Citra A dipetakan agar CDF-nya mendekati CDF citra B (referensi).'],
'Translasi':[[['Geser x',-200,200,50],['Geser y',-200,200,30]],(a,b)=>geo(A.width,A.height,(x,y)=>[x-a,y-b]),"x' = x + tx, y' = y + ty"],
'Rotasi':[[['Sudut (derajat)',-180,180,30]],d=>{const t=d*Math.PI/180,c=Math.cos(t),s=Math.sin(t),cx=(A.width-1)/2,cy=(A.height-1)/2;return geo(A.width,A.height,(x,y)=>[c*(x-cx)+s*(y-cy)+cx,-s*(x-cx)+c*(y-cy)+cy])},'Rotasi terhadap pusat citra (positif = searah jarum jam).'],
'Scaling':[[['Skala',.25,3,1.5,.25]],k=>geo(Math.round(A.width*k),Math.round(A.height*k),(x,y)=>[Math.floor(x/k),Math.floor(y/k)]),"x' = kx, y' = ky (tetangga terdekat). Lihat ukuran piksel hasil."],
'Flipping':[[['0 horizontal, 1 vertikal, 2 keduanya',0,2,0]],m=>geo(A.width,A.height,(x,y)=>[m!=1?A.width-1-x:x,m?A.height-1-y:y]),'Pencerminan koordinat.'],
'Morfologi (bandingkan)':[[T,['Ukuran SE',3,7,3,2]],null,''],
'Pemampatan (bandingkan)':[[['Kualitas JPEG/DCT',1,100,50]],null,'']};

function run(){const name=$('op').value,[,f,note]=OPS[name],v=[...$('params').querySelectorAll('input')].map(e=>+e.value);
$('out').innerHTML='';const duaCitra=/Penjumlahan|Pengurangan|Perkalian|Pembagian|AND|^OR|XOR|Matching/.test(name);
if(!A||(duaCitra&&!B)){$('info').textContent=!A?'Unggah Citra A untuk mulai.':'Operasi ini butuh dua gambar. Unggah Citra B.';kerangka(duaCitra);return}
show('Citra A ('+A.width+'×'+A.height+')',A);
if(duaCitra)show('Citra B',B);
let info=note;
if(name.startsWith('Morfologi')){const type=$('se').value,p=se(type,v[1]),bin=map((r,g,b)=>lum(r,g,b)>v[0]?255:0);
const er=morph(bin,p,false),di=morph(bin,p,true),list=[['Biner asal',bin],['Erosi',er],['Dilasi',di],['Opening',morph(er,p,true)],['Closing',morph(di,p,false)]];
info='SE '+type+' '+v[1]+'×'+v[1]+', '+p.length+' piksel aktif. Persentase piksel putih (objek):';
for(const[n,img]of list){show(n,img);info+='\n'+n+': '+(hist(img,0)[255]/img.width/img.height*100).toFixed(2)+'%'}}
else if(name.startsWith('Pemampatan')){const g=gray(),n=g.width*g.height,d=dct(g,v[0]);
let se2=0;for(let i=0;i<g.data.length;i+=4)se2+=(g.data[i]-d.img.data[i])**2;
const psnr=se2?(10*Math.log10(65025*n/se2)).toFixed(2)+' dB':'tak hingga';
const row=(m,b,q)=>'\n'+m+': '+b+' byte, rasio '+(n/b).toFixed(2)+':1, PSNR '+q;
info='Citra grayscale mentah: '+n+' byte. Ukuran adalah estimasi data tanpa header dan tabel kode.'+row('RLE (lossless)',rle(g),'tak hingga')+row('Huffman (lossless)',Math.ceil(huff(hist(g,0))/8),'tak hingga')+row('DCT + kuantisasi (lossy)',d.bytes,psnr);
show('Grayscale asli',g);show('Rekonstruksi DCT',d.img)}
else{const out=f(...v);show('Hasil: '+name+' ('+out.width+'×'+out.height+')',out);
if(/Histogram/.test(name)){if(/Matching/.test(name))hists('referensi B',B);hists('asal',A);hists('hasil',out);
const h=hist(gray(),0),n=A.width*A.height;plot('Histogram normalisasi asal',[[h.map(c=>c/n),'#0b6e75']],1)}
else{hists('asal',A);hists('hasil',out)}}
$('info').textContent=info}
function controls(){const name=$('op').value,box=$('params');box.innerHTML='';box.hidden=!OPS[name][0].length;
for(const[l,a,b,val,step=1]of OPS[name][0]){const e=document.createElement('label');e.innerHTML=`<span>${l}: <output>${val}</output></span><input type="range" min="${a}" max="${b}" step="${step}" value="${val}">`;
e.lastChild.oninput=()=>e.querySelector('output').textContent=e.lastChild.value;e.lastChild.onchange=run;box.append(e)}
if(name.startsWith('Morfologi')){const e=document.createElement('label');e.innerHTML='Jenis SE<select id="se"><option>Square<option>Rectangle<option>Cross<option>Diamond<option>Line</select>';e.lastChild.onchange=run;box.append(e)}run()}
$('op').innerHTML=Object.keys(OPS).map(k=>'<option>'+k).join('');$('op').onchange=controls;
let fileB;
async function pilih(input,utama){const file=input.files[0];if(!file)return;
try{if(utama)A=await load(file);else fileB=file;if(A&&fileB)B=await load(fileB,A.width,A.height);run()}
catch{$('info').textContent='File tidak bisa dibaca. Pilih gambar JPG atau PNG.'}}
$('fa').onchange=e=>pilih(e.target,true);
$('fb').onchange=e=>pilih(e.target,false);
controls();