/** 建筑、种植物与功能方块。小图用独立轮廓，世界内继续使用立体模型和可平铺纹理。 */
export function surfaces({
  draw,copyArt,cube,data,names,box,gem,l,line,p,oval,rect,paste,layer,gleam,sprig,star,rnd,
  Q,K,cream,white,gold,blue,red,pink,rock,aqua,leaf,wood,dirt,sand,pale,lemon,violet,dark,colors
}) {
  function block(id,b,fn) {cube(id,b,fn);names[id]=id}
  function plank(x,y,w,h,b) {
    box(b,x,y,w,h);
    for(let i=1;i<3;i++)l(b[1],x+2,y+i*3,x+w-3,y+i*3);
    l(b[4],x+3,y+1,x+w-3,y+1);
  }
  function slat(id,b,steps=false) {
    draw(id,()=>{
      const y=steps?12:16;
      p(b[1],3,y,20,y-8,36,y,36,y+10,20,y+18,3,y+10);
      p(b[4],3,y,20,y-8,36,y,20,y+8);
      p(b[3],4,y+1,19,y+8,19,y+17,4,y+9);
      for(let i=0;i<3;i++)l(b[2],8+5*i,y+2+i*2,24+5*i,y-6+i*2);
      if(steps){
        p(b[0],3,22,16,16,36,24,36,30,21,37,3,29);
        p(b[4],3,22,16,16,36,24,21,31);
        p(b[2],4,23,20,31,20,36,4,28);
      }
    })
  }
  slat('stone_slab',rock);slat('planks_slab',wood);slat('soul_planks_slab',aqua);
  slat('soul_stone_slab',blue);slat('planks_stairs',wood,true);
  copyArt('soul_grass_side','grass',leaf,aqua,dirt,rock);
  copyArt('planks_dark','board',wood,dirt);
  copyArt('planks_light','board',wood,sand);
  copyArt('soul_planks','board',wood,blue);
  copyArt('palm_wood','log',wood,sand);
  copyArt('willow_log','log',wood,dirt);
  copyArt('gold_workbench_side','work',wood,gold,aqua,red);
  copyArt('star_table_side','work',wood,violet);
  copyArt('food_table_side','work',wood,red,aqua,leaf);
  copyArt('arena_box','chest',wood,red,gold,lemon);
  block('sandstone',sand,(_,v,b)=>{for(let i=3;i<16;i+=5){rect(b[v-1],0,i,16,1);rect(b[v+1],2,i+1,9,1)}});
  for(const [id,b] of [['glass',pale],['ice',blue]]){
    block(id,b,(_,v)=>{
      rect(b[v-1],1,1,14,14);rect(b[v],2,2,12,12);
      line(b[5],2,3,11,10,4);l(b[4],8,12,12,8);rect(white,4,4,2,2)
    });
    if(id==='glass')data[id].a=data[id].a.map(c=>c===b[2]||c===b[3]||c===b[4]?null:c)
  }
  draw('door',()=>{
    box(wood,7,2,26,36);box(dirt,10,17,20,17);
    for(const x of [11,21])box(aqua,x,5,8,10);
    rect(gold[4],25,21,5,4);rect(rock[1],7,8,4,4);rect(rock[1],7,28,4,4)
  });
  draw('sign',()=>{box(dirt,16,18,8,19);plank(2,6,36,18,wood);rect(cream,8,10,24,2);rect(cream,8,16,16,2);rect(wood[5],5,20,26,2)});
  draw('fence',()=>{for(const y of [10,23])box(wood,2,y,36,6);for(const x of [5,26])layer(()=>box(wood,x,5,8,30))});
  draw('ladder',()=>{for(const y of [6,14,22,30])box(wood,6,y,28,5);for(const x of [5,29])box(dirt,x,2,6,36)});
  copyArt('vine_ladder','ladder',wood,leaf,dirt,leaf);
  for (const [id,b] of [['tall_grass',leaf],['seaweed',aqua],['tea_plant',leaf],['bamboo_side',leaf]]){
    draw(id,()=>{
      for(let i=0;i<3;i++){
        const x=8+10*i,y=8+(i===1?-4:4);
        line(b[1],5,x,34,x,y);
        line(b[3],3,x-1,32,x-1,y);
        for(let j=y+3;j<31;j+=9)rect(b[4],x-2,j,5,2);
        if(id!=='bamboo_side')sprig(x,y+11,i===2?-1:1);
      }
      if(id==='tea_plant')box(wood,5,29,30,7)
    })
  }
  draw('bamboo_shoot',()=>{
    p(dirt[1],6,31,20,3,33,31,26,36,13,36);p(gold[3],7,30,19,5,23,31,13,34);p(leaf[2],11,23,19,10,28,23,24,20,18,26);l(sand[4],9,30,14,25,20,30,25,25,30,30)
  });
  block('cactus_side',leaf,(_,v,b)=>{for(let x=2;x<15;x+=4){rect(b[v-1],x,0,2,16);rect(sand[5],x,3+x%5,2,2);rect(sand[4],x-1,10+x%3,2,2)}});
  for(const [k,b] of Object.entries(colors)){
    if(['white','red','yellow','blue','green','orange','pink','black','gray','star'].includes(k)){
      block(k==='star'?'starwool':'wool_'+k,b,(_,v)=>{
        for(let y=1;y<16;y+=4)for(let x=y%3;x<16;x+=4){l(b[v-1],x,y,x+1,y+1,x+3,y);rect(b[v+1],x+2,y+2,2,1)}
      })
    }
    draw('carpet_'+k,()=>{
      p(b[0],2,16,20,7,37,16,37,23,19,33,2,23);
      p(b[3],2,16,20,7,37,16,19,26);
      p(b[2],3,18,19,27,19,31,3,22);
      l(b[5],6,16,20,9,33,16,19,24,6,16);
      gem(20,16,4,b);for(let j=0;j<5;j++)rect(b[4],4+j*3,22+j*1.6,1,4)
    });
    draw('bed_'+k+'_fside',()=>{
      for(const x of [4,19,30])rect(wood[1],x,22,5,10);
      box(wood,3,20,34,7);box(b,3,13,34,10);
      p(b[4],3,13,13,6,36,6,37,15,4,15);box(pale,4,8,11,9);
      rect(b[2],19,9,3,13);rect(b[5],22,11,12,2)
    })
  }
  for(const [name,b] of Object.entries({leaves:leaf,leaves_willow:aqua,palm_leaves:leaf,leaves_apple:red,leaves_peach:pink,leaves_orange:lemon,leaves_pear:sand,leaves_persimmon:lemon,leaves_banana:gold})){
    block(name,leaf,(_side,v)=>{
      for(let i=0;i<15;i++){
        const x=rnd(14),y=rnd(14);
        rect(leaf[v-1],x,y,3,3);rect(leaf[v+1],x,y,2,1)
      }
      if(name!=='leaves')for(const [x,y] of [[3,4],[10,10]]){rect(b[1],x,y,4,4);rect(b[3],x,y,3,3);rect(b[5],x,y,1,1)}
    })
  }
  draw('willow_fluff',()=>{for(const x of [10,28,19]){oval(pale[1],x,x===19?11:23,8);oval(white,x-1,x===19?10:22,7)}gleam(22,31)});
  for(const [id,b] of [['dye_table_side',wood],['star_dye_side',violet],['gold_dye_side',gold]]){
    block(id,b,(side,v)=>{
      if(side){rect(b[0],2,4,12,8);rect(aqua[3],3,5,10,5);return}
      for(const [x,y,c]of [[2,2,red],[9,2,blue],[2,9,leaf],[9,9,gold]]){rect(c[1],x,y,5,5);rect(c[4],x+1,y,4,4)}
    })
  }
  for(const [id,b] of [['furnace_front',red],['soul_furnace_front',aqua]]){
    block(id,rock,side=>{
      if(side!==1)return;rect(rock[0],2,4,12,10);rect(Q,3,5,10,8);rect(b[2],3,9,10,4);
      p(b[4],4,12,6,7,8,10,11,6,12,12);rect(cream,6,11,4,2)
    })
  }
  for(const [id,b] of Object.entries({swamp_light:leaf,swamp_mid:colors.deepgreen,swamp_phantom:violet,swamp_deep:dark,swamp_drown:blue})){
    block(id,b,(side,v)=>{if(!side){rect(b[5],3,4,6,1);rect(b[5],9,8,4,2)}else{rect(b[v+1],2,4,12,1);rect(b[v-1],4,10,10,1)}})
  }
  for (const [id,b] of [['star_lamp',aqua],['mang_lamp',gold],['hydrogen_lamp',pale]]){
    block(id,b,()=>{box(gold,1,1,14,14);box(b,2,2,12,12);star(8,7,5,b);rect(white,6,6,3,3)})
  }
  draw('fountain_stone',()=>{oval(rock[0],20,30,17,7);oval(rock[4],20,28,17,6);oval(blue[2],20,27,14,4);box(rock,17,10,6,20);oval(pale[5],20,15,11,5);oval(blue[4],20,13,10,4);line(blue[3],3,8,24,8,11,13,8,19,15,24,5,31,11,31,25);gleam(24,9)});
  for(const [id,b] of [['pumpkin_side',lemon],['melon_side',leaf],['tea_hay_side',sand]]){
    block(id,b,(side,v)=>{
      if(!side){rect(leaf[1],5,5,6,6);rect(leaf[3],6,6,4,4)}
      else for(let i=2;i<16;i+=5){rect(b[v-1],i,0,2,16);rect(b[v+1],i+2,1,1,13)}
    })
  }
  for(const [id,b] of [['chem_decomp',rock],['gold_chem_decomp',gold],['hydrogen_engine',blue],['computer_side',dark],['ice_cream_machine_side',pink]]){
    block(id,b,(side,v)=>{
      if(side===1){rect(Q,1,2,14,10);rect(aqua[3],2,3,12,8);rect(white,4,4,6,1);rect(red[3],11,13,2,2)}
      if(side===2)for(let y=4;y<12;y+=3)rect(b[0],3,y,9,1)
    })
  }
  draw('tank',()=>{box(dark,3,22,34,12);box(leaf,5,15,30,10);box(leaf,12,7,14,11);rect(leaf[1],21,9,17,6);rect(leaf[4],21,9,17,2);for(let x=9;x<34;x+=9)oval(rock[3],x,28,3)});
  draw('tank_bullet',()=>{box(dark,11,12,18,21);p(rock[1],11,13,16,5,22,3,28,13);box(gold,10,27,20,7);rect(white,14,10,2,13)});
  draw('manhole',()=>{plank(4,5,32,30,dark);for(let i=0;i<4;i++)box(rock,6+i*7,8,6,24);rect(cream,15,8,10,4)});
  draw('pickle_barrel',()=>{box(wood,6,10,28,26);for(let i=1;i<4;i++)rect(wood[1],6+i*7,11,2,24);rect(rock[2],6,26,28,4);oval(wood[0],20,11,14,6);oval(leaf[2],20,11,11,5);sprig(21,13);sprig(19,12,-1)});
  draw('challenge',()=>{box(rock,6,13,28,21);p(red[2],2,17,20,3,37,17);l(gold[4],3,15,20,2,36,15);box(dark,14,20,12,14);gem(20,15,4,gold)});
  draw('trap_willow',()=>{box(wood,3,6,34,28);for(let i=0;i<4;i++)line(leaf[3],3,5,7+6*i,34,14+6*i);line(leaf[1],2,8,10,8,31,30,31,30,10,8,10)});
  copyArt('maple_knife','blade',aqua,red,blue,wood);
  copyArt('pouch_calamus','pouch',violet,leaf,aqua,gold);
  draw('shield_calamus',()=>{p(gold[2],3,7,20,2,36,7,33,25,20,37,6,25);p(leaf[3],6,9,20,5,33,9,30,22,20,32,9,22);gem(20,17,9,gold);gem(20,17,5,aqua)});
  draw('wolf_claw',()=>{for(const x of [4,13,22]){p(rock[1],x,30,x+2,14,x+13,5,x+7,20,x+7,30);p(white,x+2,24,x+4,14,x+12,6)}box(dirt,5,26,25,8);gem(17,29,6,violet)});
  draw('slow_net',()=>{for(let i=0;i<5;i++){line(sand[4],2,3+i*8,4,3+i*8,35);line(wood[4],2,3,4+i*8,35,4+i*8)}});
  draw('firework',()=>{line(wood[3],3,5,35,24,15);p(red[2],8,19,25,3,36,15,21,31);p(gold[4],24,4,36,3,36,16);line(white,3,13,15,25,26);gleam(8,9);gleam(30,27)});
}

