import { kit } from './kit.mjs';
import { rainbowMetal } from './endless.mjs';
import {surfaces} from './surfaces.mjs';
// 原创点阵图，坐标以格为单位。所有图标离线生成，不用字体或素材包。
import {deflateSync} from 'node:zlib';
import fs from 'node:fs';
const U=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b};
function chunk(k,d){let c=-1;const a=Buffer.concat([Buffer.from(k),d]);for(const x of a){c^=x;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1}return Buffer.concat([U(d.length),a,U(~c)])}
function png(s){const {w,h,a}=s,d=Buffer.alloc(h*(4*w+1));a.forEach((c,i)=>{if(c)d.writeUInt32BE((parseInt(c,16)*256+255)>>>0,1+4*i+Math.floor(i/w))});return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",Buffer.concat([U(w),U(h),Buffer.from([8,6,0,0,0])])),chunk('IDAT',deflateSync(d,{level:9})),chunk('IEND',Buffer.alloc(0))])}
const data={},Q='13152d',K='321c32',cream='fff5c3',white='f5ffff',gold=['632e28','a65323','dc8026','ffb731','ffe369','fffaca'],blue=['232061','26378f','1e63c7','209ef7','62dcff','e3ffff'],aqua=['152651','125078','118e9e','0ac8bc','53fce1','cbfff8'],pink=['61204b','9a2766','db3a87','ff6c9f','ffb2ce','fff0e1'],red=['661e37','a6283c','da3536','fc5b39','ff9662','ffebac'],leaf=['163633','23613c','469037','83c83a','c3ed54','fcffa1'],wood=['4d2730','703330','a54e2e','ce7638','f5a549','ffd887'],rock=['303254','4c5572','72809b','a3b3c6','d2e1ed','ffffff'],violet=['311d56','52237f','7f40c0','aa60ec','db9bff','fff2ff'];
let s,seed=101;
const rnd=n=>(seed=(seed*16807)%2147483647)%n;
function mat(w,h=w){return {w,h,a:new Array(w*h).fill(null)}}
const pt=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<s.w&&y<s.h)s.a[y*s.w+x]=c};
function rect(c,x,y,w,h){for(let i=0;i<w;i++)for(let j=0;j<h;j++)pt(x+i,y+j,c)}
function oval(c,x,y,w,h=w){for(let j=-h;j<=h;j++)for(let i=-w;i<=w;i++)if((i/w)**2+(j/h)**2<=1.012)pt(x+i,y+j,c)}
function line(c,width,...a){for(let i=2;i<a.length;i+=2){let x=a[i-2],y=a[i-1],dx=a[i]-x,dy=a[i+1]-y,l=Math.max(1,Math.abs(dx),Math.abs(dy));for(let u=0;u<=l;u++)rect(c,x+dx*u/l-(width-1)/2,y+dy*u/l-(width-1)/2,width,width)}}
const l=(c,...a)=>line(c,1,...a);
function p(c,...a){let min=999,max=0;for(let i=1;i<a.length;i+=2){min=Math.min(min,a[i]);max=Math.max(max,a[i])}
 for(let y=min;y<=max;y++){const row=[];for(let i=0,j=a.length-2;i<a.length;j=i,i+=2){let m=a[i+1],n=a[j+1];if((m>y)!=(n>y))row.push(a[i]+(a[j]-a[i])*(y-m)/(n-m))}row.sort((a,b)=>a-b);for(let i=0;i<row.length;i+=2)for(let x=Math.ceil(row[i]);x<=row[i+1];x++)pt(x,y,c)}
 l(c,...a,a[0],a[1]);
}
function border(c=Q,w=1){const src=s.a.slice();src.forEach((v,i)=>{if(v){const x=i%s.w,y=Math.floor(i/s.w);for(let dy=-w;dy<=w;dy++)for(let dx=-w;dx<=w;dx++)if(Math.abs(dx)+Math.abs(dy)<=w)pt(x+dx,y+dy,c)}});src.forEach((v,i)=>{if(v)s.a[i]=v})}
function paste(img,x=0,y=0,w=img.w,h=img.h){for(let j=0;j<h;j++)for(let i=0;i<w;i++){let c=img.a[Math.floor((j+.5)/h*img.h)*img.w+Math.floor((i+.5)/w*img.w)];if(c)pt(x+i,y+j,c)}}
function layer(fn,c=Q,w=1){const tmp=s;s=mat(s.w,s.h);fn();border(c,w);const art=s;s=tmp;paste(art)}
function art(id,fn,sz=40,w=1,h=sz){s=mat(sz,h);fn();if(w)border(Q,w);data[id]=s;return s}
function gleam(x,y,r=2,c=white){l(c,x-r,y,x+r,y);l(c,x,y-r-1,x,y+r+1);if(r>=3)rect(c,x-1,y-1,3,3)}
function gem(x,y,r,b=aqua){p(b[1],x-r,y,x,y-r,x+r,y,x,y+r);p(b[3],x-r,y,x,y-r,x+r,y,x+1,y+2);p(b[4],x-r,y,x,y-r,x,y+2);l(b[5],x-r+1,y-1,x,y-r);rect(b[5],x-1,y-1,2,2)}
function box(b,x,y,w,h,k=2){p(b[1],x,y+k,x+k,y,x+w-k-1,y,x+w-1,y+k,x+w-1,y+h-k-1,x+w-k-1,y+h-1,x+k,y+h-1,x,y+h-k-1);rect(b[2],x+1,y+1,w-3,h-3);rect(b[3],x+1,y+1,w-4,h-5);rect(b[4],x+k,y,w-k*2,2);rect(b[5],x+k,y,Math.floor(w*.36),1);rect(b[4],x,y+k,2,h-k*2-1)}
function star(x,y,r,b=gold){p(b[1],x,y-r,x+2,y-3,x+r,y,x+2,y+2,x,y+r,x-3,y+3,x-r,y,x-2,y-3);p(b[4],x,y-r,x+1,y-2,x+r,y,x,y,x,y+r,x-2,y+1,x-r,y,x-2,y-2);p(b[5],x,y-r+1,x,y,x-r+1,y,x-2,y-2);gleam(x,y,1,b[5])}
function handle(x,y,X,Y,b,step){
 line(Q,6,x,y,X,Y);line(b[1],5,x,y,X,Y);line(b[3],3,x-1,y-1,X-1,Y-1);l(b[4],x-2,y-2,X-2,Y-2);
 for(let d=4;d<X-x-2;d+=step){line(b[0],2,x+d-2,y-d-2,x+d+2,y-d+2);l(b[4],x+d-1,y-d-3,x+d+1,y-d-1)}
}
function pick(endless){
 // 缠带、柄尾宝石、双面月刃
 handle(9,54,45,18,violet,5);
 for(const [x,y] of [[9,54],[25,38],[31,32],[45,18]]){
  line(K,5,x-4,y-4,x+4,y+4);line(gold[2],4,x-4,y-4,x+4,y+4);line(gold[4],2,x-4,y-5,x+4,y+3);l(cream,x-4,y-5,x-2,y-3)
 }
 p(gold[1],3,56,5,51,12,58,7,60);gem(7,56,3,aqua);
 p('122957',21,37,14,39,9,46,3,45,7,42,5,41,14,34,23,32,27,36,20,48,16,51,17,45);
 p('27e2c6',25,34,15,35,6,41,10,41,5,44,12,43,18,38,24,38);
 p('2785a0',23,35,13,38,11,42,18,38,24,38,18,46,19,49,25,39);
 // 晶体水色和深蓝交错
 layer(()=>{
 p(blue[1],4,15,15,6,25,4,36,6,49,14,57,25,60,37,58,49,53,57,50,41,42,31,31,21,21,15);
 p(aqua[3],4,15,16,6,25,4,36,6,48,14,56,24,59,35,58,45,54,52,49,36,42,29,30,17,20,13);
 p(blue[2],5,15,23,11,36,14,31,22,22,18,20,15);
 p(blue[2],42,28,50,23,55,38,53,56,50,42,46,37,46,33);
 p(blue[3],25,5,32,6,42,13,36,14,21,11,11,12);
 p('0da9c7',5,15,18,7,24,6,17,11);
 p('07a0ba',45,16,54,24,57,32,58,43,54,33,49,24);
 p(aqua[4],5,14,17,6,24,5,21,9,12,11);
 p(aqua[4],21,9,25,4,35,6,42,10,35,10,31,8);
 p(aqua[4],51,19,57,26,59,36,58,45,55,33,55,28);
 p(aqua[5],5,14,16,6,22,5,14,9);
 p(aqua[5],21,9,26,4,29,5,25,8);
 p(aqua[5],54,24,58,29,59,35,58,40);
 p(aqua[4],12,14,22,12,27,14,20,14);
 p(aqua[4],52,39,55,44,53,55);
 p('2382ba',21,12,28,8,25,13);
 l(white,26,5,34,6,40,9);l(white,44,11,49,15,55,23);
 l('40ffe5',24,16,30,20);l('57ffe8',46,32,49,37);
 p(blue[1],20,16,27,16,31,21,26,20,22,22);
 p(blue[1],41,27,47,32,45,42,42,36,39,34);
 l('00cab6',22,17,26,18,28,20);l('05eacb',41,30,44,34,44,38)
 if(endless)rainbowMetal(s,(x,y)=>(x+y-16)/92,[blue,aqua,
   [null,null,'2382ba','0da9c7','40ffe5'],[null,null,'07a0ba','00cab6','05eacb','57ffe8']]);
 },Q,1);
 layer(()=>{
 p(gold[1],28,6,38,10,42,15,47,20,55,31,45,29,38,36,32,34,25,26,27,21,34,15);
 p(gold[4],28,6,38,11,36,14,32,15,27,22,27,27,25,24,27,19,32,14);
 p(gold[4],42,17,49,23,55,31,46,28,38,35,39,30);
 p(gold[2],27,26,34,32,39,29,36,35,32,34);
 p(gold[3],36,12,45,16,49,23,39,28,33,31,28,25,31,19);
 p(K,39,14,49,22,34,32,28,24);
 p(gold[4],38,14,47,22,35,31,28,24);
 p(gold[2],35,29,46,21,47,23,35,31);
 p(cream,29,23,38,14,42,17,38,16,31,25);
 p('1c2053',37,17,44,22,35,28,31,24);
 gem(37,22,4,endless?leaf:aqua);
 p(gold[5],29,7,36,11,33,11);l(cream,46,26,52,29);
 l(white,29,23,32,20);
 },K,1);
 gleam(17,8,3);gleam(55,27,2);gleam(33,20,2);
}
art('pick',()=>pick(false),64);
art('pickaxe_endless',()=>pick(true),64);
function sword(b,h,endless=false){handle(7,32,16,23,h,4);
 layer(()=>{p(b[1],11,21,30,3,37,2,35,11,18,29);p(b[3],12,20,31,3,37,2,17,25);p(b[4],12,20,30,3,36,3,15,23);
 p(b[5],11,21,31,3,27,10,16,22);p(b[2],16,23,36,3,33,11,25,21,18,26);
 l(b[5],16,24,35,4);p(b[4],19,25,31,13,26,21,20,27);l(b[3],32,13,34,8);
 if(endless)rainbowMetal(s,(x,y)=>(33-x+y)/41,[b])},Q,1);
 layer(()=>{p(gold[1],6,16,16,19,20,24,23,34,18,32,15,27,8,22);p(gold[4],6,16,16,19,20,24,22,32,17,26,9,20);l(cream,7,17,13,19);
 gem(14,25,5,gold);gem(14,25,3,h);},K,1);
 gem(5,34,3,gold);gleam(27,10,2)
}
art('blade',()=>sword(aqua,blue));
art('sakura',()=>{sword(pink,pink);for(const [x,y] of [[12,9],[6,23],[30,25]]){rect(pink[3],x,y,3,2);rect(pink[5],x+1,y-1,2,2)}});
art('armor',()=>{
 p(gold[1],8,10,13,6,18,10,21,10,26,6,32,12,29,25,31,31,20,35,8,31,10,25);
 p(gold[3],10,9,15,12,20,19,26,10,29,13,27,29,20,33,11,29);
 p(gold[4],10,11,19,17,28,10,26,21,20,24,11,20);
 p(gold[5],12,12,18,16,12,17);p(gold[2],21,19,29,13,27,21,20,25);
 line(gold[1],2,10,23,19,27,29,22);line(gold[4],2,12,27,20,30,26,27);
 line(K,2,13,8,19,14,26,8);gem(20,18,4,gold);gem(20,18,3,aqua);
 for(const m of [0,1]){let x=m?27:2;
 layer(()=>{box(gold,x,7,11,11);rect(gold[5],x+2,8,4,2);rect(gold[2],x,15,10,3);rect(gold[4],x+1,15,9,1);rect(gold[3],x+1,18,8,2);},K)}
 gleam(7,9,2)
});
function pack(main,b){
 box(main,12,4,15,10);rect(Q,15,7,9,7);
 box(main,6,10,27,25,4);box(main,2,19,9,14);box(main,29,18,9,15);
 box(b,5,6,28,8);for(let x of [10,24]){rect(K,x,5,4,11);rect(main[2],x+1,5,2,10);rect(main[5],x+1,6,2,2)}
 layer(()=>{box(main,9,20,20,15);rect(main[1],10,24,18,3);
 rect(gold[4],18,23,5,6);rect(gold[0],19,26,3,2);},K);
 layer(()=>{box(main,7,12,25,11);rect(main[4],10,15,16,2);rect(main[2],10,19,19,2);},K);
 gem(19,18,4,gold);gem(19,18,2,b);
 rect(main[5],3,20,5,2);rect(b[4],33,16,3,5)
}
art('pack',()=>pack(wood,aqua));
art('pouch',()=>{box(wood,2,12,36,14);box(violet,6,11,28,20);layer(()=>box(violet,5,8,30,13),K);gem(20,20,6,gold);gem(20,20,4,aqua);line(gold[2],2,8,22,12,22,19,28,30,21);gleam(10,11,1)});
art('boots',()=>{
 p(red[1],8,6,22,6,22,14,27,19,33,21,35,28,7,28);p(red[3],8,7,19,7,21,17,28,23,33,24,32,25,8,25);
 box(gold,6,6,19,6);for(let i=0;i<3;i++)line(cream,2,16+2*i,14+3*i,22+2*i,13+3*i);rect(rock[4],6,25,29,2);rect(rock[1],6,27,29,2);
 for(let i=0;i<3;i++){oval(Q,10+i*10,31,4);oval(aqua[2],10+i*10,31,3);oval(aqua[4],9+i*10,30,1)}
});
art('rod',()=>{line(wood[2],3,5,34,26,6,32,4);l(wood[5],4,33,25,5,32,3);l(rock[4],33,5,29,27);rect(red[3],27,20,5,5);rect(cream,27,23,5,2);l(rock[4],29,26,29,30,27,32,24,32,23,29);
 line(gold[3],3,6,28,10,32);oval(Q,14,28,6);oval(gold[2],14,28,5);oval(wood[1],14,28,3);rect(gold[5],12,25,3,3)
});
function bottle(b){
 p(rock[3],14,9,25,9,25,15,32,21,32,30,27,35,12,35,6,29,6,21,14,15);
 p(b[1],8,22,14,20,24,22,31,20,30,29,26,33,12,33,8,28);
 p(b[3],8,22,13,20,24,22,30,21,26,30,13,31,9,28);
 l(b[5],9,22,13,21,22,23);line(white,2,11,24,11,27,13,29);
 rect(white,15,13,2,5);rect(b[5],16,25,3,2);rect(b[4],23,28,3,1);
 box(wood,14,3,12,7);layer(()=>box(rock,12,9,16,4));rect(gold[3],13,14,13,2);
}
art('frost',()=>bottle(blue));art('heal',()=>bottle(red));art('venom',()=>bottle(violet));


