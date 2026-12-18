import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { preload } from 'react-dom';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import type { Destination } from './model';
import { nightFrame, nightProject, plateArea, shortRailControls, southRailTop, townLots } from './nightProjection';
import { nightStage, NIGHT_LAP, paintNight, type NightSprites } from './nightLife';
import { paintNightSnow } from './nightSnowfall';
import { fetchTrainDepth, fetchVehicleDepth, trainDepthKey } from './trainDepth';
import { nightPlatePreviews } from './nightPlatePreview';
import { milestones, nightPlate, progressDetails, type VisitorBounds } from './nightProgress';
import { initialEggs } from './easterLayout';
import { sceneGeometry } from './easterArt';
import { festivalLayout, festivalSpace, type Market } from './festivalLife';
import { useTownProgressClearance } from './useTownProgressClearance';
import './town-map.css';
import './night-town.css';

const Fallback=lazy(()=>import('./ValleyFallback'));
const periods=['Рождественский вечер','Первые огни','Ярмарка открыта','Город собирается','Праздничные улицы','Центральная площадь','Золотой Новый год'];
const destinationOrder=['santa','first','second','flight'] as const;
const nightAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/night/'+file;
const artAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/art/'+file+'.webp';
const trainAtlas='train-night-64.webp', fairAtlas='festival-atlas.webp', vehicleDepth='train-vehicle-depth.bin.gz';
// Stalls still live in the scene, without interactive map controls.
const decorativeStalls:Market={cocoa:false,gifts:false};
const inactiveEggs=initialEggs();
const PLATE_FAILURE_MS=12000;
const STARTUP_GRACE_MS=6500;
type StartupFrame={file:string;status:'ready'|'partial'};
function constrainedPhone(isPhone:boolean) {
  const link=(navigator as Navigator&{connection?:{effectiveType?:string;downlink?:number;saveData?:boolean}}).connection;
  return isPhone&&!!link&&(link.saveData||link.effectiveType==='slow-2g'||link.effectiveType==='2g'||
    link.effectiveType==='3g'||!!link.downlink&&link.downlink<2);
}
type Props={ stars:number;onSnowQuest?:()=>void;snowQuestDone?:boolean;onTravel:(destination:Destination)=>void;onReady?:()=>void;reducedMotion?:boolean;sound?:boolean;lowGraphics?:boolean;gameNames?:{first:string;second:string} };

function FallbackTown({onReady,...props}:Props){
  // The lazy fallback has mounted; let its first local canvas paint run first.
  useEffect(()=>onReady?.(),[onReady]);
  return <Fallback {...props}/>;
}

export default function TownMap(props:Props){
  const [unavailable,fail]=useState(false);
  const flagUnavailable=useCallback(()=>fail(true),[]);
  return unavailable
    ? <Suspense fallback={null}><FallbackTown {...props}/></Suspense>
    : <NightTown {...props} onError={flagUnavailable}/>;
}

