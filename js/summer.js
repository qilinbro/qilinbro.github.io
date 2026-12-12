(() => {
  const $=s=>document.querySelector(s);
  const $$=s=>[...document.querySelectorAll(s)];
  const cover=$(".cover"), mast=$(".mast"), menu=$(".menu");
  const calm=matchMedia("(prefers-reduced-motion: reduce)");
  function setMenu(open){
    mast.classList.toggle("open", open);
    menu.setAttribute("aria-expanded",open);
    menu.setAttribute("aria-label",open?"收起导航":"展开导航");
  }
  menu.addEventListener("click",()=>setMenu(!mast.classList.contains("open")));
  document.addEventListener("click",e=>{if(!menu.contains(e.target))setMenu(false)});
  mast.addEventListener("focusout",e=>{if(!mast.contains(e.relatedTarget))setMenu(false)});
  function panorama(active){
    document.body.classList.toggle("quiet",active);
    const button=$(".cinema");
    button.setAttribute("aria-pressed",active);
    button.title=active?"显示首页":"只看风景";
    button.setAttribute("aria-label",button.title);
  }
  $(".cinema").addEventListener("click",()=>panorama(!document.body.classList.contains("quiet")));
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      if(mast.classList.contains("open"))menu.focus();
      setMenu(false);
      panorama(false);
    }
  });
  const hours=$$("[data-at]");
  hours.forEach(button=>button.addEventListener("click",()=>{
    cover.dataset.light=button.dataset.at;
    for(const b of hours)b.setAttribute("aria-pressed",b===button);
  }));

  const anchors=$$(".mast nav a").map(link=>[link,$(link.hash)]);
  let current, queued=false;
  function position(){
    queued=false;
    const threshold=innerHeight*.36;
    const atBottom=innerHeight+scrollY>=document.documentElement.scrollHeight-3;
    const section=atBottom?anchors.at(-1):anchors.filter(([,node])=>node.getBoundingClientRect().top<threshold).at(-1);
    if(current!==section){
      current=section;
      for(const pair of anchors){
        if(pair===current)pair[0].setAttribute("aria-current","location");
        else pair[0].removeAttribute("aria-current");
      }
    }
    mast.classList.toggle("compact",scrollY>cover.offsetHeight*.43);
    if(document.body.classList.contains("quiet") && scrollY>cover.offsetHeight*.17)panorama(false);
  }
  function refresh(){if(!queued){queued=true;requestAnimationFrame(position)}}
  addEventListener("resize",refresh);
  addEventListener("scroll",refresh,{passive:true});
  position();

  // Each print is silent and only plays in the reader's viewport.
  const loops=$$("[data-loop]");
  const visible=new Set();
  function playback(){
    for(const clip of loops){
      if(calm.matches||document.hidden||!visible.has(clip))clip.pause();
      else{
        if(!clip.hasAttribute("src"))clip.src=clip.dataset.loop;
        clip.play().catch(()=>{});
      }
    }
  }
  const media=new IntersectionObserver(entries=>{
    for (const entry of entries){
      if(entry.isIntersecting)visible.add(entry.target);
      else visible.delete(entry.target);
    }
    playback();
  },{threshold:.14});
  loops.forEach(clip=>media.observe(clip));
  document.addEventListener("visibilitychange",playback);
  calm.addEventListener("change",playback);

  const tabs=$$("[role=tab]");
  const demo=$(".demo"), stars=$("#stars");
  const pictures=["0928_170737","1002_155232","1001_154730","0929_200404","1002_133709","0928_180339","1129_181511","0929_122242","1017_173218"];
  function choose(tab){
    for(const item of tabs){
      const selected=item===tab;
      item.tabIndex=selected?0:-1;
      item.setAttribute("aria-selected",selected);
      document.getElementById(item.getAttribute("aria-controls")).hidden=!selected;
    }
    const project=demo.dataset.project=tab.getAttribute("aria-controls");
    stars.hidden=project!=="map";
    $(".mosaic").hidden=project!=="grid";
    $(".pixel").hidden=project!=="game";
    if(project==="grid"&&!$(".mosaic img")){
      for(const filename of pictures){
        const frame=new Image();
        frame.src="life/media/IMG_2026"+filename+".webp";
        frame.alt="";
        $(".mosaic").appendChild(frame);
      }
    }
    if(!calm.matches&&window.gsap){
      gsap.fromTo("#"+project+ ", .demo > :not([hidden])",
        {opacity:0,y:9},{opacity:1,y:0,duration:.46,overwrite:true,clearProps:"opacity,transform"});
    }
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener("click",()=>choose(tab));
    tab.addEventListener("keydown",e=>{
      const index={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key];
      if(index===undefined)return;
      e.preventDefault();tabs[index].focus();choose(tabs[index]);
    });
    tab.tabIndex=i===0?0:-1;
  });

  const status=$(".bottom [role=status]");
  let timer;
  for(const button of $$("[data-copy]")){
    button.addEventListener("click",async()=>{
      try{
        await navigator.clipboard.writeText(button.dataset.copy);
        status.textContent="已复制";
      }catch{
        const range=document.createRange();
        range.selectNodeContents(button);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        status.textContent="已选中，请复制";
      }
      clearTimeout(timer);timer=setTimeout(()=>status.textContent="",2200);
    });
  }

  if(window.gsap && window.ScrollTrigger){
    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)",()=>{
      const strokes=$$(".ink path");
      const intro=gsap.timeline();
      gsap.set(strokes,{opacity:0});
      for(const p of strokes){
        const len=p.getTotalLength()+2;
        intro.fromTo(p,{strokeDasharray:len,strokeDashoffset:len},{opacity:1,strokeDashoffset:0,ease:"none",duration:.015+len/2020});
      }
      intro.from(".heading p",{y:15,opacity:0,duration:.72,clearProps:"opacity,transform"},.66)
           .from(".paper-flight",{opacity:0,x:-20,y:12,duration:.86,ease:"power2.out",clearProps:"opacity,transform"},1.1);
      gsap.timeline({scrollTrigger:{trigger:cover,start:"top top",end:"bottom top",scrub:.35}})
        .to(".view",{yPercent:17,scale:1.105,duration:1,ease:"none"},0)
        .to(".heading",{opacity:0,yPercent:-24,duration:.33,ease:"power1.in"},0);
      for (const sheet of $$(".sheet,footer")){
        const trigger={trigger:sheet,start:"top 89%",once:true};
        gsap.from(sheet.querySelectorAll(".intro > :not(article)"),{
          scrollTrigger:trigger,opacity:0,y:27,duration:.84,ease:"power3.out",stagger:.07,clearProps:"opacity,transform"
        });
      }
      gsap.from(".print",{scrollTrigger:{trigger:".prints",start:"top 96%",once:true},
        yPercent:18,opacity:0,rotation:3,stagger:.12,duration:1.15,clearProps:"opacity,transform",ease:"power3.out"});
      gsap.from(".diary",{scrollTrigger:{trigger:".notes",start:"top bottom",end:"bottom 50%",scrub:.6},
        rotation:-9,yPercent:26,scale:.92});
    });
  }

  // A small interactive sketch of a social graph, with three spring-linked clusters.
  const ctx=stars.getContext("2d"), nodes=[], edges=[];
  for(let i=0;i<30;i++){
    const j=i%10, start=i-j;
    const x=[.31,.51,.73][i/10|0], y=[.46,.68,.33][i/10|0];
    const a=j*2.4,r=j?.08+.014*j:0;
    const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
    nodes.push({u,v,x:u,y:v,vx:0,vy:0});
    if(j>0)edges.push([start,i]);else if(i)edges.push([start-10,start]);
    if(j>3)edges.push([i-3,i]);
  }
  edges.push([0,20],[7,26],[3,19],[16,22]);
  for(const edge of edges){
    const [a,b]=edge.map(i=>nodes[i]);
    edge.push(Math.hypot(a.u-b.u,a.v-b.v));
  }
  let dragging=null, request=0, shown=false;
  function point(e){
    const r=stars.getBoundingClientRect();
    return {x:(e.clientX-r.x)/r.width,y:(e.clientY-r.y)/r.height};
  }
  stars.addEventListener("pointerdown",e=>{
    const p=point(e), dist=n=>Math.hypot(n.x-p.x,n.y-p.y);
    dragging=nodes.reduce((a,b)=>dist(a)<dist(b)?a:b);
    stars.setPointerCapture(e.pointerId);
  });
  stars.addEventListener("pointermove",e=>{
    if(!dragging)return;
    const {x,y}=point(e);
    dragging.x=Math.max(.08,Math.min(.92,x));
    dragging.y=Math.max(.08,Math.min(.92,y));
    if(calm.matches)draw(performance.now());
  });
  stars.addEventListener("lostpointercapture",()=>{dragging=null});
  function draw(now){
    const w=stars.width,h=stars.height;
    const t=calm.matches?0:now*.00058;
    ctx.clearRect(0,0,w,h);
    ctx.lineWidth=1.5;
    ctx.strokeStyle="#afdcff7a";
    ctx.beginPath();
    for(const [i,j,len] of edges){
      const a=nodes[i],b=nodes[j],dx=b.x-a.x,dy=b.y-a.y;
      const k=.018*(1-len/Math.max(.01,Math.hypot(dx,dy)));
      a.vx+=dx*k;a.vy+=dy*k;b.vx-=dx*k;b.vy-=dy*k;
      ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);
    }
    ctx.stroke();
    nodes.forEach((n,i)=>{
      const major=i%10===0;
      const color=major?"#ffdf86":"#ebfcfe";
      ctx.fillStyle=ctx.shadowColor=color;
      ctx.shadowBlur=major?34:14;
      ctx.beginPath();ctx.arc(n.x*w,n.y*h,(major?.016:.005+.003*(i%3))*w,0,Math.PI*2);ctx.fill();
      if(dragging!==n){
        n.vx=(n.vx+(n.u+.029*Math.cos(t+i)-n.x)*.009)*.92;
        n.vy=(n.vy+(n.v+.034*Math.sin(t+i*4)-n.y)*.009)*.92;
        n.x+=n.vx;n.y+=n.vy;
      }else n.vx=n.vy=0;
    });
    ctx.shadowBlur=0;
    if(!calm.matches&&shown&&!document.hidden)request=requestAnimationFrame(draw);
  }
  function resume(){
    cancelAnimationFrame(request);
    if(shown&&!document.hidden)draw(performance.now());
  }
  stars.width=960;stars.height=842;
  new IntersectionObserver(([e])=>{shown=e.isIntersecting;resume()}).observe(stars);
  document.addEventListener("visibilitychange",resume);
  calm.addEventListener("change",resume);
})();