// 立方体纹样按三面逐像素映射到等角投影，面与面之间有独立的倒角和高光。
const dirt=['4c2931','703c31','96512e','b16c3d','df9650','fbca72'],sand=['8e593f','b7874e','d8aa64','e9c37d','ffe697','fff9c7'],brick=['552332','84312b','bd4935','e06642','fd9860','ffd199'];
function cube(id,b,fx){
 art(id,()=>{
 let m=new Array(3).fill(0).map(()=>mat(16)),tmp=s;
 for(let side=0;side<3;side++){
  s=m[side];let v=[4,3,2][side];
  rect(b[v],0,0,16,16);
  for(let i=0;i<30;i++){rect(b[Math.max(1,v+(rnd(2)?1:-1))],rnd(16),rnd(16),rnd(3)+1,rnd(2)+1)}
  fx?.(side,v,b);l(b[v+1],0,15,0,0,15,0);l(b[v-1],15,1,15,15,1,15);
 }
 s=tmp;
 for(let x=-16;x<16;x++){
   const h=Math.floor(Math.abs(x+.5)/2);
   for(let y=0;y<17;y++){
    const a=x<0?1:2,u=x<0?x+16:x;
    pt(x+20,18-h+y,m[a].a[Math.min(y,15)*16+u])
   }
   for(let y=0;y<16-2*h;y++){
    const yy=y+2+h,u=Math.min(15,Math.max(0,Math.floor((x+1)/2+yy-2))),v=Math.min(15,Math.max(0,u-x-1));
    pt(x+20,yy,m[0].a[16*v+u])
   }
 }
 l(K,4,11,4,26,19,35,35,27,35,11);l(K,20,18,20,34);l(b[5],5,10,19,17,34,10);
 })
}
cube('grass',dirt,(side,v)=>{
 if(!side){rect(leaf[3],0,0,16,16);for(let i=0;i<36;i++)rect(leaf[rnd(3)+2],rnd(16),rnd(16),rnd(3)+1,2)}
 else for(let i=0;i<16;i+=2){let h=3+rnd(4);rect(dirt[0],i,0,2,h+1);rect(leaf[v-1],i,0,2,h);rect(leaf[v],i,0,2,h-2);rect(leaf[v+1],i,0,2,1)}
});
cube('log',wood,(side,v)=>{
 if(!side){for(let i=0;i<7;i++){rect(wood[i%2?5:3],i,i,16-2*i,16-2*i)}rect(wood[2],6,6,4,4)}
 else{for(let i=0;i<16;i+=2){rect(wood[v-1],i,0,2,16);rect(wood[v],i,0,1,16);rect(wood[v-2],i,rnd(10),1,rnd(11)+4);rect(wood[v+1],i+1,rnd(14),1,rnd(5)+1)}}
});
const boards=(side,v,b)=>{for(let i=0;i<16;i+=4){rect(b[0],0,i,16,1);rect(b[v+1],0,i+1,16,1);rect(b[v-2],i%8===0?11:4,i,1,4)}}
cube('board',wood,boards);cube('brick',brick,(side,v,b)=>{boards(side,v,b);for(let i=0;i<16;i+=4){rect(sand[v],0,i,16,1);rect(sand[v],i%8===0?11:4,i,1,4)}});
cube('stone',rock,(side,v,b)=>{for(let i=0;i<4;i++)for(let j=0;j<3;j++){let x=j*6-(i%2)*3,y=i*4;rect(b[v-2],x,y,6,5);rect(b[v],x,y,5,4);rect(b[v+1],x+1,y,3,1);rect(b[v-1],x+4,y+1,1,3)}});
cube('sand',sand);cube('blossom',pink,(side,v,b)=>{for(let i=0;i<10;i++){let x=rnd(14),y=rnd(14);rect(b[v-1],x,y,3,3);rect(b[v+1],x,y,2,2)}});
cube('ore',violet,(f,v,b)=>{for(let i=0;i<2;i++)for(let j=0;j<2;j++)gem(3+i*8+rnd(2),3+j*7+rnd(2),rnd(2)+2,aqua);});
cube('work',wood,(f,v,b)=>{rect(b[v],0,0,16,16);for(let i of [1,12]){rect(b[0],i,0,3,16);rect(b[1],0,i,16,3);rect(gold[v+1],i,1,2,2)}
 if(!f){for(let i of [5,8,11]){rect(b[0],i,1,1,13);rect(b[0],1,i,13,1)}}
 else{rect(aqua[v],0,4,16,2);rect(gold[v],2,4,3,2);gem(8,10,3,gold)}
});
art('chest',()=>{
 box(wood,3,9,34,25,3);
 for(let x of [5,28]){rect(gold[0],x-1,10,7,23);rect(gold[2],x,10,5,23);rect(gold[4],x,11,3,21)}
 layer(()=>{box(wood,3,6,34,14,3);for(let x of [5,28]){rect(gold[2],x,7,5,12);rect(gold[4],x,6,3,12);rect(cream,x,8,3,3);rect(K,x+1,15,2,2)}});
 layer(()=>{box(gold,15,16,10,11);rect(K,18,19,4,4);rect(K,19,22,2,3)});
 rect(wood[1],11,30,16,2);
});
art('stick',()=>{for(let i of [0,7])layer(()=>{line(wood[1],4,5+i,31,27+i/2,5+i);line(wood[3],3,4+i,30,26+i/2,4+i);l(wood[5],4+i,29,26+i/2,4+i);rect(wood[5],25+i/2,3+i,4,2)});line(K,4,13,15,23,23);line(gold[4],2,13,15,23,23);line(wood[1],2,11,18,20,25)});
function ingot(b){
 p(b[1],3,20,11,13,26,8,34,13,37,22,14,32,2,26);
 p(b[2],3,20,12,13,26,8,34,13,35,21,13,29);
 p(b[4],5,19,23,9,29,9,34,14,16,24);
 p(b[3],16,24,34,14,36,21,14,31);
 p(b[5],5,19,23,9,28,9,10,20);l(b[5],8,19,16,23,33,14);
 p(b[4],3,20,6,20,4,26,2,25);l(b[4],16,24,14,30);gleam(25,11,2)
}
art('iron',()=>ingot(rock));art('nugget',()=>ingot(gold));
art('crystal',()=>{
 p(blue[1],3,15,11,7,28,7,36,16,20,34);
 p(blue[3],3,15,11,7,28,7,36,16,20,30);
 p(aqua[4],4,15,12,7,27,7,34,15);
 p(blue[4],4,15,21,15,19,31);
 p(blue[2],20,16,35,16,21,32);p(blue[3],14,16,27,16,20,32);
 p(white,4,15,12,7,18,7,12,15);p(white,14,15,20,8,26,15);
 p(blue[3],28,8,34,15,28,15);l(aqua[5],6,16,15,16,20,30);
 gleam(11,9,3)
});
art('star',()=>{star(19,20,15);gem(19,20,5,gold);gem(19,20,3,red);gleam(31,8,2,cream);gleam(7,30,1)});
art('moon',()=>{oval(gold[2],18,20,15);oval(gold[4],17,19,14);oval(gold[5],16,19,12);oval(null,24,13,14);star(27,15,7);gleam(33,25,2)});
art('sun',()=>{for(let i=0;i<8;i++){const a=Math.PI/4*i;line(gold[4],3,20+Math.cos(a)*13,20+Math.sin(a)*13,20+Math.cos(a)*16,20+Math.sin(a)*16)}oval(gold[2],20,20,10);oval(gold[4],19,19,9);oval(cream,16,16,4)});
art('coin',()=>{oval(gold[0],20,21,16);oval(gold[2],20,20,16);oval(gold[4],19,18,15);oval(gold[1],19,18,12);oval(gold[3],19,19,11);star(19,19,9);line(cream,2,6,13,11,7,17,5);gleam(30,10,2)});
art('box',()=>{box(violet,5,10,30,25);rect(gold[3],17,9,6,26);rect(gold[4],18,9,2,26);for(let i of [-1,1]){oval(gold[2],20+7*i,9,7,5);oval(gold[4],20+7*i,8,6,4);oval(violet[1],20+7*i,9,3,2)}layer(()=>{box(violet,3,11,34,8);rect(gold[4],17,11,6,8)});gem(19,14,5,gold);gem(19,14,3,aqua);gleam(11,24,1);gleam(28,28,2)});
art('bucket',()=>{line(rock[2],3,7,18,11,6,16,4,25,4,31,8,33,20);
 p(rock[1],5,14,35,14,31,33,26,35,13,35,8,33);
 p(rock[3],6,16,29,18,25,32,14,32,10,31);line(white,3,11,17,13,29);
 oval(rock[4],20,15,15,5);oval(blue[1],20,14,13,4);oval(blue[3],20,15,13,3);rect(white,10,14,9,2);rect(aqua[4],23,15,7,1);l(rock[2],10,28,19,29,27,28)});