function NightTown({stars,onTravel,onReady,onSnowQuest,snowQuestDone=false,reducedMotion=false,sound=false,lowGraphics=false,gameNames,onError}:Props&{onError:()=>void}){
  const town=useRef<HTMLElement>(null), canvas=useRef<HTMLCanvasElement>(null), snowCanvas=useRef<HTMLCanvasElement>(null);
  useTownProgressClearance(town);
  const plateImage=useRef<HTMLImageElement>(null);
  const visitorBounds=useRef<readonly VisitorBounds[]>([]);
  const [navigationBounds,setNavigationBounds]=useState<readonly VisitorBounds[]>([]);
  const [festivalReady,setFestivalReady]=useState(false);
  const elapsed=useRef(0),lastTravel=useRef(-Infinity),refresh=useRef<()=>void>(()=>{}),inputRef=useRef({stars,sound,lowGraphics,reducedMotion});
  const [frame,setFrame]=useState(()=>typeof window==='undefined'?nightFrame(960,600):nightFrame(window.innerWidth,window.innerHeight));
  const [loaded,setLoaded]=useState('');
  const [canvasAvailable,setCanvasAvailable]=useState<boolean|null>(null);
  const [startup,setStartup]=useState<StartupFrame>();
  const [prefersReduced,setPrefersReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  inputRef.current={stars,sound,lowGraphics,reducedMotion:reducedMotion||prefersReduced};
  const held=reducedMotion||prefersReduced;
  const earned=Math.min(120,Math.max(0,Number.isFinite(stars)?Math.floor(stars):0)),stage=nightStage(earned),next=milestones[stage];
  const [unavailablePlates,setUnavailablePlates]=useState<string[]>([]);
  const preferred=nightPlate(frame,stage);
  const plate=unavailablePlates.includes(preferred)?frame.plate.file:preferred;
  const activePlate=useRef(plate);
  activePlate.current=plate;
  // React can discover this scene before it commits its effects. Request the
  // above-the-fold art in that first render rather than serially after it.
  // On a slow phone retain the plate/audio-first network priority.
  if(!startup&&!constrainedPhone(frame.plate.width===750)){
    preload(nightAsset(trainAtlas),{as:'image',fetchPriority:'high'});
    preload(nightAsset(fairAtlas),{as:'image'});
  }
  const failPlate=useCallback(()=>{
    // An unavailable festive image should never remove the playable map.
    if(plate!==frame.plate.file)setUnavailablePlates(old=>old.includes(plate)?old:[...old,plate]);
    else onError();
  },[plate,frame.plate.file,onError]);
  useEffect(()=>{
    if(loaded===plate)return;
    const timer=window.setTimeout(failPlate,PLATE_FAILURE_MS);
    return ()=>window.clearTimeout(timer);
  },[loaded,plate,failPlate]);
  useEffect(()=>{
    if(loaded!==plate||startup?.file===plate)return;
    const releasePartial=()=>setStartup(old=>old?.file===plate?old:{file:plate,status:'partial'});
    if(canvasAvailable===false){releasePartial();return;}
    // Only a genuinely hung optional artwork request can reach this limit.
    // The plate and navigation remain usable, and late layers still arrive.
    const timer=window.setTimeout(releasePartial,STARTUP_GRACE_MS);
    return ()=>window.clearTimeout(timer);
  },[loaded,plate,startup,canvasAvailable]);
  useLayoutEffect(()=>{
    if(loaded===plate&&startup?.file===plate)onReady?.();
  },[loaded,plate,startup,onReady]);
  const selectedDepth=useRef(trainDepthKey(plate));
  selectedDepth.current=trainDepthKey(plate);
  const details=progressDetails(stage);
  const names={
    santa:['Дом Санты','Поздравление'],
    first:[gameNames?.first??'Color Sense','Найдите оттенок'],
    second:[gameNames?.second??'Color Gessr','Повторите цвет'],
    flight:['Figma Airlines','Запустите макет'],
  };

  useEffect(()=>{
    const view=town.current, surface=canvas.current, snow=snowCanvas.current;
    if(!view||!surface||!snow)return;
    const mapView=view;
    const c=surface.getContext('2d');
    const snowContext=snow.getContext('2d');
    setCanvasAvailable(Boolean(c));
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    let f=nightFrame(view.clientWidth||1,view.clientHeight||1),drawn=0,cachedW=0,cachedH=0,stamp=0,lastPaint=-Infinity,raf=0,inside=true,closed=false;
    let audio:AudioContext|undefined,whistle:GainNode|undefined,sample:AudioBuffer|undefined,whistlePending=false;
    const loadWhistle=new AbortController();
    async function preloadWhistle(ctx:AudioContext){
      try{
        const file=await fetch(nightAsset('train-whistle.mp3'),{signal:loadWhistle.signal,mode:'same-origin'});
        if(file.ok&&!closed)sample=await ctx.decodeAudioData(await file.arrayBuffer());
      }catch{/* Offline or missing codec: use the synthesized whistle below. */}
    }
    const lapNumber=()=>Math.floor((elapsed.current-5)/NIGHT_LAP);
    let lastLap=lapNumber();
    // Keep an initially reduced pose clear of the snow logo. Retain the same
    // phase if motion is enabled later, rather than snapping six seconds back.
    const trainOffset=inputRef.current.reducedMotion?6:0;
    const assets:NightSprites={trainReady:false,questSnowman:snowQuestDone};
    type DepthStatus='loading'|'native'|'fallback';
    let trainSettled=false,trainHasArt=false,festivalSettled=false,vehicleStatus:DepthStatus='loading',sceneryStatus:DepthStatus='loading';
    let composedPlate='';
    let depthController:AbortController|undefined,vehicleController:AbortController|undefined;
    let depthWanted:ReturnType<typeof trainDepthKey>;
    function syncTrainVisibility(){
      // The projection can change on ResizeObserver before React swaps out
      // the previous plate. Never paint against a mismatched stage/aspect.
      const current=selectedDepth.current;
      const correct=!!current&&current===depthWanted&&
        (f.plate.width===750)===current.endsWith('tall');
      const status:DepthStatus=correct&&trainSettled&&vehicleStatus!=='loading'&&sceneryStatus!=='loading'
        ?trainHasArt&&vehicleStatus==='native'&&sceneryStatus==='native'?'native':'fallback'
        :'loading';
      assets.trainReady=status!=='loading';
      if(mapView.dataset.trainOcclusion!==status)mapView.dataset.trainOcclusion=status;
    }
    const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;stamp=0;lastPaint=-Infinity;};
    const held=()=>inputRef.current.reducedMotion;
    const queue=()=>{if(!raf&&c&&!closed&&inside&&!document.hidden)raf=requestAnimationFrame(tick);};
    const pauseAudio=()=>{
      whistle?.disconnect();whistle=undefined;
      if(audio?.state==='running')void audio.suspend().catch(()=>{});
    };
    const paint=()=>{
      syncTrainVisibility();
      const {stars,lowGraphics,reducedMotion}=inputRef.current;
      if(c)paintNight(c,f,assets,elapsed.current,stars,held(),lowGraphics,decorativeStalls,undefined,inactiveEggs,visitorBounds.current,trainOffset);
      if(snowContext)paintNightSnow(snowContext,f.w,f.h,elapsed.current,lowGraphics,reducedMotion);
      const active=activePlate.current, image=plateImage.current;
      if(c&&composedPlate!==active&&assets.trainReady&&festivalSettled&&image?.complete&&image.naturalWidth&&
        image.currentSrc.endsWith('/'+active)){
        composedPlate=active;
        const status=mapView.dataset.trainOcclusion==='native'&&assets.festival?.naturalWidth?'ready':'partial';
        setStartup({file:active,status});
      }
    };
    function toot(){
      if(!inputRef.current.sound||!audio||audio.state!=='running')return false;
      const bus=whistle=audio.createGain(),now=audio.currentTime;
      bus.connect(audio.destination);
      const finish=()=>{bus.disconnect();if(whistle===bus)whistle=undefined;};
      if(sample){
        const source=audio.createBufferSource();
        source.buffer=sample;bus.gain.value=.65;source.connect(bus);
        source.onended=()=>{source.disconnect();finish();};
        source.start(now);return true;
      }
      // Three pipes share a pressure envelope and bend down as the steam clears.
      bus.gain.setValueAtTime(.0001,now);
      bus.gain.exponentialRampToValueAtTime(.026,now+.071);
      bus.gain.linearRampToValueAtTime(.023,now+.41);
      bus.gain.exponentialRampToValueAtTime(.0001,now+.86);
      for(const [i,hz] of [294,370,441].entries()){
        const o=audio.createOscillator(),start=now+i*.018;
        o.type='triangle';o.frequency.setValueAtTime(hz*.94,start);
        o.frequency.exponentialRampToValueAtTime(hz,start+.075);
        o.frequency.exponentialRampToValueAtTime(hz*.991,start+.39);
        o.frequency.exponentialRampToValueAtTime(hz*.92,start+.77);
        o.connect(bus);o.start(start);o.stop(start+.88);
        o.onended=()=>{o.disconnect();if(i===2)finish();};
      }
      return true;
    }
    function tick(time:number){
      raf=0;if(!inside||document.hidden||closed)return;
      const quiet=held(),dt=stamp?Math.min(.11,(time-stamp)/1000):0;
      stamp=quiet?0:time;
      if(!quiet)elapsed.current+=dt;
      // Keep fractional time: resetting a 32/52 ms gate at each paint dropped
      // frames unevenly and limited a 60 Hz device to 30/15 Hz.
      const interval=1000/(inputRef.current.lowGraphics?30:60);
      if(quiet||time-lastPaint>=interval-.6){
        paint();
        lastPaint=quiet?-Infinity:time-lastPaint>=interval*2-.6?time:lastPaint+interval;
        if(++drawn%8===0)view!.dataset.cityFrames=String(drawn);
      }
      const lap=lapNumber();
      if(!inputRef.current.sound)whistlePending=false;
      if(!quiet&&lap!==lastLap){lastLap=lap;whistlePending=inputRef.current.sound;}
      // A slow train download must not lose the first crossing and wait an
      // entire lap. Both recorded and synthesized whistles remain map-only.
      if(!quiet&&whistlePending&&assets.trainReady&&toot())whistlePending=false;
      if(!quiet)queue();
    }
    const size=()=>{
      const w=view.clientWidth,h=view.clientHeight;
      if(!w||!h||closed)return;
      if(w!==cachedW||h!==cachedH){
        cachedW=w;cachedH=h;f=nightFrame(w,h);setFrame(f);
      }
      if(!c)return;
      const low=inputRef.current.lowGraphics;
      const ratio=Math.min(devicePixelRatio||1,low?1.45:2,Math.sqrt((low?800_000:2_600_000)/(w*h)));
      const bw=Math.max(1,Math.round(w*ratio)),bh=Math.max(1,Math.round(h*ratio));
      if(surface.width!==bw||surface.height!==bh){
        surface.width=bw;surface.height=bh;c.setTransform(bw/w,0,0,bh/h,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      }else c.setTransform(bw/w,0,0,bh/h,0,0);
      if(snowContext){
        const ratio=Math.min(1,Math.sqrt((low?340_000:870_000)/(w*h)));
        const sw=Math.max(1,Math.round(w*ratio)),sh=Math.max(1,Math.round(h*ratio));
        if(snow.width!==sw||snow.height!==sh){snow.width=sw;snow.height=sh;}
        snowContext.setTransform(sw/w,0,0,sh/h,0,0);
      }
      syncArt();paint();queue();
    };
    const gesture=()=>{
      if(!inputRef.current.sound||held()||!inside||document.hidden)return;
      try{
        if(!audio){audio=new AudioContext();void preloadWhistle(audio);}
        if(audio.state==='suspended')void audio.resume().catch(()=>{});
      }catch{/* Audio is optional. */}
    };
    const syncAudio=()=>{
      if(held()||!inside||document.hidden||!inputRef.current.sound)pauseAudio();
      else if(audio||navigator.userActivation?.hasBeenActive)gesture();
    };
    const resync=()=>{if(held())stop();syncAudio();size();};
    const onRed=()=>setPrefersReduced(preference.matches);
    const visibility=()=>{if(document.hidden)stop();else queue();syncAudio();};
    const obs=new ResizeObserver(size);obs.observe(view);
    const vis=new IntersectionObserver(x=>{inside=!!x[0]?.isIntersecting;if(inside)queue();else stop();syncAudio();});
    vis.observe(view);document.addEventListener('visibilitychange',visibility);preference.addEventListener('change',onRed);
    const unlockWhistle=(event:Event)=>{if(event.isTrusted)gesture();};
    for(const type of ['pointerup','click','keydown'])
      view.addEventListener(type,unlockWhistle,{passive:true,signal:loadWhistle.signal});
    const tiles={flybyTeam:'santa-flyby-team.webp',flybyGifts:'santa-flyby-gifts.webp',
      hoofWide:'night-hoof-53-wide.webp',hoofTall:'night-hoof-53-tall.webp',
      snowWide:'snow-play-wide.webp?v=rolls-3',snowCompact:'snow-play-compact.webp?v=rolls-3',
      familyWide:'snow-family-wide.webp',familyCompact:'snow-family-compact.webp'} as const;
    type ImageKey=keyof typeof tiles|'train'|'festival'|'elf'|'courier';
    const artByKey:Partial<Record<ImageKey,HTMLImageElement>>={};
    const loadArt=(key:ImageKey)=>{
      if(artByKey[key]||closed)return;
      const art=new Image();artByKey[key]=art;assets[key]=art;
      art.decoding='async';
      if(key==='train')art.fetchPriority='high';
      else if(key!=='festival')art.fetchPriority='low';
      if(key==='train')art.onerror=()=>{
        art.onerror=()=>{trainSettled=true;syncArt();redraw();};
        if(!closed)art.src=nightAsset('train-night.webp');
      };
      if(key==='festival')art.onerror=()=>{festivalSettled=true;redraw();};
      art.onload=()=>{
        if(closed)return;
        if(key==='train'){
          view.dataset.trainArt='blender';
          view.dataset.trainHeadings=art.naturalWidth===2560&&art.naturalHeight===1920?'64':'16';
          trainSettled=true;trainHasArt=true;syncArt();
        }
        if(key==='festival'){festivalSettled=true;setFestivalReady(true);}
        redraw();
      };
      art.src=key==='train'?nightAsset(trainAtlas):key==='festival'?nightAsset(fairAtlas):
        key==='elf'||key==='courier'?artAsset(key):nightAsset(tiles[key]);
      if(key==='train')startVehicleDepth();
    };
    function redraw(){syncTrainVisibility();if(held())paint();else queue();}
    async function depthRequest<T>(controller:AbortController,read:(signal:AbortSignal)=>Promise<T|undefined>){
      // A hung connection is a real timeout, not a reason to block the map
      // indefinitely or show an unmasked interim train.
      const timer=window.setTimeout(()=>controller.abort(),20000);
      try{return await read(controller.signal);}
      catch{return undefined;}
      finally{clearTimeout(timer);}
    }
    function startVehicleDepth(){
      if(vehicleController)return;
      const controller=vehicleController=new AbortController();
      void depthRequest(controller,signal=>fetchVehicleDepth(nightAsset(vehicleDepth),signal)).then(field=>{
        if(closed||vehicleController!==controller)return;
        assets.vehicleDepth=field;vehicleStatus=field?'native':'fallback';
        if(field)mapView.dataset.trainVehicleDepth='native';
        redraw();
      });
    }
    const syncArt=()=>{
      if(!c||closed)return;
      const plateElement=plateImage.current;
      const plateName=plateElement?.complete&&plateElement.naturalWidth?plateElement.currentSrc.split('/').pop()??'':'';
      const phone=f.plate.width===750;
      const constrained=constrainedPhone(phone);
      if(plateName||!constrained)loadArt('train');
      if(plateName)loadArt('festival');
      if(plateName&&trainSettled){
        // No unused portrait/landscape set. Optional decoration waits until
        // both the exact image and first real train are available.
        loadArt('elf');loadArt('courier');
        loadArt(phone?'hoofTall':'hoofWide');
        const lawn=festivalLayout(f).openLawns||f.h>=260;
        loadArt(lawn?'snowWide':'snowCompact');
        loadArt(lawn?'familyWide':'familyCompact');
        if(!inputRef.current.reducedMotion){loadArt('flybyTeam');loadArt('flybyGifts');}
      }
      const requested=trainDepthKey(plateName);
      const next=requested===selectedDepth.current&&requested&&phone===requested.endsWith('tall')?requested:undefined;
      if(next===depthWanted)return;
      depthWanted=next;
      depthController?.abort();depthController=undefined;
      assets.trainDepth=undefined;sceneryStatus='loading';
      delete view.dataset.trainDepth;
      if(!next)return;
      // The exact plate is already visible. Resolve its own Z field even
      // if the high-priority color atlas has not finished downloading.
      const controller=depthController=new AbortController();
      void depthRequest(controller,signal=>fetchTrainDepth(next,nightAsset('train-depth-v3-'+next+'-full.bin.gz'),signal)).then(field=>{
        if(closed||depthController!==controller||depthWanted!==next)return;
        assets.trainDepth=field;sceneryStatus=field?'native':'fallback';
        if(field)view.dataset.trainDepth=next;
        redraw();
      });
    };
    refresh.current=resync;size();
    return ()=>{
      closed=true;stop();obs.disconnect();vis.disconnect();document.removeEventListener('visibilitychange',visibility);
      preference.removeEventListener('change',onRed);
      for(const asset of Object.values(artByKey))asset.onload=asset.onerror=null;
      depthController?.abort();vehicleController?.abort();
      loadWhistle.abort();
      if(audio)void audio.close().catch(()=>{});
      refresh.current=()=>{};
    };
  },[]);
  useEffect(()=>refresh.current(),[lowGraphics,reducedMotion,prefersReduced,stars,sound,loaded]);
  useLayoutEffect(()=>{
    const root=town.current;if(!root||!festivalReady)return;
    const nodes=[...root.querySelectorAll('.town-pin,.town-progress-panel')];
    const measure=()=>{
      const area=root.getBoundingClientRect();
      const obstacle=nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left-area.left,top:r.top-area.top,right:r.right-area.left,bottom:r.bottom-area.top};});
      visitorBounds.current=obstacle;
      setNavigationBounds(old=>JSON.stringify(old)===JSON.stringify(obstacle)?old:obstacle);
      refresh.current();
    };
    const layout=new ResizeObserver(measure);
    layout.observe(root);nodes.forEach(n=>layout.observe(n));
    measure();return ()=>layout.disconnect();
  },[festivalReady,frame]);
  function travel(id:Destination){
    const t=performance.now();if(t-lastTravel.current<325)return;
    lastTravel.current=t;onTravel(id);
  }
  const fair=festivalLayout(frame,navigationBounds);
  const family=onSnowQuest&&festivalReady?festivalSpace(frame,navigationBounds).family:undefined;
  const figure=family?.people[0]??family?.anchor;
  const hotspotUnit=family?.unit??12;
  const hotspotWidth=Math.max(44,Math.min(72,hotspotUnit*2));
  const hotspotHeight=Math.max(44,Math.min(80,hotspotUnit*2.35));
  const anchorX=figure?Math.max(hotspotWidth/2,Math.min(frame.w-hotspotWidth/2,figure.x)):0;
  const anchorY=figure?Math.max(hotspotHeight/2,Math.min(frame.h-hotspotHeight/2,figure.y-.68*hotspotUnit)):0;
  const hotspotStyle:CSSProperties|undefined=figure&&frame.w>hotspotWidth&&frame.h>hotspotHeight?{
    left:anchorX+'px',top:anchorY+'px',width:hotspotWidth+'px',height:hotspotHeight+'px',
  }:undefined;
  const [questHint,setQuestHint]=useState(false);
  useEffect(()=>{
    if(!festivalReady||!onSnowQuest||startup?.file!==plate||loaded!==plate)return;
    let reveal=0, hide=0;
    const cancel=()=>{
      window.clearTimeout(reveal);window.clearTimeout(hide);setQuestHint(false);
    };
    const show=()=>{
      if(document.hidden)return;
      setQuestHint(true);
      hide=window.setTimeout(()=>setQuestHint(false),5200);
      reveal=window.setTimeout(show,16500);
    };
    const onVisibility=()=>{cancel();if(!document.hidden)reveal=window.setTimeout(show,2200);};
    onVisibility();
    document.addEventListener('visibilitychange',onVisibility);
    return()=>{window.clearTimeout(reveal);window.clearTimeout(hide);document.removeEventListener('visibilitychange',onVisibility);};
  },[festivalReady,onSnowQuest,plate,loaded,startup?.file]);
  const hintGap=6;
  const pickHint=()=>{
    if(!hotspotStyle||!questHint)return;
    const top=hotspotHeight/2;
    for(const [width,height,margin] of [[160,34,7],[136,34,7],[136,22,4]]){
      const hintHeight=height,yMin=margin,yMax=frame.h-hintHeight-margin;
      const half=width/2, xMin=half+margin, xMax=frame.w-half-margin;
      if(xMax<xMin||yMax<yMin)continue;
      const clampX=(x:number)=>Math.max(xMin,Math.min(xMax,x));
      const clear=(x:number,y:number)=>
        y>=yMin&&y<=yMax&&navigationBounds.every(o=>
          x+half+4<o.left||x-half-4>o.right||y+hintHeight+4<o.top||y-4>o.bottom);
      // Prefer attaching the text near the sculpture, rather than over game pins.
      for(const dy of [-top-hintHeight-hintGap,top+hintGap,-top-hintHeight-hintGap-13,top+hintGap+13]){
        const y=anchorY+dy;
        for(const dx of [0,-26,26,-48,48]){
          const x=clampX(anchorX+dx);
          if(clear(x,y))return {x,y,width,height};
        }
      }
      // A dense landscape HUD can fill all four local slots. Test the exact
      // rectangle edges as well as neighboring slots, and use the closest
      // position that does not cover any of the current controls.
      const xs=[clampX(anchorX),xMin,xMax,...navigationBounds.flatMap(o=>[
        clampX(o.left-half-5),clampX(o.right+half+5),
      ])];
      const ys=[yMin,yMax,...navigationBounds.flatMap(o=>[o.top-hintHeight-5,o.bottom+5]),
        anchorY-hintHeight/2,anchorY-top-hintHeight-hintGap,anchorY+top+hintGap];
      let best:{x:number;y:number;width:number;height:number}|undefined, distance=Infinity;
      for(const x of xs)for(const y of ys){
        if(!clear(x,y))continue;
        const dy=Math.abs(y+hintHeight/2-anchorY);
        const here=Math.hypot((x-anchorX)*.90,dy)+(dy<top?12:0);
        if(here<distance){best={x,y,width,height};distance=here;}
      }
      if(best)return best;
    }
  };
  const hint=pickHint();
  const compact=frame.h<305;
  const railHud=shortRailControls(frame.w,frame.h);
  const floatingMidLandscape=!railHud&&frame.plate.width===1640&&frame.w>=680&&frame.w<1150;
  let lowerPinLimit=Infinity;
  if(floatingMidLandscape){
    const half=frame.h>=455?Math.max(106,Math.min(frame.w*.16,frame.w*.27-106)):
      (frame.h<=327?Math.min(68,frame.w*.1125):frame.h<430?Math.min(73,frame.w*.135):Math.min(75,frame.w*.20))+4;
    // In this range the cards are 196 px wide. Keep both lower cards
    // level, including their bottom padding and a physical air gap.
    lowerPinLimit=Math.min(...[-1,1].map(side=>{
      const x=frame.w*.5+side*half;
      return southRailTop(frame,x-100,x+100);
    }))-63;
  }
  const area=plateArea(frame);
  const fade=(a:number,size:number,screen:number,axis:string)=>{
    const start=a>.5?'transparent,#000 10px':'#000';
    const end=a+size<screen-.5?'#000 calc(100% - 10px),transparent':'#000';
    return `linear-gradient(to ${axis},${start},${end})`;
  };
  const masks=[];
  if(area.left>.5||area.left+area.width<frame.w-.5)masks.push(fade(area.left,area.width,frame.w,'right'));
  if(area.top>.5||area.top+area.height<frame.h-.5)masks.push(fade(area.top,area.height,frame.h,'bottom'));
  const plateStyle:CSSProperties=masks.length?{...area,maskImage:masks.join(','),maskComposite:'intersect'}:area;
  return <section ref={town} className="winter-town winter-night" aria-label="Новогодний город"
    data-city-renderer="blender-plate" data-city-plaza="baked" data-city-landscape="night-village"
    data-city-stage={stage} data-city-roads="4" data-city-stars={earned} data-train-carriages="3"
    data-compact-rail-hud={railHud?'yes':undefined} data-city-motion={held?'reduced':'animated'} data-quality={lowGraphics?'low':'full'} data-city-ready={loaded===plate?'yes':'no'}
    data-city-startup={startup?.file===plate?startup.status:'loading'}
    data-market-layout={fair.worldMarket?'world':'compact-fallback'}
    data-cocoa-layout={fair.cocoaNearSanta?'santa-forecourt':'fallback'}
    data-city-visitors={details.extraPeople} data-city-gatherings={details.gatherings.join(' ')}>
    {loaded!==plate&&nightPlatePreviews[plate]&&<img className="night-plate-preview" alt="" aria-hidden="true" draggable={false}
      src={nightPlatePreviews[plate]} style={plateStyle}/>}
    <img key={plate} ref={plateImage} className="night-plate" alt="" aria-hidden="true" draggable={false} fetchPriority="high" src={nightAsset(plate)}
      onLoad={()=>setLoaded(plate)} onError={failPlate}
      style={plateStyle}/>
    <canvas ref={canvas} className="town-actors" aria-hidden="true" data-object="train village santa-flyby"/>
    <canvas ref={snowCanvas} className="town-snowfall" aria-hidden="true"/>
    {onSnowQuest&&hotspotStyle&&<button type="button" className="town-snowquest" aria-label="Снеговик"
      style={hotspotStyle} onClick={onSnowQuest}>
      {hint&&<span className="town-snowquest-hint" data-side={hint.y+hint.height/2<anchorY?'above':'below'}
        data-static={held} data-narrow={hint.width<160} data-short={hint.height<34} style={{width:hint.width,height:hint.height,left:hint.x-anchorX+hotspotWidth/2,top:hint.y-anchorY+hotspotHeight/2,
          '--town-hint-tail':(anchorX-hint.x)+'px'} as CSSProperties} aria-hidden="true">Нажми на снеговика</span>}
    </button>}
    <nav className="town-destinations" aria-label="Места зимнего города">
      {destinationOrder.map((id,i)=>{
        const d=townLots[id],[label,cap]=names[id];
        const [u,v]=nightProject(frame,d[0],d[1],d[2]);
        // Keep the four destinations seated left/right at very short viewports,
        // never underneath the progress panel or on top of each other.
        const onUpperRow=i<2;
        const upperTrack=nightProject(frame,townLots.santa[0],townLots.santa[1],0)[1];
        const maxUpper=Math.max(16,frame.h-150);
        const minUpper=festivalReady&&!fair.wide ? Math.min(72,maxUpper) : 8;
        const compactUpper=Math.max(minUpper,Math.min(upperTrack,maxUpper));
        let y=compact
          ? onUpperRow?compactUpper:Math.max(compactUpper+39,Math.min(v,frame.h-107))
          : Math.min(Math.max(8,v),Math.max(18,frame.h-134));
        const portraitLane=frame.h>frame.w*1.04&&frame.h>=435;
        const horizontalPair=frame.w>=680&&frame.h>=455;
        const sign=i%2===0?-1:1;
        let x=u;
        // The tall phone camera exposes spare snow beyond the rails. Keep
        // controls there, not over the children, tree or upper procession.
        if(railHud){
          x=frame.w*.5+(i-1.5)*Math.min(153,(frame.w-20)*.25);
          y=frame.h-104;
        }else if(portraitLane){
          const post=frame.top+sceneGeometry(frame).sites.postcard.at[1]*frame.s;
          x=frame.w*(sign<0?.247:.753);
          y=onUpperRow?Math.max(8,Math.min(50,frame.h*.06-12)):
            Math.min(frame.h-155,Math.max(frame.h*.68,post+40));
        }else if(horizontalPair&&frame.w>=1150&&frame.plate.width===1640){
          if(!onUpperRow)y=Math.min(y,fair.y+5.393*fair.u-65);
        }else if(horizontalPair){
          const inwards=Math.max(106,Math.min(frame.w*.16,frame.w*.27-106));
          x=frame.w*.5+sign*inwards;
          if(!onUpperRow)y=Math.min(frame.h-170,fair.y+6.6*fair.u);
        }else {
          // A short landscape still has a protected central band between
          // the deer at camera-left and the letterbox on the right.
          const half=frame.h<=327?Math.min(68,frame.w*.1125):frame.h<430?Math.min(73,frame.w*.135):Math.min(75,frame.w*.20);
          // A very short two-column map needs the central strip for the
          // compact stall targets once the padded progress panel lifts the pins.
          const narrowLandscape=frame.w>=480&&frame.w<535&&frame.h<230;
          x=narrowLandscape ? frame.w*(sign<0?.16:.84) : frame.w*.5+sign*(half+4);
          if(frame.h>=305)y=onUpperRow?Math.min(v,fair.toss.y-64):Math.min(v,frame.h-140);
        }
        if(floatingMidLandscape)y=Math.max(8,Math.min(y,lowerPinLimit-(onUpperRow?57:0)));
        return <button key={id} type="button" className="town-pin" onClick={()=>travel(id)} aria-label={label}
          data-destination={id} style={{'--town-x':x+'px','--town-y':y+'px'} as CSSProperties}>
          <span className="town-pin-dot" aria-hidden="true">{i+1}</span>
          <span className="town-place"><strong>{label}</strong><small>{cap}</small></span>
          <svg className="town-pin-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </button>;
      })}
    </nav>
    <div className="town-progress-panel">
      <div className="town-status-content">
        <span className="town-progress-name">{periods[stage]}</span>
        <small className="town-next-star">{next===undefined?'Площадь украшена':'До нового этапа: '+(next-earned)+'\u00a0★'}</small>
      </div>
      <strong className="town-progress-count" aria-label={earned+' из 120 звёзд'}>
        <svg className="town-star-badge" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.43 7.15.93-5.22 4.93 1.38 7.05-6.3-3.52-6.32 3.52 1.38-7.05-5.23-4.93L9 8.23z"/></svg>
        <span>{earned}<small> / 120</small></span>
      </strong>
      <ProgressBar className="town-progress-bar" value={earned} max={120} isLabelHidden label="Украшение главной ёлки"/>
    </div>
  </section>;
}