art('book',()=>{p(K,3,9,23,3,36,10,35,31,15,37,3,30);p(wood[2],3,11,15,17,15,35,3,29);p(sand[4],6,11,25,5,34,10,34,29,16,35,6,29);l(sand[1],17,32,31,28);l(sand[1],17,30,31,26);
 layer(()=>{p(aqua[1],3,9,24,3,36,10,36,25,15,31,3,25);p(aqua[2],4,10,23,5,34,11,34,23,15,29,4,24);
 p(aqua[3],4,10,22,5,34,11,16,17);p(wood[3],4,10,10,8,20,15,20,28,15,30,4,25);line(gold[4],2,5,10,15,16,34,11);l(gold[3],15,16,15,28,34,23);
 star(26,19,6,gold)
 });
 p(red[2],23,30,27,29,27,37,25,35,23,37)
});

function sprig(x,y,m=1,b=leaf){p(b[1],x,y,x-9*m,y-3,x-11*m,y-10,x-4*m,y-9,x,y-5);p(b[3],x,y,x-11*m,y-10,x-5*m,y-9,x,y-6);l(b[4],x-10*m,y-9,x-6*m,y-9,x-3*m,y-7)}
art('apple',()=>{
 oval(red[0],14,22,11,13);oval(red[0],25,22,11,13);oval(red[2],14,22,10,12);oval(red[2],25,21,10,12);oval(red[3],15,19,10,10);oval(red[3],25,19,8,8);
 line(red[1],3,14,32,26,31,33,25);line(red[4],3,7,22,9,16,13,14,17,14);rect(white,10,15,4,3);rect(cream,8,19,2,2);
 line(wood[1],3,19,14,19,9,16,4);l(wood[4],18,13,18,9,15,4);layer(()=>sprig(21,12,-1))
});
art('berry',()=>{
 p(red[1],5,13,11,9,27,8,33,15,33,23,25,33,18,36,9,29,5,21);
 p(red[2],6,13,27,10,31,16,29,25,21,34,16,33,7,24);
 oval(red[3],16,20,10,9);
 for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){let x=9+6*i+j*3,y=18+6*j;rect(red[1],x+1,y+1,2,3);rect(gold[4],x,y,2,2)}
 line(cream,2,8,17,11,14,15,14);layer(()=>{sprig(19,13);sprig(19,13,-1);p(leaf[2],8,11,24,9,32,14,21,13,18,17,16,13,6,14);p(leaf[4],7,12,17,9,19,13);rect(leaf[4],18,3,3,9)})
});
art('blueberry',()=>{sprig(22,15,-1);sprig(19,14);for(let [x,y] of [[12,20],[27,19],[21,29]])layer(()=>{oval(blue[0],x,y,9);oval(blue[2],x-1,y-1,8);oval('608bff',x-2,y-3,6,5);rect(blue[4],x-5,y-6,6,2);rect(white,x-6,y-4,3,2);gleam(x+3,y+1,3,blue[0]);rect(blue[1],x+2,y,3,3)})});
art('carrot',()=>{
 sprig(26,14);sprig(25,15,-1);rect(leaf[3],24,3,4,13);rect(leaf[4],27,2,2,11);rect(leaf[2],28,12,10,4);
 layer(()=>{p(red[1],3,36,16,11,22,10,29,14,31,21,7,35);p('ef6423',3,36,16,11,22,11,30,18,20,26);p('ff9d28',5,34,17,12,23,12,27,16,10,31);line('ffd447',2,10,26,18,13,22,13);l(cream,11,24,17,14);for(let i=0;i<3;i++)line(wood[2],2,9+i*6,28-i*6,12+i*6,30-i*6)},K)
});
function leg(){
 line(wood[0],6,14,26,8,32);line(sand[5],4,15,25,8,32);oval(cream,6,30,3);oval(cream,10,34,3);
 layer(()=>{oval(wood[1],25,14,11);oval(wood[1],19,20,10);oval('cf5425',23,15,11);oval('cf5425',18,21,8);oval('f68c2b',23,12,9,8);line('ffd14e',3,15,16,18,10,24,8);rect(cream,18,10,4,3);rect(red[1],27,17,4,3);rect(red[1],13,22,5,2);rect(wood[1],25,19,2,2)})
}
art('meat',leg);
art('ice_cream',()=>{p(wood[1],9,18,30,18,21,37,18,37);p(wood[4],9,18,26,19,19,36);l(wood[1],15,24,22,29,19,34,15,27,23,22);layer(()=>{box(pink,7,12,25,11,3);oval(pink[4],20,12,10,9);oval(pink[5],18,10,8,6);rect(cream,10,16,18,4);rect(pink[3],24,19,3,7);rect(white,11,17,4,5);rect(red[2],19,12,3,2)});oval(red[2],22,5,4,3);rect(red[4],20,4,3,2)});
art('mush',()=>{box(sand,14,18,12,17);p(wood[1],3,18,9,10,21,3,30,8,36,17,36,21,31,24,10,24,4,22);oval(red[1],20,17,16,6);oval(red[2],19,14,14,9);oval(red[3],17,12,10,7);oval(cream,13,10,4,3);oval(cream,30,16,3);rect(sand[5],5,16,5,4);rect(white,20,15,6,3);rect(cream,23,7,4,2);rect(cream,16,28,4,4)});
art('flower',()=>{line(leaf[1],3,18,17,19,35);sprig(19,34);sprig(20,31,-1);for(let i=0;i<5;i++){let x=Math.round(19+Math.sin(i*1.256)*9),y=Math.round(15+Math.cos(i*1.256)*8);oval(pink[1],x,y,6);oval(pink[3],x-1,y-1,5);oval(pink[5],x-2,y-3,3,2)}oval(gold[1],19,15,6);oval(gold[4],19,14,5);rect(cream,15,12,4,3)});
art('heart',()=>{p('7e173c',3,11,9,5,15,5,20,10,24,5,31,5,36,11,36,19,20,35,3,19);p('e92d4c',4,11,10,6,15,6,20,11,25,6,31,6,34,11,34,19,20,31,4,17);p('fe5763',5,12,11,6,15,6,20,12,26,6,30,6,31,13,21,24,12,21);line('ff9c80',3,7,15,7,11,11,8,14,8);rect(white,9,9,5,4);rect(cream,25,8,4,2);l('ff8e69',20,30,27,23)},40,2);
art('pause',()=>{for(let x of [8,23]){box(gold,x,6,9,28,2);rect(gold[4],x+1,8,6,21)}});
art('sort',()=>{for(let i=0;i<3;i++)rect(cream,3,6+9*i,19-i*5,5);rect(cream,25,6,5,24);p(cream,18,23,36,23,27,34);});
art('close',()=>{line('ffedb1',5,8,8,31,31);line('ffedb1',5,31,8,8,31)},40,2);
art('wings',()=>{for(let m of [0,1]){const x=t=>m?119-t:t;
p(gold[1],x(1),7,x(18),8,x(39),8,x(50),13,x(57),26,x(33),29,x(29),26,x(36),24,x(21),24,x(15),20,x(25),19,x(11),17);
p(gold[4],x(2),7,x(33),7,x(43),10,x(51),16,x(37),14,x(12),15);
p(cream,x(3),7,x(34),7,x(40),9,x(12),10);
p(gold[2],x(10),13,x(37),13,x(44),18,x(24),17,x(14),17);
p(gold[4],x(16),18,x(39),17,x(49),22,x(28),22);l(cream,x(17),18,x(35),18);
p(gold[3],x(30),25,x(46),23,x(53),26,x(40),29);l(gold[5],x(32),25,x(42),25);
}
layer(()=>{gem(60,19,17,gold);gem(60,19,13,blue);gem(60,19,10,aqua);star(60,19,8,[...gold.slice(0,4),white,white])},K)
},120,1,40);
// 物品展台的夜空、远山、浮云与松林。
function landscape(day){
 const sky=day?['6dc9ef','74cdee','81d7f0','9ddff0','bcebf1','f2f6e2','ffeac5']:['152448','1b2a53','203766','24507c','326596','558ab6','74c0d2'];
 const peaks=day?['bedccf','93c2ba','6aa9a4','438889','235b66']:['506997','384978','293c67','162b4d','0c1a39'];
 const W=196,H=108;
 s=mat(W,H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)pt(x,y,sky[Math.min(6,Math.floor((y+rnd(5))/12))]);
 if(!day)for(let i=0;i<90;i++){const x=rnd(W),y=rnd(62);if(i%17===0)gleam(x,y,1,'ffe8b1');else pt(x,y,sky[4+rnd(3)])}
 for(let i=0;i<12;i++){
  let x=rnd(W),y=35+rnd(33),b=day?'fff6d8':'4b6394';
  for(let j=0;j<6;j++){let h=rnd(4)+1;rect(b,x+j*5-rnd(4),y-h,rnd(15)+4,h)}
  rect(day?'ffe7bf':'394c82',x+4,y,22,1)
 }
 for(let i=0;i<4;i++){
  let offset=rnd(100),v=0;
  for(let x=0;x<W;x++){
   v=Math.max(-4,Math.min(4,v+rnd(3)-1));let y=Math.floor(50+11*i+15*Math.sin(x*.043+offset)+5*Math.sin(x*.13+offset)+v*.6+Math.max(0,20-Math.abs(x-96)*.29));
   rect(peaks[i],x,y,1,120-y);
   if(i===0&&rnd(3))rect(day?'f4f4d3':'799bc1',x,y,1,1+rnd(5))
  }
 }
 for(let i=0;i<86;i++){
  const x=rnd(W),h=Math.floor((Math.abs(x-98)/95)**2*41)+rnd(18),c=peaks[3+rnd(2)];
  const base=H+rnd(6);rect(c,x,base-h,2,h);for(let j=2;j<h;j+=4){let r=1+Math.floor(j*.22);p(c,x,base-h+j-4,x-r,base-h+j+3,x+r,base-h+j+3)}
 }
 for(let i=0;i<70;i++){const x=rnd(W),y=H-rnd(12);if(rnd(6)===0)gleam(x,y,1,day?'ffffcb':'ffcb6c');else rect(day?'a4d599':'4a79a6',x,y,2,1)}
 return s
}
// 展台插画使用独立的随机序列，避免改动背景时改变图标的纹理。
const itemSeed=seed;
fs.writeFileSync('src/render/art/night.png',png(landscape(false)));
fs.writeFileSync('src/render/art/day.png',png(landscape(true)));
fs.writeFileSync('src/render/art/wings.png',png(data.wings));
seed=itemSeed;
// 每件物品用方块定义里的贴图标识索引。角色、储物和制作界面的基本符号另外保留。
const names={pickaxe_endless:'pickaxe_endless',sword_diamond:'blade',sword_sakura:'sakura',armor_gold:'armor',bag_star:'pouch',roller_skates:'boots',rod_fish:'rod',potion_ice:'frost',juice_apple:'heal',potion_poison:'venom',grass_side:'grass',wood_side:'log',planks:'board',brick:'brick',cobble:'stone',sand:'sand',endless_block:'ore',craft_side:'work',chest_side:'chest',stick:'stick',iron_nugget:'iron',gold_nugget:'nugget',blue_diamond:'crystal',star_shard:'star',blind_box:'box',bucket_water:'bucket',manual:'book',apple:'apple',strawberry:'berry',blueberry:'blueberry',carrot:'carrot',meat_cooked:'meat',ice_cream:'ice_cream',mush_red:'mush',petal_sakura:'flower'};
const props=['pack','sun','moon','heart','close','sort','pause','coin','blossom'];
const dark=['171025','291932','393452','5c5e81','9794ac','d1d8ff'],pale=['284273','6396ae','9ad1d7','bdefff','d8ffff','ffffff'],lemon=['68271b','b95513','f87512','ff9f16','ffd744','fff9c0'],ruby=['4e173d','6d1a33','a32439','cf2943','ff6a69','ffd4ab'];
function copyArt(id,src,...pairs){
 const table=new Map();
 for(let i=0;i<pairs.length;i+=2)pairs[i].forEach((c,k)=>table.set(c,pairs[i+1][k]));
 const old=data[src];data[id]={...old,a:old.a.map(c=>table.get(c)??c)};names[id]=id
}
function draw(id,f){art(id,f);names[id]=id}
for(const [k,b] of Object.entries({wood,iron:rock,gold,snow:pale,blood:ruby,endless:violet})){
 draw('sword_'+k,()=>{sword(b,k==='endless'?aqua:k==='wood'?leaf:red,k==='endless');if(k==='endless'){gleam(22,12,3)}if(k==='snow'){gleam(12,11,2);gleam(30,21,2)}});
}
copyArt('pick_black','pick',blue,dark,aqua,rock,gold,wood);
copyArt('gold_pickaxe','pick',blue,lemon,aqua,gold,gold,lemon,violet,wood);
copyArt('armor_iron','armor',gold,rock);
copyArt('armor_endless','armor',gold,violet);
rainbowMetal(data.armor_endless,(_,y)=>(y-7)/27,[violet]);
copyArt('rod_iron','rod',wood,rock,gold,blue);
copyArt('rod_gold','rod',wood,gold);
copyArt('mush_glow','mush',red,blue,sand,pale);
copyArt('mush_shiitake','mush',red,dirt);
copyArt('poppy','flower',pink,red);
copyArt('dandelion','flower',pink,gold,gold,lemon);
copyArt('gold_manual','book',aqua,gold,wood,red);
copyArt('manual_ball_sand','book',aqua,sand,gold,wood);
copyArt('manual_ball_snow','book',aqua,pale,gold,blue);
copyArt('soul_chest_side','chest',wood,blue,gold,aqua);
copyArt('mang_shard','star',gold,pale,red,gold);
copyArt('wolf_star_shard','star',gold,violet,red,blue);
copyArt('bucket_lava','bucket',blue,red,aqua,gold);
copyArt('empty_bucket','bucket',blue,dark,aqua,rock);names.bucket='empty_bucket';
copyArt('glass_bucket','bucket',blue,rock,rock,pale);
copyArt('bottle_water','frost',blue,aqua);
copyArt('glass_bottle','frost',blue,rock,rock,pale);
copyArt('juice_orange','heal',red,lemon);
copyArt('juice_melon','heal',red,ruby,wood,leaf);
copyArt('juice_peach','heal',red,pink);
copyArt('juice_coconut','heal',red,pale);
copyArt('juice_carrot','heal',red,lemon,wood,leaf);
copyArt('juice_pear','heal',red,leaf);
copyArt('wine','heal',red,violet,wood,red);
copyArt('potion_deadly','venom',violet,ruby,gold,dark);
copyArt('potion_phantom','venom',violet,pink,rock,violet);
copyArt('potion_breath','frost',blue,aqua,rock,blue);
for(const [k,b] of Object.entries({light:leaf,mid:['15262b','234124','3c5c25','56872c','6cab54','e2ff99'],phantom:violet,deep:dark,drown:blue})){
 copyArt('bucket_sw_'+k,'bucket',blue,b,aqua,b);
 copyArt('gbucket_sw_'+k,'bucket',blue,b,aqua,b,rock,pale);
 copyArt('gbottle_sw_'+k,'frost',blue,b,wood,dark)
}
const colors={red,yellow:gold,blue,green:leaf,pink,orange:lemon,black:dark,gray:rock,purple:violet,swan:sand,lightgreen:['435326','588b19','75b921','a1db3a','d5ed6d','f7ffb8'],star:['302456','3b2474','554bc7','735dd4','ec8bff','fff9bb'],blood:ruby,deepgreen:['0e2833','124b39','137256','169863','4ced93','e4ffcd'],white:pale,gold};
for(const [k,b] of Object.entries(colors)){
 if(k!=='white'&&k!=='gold')copyArt('bag_wool_'+k,'pouch',violet,b);
 draw('dye_'+k,()=>{oval(b[1],18,30,14,5);p(b[2],5,30,12,22,18,20,21,17,32,27,31,30,14,34);p(b[4],6,29,19,19,24,20,18,23,15,29);oval(b[1],25,12,7,6);p(b[3],18,11,24,2,31,11,29,15,20,15);rect(b[5],21,9,3,4);gleam(9,17,2,b[4])});
 if(['red','yellow','blue'].includes(k))draw('bead_'+k,()=>{oval(b[0],20,21,14);oval(b[2],20,19,13);oval(b[3],18,18,11);oval(b[5],13,14,5,4);rect(b[4],23,24,4,3);gleam(29,9)});
 if(['gray','yellow','blue','green','white','black'].includes(k))draw('feather_'+k,()=>{
 p(b[1],8,30,8,21,15,11,27,4,36,3,32,16,29,20,22,22,26,23,18,28);
 p(b[4],8,29,10,20,19,10,34,4);p(b[3],10,29,34,5,30,15,24,18,18,24);
 line(b[5],2,5,35,19,20,28,11);l(b[1],5,36,9,31);gleam(16,12,1)
 });
}
for(const [k,b] of Object.entries({gold,wool:pale,mang:sand,sakura:pink,maple:red,grass:leaf,glass:pale,rubber:dark,bamboo:wood,feather:rock,leaf:leaf,willow:aqua})){
 copyArt('bag_'+k,'pouch',violet,b,wood,k==='glass'?blue:k==='wool'?wood:rock,aqua,k==='sakura'||k==='leaf'?pink:k==='mang'?gold:leaf)
}
for(const [k,b] of Object.entries({orange:lemon,peach:pink,pear:sand,persimmon:brick,coconut:dirt,ball_snow:pale,ball_sand:sand})){
 draw(k,()=>{const v=k==='persimmon'?10:13;oval(b[1],20,22,14,v);oval(b[2],19,21,13,v);oval(b[3],18,19,12,v-2);oval(b[4],14,17,6,4);rect(b[5],10,15,4,3);rect(b[4],26,26,4,2);if(!k.startsWith('ball')){rect(wood[1],18,5,3,7);sprig(20,11)}if(k==='pear'){oval(b[3],20,13,7,6);l(white,15,14,17,10)}if(k==='peach')l(b[1],14,10,21,15,21,21);if(k==='coconut')for(const [x,y] of [[17,18],[22,16],[21,22]])oval(wood[0],x,y,2)})
}
for(const [k,b] of Object.entries({clown:lemon,salmon:pink,cod:rock,puffer:gold})){
 draw('fish_'+k,()=>{p(b[2],20,20,36,11,34,19,37,28);p(b[1],9,16,14,6,21,11,22,16);oval(b[1],16,21,13,k==='puffer'?13:10);oval(b[3],15,20,12,k==='puffer'?12:9);oval(cream,15,25,9,4);if(k==='clown'){rect(cream,13,11,3,17);rect(cream,22,14,3,12)}oval(Q,9,19,3);rect(white,8,17,2,2);p(b[2],15,22,23,18,21,24);l(b[5],8,14,12,12,17,12)})
}
for(const [k,b] of Object.entries({strawberry:red,blueberry:blue,pumpkin:lemon,melon:leaf})){
 draw(k+'_seed',()=>{box(sand,6,9,28,26);box(wood,5,5,30,8);rect(wood[4],6,7,27,3);rect(cream,9,15,22,16);oval(b[2],20,23,7);oval(b[4],18,21,4,3);sprig(19,20);rect(white,16,20,2,2)})
}
for(const [k,b] of Object.entries({iron:rock,gold})){
 draw(k+'_ingot',()=>{paste(data[k==='iron'?'iron':'nugget'],0,7,37,36);layer(()=>paste(data[k==='iron'?'iron':'nugget'],4,-3,35,36));gleam(29,8)})
}
// 野外采集和餐桌
function plate(b){
 oval(b[0],20,25,17,10);oval(b[2],20,23,17,9);oval(b[5],19,21,16,8);oval(b[3],20,21,14,6)
}
function fruitBall(x,y,b,r){
 oval(b[1],x,y,r);oval(b[3],x-1,y-1,r-1);rect(b[5],x-r+2,y-r+2,3,2)
}
for (const [id,b] of Object.entries({fruit_platter:[leaf,red,lemon],harvest_platter:[sand,gold,red],mushroom_platter:[dirt,rock,ruby],carrot_mushroom:[lemon,wood,leaf]})){
 draw(id,()=>{plate(id==='harvest_platter'?gold:pale);
   for(const [x,y,i] of [[20,12,0],[10,18,1],[28,17,2],[18,20,2],[24,22,1]]){
     fruitBall(x,y,b[i],6);if(id==='mushroom_platter'){rect(sand[4],x-2,y,5,6);rect(cream,x-4,y-3,3,2)}
   }
   sprig(22,13);gleam(9,26,2)
 })
}
for(const [id,b] of Object.entries({soup_mushroom:dirt,soup_puffer:gold,salmon_stew:red,tea:leaf,tea_red:ruby,tea_dandelion:lemon})){
 draw(id,()=>{
  if(id.startsWith('tea')){oval(sand[3],30,21,7,7);oval(null,30,21,4,4)}
  const v=id.startsWith('tea')?2:0;
  p(rock[1],3+v,15,36-v,15,32-v,28,26,34,13,34,7+v,28);p(pale[4],4+v,17,32-v,17,27,29,14,32,8+v,26);
  rect(blue[2],12,28,14,2);oval(white,19,16,17-v,7);oval(b[1],19,16,14-v,5);oval(b[3],19,17,13-v,4);
  if(!v){rect(sand[4],12,14,5,4);rect(red[3],24,15,4,3);rect(leaf[4],17,18,5,2)}
  else sprig(19,19);
  for(let x of [13,21])line(pale[5],2,x,10,x+2,6,x-1,3)
 })
}
draw('meat_fresh',()=>{p(ruby[0],3,26,8,13,18,6,32,7,36,19,27,31,9,33);oval(pink[4],20,19,16,12);oval(red[2],19,18,13,10);oval(cream,25,16,5);oval(ruby[2],25,16,3);line(pink[4],2,6,24,14,20,17,11);rect(white,17,10,4,2)});
names.meat='meat_fresh';
copyArt('meat_blood','meat_fresh',red,ruby,pink,dark);
copyArt('ham','meat',wood,pink);
copyArt('fish_clown_fried','fish_clown',lemon,sand);
copyArt('cod_cutlet','fish_cod',rock,wood);
for(const [id,b] of Object.entries({pumpkin_pie:lemon,xmas_cookie:wood,grass_cake:leaf,persimmon_cake:brick,dough:sand,carrot_cake:gold})){
 draw(id,()=>{
  oval(b[0],20,23,16,11);oval(b[2],20,21,16,11);oval(b[4],19,18,16,11);oval(b[3],19,18,13,9);
  if(id==='xmas_cookie'){for(const [x,y] of [[10,15],[24,12],[30,22],[16,24],[18,16]])oval(K,x,y,2);l(cream,6,19,15,12,21,21,30,14)}
  if(id==='pumpkin_pie'){for(const x of [11,17,23])line(sand[5],2,x-3,14,x+5,23);l(sand[5],9,20,26,12)}
  if(id==='carrot_cake'){oval(cream,19,14,16,9);rect(white,5,14,5,9);rect(cream,20,14,5,11);p(lemon[2],12,18,22,9,26,14);sprig(20,12)}
  if(id==='grass_cake')sprig(12,22);
  gleam(7,18)
 })
}
for(const [id,b] of Object.entries({sandwich:leaf,roujiamo:red,chunk_roll:gold,dumpling_carrot:lemon})){
 draw(id,()=>{
  oval(wood[1],20,26,17,8);oval(sand[3],19,24,16,8);box(b,4,15,32,11);rect(cream,8,17,22,4);
  oval(wood[1],19,16,16,8);oval(sand[4],19,14,16,8);oval(cream,16,11,10,4);
  for(let x=9;x<=28;x+=6)rect(wood[3],x,13,2,2)
 })
}
draw('baguette',()=>{line(wood[1],11,8,31,31,8);line(sand[3],10,7,29,29,7);for(let i=0;i<4;i++)line(cream,3,8+6*i,24-6*i,13+6*i,28-6*i)});
draw('banana',()=>{p(gold[1],4,17,13,26,26,24,32,9,35,19,32,29,25,33,13,34,6,29);p(gold[4],4,15,16,22,25,19,30,9,32,19,25,28,10,28,6,23);l(cream,8,21,15,25,24,23,30,15);rect(dirt[1],28,4,5,7)});
for(const [id,b] of [['melon_slice',red],['pumpkin_slice',lemon]]){
 draw(id,()=>{p(leaf[1],2,13,37,13,35,24,26,33,15,33,6,27);p(leaf[4],2,12,37,12,33,22,26,30,15,30,5,23);p(cream,3,11,36,11,32,21,25,28,16,28,6,21);p(b[3],3,10,36,10,32,19,25,25,16,25,7,20);for(const x of [10,17,24,29])rect(id==='melon_slice'?Q:sand[5],x,13+x%3*2,2,4)})
}
draw('flour',()=>{box(sand,6,14,28,22);box(sand,9,4,22,8);rect(wood[2],10,12,20,3);oval(cream,19,25,10,8);for(let i=0;i<3;i++)line(wood[2],2,16,29-i*4,20,31-i*4,24,26-i*4)});
draw('rice_grain',()=>{for(const [x,y] of [[6,25],[16,20],[22,31],[9,13],[26,10]])layer(()=>{line(sand[4],6,x,y,x+7,y-4);l(cream,x,y-1,x+6,y-5)})});
draw('bamboo_rice',()=>{box(leaf,9,10,22,24);rect(sand[4],9,26,22,3);oval(leaf[1],20,10,11,6);oval(cream,20,10,9,4);rect(red[3],16,8,3,3);rect(wood[2],23,10,3,2)});
copyArt('banana_flip','heal',red,gold,wood,violet);
draw('mush_enoki',()=>{for(const x of [11,26,18]){box(sand,x,11,5,23);oval(sand[1],x+2,10+x%5,6,6);oval(cream,x+1,8+x%5,5,5)}});
copyArt('mush_oyster','mush',red,rock);
draw('glass_shard',()=>{gem(15,17,12,pale);gem(29,26,7,blue);gleam(12,10)});
draw('blue_shard',()=>{gem(17,21,13,blue);gleam(17,12);gem(31,29,5,aqua)});
draw('glass_cone',()=>{p(pale[1],5,33,35,3,23,35);p(pale[4],5,32,35,3,16,33);l(white,18,28,30,11);gleam(23,13)});
draw('hydrogen',()=>{box(rock,14,3,12,7);box(aqua,8,11,24,25);box(pale,9,15,22,15);gem(20,22,6,blue);gleam(12,14)});
draw('ice_molecule',()=>{for(const x of [10,27])line(blue[3],3,x,29,19,12);for(const [x,y] of [[10,28],[29,28],[19,12]])fruitBall(x,y,pale,8)});
draw('snowflake',()=>{for(let d=0;d<6;d++){const a=d*Math.PI/3;line(pale[3],3,19,19,19+Math.cos(a)*16,19+Math.sin(a)*16);for(let m of [-1,1])line(white,2,19+Math.cos(a)*10,19+Math.sin(a)*10,19+Math.cos(a+m*.35)*14,19+Math.sin(a+m*.35)*14)}gem(19,19,6,blue)});
draw('banana_sprout',()=>{line(wood[1],4,19,32,20,17,13,12);sprig(21,19,-1);sprig(17,14);box(dirt,9,28,22,7)});
for(const [k,b] of Object.entries({apple:red,orange:lemon,peach:pink,pear:sand,persimmon:brick,banana:gold,coconut:wood,willow:aqua})){
 draw('sap_'+k+'_1',()=>{paste(data.banana_sprout);fruitBall(28,21,b,6)})
}
for(const [k,b] of Object.entries({shiitake:wood,glow:blue,red,enoki:sand,oyster:rock})){
 draw('spore_'+k,()=>{for(const [x,y]of [[11,25],[20,13],[29,26]]){rect(sand[4],x-3,y,7,8);fruitBall(x,y,b,7)}})
}
for(const [id,b] of Object.entries({tea_leaf:leaf,maple_leaf:brick,calamus:aqua})){
 draw(id,()=>{for(let i=0;i<3;i++){const x=6+i*13,y=i===1?4:13;p(b[1],18,31,x-5,y+7,x,y,x+4,y+2,x+6,y+9);p(b[3],19,27,x-4,y+6,x,y);line(b[5],1,20,28,x,y+4)}line(wood[1],3,19,29,14,36)})
}
for(const [id,b] of Object.entries({rubber:dark,wheel:rock,rope:wood,silk:pale,lead_rope:sand,bandage:pale})){
 draw(id,()=>{oval(b[0],20,21,16);oval(b[2],19,19,15);oval(b[4],18,17,13);oval(b[1],19,20,11);oval(b[0],18,18,9);oval(null,19,20,7);if(id==='wheel')gem(19,19,9,rock);else line(b[3],3,10,13,26,34,34,31);gleam(13,8)})
}
draw('chip',()=>{for(let i=0;i<4;i++){rect(gold[4],8+i*7,2,3,36);rect(gold[4],2,8+i*7,36,3)}box(leaf,5,5,30,30);box(dark,11,11,18,18);gem(20,20,6,aqua)});
for(const [id,b] of Object.entries({coal:dark,coal_chunk:dark,cobble_shard:rock,coal_dust:dark})){
 draw(id,()=>{for(let i=0;i<(id==='coal_chunk'?1:3);i++){const r=id==='coal_chunk'?16:id==='coal_dust'?5:9;gem(id==='coal_chunk'?20:11+i*9,i===1?13:21,r,b)}gleam(10,17)})
}
draw('coal_bar',()=>{ingot(dark)});
for(const [k,b] of Object.entries({star:blue,soul:aqua,hydrogen:red,mang:gold,coal:rock})){
 draw('firestarter_'+k,()=>{line(rock[1],7,7,32,23,16);line(rock[4],3,6,31,20,17);box(b,16,12,13,13);p(b[2],20,13,24,4,28,11,32,3,36,12,33,19);gleam(27,13,3,white)})
}
for (const [id,b] of Object.entries({stone:rock,dirt,snow:pale,iron_block:rock,gold_block:gold,blue_block:blue,iron_ore:rock,gold_ore:gold,blue_ore:blue,coal_ore:dark})){
 const tex='tile_'+id;
 const ore=id.endsWith('_ore');
 cube(tex,ore?rock:b,(side,v)=>{
  if(ore){for(const [x,y] of [[4,4],[11,7],[5,11]]){rect(b[0],x-2,y-2,5,5);rect(b[3],x-2,y-2,4,3);rect(b[5],x-1,y-2,2,2)}}
  if(id.endsWith('_block')){l(b[v+1],2,12,12,2);l(b[v+1],6,12,12,6);l(b[1],2,12,2,2,12,2)}
 });names[id]=tex
}
copyArt('soul_dye','dye_blue',blue,aqua);
draw('bag_star',()=>{paste(data.pouch);star(20,19,10);gleam(9,12,2)});
draw('bandage',()=>{box(pale,4,9,31,22);rect(white,7,12,24,16);rect(red[2],16,13,7,14);rect(red[2],12,17,15,6)});
const goldDust=data.dye_gold;
draw('dye_gold',()=>{paste(goldDust);gleam(16,9,3,cream);gleam(29,25,3,cream);star(13,26,6)});

for(const unused of ['empty_bucket','banana_sprout','meat_fresh'])delete names[unused];
surfaces({draw,copyArt,cube,data,names,box,gem,l,line,p,oval,rect,paste,layer,gleam,sprig,star,rnd,
  Q,K,cream,white,gold,blue,red,pink,rock,aqua,leaf,wood,dirt,sand,pale,lemon,violet,dark,colors});
draw('bamboo_plant',()=>{paste(data.bamboo_shoot,3,0,34,34);box(dirt,4,28,32,9);rect(leaf[3],4,27,32,4);sprig(22,14)});
draw('legacy_spore',()=>{paste(data.spore_shiitake,4,0,32,32);box(wood,6,24,28,11);rect(sand[4],8,25,24,4)});
// 书封面和伪装陷阱有各自的标志。在地图上，陷阱仍按伪装材质显示。
for(const k of ['gold_workbench_side','gold_dye_side','gold_chem_decomp','gold_pickaxe']){
 draw('manual_'+k,()=>{paste(data.gold_manual,0,1,35,35);layer(()=>paste(data[k],15,15,24,24))});
}
for(const k of ['grass_side','cobble','sand','dirt','snow']){
 draw('trap_'+k,()=>{paste(data[names[k]],0,0,36,36);layer(()=>paste(data.trap_willow,15,17,24,24))});
}
kit({draw,copyArt,box,p,rect,line,gleam,oval,gold,wood,leaf,violet,rock,dark,aqua,red,blue,white});
const frames={};for(const [k,v] of Object.entries(names))frames[k]=png(data[v]).toString('base64');
for(const k of props)frames[k]=png(data[k]).toString('base64');
fs.writeFileSync('src/render/art/sprites.json',JSON.stringify(frames,null,1)+'\n');
console.log('专属图形',Object.keys(frames).length)

